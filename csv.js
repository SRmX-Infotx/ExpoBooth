// Builds the CSV file text from the saved contacts.
// The extra fields of the expos go between Priority and Notes, one column each.
const BEFORE = ['Date', 'Event', 'Captured by', 'Name', 'Company', 'Job title', 'Email', 'Phone', 'Interests', 'Priority'];
const AFTER = ['Notes', 'Consent', 'Consent text', 'Card photo', 'Followed up', 'Expo', 'ID'];
// Columns that are never read as an extra field ('Folder' was the earlier name of 'Expo').
const STANDARD = new Set([...BEFORE, ...AFTER, 'Folder'].map(h => h.toLowerCase()));

function escape(value) {
  let text = String(value ?? '');
  // Stops spreadsheets from running typed text as a formula, and keeps + in phone numbers.
  if (/^[=+\-@\t\r]/.test(text)) text = '\t' + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

const two = n => String(n).padStart(2, '0');
export function localDate(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

export function toCSV(contacts, expoName = () => '', photoName = () => '') {
  const sorted = [...contacts].sort((a, b) => a.created - b.created);
  const extras = [...new Set(sorted.flatMap(c => Object.keys(c.extra ?? {})))]
    .filter(name => !STANDARD.has(name.toLowerCase()));
  const rows = sorted.map(c => [
    localDate(c.created), c.event, c.staff, c.name, c.company, c.role, c.email, c.phone,
    c.interests.join('; '), c.priority, ...extras.map(name => c.extra?.[name] ?? ''),
    c.notes, c.consent ? 'Yes' : 'No', c.consentText, photoName(c), c.followedUp ? localDate(c.followedUp) : '',
    expoName(c.folder), c.id]);
  // The first character (BOM) makes Excel show accents correctly.
  return '﻿' + [[...BEFORE, ...extras, ...AFTER], ...rows].map(r => r.map(escape).join(',')).join('\r\n') + '\r\n';
}

// Splits CSV text into rows. Handles quotes, commas and line breaks inside a field.
function parse(text, separator) {
  const rows = [];
  let row = [], value = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') value += char;
      else if (text[i + 1] === '"') { value += '"'; i++; }
      else quoted = false;
    } else if (char === '"' && value === '') quoted = true;
    else if (char === separator) { row.push(value); value = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      rows.push([...row, value]); row = []; value = '';
    } else value += char;
  }
  if (quoted) throw new Error('The file is incomplete: a quoted value is never closed.');
  if (value !== '' || row.length) rows.push([...row, value]);
  return rows.filter(r => r.some(v => v.trim() !== ''));
}

// Returns null if the date is not in the exported format (YYYY-MM-DD HH:MM).
function readDate(text) {
  const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)$/.exec(text);
  if (!m) return null;
  const ms = new Date(m[1], m[2] - 1, m[3], m[4], m[5]).getTime();
  return localDate(ms) === text ? ms : null;
}

export function fromCSV(text) {
  text = text.replace(/^﻿/, '');
  // Some spreadsheet programs save with semicolons or tabs instead of commas.
  const first = text.split(/\r?\n|\r/, 1)[0];
  const separator = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const [header = [], ...rows] = parse(text, separator);
  const columns = header.map(h => h.trim().toLowerCase());
  if (!columns.includes('name') || !(columns.includes('email') || columns.includes('phone'))) {
    throw new Error('This does not look like an ExpoBooth CSV (Name, Email or Phone columns are missing).');
  }
  return rows.map(row => {
    // Remove the protective tab added during export.
    const clean = value => (value ?? '').replace(/^\t(?=[=+\-@\t\r])/, '').trim();
    const get = name => clean(row[columns.indexOf(name.toLowerCase())]);
    // Every other column with a value is kept as an extra field.
    const extra = {};
    header.forEach((title, i) => {
      const value = clean(row[i]);
      const name = title.trim();
      // Column names that could change how JavaScript objects behave are skipped.
      if (name && value && !STANDARD.has(columns[i]) && !['__proto__', 'constructor', 'prototype'].includes(name)) extra[name] = value;
    });
    const priority = get('Priority').toLowerCase();
    return {
      id: get('ID'), created: readDate(get('Date')), event: get('Event'), staff: get('Captured by'),
      name: get('Name'), company: get('Company'), role: get('Job title'), email: get('Email'),
      phone: get('Phone'),
      interests: get('Interests').split(';').map(s => s.trim()).filter(Boolean),
      priority: ['High', 'Normal', 'Low'].find(p => p.toLowerCase() === priority) ?? 'Normal',
      notes: get('Notes'), consent: get('Consent').toLowerCase() === 'yes',
      consentText: get('Consent text'), extra, followedUp: readDate(get('Followed up')) ?? undefined,
      // null means the file has no expo column ('Folder' was its earlier name).
      expoName: columns.includes('expo') ? get('Expo') : columns.includes('folder') ? get('Folder') : null
    };
  });
}
