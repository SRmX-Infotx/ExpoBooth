import { get, getAll, put, remove, change } from './db.js';
import { toCSV, fromCSV, localDate } from './csv.js';
import { qrSvg } from './qr.js';

const $ = selector => document.querySelector(selector);

// ExpoBooth never runs inside another website's page, so no page can trick staff into tapping its buttons.
if (window.top !== window.self) {
  document.body.textContent = 'ExpoBooth can only be used on its own page.';
  throw new Error('ExpoBooth was opened inside another page');
}
const DEFAULTS = {
  staff: '', interests: 'Product A, Product B, Product C',
  consent: 'The visitor agrees to be contacted and to have this information stored.',
  priority: 'Normal', headerFade: 0, backgroundFade: 60, footerFade: 0,
  // Colors of the app; an empty background follows the iPad's light or dark mode.
  accent: '#1d4ed8', accent2: '#4338ca', background: '',
  // Sizes of the parts of Home: small, medium or large.
  titleSize: 'medium', buttonSize: 'medium', slideSize: 'medium', qrSize: 'medium',
  // Order of the parts of Home, and which big button comes first.
  homeOrder: ['header', 'title', 'buttons', 'slides', 'qr', 'footer'], loopFirst: false, loopStill: false,
  // Space between the parts of Home in pixels; null keeps the space each part has by itself.
  sectionGap: null,
  // How each part of Home looks, set with its ⚙ button: { title: { width, textScale, text, … }, … }
  sections: {},
  // Extra fields of the contact form, one per line; "Name: a, b, c" offers choices.
  customFields: '',
  // QR code on Home; empty text hides it.
  qrText: '', qrCaption: 'Scan me',
  followSubject: 'Nice to meet you at {expo}',
  followMessage: 'Hello {first},\n\nThank you for visiting our booth at {expo}. As promised, here is the information we talked about.\n\nBest regards,\n{staff}'
};
// A setting of the selected expo; expos made by earlier versions fall back to the default.
const setting = (key, expo = currentExpo()) => expo.settings[key] ?? DEFAULTS[key];
const SLOTS = ['header', 'background', 'footer'];
let files = [];
let contacts = [];
let currentId = '';

// Small preferences (settings, shortcuts, unfinished form).
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem('expobooth.' + key)) ?? fallback; } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem('expobooth.' + key, JSON.stringify(value)); }
  catch { showError('This setting could not be saved.'); }
}
function showError(message) {
  const banner = $('#banner');
  banner.textContent = message + ' (tap to close)';
  banner.hidden = false;
}
$('#banner').onclick = () => { $('#banner').hidden = true; };
let toastTimer;
// Questions and messages in the app's own design, in place of the device's alert and confirm boxes.
// ask() answers true for the main button and false for Cancel, Escape or a tap outside.
function ask(message, { ok = 'OK', cancel = 'Cancel', danger = false, single = false } = {}) {
  return new Promise(answer => {
    const box = $('#askDialog');
    $('#askText').textContent = message;
    $('#askYes').textContent = ok;
    $('#askYes').classList.toggle('danger', danger);
    $('#askNo').textContent = cancel;
    $('#askNo').hidden = single;
    const finish = value => { box.onclose = null; if (box.open) box.close(); answer(value); };
    $('#askYes').onclick = () => finish(true);
    $('#askNo').onclick = () => finish(false);
    box.oncancel = e => { e.preventDefault(); finish(false); };
    box.onclick = e => { if (e.target === box) finish(false); };   // a tap on the dark area around it
    box.onclose = () => answer(false);
    box.showModal();
    (danger || single ? $('#askNo').hidden ? $('#askYes') : $('#askNo') : $('#askYes')).focus();
  });
}
const tell = message => ask(message, { single: true });

function toast(message) {
  const box = $('#toast');
  box.textContent = message;
  box.hidden = false;
  // As a popover it shows above an open form too.
  if (box.showPopover && !box.matches(':popover-open')) box.showPopover();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidePopover?.(); box.hidden = true; }, 2500);
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const isAre = n => n === 1 ? 'is' : 'are';

function el(tag, props = {}, ...children) {
  const { dataset, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  if (dataset) Object.assign(node.dataset, dataset);
  node.append(...children);
  return node;
}
const title = file => file.name.replace(/\.[^.]+$/, '');
const extension = file => file.name.split('.').pop().toLowerCase();
const sortedFiles = kind => files.filter(f => f.kind === kind)
  .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
const urls = new Map();
function urlFor(file) {
  if (!urls.has(file.id)) urls.set(file.id, URL.createObjectURL(file.blob));
  return urls.get(file.id);
}
// crypto.randomUUID needs https, so keep a fallback.
const newId = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);

/* ---------- Staff PIN ---------- */
// Keeps visitors out of the contact list. It is a lock on the screen, not encryption:
// the data itself stays in the browser storage as before.
const LOCKED = ['contacts', 'stats', 'expos', 'modes', 'settings', 'sectionEdit'];
const pin = () => read('pin', '');
let unlocked = false, lastTouch = Date.now(), pinStep = null;
addEventListener('pointerdown', () => { lastTouch = Date.now(); }, true);
// With kiosk or attract mode on: after 5 minutes without a touch, staff screens lock again and Home comes back.
// With both modes off, the app stays unlocked (see staysUnlocked).
setInterval(() => {
  if (staysUnlocked()) return;
  if (pin() && unlocked && Date.now() - lastTouch > 5 * 60e3 && !document.querySelector('dialog[open]')) {
    unlocked = false;
    showTab('home');
  }
}, 30e3);

function staffOnly(action) {
  if (!pin() || unlocked) return action();
  openPin({ mode: 'check', then: action });
}

function openPin(step, info = '') {
  pinStep = step;
  const form = $('#pinForm');
  form.reset();
  $('#pinHeading').textContent = { check: 'Staff only', recover: 'Forgot the PIN?' }[step.mode] ?? 'Set a staff PIN';
  $('#pinLabel').firstChild.textContent = { check: 'Enter the staff PIN', new: 'New PIN (4 to 12 digits). Write it down.',
    repeat: 'Type the new PIN again', recover: 'Recovery code' }[step.mode];
  // The recovery code has letters, the PIN only digits.
  const recovering = step.mode === 'recover';
  Object.assign(form.elements.pin, recovering
    ? { type: 'text', inputMode: 'text', maxLength: 24, autocapitalize: 'characters', spellcheck: false }
    : { type: 'password', inputMode: 'numeric', maxLength: 12 });
  $('#pinInfo').textContent = info || (recovering
    ? 'Type the recovery code that was shown when the PIN was set. Then you can choose a new PIN.' : '');
  $('#pinInfo').hidden = !$('#pinInfo').textContent;
  $('#forgotPin').hidden = step.mode !== 'check';
  $('#pinError').hidden = true;
  if (!$('#pinDialog').open) $('#pinDialog').showModal();
  form.elements.pin.focus();
}
const pinFail = message => {
  $('#pinError').textContent = message;
  $('#pinError').hidden = false;
  $('#pinForm').elements.pin.select();
};
$('#cancelPin').onclick = () => $('#pinDialog').close();

// The PIN is never stored as typed: only a salted PBKDF2 hash of it.
const bytesToHex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
async function hashPin(value, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(value), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 150000 }, key, 256);
  return bytesToHex(bits);
}
async function pinRecord(value) {
  const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await hashPin(value, salt) };
}
async function pinMatches(value) {
  const stored = pin();
  // A PIN saved by an earlier version as plain text is checked once, then stored as a hash.
  if (typeof stored === 'string') {
    if (value !== stored) return false;
    write('pin', await pinRecord(value));
    return true;
  }
  return !!stored?.hash && await hashPin(value, stored.salt) === stored.hash;
}

// After 5 wrong PINs, each further try waits longer: 30 s, 1 min, 2 min… up to 15 min.
function pinWait() {
  const { until = 0 } = read('pinFails', {});
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}
function pinWrong(what = 'PIN') {
  const count = (read('pinFails', {}).count ?? 0) + 1;
  const until = count >= 5 ? Date.now() + Math.min(30e3 * 2 ** (count - 5), 15 * 60e3) : 0;
  write('pinFails', { count, until });
  const wait = pinWait();
  pinFail(wait ? `Wrong ${what}. Too many tries: wait ${wait} seconds before the next one.` : `Wrong ${what}.`);
}

/* Recovery code: the only way to replace a forgotten PIN. */
// 16 characters without look-alikes (no 0/O, 1/I), shown in groups of four: about 80 bits, impossible to guess.
function newRecoveryCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = [...crypto.getRandomValues(new Uint8Array(16))].map(b => letters[b % 32]).join('');
  return code.match(/.{4}/g).join('-');
}
const normalizeCode = text => text.toUpperCase().replace(/[^A-Z0-9]/g, '');
// Like the PIN, the code is stored only as a hash. It is shown once, until staff confirm they wrote it down.
async function showRecoveryCode(intro) {
  const code = newRecoveryCode();
  write('recovery', { ...(await pinRecord(normalizeCode(code))), created: Date.now() });
  renderPinButtons();
  $('#recoveryIntro').textContent = intro;
  $('#recoveryCode').textContent = code;
  $('#recoverySaved').checked = false;
  $('#recoveryDone').disabled = true;
  $('#recoveryDialog').showModal();
  return new Promise(resolve => {
    $('#recoveryDone').onclick = () => { $('#recoveryDialog').close(); resolve(); };
  });
}
$('#recoverySaved').onchange = e => { $('#recoveryDone').disabled = !e.target.checked; };
$('#recoveryDialog').addEventListener('cancel', e => e.preventDefault());   // only "Done" closes it
async function recoveryMatches(value) {
  const stored = read('recovery', null);
  return !!stored?.hash && await hashPin(normalizeCode(value), stored.salt) === stored.hash;
}

$('#pinForm').onsubmit = async e => {
  e.preventDefault();
  const value = $('#pinForm').elements.pin.value.trim();
  if (pinStep.mode === 'check') {
    const wait = pinWait();
    if (wait) return pinFail(`Too many wrong PINs. Wait ${wait} seconds and try again.`);
    if (!await pinMatches(value)) return pinWrong();
    write('pinFails', {});
    unlocked = true;
    rememberUnlock();
    lastTouch = Date.now();
    $('#pinDialog').close();
    // Staff are back: the tabs stay visible until attract mode starts again.
    setAttractLock(false);
    const next = pinStep.then;
    // A PIN set before recovery codes existed gets one now.
    if (!read('recovery', null)) await showRecoveryCode('This PIN has no recovery code yet. Here it is.');
    next();
  } else if (pinStep.mode === 'recover') {
    const wait = pinWait();
    if (wait) return pinFail(`Too many wrong tries. Wait ${wait} seconds and try again.`);
    if (!read('recovery', null)) {
      return pinFail('This PIN has no recovery code, so it cannot be replaced here. Ask the person who knows the PIN.');
    }
    if (!await recoveryMatches(value)) return pinWrong('recovery code');
    write('pinFails', {});
    openPin({ mode: 'new', then: pinStep.then }, '✓ Recovery code accepted. Choose a new PIN.');
  } else if (pinStep.mode === 'new') {
    if (!/^\d{4,12}$/.test(value)) return pinFail('Use 4 to 12 digits.');
    openPin({ mode: 'repeat', first: value, then: pinStep.then });
  } else if (value !== pinStep.first) {
    openPin({ mode: 'new', then: pinStep.then });
    pinFail('The two PINs were different. Start again.');
  } else {
    const next = pinStep.then;
    write('pin', await pinRecord(value));
    write('pinFails', {});
    unlocked = true;
    rememberUnlock();
    lastTouch = Date.now();
    setAttractLock(false);
    $('#pinDialog').close();
    renderPinButtons();
    renderModes();
    // Every new PIN comes with a new recovery code; the old code stops working.
    await showRecoveryCode('The staff PIN is set. This is its recovery code.');
    toast('Staff PIN set');
    next?.();
  }
};
// A forgotten PIN must never lock staff out of their contacts.
// A forgotten PIN is replaced only with the recovery code shown when it was set.
$('#forgotPin').onclick = () => openPin({ mode: 'recover', then: pinStep.then });
function renderPinButtons() {
  $('#setPin').textContent = pin() ? 'Change PIN' : 'Set PIN';
  $('#lockNow').hidden = !pin();
  $('#clearPin').hidden = $('#newRecovery').hidden = !pin();
  const recovery = read('recovery', null);
  $('#recoveryStatus').textContent = !pin() ? ''
    : recovery ? `✓ Recovery code created on ${localDate(recovery.created)}. Keep it written down away from this device.`
    : '⚠ No recovery code yet. Create one so a forgotten PIN can be replaced.';
}
$('#lockNow').onclick = () => lockNow();
$('#newRecovery').onclick = async () => {
  if (read('recovery', null) && !await ask('Create a new recovery code? The old one stops working.', { ok: 'Create new code' })) return;
  showRecoveryCode('This is the new recovery code. The old one no longer works.');
};
$('#setPin').onclick = () => openPin({ mode: 'new' });
$('#clearPin').onclick = async () => {
  if (modes.kiosk) return showError('Turn off kiosk mode in the Modes tab before removing the PIN.');
  if (!await ask('Remove the staff PIN? Anyone using this device will be able to see the contacts.', { ok: 'Remove PIN', danger: true })) return;
  write('pin', '');
  write('recovery', null);
  renderPinButtons();
  toast('Staff PIN removed');
};

/* ---------- Tabs ---------- */
let currentTab = 'home';
function showTab(name) {
  if (LOCKED.includes(name) && pin() && !unlocked) return openPin({ mode: 'check', then: () => showTab(name) });
  // With kiosk or attract mode on, leaving the staff screens locks them again.
  if (!LOCKED.includes(name) && !staysUnlocked()) unlocked = false;
  // When locked for visitors, only Home, Videos and Presentations can be used.
  if (lockedDown() && LOCKED.includes(name)) name = 'home';
  currentTab = name;
  applyKiosk();
  if (name === 'modes') renderModes();
  if (name === 'expos') renderLayoutImport();
  if (name === 'sectionEdit') { renderQrRows(); renderSectionEditor(); } else $('#secPreview').replaceChildren();
  document.querySelectorAll('main > section').forEach(s => { s.hidden = s.id !== name; });
  document.querySelectorAll('#tabs button').forEach(b =>
    b.toggleAttribute('aria-current', b.dataset.tab === name));
  if (name === 'settings') showStorage();
  if (name === 'stats') renderStats();
  fitAll($('#' + name));
  // A new tab starts at the top, also when a form (such as the PIN) is still closing over the page.
  if (pinnedAt !== null) pinnedAt = 0; else scrollTo(0, 0);
  syncPreview();
}
$('#tabs').onclick = e => { if (e.target.dataset.tab) showTab(e.target.dataset.tab); };

/* ---------- Modes: visitor kiosk and attract mode (this device, staff only) ---------- */
const MODE_DEFAULTS = {
  kiosk: false, kioskThanks: 'Thank you, {first}! We will be in touch.', kioskIdle: 2,
  attract: false, attractDelay: 3, attractShow: 'videos', attractFrom: '08:00', attractTo: '19:00',
  attractSeconds: 8, attractSound: false, attractFill: false,
  // Off: attract mode runs at any time of day. On: only between From and Until.
  attractUseHours: false
};
let modes = { ...MODE_DEFAULTS, ...read('modes', {}) };
function saveModes(changes) {
  modes = { ...modes, ...changes };
  write('modes', modes);
  rememberUnlock();
  applyKiosk();
  renderModes();
}

// While neither kiosk nor attract mode is on, the device is in staff hands: once the PIN was entered,
// the staff tabs stay open (also after the app is closed and opened again) until a mode is turned on
// or staff tap "Lock now".
const staysUnlocked = () => !modes.kiosk && !modes.attract;
function rememberUnlock() { write('staffUnlocked', unlocked && staysUnlocked()); }
if (staysUnlocked() && read('staffUnlocked', false)) unlocked = true;
function lockNow() {
  unlocked = false;
  write('staffUnlocked', false);
  showTab('home');
  toast('🔒 Staff tabs locked');
}
// Kiosk mode is paused while staff are signed in with the PIN.
const kioskActive = () => modes.kiosk && !!pin() && !unlocked;
// Once attract mode has started by itself, the tabs stay hidden for visitors until staff enter the PIN.
let attractLock = read('attractLock', false);
function setAttractLock(on) { attractLock = on; write('attractLock', on); applyKiosk(); }
const lockedDown = () => !!pin() && !unlocked && (modes.kiosk || (modes.attract && attractLock));

// With kiosk or attract mode on, visitors never see the update bar; staff update from Settings.
const updateBarAllowed = () => unlocked || !(modes.kiosk || modes.attract || attracting);

function applyKiosk() {
  document.body.classList.toggle('kiosk', kioskActive());
  document.body.classList.toggle('lockdown', lockedDown());
  document.body.classList.toggle('noUpdateBar', !updateBarAllowed());
  // With kiosk or attract mode on, visitors don't see the number of contacts or the app version on Home.
  document.body.classList.toggle('forVisitors', !unlocked && (modes.kiosk || modes.attract));
  $('#staffButton').hidden = !lockedDown();
  // Staff see a ⚙ button on each part of Home to change how it looks.
  document.body.classList.toggle('canEdit', !lockedDown() && !kioskActive());
  // Contact settings are for staff only: closed and out of reach while the device is protected.
  if (!document.body.classList.contains('canEdit')) showContactSettings(false);
}
$('#staffButton').onclick = () => openPin({ mode: 'check', then: () => showTab('modes') });

function renderModes() {
  const hasPin = !!pin();
  $('#modesNeedPin').hidden = hasPin;
  $('#kioskSettings').disabled = $('#attractSettings').disabled = !hasPin;
  $('#kioskOn').checked = modes.kiosk;
  $('#kioskThanks').value = modes.kioskThanks;
  $('#kioskIdle').value = String(modes.kioskIdle);
  $('#attractOn').checked = modes.attract;
  $('#attractDelay').value = String(modes.attractDelay);
  $('#attractShow').value = modes.attractShow;
  $('#attractUseHours').checked = modes.attractUseHours;
  $('#attractFrom').value = modes.attractFrom;
  $('#attractTo').value = modes.attractTo;
  // The times only matter when active hours are on.
  $('#attractFrom').disabled = $('#attractTo').disabled = !modes.attractUseHours;
  document.querySelectorAll('.hoursField').forEach(f => f.classList.toggle('off', !modes.attractUseHours));
  $('#attractSeconds').value = String(modes.attractSeconds);
  $('#attractSound').checked = modes.attractSound;
  $('#attractFill').checked = modes.attractFill;
  showAttractStatus();
}

function showAttractStatus() {
  const { videos, slides } = attractContent();
  const missing = modes.attractShow === 'videos' && !videos.length ? 'This expo has no videos yet.'
    : modes.attractShow === 'slides' && !slides.length ? 'No PDF presentation is starred for Home yet.'
    : modes.attractShow === 'both' && !videos.length && !slides.length ? 'This expo has no videos or starred PDF presentations yet.' : '';
  const hours = !modes.attractUseHours || modes.attractFrom === modes.attractTo ? 'at any time of day'
    : `between ${modes.attractFrom} and ${modes.attractTo}`;
  $('#attractStatus').textContent = !modes.attract ? 'Attract mode is off.'
    : missing ? '⚠ ' + missing + ' Attract mode has nothing to show.'
    : !inAttractHours() ? `⏸ It is now ${nowTime()}, outside the active hours (${modes.attractFrom} to ${modes.attractTo}). Attract mode waits until ${modes.attractFrom}.`
    : `✓ Starts after ${plural(modes.attractDelay, 'minute')} without a touch, ${hours}. After it starts, the tabs are hidden for visitors until staff enter the PIN.`;
}
$('#modesSetPin').onclick = () => openPin({ mode: 'new' });
$('#kioskOn').onchange = e => {
  saveModes({ kiosk: e.target.checked });
  if (e.target.checked) toast('Kiosk mode starts when you leave the staff tabs');
};
$('#kioskThanks').oninput = e => saveModes({ kioskThanks: e.target.value });
$('#kioskIdle').onchange = e => saveModes({ kioskIdle: Number(e.target.value) });
$('#attractOn').onchange = e => { if (!e.target.checked) setAttractLock(false); saveModes({ attract: e.target.checked }); };
$('#attractDelay').onchange = e => saveModes({ attractDelay: Number(e.target.value) });
$('#attractShow').onchange = e => saveModes({ attractShow: e.target.value });
$('#attractUseHours').onchange = e => saveModes({ attractUseHours: e.target.checked });
$('#attractFrom').onchange = e => saveModes({ attractFrom: e.target.value || MODE_DEFAULTS.attractFrom });
$('#attractTo').onchange = e => saveModes({ attractTo: e.target.value || MODE_DEFAULTS.attractTo });
$('#attractSeconds').onchange = e => saveModes({ attractSeconds: Number(e.target.value) });
$('#attractSound').onchange = e => saveModes({ attractSound: e.target.checked });
$('#attractFill').onchange = e => saveModes({ attractFill: e.target.checked });
$('#attractTry').onclick = () => startAttract(true);

// The thank-you screen a visitor sees after saving in kiosk mode.
function showThanks(contact) {
  const first = contact.name.split(/\s+/)[0];
  $('#thanksText').textContent = modes.kioskThanks.replace(/\{first\}/g, first).replace(/\{name\}/g, contact.name);
  $('#thanks').hidden = false;
  clearTimeout(showThanks.timer);
  showThanks.timer = setTimeout(() => { $('#thanks').hidden = true; }, 4000);
}
$('#thanks').onclick = () => { $('#thanks').hidden = true; };

/* Attract mode */
let attracting = false, attractPart = '', slideTimer = null, slideIndex = 0;
function attractContent() {
  const videos = expoFiles('video');
  const slides = currentExpo().pins.map(id => files.find(f => f.id === id))
    .filter(f => f && extension(f) === 'pdf' && currentExpo().content.includes(f.id));
  return { videos, slides };
}
const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
function inAttractHours() {
  const { attractFrom: from, attractTo: to } = modes, now = nowTime();
  if (!modes.attractUseHours || from === to) return true;
  return from < to ? now >= from && now < to : now >= from || now < to;   // also works overnight
}

function startAttract(trying = false) {
  const { videos, slides } = attractContent();
  const wantVideos = modes.attractShow !== 'slides', wantSlides = modes.attractShow !== 'videos';
  const part = wantVideos && videos.length ? 'videos' : wantSlides && slides.length ? 'slides' : '';
  if (!part) {
    if (trying) showError('Attract mode has nothing to show: import videos or star a PDF presentation for Home.');
    return;
  }
  attracting = true;
  // Started by itself (not as a try): from now on visitors do not see the tabs.
  if (!trying) setAttractLock(true);
  // Full screen without the title bar, buttons or video controls.
  document.body.classList.add('attracting');
  document.body.classList.toggle('attractFill', modes.attractFill);
  showTab('home');
  $('#attractCatcher').hidden = false;
  playAttractPart(part);
}

function playAttractPart(part) {
  const { videos, slides } = attractContent();
  attractPart = part;
  clearInterval(slideTimer);
  if (part === 'videos') {
    if (!$('#viewer').hidden) closeViewer();
    errors = 0;
    play(videos, 0);
  } else {
    if (!$('#player').hidden) closePlayer();
    slideIndex = 0;
    openSlides(slides[0]);
    slideTimer = setInterval(nextAttractSlide, modes.attractSeconds * 1000);
  }
}

// Turns the page; after the last page the next presentation comes, then the videos again if both are shown.
function nextAttractSlide() {
  if (!pdf) return;
  if (page < pdf.numPages) return go(1);
  const { videos, slides } = attractContent();
  slideIndex++;
  if (slideIndex >= slides.length && modes.attractShow === 'both' && videos.length) return playAttractPart('videos');
  openSlides(slides[slideIndex % slides.length]);
}

function stopAttract() {
  if (!attracting) return;
  attracting = false;
  document.body.classList.remove('attracting', 'attractFill');
  clearInterval(slideTimer);
  $('#attractCatcher').hidden = true;
  if (!$('#player').hidden) closePlayer();
  if (!$('#viewer').hidden) closeViewer();
  showTab('home');
}
// The first touch only stops attract mode; it does not press anything underneath.
$('#attractCatcher').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); stopAttract(); });
addEventListener('keydown', () => stopAttract(), true);

// Checks every few seconds whether to start attract mode or close a form a visitor left behind.
setInterval(() => {
  if (currentTab === 'modes') showAttractStatus();   // keeps the status line up to date
  const idle = Date.now() - lastTouch;
  // A visitor's unfinished form: 20 seconds before it closes, a "Still there?" message with Keep going.
  const formLeft = kioskActive() && $('#formDialog').open && !editing;
  if (formLeft && idle > modes.kioskIdle * 60e3) { if ($('#idleDialog').open) $('#idleDialog').close(); closeForm(); }
  else if (formLeft && idle > modes.kioskIdle * 60e3 - 20e3 && !$('#idleDialog').open) $('#idleDialog').showModal();
  else if (!formLeft && $('#idleDialog').open) $('#idleDialog').close();
  if (!modes.attract || attracting || idle < modes.attractDelay * 60e3 || !inAttractHours()) return;
  if (document.querySelector('dialog[open]') || !$('#player').hidden || !$('#viewer').hidden) return;
  // Nobody touched the iPad for the set time, so nobody is working on it, whichever tab is open.
  startAttract();
}, 5000);

/* ---------- Expos ---------- */
// An expo remembers its files (ids), shortcuts, settings and pictures.
// Files are stored once and can be shared by several expos.
const expos = () => sortedFiles('expo');
const findExpo = id => files.find(f => f.id === id && f.kind === 'expo');
const currentExpo = () => findExpo(currentId);
const expoName = id => findExpo(id)?.name ?? '';
const expoOf = contact => findExpo(contact.folder) ? contact.folder : '';
const sameName = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0;
const makeExpo = (name, settings = DEFAULTS, pictures = {}, id = newId()) => ({
  id, kind: 'expo', name, content: [], pins: [], settings: { ...DEFAULTS, ...settings }, pictures: { ...pictures }
});
// Videos keep the order chosen in the Videos tab (expo.videoOrder); new ones go at the end in name order.
// Presentations keep name order.
function videosOf(expo) {
  const list = sortedFiles('video').filter(f => expo.content.includes(f.id));
  const order = Array.isArray(expo.videoOrder) ? expo.videoOrder : [];
  const place = f => { const i = order.indexOf(f.id); return i < 0 ? Infinity : i; };
  return list.map((f, i) => [f, i]).sort((a, b) => place(a[0]) - place(b[0]) || a[1] - b[1]).map(([f]) => f);
}
const expoFiles = kind => kind === 'video' ? videosOf(currentExpo()) : sortedFiles(kind).filter(f => currentExpo().content.includes(f.id));
async function moveVideo(id, step) {
  try {
    await updateExpo(currentId, e => {
      const ids = videosOf(e).map(f => f.id), from = ids.indexOf(id), to = from + step;
      if (from < 0 || to < 0 || to >= ids.length) return;
      ids.splice(to, 0, ids.splice(from, 1)[0]);
      e.videoOrder = ids;
    });
    renderFiles();
    const card = $(`#videoList [data-id="${CSS.escape(id)}"]`);
    (card?.querySelector(`.move${step < 0 ? 'Earlier' : 'Later'}:not(:disabled)`) ?? card?.querySelector('.videoOrder button:not(:disabled)'))?.focus();
  } catch (error) { showError('Could not save the order: ' + error.message); }
}
const usedElsewhere = (fileId, expoId) => expos().some(e => e.id !== expoId &&
  (e.content.includes(fileId) || Object.values(e.pictures).includes(fileId)));

function forgetUrl(id) {
  URL.revokeObjectURL(urls.get(id));
  urls.delete(id);
}

// Changes are saved one after another so that none overwrites another.
let queue = Promise.resolve();
function updateExpo(id, edit) {
  const run = queue.then(async () => {
    if (!findExpo(id)) throw new Error('This expo no longer exists.');
    const expo = structuredClone(findExpo(id));
    const { puts = [], deletes = [] } = edit(expo) ?? {};
    await change('files', [expo, ...puts], deletes);
    const saved = [expo];
    for (const record of puts) saved.push(await get('files', record.id));
    const replaced = new Set([...deletes, ...saved.map(f => f.id)]);
    deletes.forEach(forgetUrl);
    files = [...files.filter(f => !replaced.has(f.id)), ...saved];
  });
  queue = run.catch(() => {});
  return run;
}

function selectExpo(id) {
  currentId = findExpo(id) ? id : expos()[0].id;
  write('expo', currentId);
  view = 'expo';
  $('#search').value = '';
  renderAll();
}

function renderAll() {
  $('#expoSelect').replaceChildren(...expos().map(e => el('option', { value: e.id, textContent: e.name })));
  $('#expoSelect').value = currentId;
  $('#title').textContent = currentExpo().name;
  $('#nameExpo').hidden = currentExpo().name !== 'My first expo';
  document.querySelectorAll('.expoName').forEach(node => { node.textContent = currentExpo().name; });
  renderFiles();
  renderContacts();
  renderPictures();
  renderSettings();
}
$('#expoSelect').onchange = e => selectExpo(e.target.value);

let renaming = false, savingExpo = false;
function openExpoDialog(rename) {
  renaming = rename ? currentId : false;
  const form = $('#expoForm');
  form.reset();
  $('#expoHeading').textContent = rename ? 'Rename expo' : 'New expo';
  form.elements.expoName.value = rename ? currentExpo().name : '';
  $('#copyRow').hidden = rename;
  $('#expoError').hidden = true;
  $('#expoDialog').showModal();
}
$('#newExpo').onclick = () => openExpoDialog(false);
$('#renameExpo').onclick = () => openExpoDialog(true);
$('#nameExpo').onclick = () => staffOnly(() => openExpoDialog(true));
$('#cancelExpo').onclick = () => $('#expoDialog').close();

$('#expoForm').onsubmit = async e => {
  e.preventDefault();
  if (savingExpo) return;
  const { expoName: input, copy } = $('#expoForm').elements;
  const name = input.value.trim();
  const fail = message => { $('#expoError').textContent = message; $('#expoError').hidden = false; };
  if (!name) return fail('Type a name for the expo.');
  if (expos().some(x => x.id !== renaming && sameName(x.name, name))) return fail('There is already an expo with this name.');
  savingExpo = true;
  try {
    if (renaming) {
      await updateExpo(renaming, x => { x.name = name; });
      renderAll();
    } else {
      saveSections();
      await queue;
      const expo = copy.checked ? makeExpo(name, currentExpo().settings, currentExpo().pictures) : makeExpo(name);
      await put('files', expo);
      files.push(expo);
      selectExpo(expo.id);
    }
    $('#expoDialog').close();
  } catch (error) { fail('Not saved: ' + error.message); }
  finally { savingExpo = false; }
};

$('#deleteExpo').onclick = async () => {
  await queue;
  const expo = currentExpo();
  if (expos().length === 1) return showError('You need at least one expo. Create another one first.');
  const count = contacts.filter(c => c.folder === expo.id).length;
  if (count) return showError(`This expo has ${plural(count, 'contact')}. Export them, then move or delete them before deleting the expo.`);
  const unused = [...new Set([...expo.content, ...Object.values(expo.pictures)])]
    .filter(id => !usedElsewhere(id, expo.id));
  if (!await ask(`Delete the expo "${expo.name}"?\n\n${unused.length} files and pictures used only by this expo will be deleted from this device.`, { ok: 'Delete expo', danger: true })) return;
  try {
    await change('files', [], [expo.id, ...unused]);
    unused.forEach(forgetUrl);
    files = files.filter(f => f.id !== expo.id && !unused.includes(f.id));
    selectExpo(expos()[0].id);
  } catch (error) { showError('Could not delete the expo: ' + error.message); }
};

/* ---------- Lists ---------- */
function renderFiles() {
  const videos = expoFiles('video');
  // With videos, the button plays them silently one after another, with a play sign on top.
  // Without videos, it explains why the loop cannot start.
  const loop = $('#loop');
  // "Don't play the videos": the button shows a still picture of the first video.
  const still = !!homeSettings().loopStill;
  const key = videos.map(f => f.id).join() + (still ? '|still' : '');
  if (!videos.length) {
    loop.replaceChildren('⟳ Demo loop: add videos first');
    loop.removeAttribute('aria-label');
    previewList = [];
  } else if (loop.dataset.preview !== key) {
    const preview = el('video', { className: 'loopPreview', preload: 'auto', muted: true, defaultMuted: true, playsInline: true });
    // iPad only plays by itself when these are attributes, not only properties.
    preview.setAttribute('muted', '');
    preview.setAttribute('playsinline', '');
    preview.onended = () => { if (!previewStill) showPreview(previewIndex + 1); };
    preview.onplaying = () => { previewErrors = 0; };
    preview.onerror = () => { if (++previewErrors < previewList.length) showPreview(previewIndex + 1); };
    loop.replaceChildren(preview, el('span', { className: 'playSign' }));
    loop.ariaLabel = 'Play demo loop';
    previewList = videos;
    previewStill = still;
    showPreview(0);
  }
  loop.dataset.preview = key;
  loop.classList.toggle('empty', !videos.length);
  loop.classList.toggle('preview', !!videos.length);

  $('#videoList').replaceChildren(...videos.map((file, index) => el('div', { className: 'card', dataset: { id: file.id } },
    el('div', { className: 'videoThumb' },
      el('video', { src: urlFor(file) + '#t=0.5', preload: 'metadata', muted: true, playsInline: true }),
      el('span', { className: 'videoNumber', textContent: index + 1, ariaHidden: 'true' })),
    el('button', { className: 'tile play', textContent: '▶ ' + title(file), onclick: () => play(videos, index) }),
    el('div', { className: 'videoOrder staffOnly' },
      el('button', { className: 'moveEarlier', textContent: '◀', title: 'Move earlier', ariaLabel: 'Move ' + title(file) + ' earlier', disabled: index === 0, onclick: () => moveVideo(file.id, -1) }),
      el('span', { textContent: (index + 1) + ' of ' + videos.length }),
      el('button', { className: 'moveLater', textContent: '▶', title: 'Move later', ariaLabel: 'Move ' + title(file) + ' later', disabled: index === videos.length - 1, onclick: () => moveVideo(file.id, 1) })),
    el('button', { className: 'danger', textContent: 'Remove', onclick: () => removeFile(file) }))));
  if (!videos.length) $('#videoList').append(el('p', { textContent: 'No videos in this expo. Import videos or add them from this device.' }));

  const slides = expoFiles('slides');
  const pins = currentExpo().pins;
  $('#slideList').replaceChildren(...slides.map(file => el('div', { className: 'row' },
    el('button', {
      className: 'star', textContent: pins.includes(file.id) ? '★' : '☆',
      ariaLabel: 'Show on Home', onclick: () => togglePin(file.id)
    }),
    el('button', { className: 'grow', onclick: () => openSlides(file) },
      title(file), el('small', { textContent: extension(file).toUpperCase() })),
    el('button', { className: 'danger', textContent: 'Remove', onclick: () => removeFile(file) }))));
  if (!slides.length) $('#slideList').append(el('p', { textContent: 'No presentations in this expo. Import files or add them from this device.' }));

  const pinned = pins.map(id => slides.find(f => f.id === id)).filter(Boolean);
  $('#pinned').replaceChildren(...pinned.map(file => {
    // Until the preview is ready (or for PowerPoint) the card shows the file type.
    const image = el('img', { alt: '', hidden: true });
    const box = el('span', { className: 'thumb' }, image,
      el('span', { className: 'thumbType', textContent: extension(file).toUpperCase() }));
    thumbnail(file).then(url => {
      if (!url) return;
      image.src = url;
      image.hidden = false;
      box.classList.add('loaded');
    }).catch(() => { /* the placeholder stays */ });
    // The name stays the button's label for screen readers, also when it is hidden on the card.
    return el('div', { className: 'card' }, el('button', { className: 'tile preview', ariaLabel: title(file), onclick: () => openSlides(file) },
      box, el('span', { className: 'thumbTitle', textContent: title(file) })));
  }));
  if (!pinned.length) $('#pinned').append(el('button', {
    textContent: 'Choose shortcuts: tap ☆ on a presentation', onclick: () => showTab('slides')
  }));
}

async function togglePin(id) {
  try {
    await updateExpo(currentId, e => {
      e.pins = e.pins.includes(id) ? e.pins.filter(p => p !== id) : [...e.pins, id];
    });
    renderFiles();
  } catch (error) { showError('Could not save the shortcut: ' + error.message); }
}

async function importFiles(input, kind, allowed) {
  const label = input.parentElement;
  const text = label.firstChild.textContent;
  const chosen = [...input.files];
  // The files go to the expo selected when the import started.
  const expoId = currentId;
  label.firstChild.textContent = 'Importing…';
  input.disabled = true;
  const failed = [];
  for (const source of chosen) {
    if (!allowed.includes(extension(source))) { failed.push(`${source.name} (file type not supported)`); continue; }
    // Never overwrite: add a number if the name already exists.
    let name = source.name;
    for (let n = 2; files.some(f => f.kind === kind && f.name === name); n++) {
      name = source.name.replace(/(\.[^.]+)$/, ` ${n}$1`);
    }
    try {
      // The database keeps its own copy; large videos are not loaded into memory.
      const id = newId();
      await updateExpo(expoId, e => {
        e.content.push(id);
        return { puts: [{ id, kind, name, blob: source }] };
      });
    } catch (error) {
      failed.push(`${source.name} (${error.name === 'QuotaExceededError' ? 'not enough space' : error.message})`);
    }
  }
  input.value = '';
  input.disabled = false;
  label.firstChild.textContent = text;
  renderFiles();
  if (failed.length) showError('Could not import: ' + failed.join(', '));
}
$('#addVideo').onchange = e => importFiles(e.target, 'video', ['mp4', 'mov', 'm4v', 'webm']);
$('#addSlides').onchange = e => importFiles(e.target, 'slides', ['pdf', 'ppt', 'pptx']);

function openLibrary(kind) {
  const available = sortedFiles(kind).filter(f => !currentExpo().content.includes(f.id));
  $('#libraryList').replaceChildren(...available.map(f => el('label', { className: 'check' },
    el('input', { type: 'checkbox', value: f.id }), f.name)));
  if (!available.length) $('#libraryList').append(el('p', { textContent: 'There are no other files on this device to add.' }));
  $('#libraryDialog').showModal();
}
$('#existingVideo').onclick = () => openLibrary('video');
$('#existingSlides').onclick = () => openLibrary('slides');
$('#cancelLibrary').onclick = () => $('#libraryDialog').close();
$('#libraryForm').onsubmit = async e => {
  e.preventDefault();
  const ids = [...$('#libraryList').querySelectorAll('input:checked')].map(i => i.value);
  $('#libraryDialog').close();
  if (!ids.length) return;
  try {
    await updateExpo(currentId, x => { x.content = [...new Set([...x.content, ...ids])]; });
    renderFiles();
  } catch (error) { showError('Could not add the files: ' + error.message); }
};

async function removeFile(file) {
  await queue;
  const expo = currentExpo();
  const shared = usedElsewhere(file.id, expo.id);
  const message = shared ? 'It stays in the other expos that use it.'
    : 'No other expo uses it, so it will be deleted from this device.';
  if (!await ask(`Remove "${file.name}" from ${expo.name}?\n\n${message}`, { ok: 'Remove', danger: true })) return;
  try {
    await updateExpo(expo.id, e => {
      e.content = e.content.filter(id => id !== file.id);
      e.pins = e.pins.filter(id => id !== file.id);
      return { deletes: shared ? [] : [file.id] };
    });
    renderFiles();
  } catch (error) { showError('Could not remove the file: ' + error.message); }
}

/* ---------- Keep the screen awake ---------- */
async function keepAwake() {
  try { await navigator.wakeLock?.request('screen'); } catch { /* Auto-Lock setting covers this */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(); });
document.addEventListener('click', keepAwake, { once: true });

/* ---------- Silent preview in the demo loop button ---------- */
let previewList = [], previewIndex = 0, previewErrors = 0, previewStill = false;

function showPreview(index) {
  const preview = $('#loop video');
  if (!preview || !previewList.length) return;
  previewIndex = index % previewList.length;
  // One video simply repeats; several play one after another.
  preview.loop = previewList.length === 1 && !previewStill;
  // A still picture: a frame half a second in, which is seldom black.
  preview.src = urlFor(previewList[previewIndex]) + (previewStill ? '#t=0.5' : '');
  syncPreview();
}

// Plays only while Home is on screen and nothing covers it. This also saves battery.
// If the iPad refuses to play by itself (for example in Low Power Mode) the first frame stays.
function syncPreview() {
  const preview = $('#loop video');
  if (!preview) return;
  const visible = !previewStill && !$('#home').hidden && $('#player').hidden && $('#viewer').hidden && !document.hidden;
  if (visible) preview.play().catch(() => {}); else preview.pause();
}
document.addEventListener('visibilitychange', syncPreview);

/* ---------- Video player ---------- */
const video = $('#video');
let playlist = [], current = 0, errors = 0;
function play(list, index) {
  if (!list.length) return;
  playlist = list;
  current = index % list.length;
  // The bar shows when the player opens, not again at every next video.
  if ($('#player').hidden) showPlayerBar();
  $('#player').hidden = false;
  syncPreview();
  $('#playerTitle').textContent = title(list[current]);
  video.src = urlFor(list[current]);
  video.muted = attracting && !modes.attractSound;
  video.toggleAttribute('muted', video.muted);   // iPad lets muted videos start by themselves
  video.controls = !attracting;
  // If the iPad blocks automatic playback, the play control stays available.
  // In attract mode a video that may not start with sound starts without it.
  video.play().catch(() => {
    if (attracting && !video.muted) { video.muted = true; video.setAttribute('muted', ''); video.play().catch(() => {}); }
  });
  attractWatch = { time: -1, still: 0, tries: 0 };
}

// In attract mode nobody is there to press play, so a watchdog checks every few seconds that the video really plays.
// The iPad sometimes pauses or refuses a video by itself: after the screen was off, when another app used the sound,
// when a video is slow to load, or in Low Power Mode, which blocks videos that start by themselves.
let attractWatch = { time: -1, still: 0, tries: 0 };
function watchAttractVideo() {
  if (!attracting || attractPart !== 'videos' || $('#player').hidden || document.hidden) return;
  if (!video.paused && !video.ended && video.currentTime !== attractWatch.time) {
    attractWatch = { time: video.currentTime, still: 0, tries: 0 };   // playing fine
    return;
  }
  attractWatch.time = video.currentTime;
  attractWatch.still++;
  if (video.paused && !video.ended) {
    // Paused by the iPad: start again, without sound, which the iPad allows more often.
    attractWatch.tries++;
    video.muted = true; video.setAttribute('muted', '');
    video.play().catch(() => {});
  }
  const { slides } = attractContent();
  // Still stuck after about 20 seconds: show the presentations instead if there are any (they need no permission
  // to play), or else try the next video. When nothing can play, the attempts go on quietly every few seconds.
  if (attractWatch.still >= 4) {
    attractWatch = { time: -1, still: 0, tries: 0 };
    if (modes.attractShow !== 'videos' && slides.length) playAttractPart('slides');
    else if (playlist.length > 1) play(playlist, current + 1);
    else { video.load(); video.play().catch(() => {}); }
  }
}
setInterval(watchAttractVideo, 5000);
// Back from a locked or dimmed screen: continue at once instead of waiting for the watchdog.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && attracting && attractPart === 'videos' && !$('#player').hidden && video.paused) { video.muted = video.muted || !modes.attractSound; video.play().catch(() => {}); }
});
video.onended = () => {
  // In attract mode with both, the presentations follow after the last video.
  if (attracting && modes.attractShow === 'both' && current === playlist.length - 1 && attractContent().slides.length) {
    return playAttractPart('slides');
  }
  play(playlist, current + 1);
};
video.onplaying = () => { errors = 0; };
video.onerror = () => {
  if ($('#player').hidden) return;
  if (!attracting) showError(`This video cannot be played: ${playlist[current].name}`);
  if (++errors < playlist.length) play(playlist, current + 1); else closePlayer();
};
function closePlayer() {
  $('#player').hidden = true;
  video.pause();
  video.removeAttribute('src');
  video.load();
  syncPreview();
}
$('#loop').onclick = () => {
  if (!expoFiles('video').length) return showTab('videos');
  errors = 0;
  // Full screen starts with the video the button is showing.
  const videos = expoFiles('video');
  play(videos, videos.length === previewList.length ? previewIndex : 0);
};
$('#next').onclick = () => play(playlist, current + 1);

// The name, Next and Close fade out after 5 seconds; a tap on the video brings them back.
// While the video is paused they stay, so it is clear how to continue or close.
let barTimer;
function hideBarLater() {
  clearTimeout(barTimer);
  barTimer = setTimeout(() => { if (!video.paused) $('#player').classList.add('barHidden'); }, 5000);
}
function showPlayerBar() {
  $('#player').classList.remove('barHidden');
  hideBarLater();
}
$('#player').addEventListener('pointerdown', showPlayerBar);
// Paused by the visitor: the bar stays. (A video that simply ended is followed by the next one.)
video.addEventListener('pause', () => {
  if (video.ended) return;
  clearTimeout(barTimer);
  $('#player').classList.remove('barHidden');
});
video.addEventListener('play', () => { if (!$('#player').classList.contains('barHidden')) hideBarLater(); });
$('#closePlayer').onclick = closePlayer;

/* ---------- Presentations ---------- */
let pdfLibrary, loading, pdf, page = 1, drawing, request = 0;

async function loadPdfLibrary() {
  pdfLibrary ??= await import('./pdf.min.js');
  pdfLibrary.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.js', import.meta.url).href;
  return pdfLibrary;
}

/* ---------- Thumbnails of the Home shortcuts ---------- */
// The first page of each PDF is drawn once, saved as a small picture next to the file,
// and reused on every start. PowerPoint files cannot be drawn here, so they keep a placeholder.
const thumbs = new Map();
let thumbQueue = Promise.resolve();
const thumbId = fileId => 'thumb:' + fileId;

function thumbnail(file) {
  if (extension(file) !== 'pdf') return Promise.resolve(null);
  if (!thumbs.has(file.id)) {
    const job = (async () => {
      let saved = files.find(f => f.id === thumbId(file.id));
      if (!saved) {
        // One at a time, so a page with many shortcuts does not use too much memory.
        const blob = await (thumbQueue = thumbQueue.catch(() => {}).then(() => drawThumb(file)));
        saved = { id: thumbId(file.id), kind: 'thumb', of: file.id, blob };
        files.push(saved);
        // If it cannot be saved it is simply drawn again next time.
        await put('files', saved).catch(() => {});
      }
      return URL.createObjectURL(saved.blob);
    })();
    thumbs.set(file.id, job);
    job.catch(() => thumbs.delete(file.id));
  }
  return thumbs.get(file.id);
}

async function drawThumb(file) {
  const library = await loadPdfLibrary();
  const task = library.getDocument({ data: await file.blob.arrayBuffer(), wasmUrl: new URL('./', import.meta.url).href, isEvalSupported: false });
  try {
    const sheet = await (await task.promise).getPage(1);
    const view = sheet.getViewport({ scale: 640 / sheet.getViewport({ scale: 1 }).width });
    const canvas = el('canvas', { width: Math.floor(view.width), height: Math.floor(view.height) });
    await sheet.render({ canvas, viewport: view }).promise;
    return await new Promise((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('No preview')), 'image/jpeg', 0.82));
  } finally { task.destroy(); }
}

// Removes previews whose presentation is no longer on the iPad.
function pruneThumbs() {
  const ids = new Set(files.map(f => f.id));
  const orphans = files.filter(f => f.kind === 'thumb' && !ids.has(f.of)).map(f => f.id);
  if (!orphans.length) return;
  files = files.filter(f => !orphans.includes(f.id));
  change('files', [], orphans).catch(() => { /* tried again at the next start */ });
}

async function openSlides(file) {
  if (extension(file) !== 'pdf') return openElsewhere(file);
  const mine = ++request;
  $('#viewer').hidden = false;
  syncPreview();
  $('#viewerTitle').textContent = title(file);
  $('#page').textContent = 'Opening…';
  clearCanvas();
  try {
    await loadPdfLibrary();
    const data = await file.blob.arrayBuffer();
    if (mine !== request) return;
    // isEvalSupported: false — a PDF can never make the viewer run generated code.
    loading = pdfLibrary.getDocument({ data, wasmUrl: new URL('./', import.meta.url).href, isEvalSupported: false });
    const loaded = await loading.promise;
    if (mine !== request) return;
    pdf = loaded;
    page = 1;
    await draw();
  } catch (error) {
    if (mine !== request) return;
    closeViewer();
    showError(`Could not open ${file.name}: ${error.message}`);
  }
}

function clearCanvas() { $('#canvas').width = 0; $('#canvas').height = 0; }

async function draw() {
  if (!pdf) return;
  const doc = pdf, number = page;
  drawing?.cancel();
  const sheet = await doc.getPage(number);
  if (doc !== pdf || number !== page) return;
  const stage = $('#stage');
  const natural = sheet.getViewport({ scale: 1 });
  const fit = Math.min(stage.clientWidth / natural.width, stage.clientHeight / natural.height);
  const view = sheet.getViewport({ scale: fit * Math.min(devicePixelRatio, 2) });
  // Draw off screen first so the old slide stays until the new one is ready.
  const buffer = el('canvas', { width: Math.floor(view.width), height: Math.floor(view.height) });
  const task = sheet.render({ canvas: buffer, viewport: view });
  drawing = task;
  try { await task.promise; }
  catch (error) { if (error.name === 'RenderingCancelledException') return; throw error; }
  if (doc !== pdf || number !== page) return;
  const canvas = $('#canvas');
  canvas.width = buffer.width;
  canvas.height = buffer.height;
  canvas.style.width = natural.width * fit + 'px';
  canvas.style.height = natural.height * fit + 'px';
  canvas.getContext('2d').drawImage(buffer, 0, 0);
  canvas.dataset.page = number;
  $('#page').textContent = `${number} / ${doc.numPages}`;
}

function go(step) {
  if (!pdf) return;
  const next = Math.min(Math.max(page + step, 1), pdf.numPages);
  if (next === page) return;
  page = next;
  draw().catch(error => showError('Could not show this slide: ' + error.message));
}

function closeViewer() {
  request++;
  drawing?.cancel();
  loading?.destroy();
  loading = pdf = undefined;
  $('#viewer').hidden = true;
  syncPreview();
}

// PowerPoint files are handed to PowerPoint or Keynote through the share menu.
async function openElsewhere(file) {
  const copy = new File([file.blob], file.name, { type: file.blob.type || 'application/octet-stream' });
  try {
    if (navigator.canShare?.({ files: [copy] })) await navigator.share({ files: [copy] });
    else download(copy);
  } catch (error) {
    if (error.name !== 'AbortError') showError('Could not open this file. Convert it to PDF and import that.');
  }
}

$('#prev').onclick = () => go(-1);
$('#forward').onclick = () => go(1);
$('#closeViewer').onclick = closeViewer;
let startX = null;
// Stops the iPad from zooming on repeated taps or pinches, which hid the Close button.
$('#stage').addEventListener('touchend', e => e.preventDefault(), { passive: false });
for (const type of ['dblclick', 'gesturestart', 'gesturechange']) {
  $('#viewer').addEventListener(type, e => e.preventDefault(), { passive: false });
}
$('#stage').onpointerdown = e => { startX = e.clientX; };
$('#stage').onpointercancel = () => { startX = null; };
$('#stage').onpointerup = e => {
  if (startX === null) return;
  const moved = e.clientX - startX;
  startX = null;
  if (Math.abs(moved) > 50) go(moved < 0 ? 1 : -1);
  else go(e.clientX < innerWidth / 3 ? -1 : 1);
};
addEventListener('keydown', e => {
  if ($('#viewer').hidden) return;
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(1); }
  if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
  if (e.key === 'Escape') closeViewer();
});
addEventListener('resize', () => { if (pdf) draw().catch(() => {}); });

/* ---------- The page behind a full-screen layer does not scroll ---------- */
// Safari on iPad ignores "overflow: hidden" for finger scrolling, so the page is pinned in place
// while a video, a presentation, attract mode, the thank-you screen or a form covers it,
// and put back at the same spot when it closes. Inside a form, its own content still scrolls.
const COVERS = ['#player', '#viewer', '#thanks', '#attractCatcher'];
let pinnedAt = null;
function syncScrollLock() {
  // A full-screen layer hides the rest of the app completely: nothing is left behind a video.
  const fullScreen = COVERS.some(s => !$(s).hidden);
  if (fullScreen !== document.documentElement.classList.contains('fullScreen')) {
    document.documentElement.classList.toggle('fullScreen', fullScreen);
    const theme = document.querySelector('meta[name=theme-color]');
    if (fullScreen) { theme.dataset.normal = theme.content; theme.content = '#000000'; }
    else if (theme.dataset.normal) theme.content = theme.dataset.normal;
  }
  const covered = fullScreen || !!document.querySelector('dialog[open]');
  const body = document.body.style;
  if (covered && pinnedAt === null) {
    pinnedAt = scrollY;
    Object.assign(body, { position: 'fixed', top: `-${pinnedAt}px`, left: '0', right: '0' });
  } else if (!covered && pinnedAt !== null) {
    Object.assign(body, { position: '', top: '', left: '', right: '' });
    scrollTo(0, pinnedAt);
    pinnedAt = null;
  }
}
// Reacts to every layer or form that opens or closes, wherever in the code it happens.
const scrollWatcher = new MutationObserver(syncScrollLock);
COVERS.forEach(s => scrollWatcher.observe($(s), { attributes: true, attributeFilter: ['hidden'] }));
document.querySelectorAll('dialog').forEach(d => scrollWatcher.observe(d, { attributes: true, attributeFilter: ['open'] }));

/* ---------- Text boxes that grow with their text ---------- */
// Only visible boxes can be measured, so this also runs when a tab or a form is opened.
function fitTextarea(box) {
  if (!box.offsetParent) return;
  box.style.height = 'auto';
  box.style.height = box.scrollHeight + 2 + 'px';
}
const fitAll = (root = document) => root.querySelectorAll('textarea').forEach(fitTextarea);
document.addEventListener('input', e => { if (e.target.matches('textarea')) fitTextarea(e.target); });
let resizeTimer;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(fitAll, 150); });

/* ---------- Contacts ---------- */
const form = $('#form');
const field = name => form.elements.namedItem(name);
let editing = null, original = '';
// Which list is on screen: this expo, contacts without an expo, or all.
let view = 'expo';

const inView = () => view === 'all' ? contacts
  : contacts.filter(c => expoOf(c) === (view === 'none' ? '' : currentId));

function renderContacts() {
  const unassigned = contacts.filter(c => !expoOf(c));
  if (view === 'none' && !unassigned.length) view = 'expo';
  const chip = (id, label, count) => el('button', {
    textContent: `${label} (${count})`, ariaPressed: String(view === id),
    onclick: () => { view = id; renderContacts(); }
  });
  $('#viewBar').replaceChildren(
    chip('expo', 'This expo', contacts.filter(c => c.folder === currentId).length),
    ...(unassigned.length ? [chip('none', 'Unassigned', unassigned.length)] : []),
    chip('all', 'All expos', contacts.length));
  $('#claim').hidden = view !== 'none';
  $('#claim').textContent = `Move all ${unassigned.length} to ${currentExpo().name}`;
  $('#saveTarget').textContent = `New contacts are saved in: ${currentExpo().name}`;

  const query = $('#search').value.trim().toLowerCase();
  const listed = inView();
  const shown = listed
    .filter(c => `${c.name} ${c.company} ${c.email} ${c.phone} ${Object.values(c.extra ?? {}).join(' ')}`
      .toLowerCase().includes(query))
    .sort((a, b) => b.created - a.created);
  shownContacts = shown;
  $('#contactList').replaceChildren(...shown.map(c => el('div', { className: 'row' + (selected.has(c.id) ? ' selected' : '') },
    el('button', {
      className: 'grow contact' + (c.photo || selecting ? ' withPhoto' : ''), ariaPressed: selecting ? String(selected.has(c.id)) : null,
      // While selecting, a tap ticks the contact instead of opening it.
      onclick: () => selecting ? toggleSelected(c.id) : openForm(c)
    },
      ...(selecting ? [el('span', { className: 'selectBox', ariaHidden: 'true', textContent: selected.has(c.id) ? '✓' : '' })] : []),
      ...(c.photo ? [el('img', { className: 'listPhoto', src: photoUrl(c.photo), alt: '' })] : []),
      el('span', { className: 'contactText' },
        el('strong', { textContent: c.name }),
        el('small', { textContent: [c.company, c.email, c.phone].filter(Boolean).join(' · ') }),
        el('small', { textContent: [view === 'all' ? expoName(c.folder) || 'Unassigned' : '', c.priority, localDate(c.created),
          c.exported ? '✓ exported' : '● not exported', c.followedUp ? '✉ followed up' : ''].filter(Boolean).join(' · ') }))),
    el('button', { className: 'followRow' + (c.followedUp ? ' done' : ''), hidden: selecting, ariaLabel: `Follow up with ${c.name}`, onclick: () => openFollowUp(c) },
      el('span', { className: 'followIcon', textContent: c.followedUp ? '✓' : '✉' }),
      el('span', { className: 'followText', textContent: c.followedUp ? 'Again' : 'Follow up' })))));
  if (!shown.length) $('#contactList').append(el('p', { textContent: listed.length ? 'No matches. Try another name, company, email or phone.' : 'No contacts here yet. Tap New contact to add the first one.' }));
  $('#contactTitle').textContent = `Contacts (${listed.length})`;
  renderSelectionBar();

  const here = contacts.filter(c => c.folder === currentId);
  const pending = here.filter(c => !c.exported).length;
  $('#count').textContent = `${plural(here.length, 'contact')} in this expo, ${pending} not yet exported`;
  $('#count').className = pending ? 'warn' : 'muted';
  const others = contacts.filter(c => c.folder !== currentId && !c.exported).length;
  $('#otherCount').hidden = !others;
  $('#otherCount').textContent = `${plural(others, 'contact')} outside this expo ${isAre(others)} not yet exported`;
  $('#export').disabled = !listed.length;
  $('#export').title = listed.length ? '' : 'No contacts to export yet';
  $('#export').textContent = { expo: 'Export this expo (CSV)', none: 'Export unassigned (CSV)', all: 'Export all (CSV)' }[view];
  const exported = listed.filter(c => c.exported).length;
  $('#clearExported').hidden = !exported;
  $('#clearExported').textContent = `Delete ${plural(exported, 'exported contact')} from this device`;
  remindExport();
  if (!$('#stats').hidden) renderStats();
}

// Contacts from an earlier day that were never exported are the ones most at risk.
function remindExport() {
  const today = new Date().setHours(0, 0, 0, 0);
  const old = contacts.filter(c => !c.exported && c.created < today).length;
  $('#notice').hidden = !old;
  $('#notice').textContent = `${plural(old, 'contact')} from earlier days ${isAre(old)} not exported yet. Tap here to export.`;
}
$('#notice').onclick = () => { view = 'all'; renderContacts(); showTab('contacts'); };

$('#clearExported').onclick = async () => {
  const gone = inView().filter(c => c.exported);
  if (!await ask(`Delete ${plural(gone.length, 'exported contact')} from this device?\n\n` +
    'After this they exist only in the CSV files you saved. This cannot be undone.', { ok: 'Delete', danger: true })) return;
  try {
    await change('contacts', [], gone.map(c => c.id));
    contacts = contacts.filter(c => !gone.includes(c));
    renderContacts();
    toast(`Deleted ${plural(gone.length, 'contact')}`);
  } catch (error) { showError('Could not delete the contacts: ' + error.message); }
};
$('#search').oninput = renderContacts;

$('#claim').onclick = async () => {
  const expo = currentExpo();
  const moved = contacts.filter(c => !expoOf(c)).map(c => ({ ...c, folder: expo.id, exported: false }));
  if (!await ask(`Move ${moved.length} unassigned contacts to ${expo.name}?`, { ok: 'Move' })) return;
  try {
    await put('contacts', ...moved);
    contacts = contacts.map(c => moved.find(m => m.id === c.id) ?? c);
    view = 'expo';
    renderContacts();
  } catch (error) { showError('Could not move the contacts: ' + error.message); }
};

function values() {
  return {
    name: field('name').value.trim(), company: field('company').value.trim(),
    role: field('role').value.trim(), email: field('email').value.trim(),
    folder: field('folder').value,
    phone: field('phone').value.trim(), notes: field('notes').value.trim(),
    priority: field('priority').value, consent: field('consent').checked,
    interests: [...form.querySelectorAll('[name=interest]:checked')].map(i => i.value),
    extra: Object.fromEntries([...form.querySelectorAll('[data-extra]')]
      .map(input => [input.dataset.extra, input.value.trim()]).filter(([, value]) => value))
  };
}

let emailTouched = false;
const joinAnd = items => items.length > 1 ? items.slice(0, -1).join(', ') + ' and ' + items.at(-1) : items[0];
function checkForm() {
  const v = values();
  const emailOK = !v.email || /^\S+@\S+\.\S+$/.test(v.email);
  const missing = [!v.name && 'a name', !(v.email || v.phone) && 'an email or phone', !v.consent && 'consent']
    .filter(Boolean);
  const ready = emailOK && !missing.length;
  $('#save').disabled = $('#saveNext').disabled = !ready;
  $('#saveNext').hidden = !!editing;
  // The email message waits until the person has left the field, so it does not flash while typing.
  const badEmail = !emailOK && emailTouched;
  $('#emailError').hidden = !badEmail;
  field('email').setAttribute('aria-invalid', String(badEmail));
  $('#formHint').textContent = ready ? 'Ready to save.'
    : !emailOK ? 'Fix the email address to save.' : `Still needed: ${joinAnd(missing)}.`;
  $('#formHint').className = ready ? 'muted' : 'hint';
  $('#duplicate').hidden = !v.email ||
    !contacts.some(c => c.id !== editing?.id && expoOf(c) === v.folder && c.email.toLowerCase() === v.email.toLowerCase());
}

// Names that could change how JavaScript objects behave are never used as field names.
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
// "Country: Mexico, USA" becomes a field with choices; "Industry" a free text field.
function parseFields(text) {
  const fields = [];
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const [name, choices] = line.split(/:(.*)/s).map(part => part?.trim());
    if (!name || UNSAFE_KEYS.has(name) || fields.some(f => sameName(f.name, name))) continue;
    fields.push({ name, choices: choices ? choices.split(',').map(c => c.trim()).filter(Boolean) : null });
  }
  return fields;
}

// The extra fields belong to the chosen expo. Values of fields removed later are kept and shown too.
function fillExtraFields(expo, current) {
  const fields = parseFields(setting('customFields', expo));
  for (const name of Object.keys(current)) {
    if (!fields.some(f => f.name === name)) fields.push({ name, choices: null });
  }
  $('#extraFields').hidden = !fields.length;
  $('#extraFields').replaceChildren(el('legend', { textContent: 'More details' }), ...fields.map(f => {
    const value = current[f.name] ?? '';
    const input = f.choices
      ? el('select', {}, el('option', { value: '', textContent: '—' }),
        ...[...new Set([...f.choices, ...(value ? [value] : [])])].map(choice => el('option', { value: choice, textContent: choice })))
      : el('input', { autocomplete: 'off' });
    input.dataset.extra = f.name;
    input.value = value;
    return el('label', {}, f.name, input);
  }));
}

// The product list, extra fields and consent sentence belong to the chosen expo.
function fillExpoFields(selected, extra = {}) {
  const expo = findExpo(field('folder').value) ?? currentExpo();
  const settings = expo.settings;
  fillExtraFields(expo, extra);
  const options = [...new Set([
    ...settings.interests.split(',').map(s => s.trim()).filter(Boolean), ...selected])];
  $('#interests').replaceChildren(el('legend', { textContent: 'Interested in' }),
    ...options.map(option => el('label', { className: 'check' },
      el('input', { type: 'checkbox', name: 'interest', value: option, checked: selected.includes(option) }),
      option)));
  $('#consentText').textContent = editing?.consentText || settings.consent;
}

function openForm(contact = null, preset = {}) {
  editing = contact;
  emailTouched = !!contact;
  // An unfinished new contact comes back if the app was closed.
  // In kiosk mode an unfinished form is never shown to the next visitor.
  const draft = kioskActive() ? null : read('draft', null);
  const data = contact ?? draft ?? { priority: currentExpo().settings.priority, interests: [], ...preset };
  form.reset();
  for (const name of ['name', 'company', 'role', 'email', 'phone', 'notes', 'priority']) {
    field(name).value = data[name] ?? '';
  }
  field('consent').checked = !!data.consent;
  field('folder').replaceChildren(
    ...(contact && !expoOf(contact) ? [el('option', { value: '', textContent: 'Unassigned' })] : []),
    ...expos().map(e => el('option', { value: e.id, textContent: e.name })));
  field('folder').value = contact ? expoOf(contact) : findExpo(data.folder) ? data.folder : currentId;
  fillExpoFields(data.interests ?? [], data.extra ?? {});
  setFormPhoto(contact?.photo ?? null);
  photoChanged = false;
  showFollowInfo();
  $('#formTitle').textContent = contact ? 'Edit contact' : 'New contact';
  $('#delete').hidden = !contact;
  $('#followUp').hidden = !contact;
  $('#formError').hidden = true;
  original = JSON.stringify(values());
  checkForm();
  $('#formDialog').showModal();
  fitAll($('#formDialog'));
  if (!contact) field('name').focus();
}

field('email').addEventListener('blur', () => { emailTouched = true; checkForm(); });
form.oninput = () => {
  checkForm();
  if (!editing && !kioskActive()) write('draft', values());
};
form.onchange = e => {
  if (e.target.name !== 'folder') return;
  // A new contact must agree to the sentence of the newly chosen expo.
  if (!editing) field('consent').checked = false;
  fillExpoFields(values().interests, values().extra);
  form.oninput();
};

$('#idleKeep').onclick = () => { lastTouch = Date.now(); $('#idleDialog').close(); };
$('#idleDialog').addEventListener('cancel', () => { lastTouch = Date.now(); });
function closeForm() {
  setFormPhoto(null);
  if (!editing) {
    try { localStorage.removeItem('expobooth.draft'); } catch { /* nothing to clear */ }
  }
  $('#formDialog').close();
}
async function cancelForm() {
  const changed = JSON.stringify(values()) !== original || photoChanged || (!editing && read('draft', null));
  if (!changed || await ask('Discard what you typed?', { ok: 'Discard', cancel: 'Keep typing', danger: true })) closeForm();
}
$('#cancel').onclick = cancelForm;
$('#formDialog').addEventListener('cancel', e => { e.preventDefault(); cancelForm(); });

function formFailed(error) {
  $('#formError').textContent = 'NOT saved: ' + error.message;
  $('#formError').hidden = false;
}

form.onsubmit = async e => {
  e.preventDefault();
  const another = e.submitter?.value === 'next';
  checkForm();
  if ($('#save').disabled) return;
  $('#save').disabled = $('#saveNext').disabled = true;
  const record = {
    id: editing?.id ?? newId(), created: editing?.created ?? Date.now(),
    event: editing?.event ?? expoName(field('folder').value),
    staff: editing?.staff ?? (kioskActive() ? 'Visitor kiosk' : findExpo(field('folder').value).settings.staff),
    consentText: editing?.consentText || $('#consentText').textContent, ...values(),
    photo: formPhoto ?? undefined, followedUp: editing?.followedUp, exported: false
  };
  try {
    await put('contacts', record);
    contacts = [...contacts.filter(c => c.id !== record.id), record];
    closeForm();
    renderContacts();
    if (kioskActive()) return showThanks(record);
    if (another) openForm(null, { folder: record.folder });
    toast(`✓ Saved: ${record.name}`);
  } catch (error) { formFailed(error); checkForm(); }
};

$('#delete').onclick = async () => {
  if (!await ask(`Delete ${editing.name}?`, { ok: 'Delete', danger: true })) return;
  try {
    await remove('contacts', editing.id);
    contacts = contacts.filter(c => c.id !== editing.id);
    closeForm();
    renderContacts();
  } catch (error) { formFailed(error); }
};
$('#newHome').onclick = $('#newContact').onclick = () => openForm();

/* ---------- Card photo ---------- */
let formPhoto = null, photoChanged = false;
const photoUrls = new WeakMap();
function photoUrl(blob) {
  if (!photoUrls.has(blob)) photoUrls.set(blob, URL.createObjectURL(blob));
  return photoUrls.get(blob);
}
const safeName = text => String(text).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'contact';
const photoName = c => c.photo ? `card_${safeName(c.name)}_${c.id.slice(0, 6)}.jpg` : '';

function setFormPhoto(blob) {
  formPhoto = blob;
  $('#photoPreviewButton').hidden = !blob;
  if (blob) $('#photoPreview').src = photoUrl(blob); else $('#photoPreview').removeAttribute('src');
  $('#removePhoto').hidden = !blob;
  $('#photoLabel').textContent = blob ? 'Replace photo' : 'Add photo';
}

// Photos from the camera are large; a smaller copy is plenty to read a card and saves space.
async function shrinkPhoto(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = el('canvas', { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    return await new Promise((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('no picture')), 'image/jpeg', 0.85));
  } catch {
    if (file.type.startsWith('image/')) return file;
    throw new Error('This file is not a picture this device can show.');
  }
}

$('#photoInput').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  $('#photoLabel').textContent = 'Preparing…';
  try {
    setFormPhoto(await shrinkPhoto(file));
    photoChanged = true;
  } catch (error) {
    setFormPhoto(formPhoto);
    formFailed(error);
  }
};
$('#removePhoto').onclick = async () => {
  if (!await ask('Remove the photo from this contact?', { ok: 'Remove photo', danger: true })) return;
  setFormPhoto(null);
  photoChanged = true;
};
$('#photoPreviewButton').onclick = () => {
  $('#photoLarge').src = $('#photoPreview').src;
  $('#photoDialog').showModal();
};
$('#closePhoto').onclick = () => $('#photoDialog').close();

/* ---------- Follow-up ---------- */
function showFollowInfo() {
  const when = editing?.followedUp;
  $('#followInfo').hidden = !when;
  if (when) {
    $('#followInfo').replaceChildren(`✉ Followed up on ${localDate(when)}. `,
      el('button', { type: 'button', className: 'link', textContent: 'Clear', onclick: () => markFollowedUp(editing.id, null) }));
  }
}

// Saves the follow-up date on the stored contact. Unsaved changes in an open form are not touched.
async function markFollowedUp(id, when) {
  const stored = contacts.find(c => c.id === id);
  if (!stored) return;
  const updated = { ...stored, followedUp: when ?? undefined };
  try {
    await put('contacts', updated);
    contacts = contacts.map(c => c.id === id ? updated : c);
    if (editing?.id === id) { editing = { ...editing, followedUp: updated.followedUp }; showFollowInfo(); }
    renderContacts();
    if (when) toast(`✉ ${updated.name} marked as followed up`);
  } catch (error) { showError('Could not save the follow-up: ' + error.message); }
}

const fillIn = (template, contact) => {
  const expo = findExpo(contact.folder);
  const words = {
    name: contact.name, first: contact.name.split(/\s+/)[0], company: contact.company || '',
    expo: contact.event || expo?.name || '', staff: contact.staff || (expo && setting('staff', expo)) || ''
  };
  return String(template).replace(/\{(name|first|company|expo|staff)\}/g, (_, key) => words[key]);
};

// Opens from the contact list or from an open contact (then with what is typed in the form).
let followContact = null;
// Several contacts in a row: the same files for all, a message written for each one.
let followQueue = [], followIndex = 0, followChosen = null, followSent = 0;
const inBatch = () => followQueue.length > 0;

function openFollowUp(contact, batch = false) {
  if (!batch) { followQueue = []; followChosen = null; }
  followContact = contact;
  const expo = findExpo(contact.folder) ?? currentExpo();
  const followForm = $('#followForm');
  $('#followName').textContent = contact.name;
  $('#followTo').textContent = [contact.email, contact.phone].filter(Boolean).join(' · ');
  // In a batch the presentations of every chosen contact's expo can be sent.
  const expoList = batch ? [...new Set(followQueue.map(c => findExpo(c.folder) ?? currentExpo()))] : [expo];
  const slides = sortedFiles('slides').filter(f => expoList.some(e => e.content.includes(f.id)));
  const ticked = f => followChosen ? followChosen.has(f.id) : expoList.some(e => e.pins.includes(f.id));
  $('#followFiles').hidden = !slides.length;
  $('#followFiles').replaceChildren(el('legend', { textContent: batch ? 'Presentations to send to everyone' : 'Presentations to send' }),
    ...slides.map(f => el('label', { className: 'check' },
      el('input', { type: 'checkbox', value: f.id, checked: ticked(f) }), f.name)));
  if (batch && !followChosen) rememberChosen();
  // The message is written for this contact: name, company, expo and staff are filled in.
  followForm.elements.subject.value = fillIn(setting('followSubject', expo), contact);
  followForm.elements.message.value = fillIn(setting('followMessage', expo), contact);
  $('#mailFollow').disabled = !contact.email;
  $('#mailFollow').title = contact.email ? '' : 'This contact has no email address';
  $('#followProgress').hidden = !batch;
  $('#followProgress').textContent = batch ? `Contact ${followIndex + 1} of ${followQueue.length}` : '';
  $('#skipFollow').hidden = !batch;
  $('#cancelFollow').textContent = batch ? 'Stop' : 'Cancel';
  $('#followError').hidden = true;
  if (!$('#followDialog').open) $('#followDialog').showModal();
  fitAll($('#followDialog'));
  $('#followDialog').scrollTop = 0;
}
// The files chosen for the first contact stay chosen for the next ones.
function rememberChosen() {
  followChosen = new Set([...$('#followFiles').querySelectorAll('input:checked')].map(i => i.value));
}
$('#followFiles').addEventListener('change', () => { if (inBatch()) rememberChosen(); });

function startBatchFollowUp(list) {
  followQueue = list;
  followIndex = 0;
  followSent = 0;
  followChosen = null;
  openFollowUp(list[0], true);
}
// After a contact was sent to (or skipped), the next one comes; after the last, a summary.
function followNext() {
  if (inBatch() && followIndex < followQueue.length - 1) {
    followIndex++;
    return openFollowUp(followQueue[followIndex], true);
  }
  endFollow();
}
// stopped: the person tapped Stop. The contact on screen and the ones after it stay selected,
// so the follow-up can go on later where it was left; skipped contacts are taken out.
function endFollow(stopped = false) {
  $('#followDialog').close();
  if (!inBatch()) return;
  const left = stopped ? followQueue.slice(followIndex) : [];
  toast(`✉ Followed up ${followSent} of ${plural(followQueue.length, 'contact')}` +
    (left.length ? ` · ${left.length} still selected` : ''));
  followQueue = [];
  if (!left.length) return endSelection();
  selected.clear();
  left.forEach(c => selected.add(c.id));
  selecting = true;
  renderContacts();
}
async function followSentTo(contact) {
  await markFollowedUp(contact.id, Date.now());
  followSent++;
  followNext();
}

$('#followUp').onclick = () => openFollowUp({ ...editing, ...values() });
$('#cancelFollow').onclick = () => endFollow(true);
$('#skipFollow').onclick = followNext;
$('#followDialog').addEventListener('cancel', e => { e.preventDefault(); endFollow(true); });

/* Selecting several contacts */
let selecting = false, shownContacts = [];
const selected = new Set();
function toggleSelected(id) {
  if (selected.has(id)) selected.delete(id); else selected.add(id);
  renderContacts();
}
function endSelection() {
  selecting = false;
  selected.clear();
  renderContacts();
}
function renderSelectionBar() {
  // Only contacts that still exist count.
  for (const id of selected) if (!contacts.some(c => c.id === id)) selected.delete(id);
  $('#selectionBar').hidden = !selecting;
  $('#selectContacts').textContent = selecting ? 'Done' : 'Select';
  $('#selectionCount').textContent = `${selected.size} selected`;
  $('#followSelected').disabled = !selected.size;
}
$('#selectContacts').onclick = () => { if (selecting) endSelection(); else { selecting = true; renderContacts(); } };
$('#cancelSelect').onclick = endSelection;
$('#selectAll').onclick = () => { shownContacts.forEach(c => selected.add(c.id)); renderContacts(); };
$('#followSelected').onclick = () => {
  // In the order they are shown in the list.
  const list = shownContacts.filter(c => selected.has(c.id));
  const hidden = contacts.filter(c => selected.has(c.id) && !list.includes(c));
  const chosen = [...list, ...hidden];
  const done = chosen.filter(c => c.followedUp);
  if (!done.length) return startBatchFollowUp(chosen);
  // Some were followed up before: ask whether to skip them or send again.
  $('#alreadyText').textContent = done.length === chosen.length
    ? `All ${plural(chosen.length, 'selected contact')} were already followed up:`
    : `${done.length} of the ${chosen.length} selected contacts ${done.length === 1 ? 'was' : 'were'} already followed up:`;
  $('#alreadyList').replaceChildren(...done.map(c =>
    el('li', { textContent: `${c.name} (${localDate(c.followedUp)})` })));
  $('#alreadySkip').disabled = done.length === chosen.length;
  $('#alreadySkip').onclick = () => {
    $('#alreadyDialog').close();
    done.forEach(c => selected.delete(c.id));
    renderContacts();
    startBatchFollowUp(chosen.filter(c => !c.followedUp));
  };
  $('#alreadyAgain').onclick = () => { $('#alreadyDialog').close(); startBatchFollowUp(chosen); };
  $('#alreadyDialog').showModal();
};
$('#alreadyCancel').onclick = () => $('#alreadyDialog').close();

// Shares the message and the chosen presentations through the iPad share menu (Mail, WhatsApp…).
$('#followForm').onsubmit = async e => {
  e.preventDefault();
  const { subject, message } = $('#followForm').elements;
  const chosen = [...$('#followFiles').querySelectorAll('input:checked')].map(i => files.find(f => f.id === i.value));
  const attachments = chosen.map(f => new File([f.blob], f.name, { type: f.blob.type || 'application/octet-stream' }));
  const data = { title: subject.value, text: message.value, ...(attachments.length ? { files: attachments } : {}) };
  if (!navigator.share || (attachments.length && !navigator.canShare?.(data))) {
    $('#followError').textContent = 'This device cannot share files from here. Use "Email without files" instead.';
    $('#followError').hidden = false;
    return;
  }
  try {
    await navigator.share(data);
  } catch (error) {
    if (error.name !== 'AbortError') {
      $('#followError').textContent = 'Could not share: ' + error.message;
      $('#followError').hidden = false;
    }
    return;
  }
  followSentTo(followContact);
};

// Opens the mail app with the message ready. Attachments are not possible this way.
$('#mailFollow').onclick = () => {
  const { subject, message } = $('#followForm').elements;
  const email = followContact.email.trim();
  location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(message.value)}`;
  followSentTo(followContact);
};

/* ---------- QR codes on Home (set with the ⚙ of the QR section) ---------- */
const qrCache = new Map();   // text → svg markup, or the error for a text too long
function qrMarkup(text) {
  if (!qrCache.has(text)) {
    try { qrCache.set(text, { svg: qrSvg(text) }); } catch (error) { qrCache.set(text, { error: error.message }); }
  }
  return qrCache.get(text);
}
let qrShown = '';
function renderQr() {
  const codes = sectionOf('qr').codes.map(c => ({ type: c.type, size: c.size, text: c.type === 'label' ? c.text.trim().slice(0, 300) : c.text.trim(), caption: c.caption.trim() }))
    .filter(c => c.text && (c.type === 'label' || !qrMarkup(c.text).error));
  const key = JSON.stringify(codes);
  $('#qrBox').hidden = !codes.length;
  if (key === qrShown) return;
  qrShown = key;
  $('#qrBox').querySelectorAll(':scope > .qrItem').forEach(n => n.remove());
  const items = codes.map(c => {
    // A label: a card with a text of its own, as large as a QR code.
    // A label is as wide as a QR code, or as wide as two.
    if (c.type === 'label') return el('figure', { className: 'qrItem labelItem' + (c.size === 'double' ? ' double' : '') }, el('p', { className: 'labelText', textContent: c.text }));
    const code = el('div', { className: 'qrCode', role: 'img', ariaLabel: 'QR code: ' + c.text });
    code.innerHTML = qrMarkup(c.text).svg;   // markup made by qr.js from the text, not the text itself
    return el('figure', { className: 'qrItem' }, code, ...(c.caption ? [el('figcaption', { className: 'qrCaption', textContent: c.caption })] : []));
  });
  // styleSection runs right after this and puts the section's own text, picture and ⚙ button around the codes.
  $('#qrBox').prepend(...items);
}

/* ---------- Booth statistics ---------- */
let statsView = 'expo';
function renderStats() {
  const counted = statsView === 'all' ? contacts : contacts.filter(c => c.folder === currentId);
  $('#statsBar').replaceChildren(...[['expo', `This expo (${currentExpo().name})`], ['all', 'All expos']].map(([id, label]) =>
    el('button', { textContent: label, ariaPressed: String(statsView === id), onclick: () => { statsView = id; renderStats(); } })));
  if (!counted.length) {
    $('#statsBody').replaceChildren(el('p', { className: 'muted', textContent: 'No contacts yet. The statistics appear as soon as contacts are saved.' }));
    return;
  }
  const today = new Date().setHours(0, 0, 0, 0);
  const count = test => counted.filter(test).length;
  const percent = n => Math.round(n / counted.length * 100) + '%';
  const followed = count(c => c.followedUp);
  const tiles = [
    ['Contacts', counted.length],
    ['Today', count(c => c.created >= today)],
    ['High priority', count(c => c.priority === 'High')],
    ['With email', count(c => c.email)],
    ['Followed up', followed, percent(followed)],
    ['Not exported', count(c => !c.exported)]
  ];

  // Groups contacts by a value and counts them; keys keeps a fixed order where it matters.
  const tally = (valuesOf, keys = null) => {
    const map = new Map(keys ? keys.map(k => [k, 0]) : []);
    for (const c of counted) for (const value of valuesOf(c)) if (value) map.set(value, (map.get(value) ?? 0) + 1);
    const rows = [...map];
    return keys ? rows : rows.sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
  };
  const two = n => String(n).padStart(2, '0');
  const day = ms => { const d = new Date(ms); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const days = [...new Set(counted.map(c => day(c.created)))].sort();
  const hours = counted.map(c => new Date(c.created).getHours());
  const hourKeys = [];
  for (let h = Math.min(...hours); h <= Math.max(...hours); h++) hourKeys.push(`${two(h)}:00`);

  const choiceFields = new Map();
  for (const expo of statsView === 'all' ? expos() : [currentExpo()]) {
    for (const f of parseFields(setting('customFields', expo))) if (f.choices) choiceFields.set(f.name, f.choices);
  }

  const sections = [
    ['Contacts per day', tally(c => [day(c.created)], days)],
    ['Busiest hours', tally(c => [`${two(new Date(c.created).getHours())}:00`], hourKeys)],
    ['Interests', tally(c => c.interests ?? [])],
    ['Priority', tally(c => [c.priority], ['High', 'Normal', 'Low'])],
    ['Captured by', tally(c => [c.staff || 'Not set'])],
    ...[...choiceFields].map(([name, choices]) => [name, tally(c => [c.extra?.[name]], choices)])
  ];

  $('#statsBody').replaceChildren(
    el('div', { className: 'tiles' }, ...tiles.map(([label, value, note]) => el('div', { className: 'statTile' },
      el('span', { className: 'statValue', textContent: value }),
      el('span', { className: 'statLabel', textContent: label + (note ? ` (${note})` : '') })))),
    ...sections.filter(([, rows]) => rows.some(([, n]) => n)).map(([heading, rows]) => barChart(heading, rows)));
}

// A simple horizontal bar chart: each row shows its label, a bar and the number.
function barChart(heading, rows) {
  const max = Math.max(...rows.map(([, n]) => n), 1);
  return el('section', { className: 'chart' },
    el('h2', { textContent: heading }),
    el('div', { className: 'bars', role: 'list' }, ...rows.map(([label, n]) => el('div', {
      className: 'barRow', role: 'listitem', ariaLabel: `${label}: ${n}`
    },
      el('span', { className: 'barLabel', textContent: label }),
      el('span', { className: 'barTrack' }, el('span', { className: 'barFill', style: `width:${n ? Math.max(n / max * 100, 1.5) : 0}%` })),
      el('span', { className: 'barValue', textContent: n })))));
}

/* ---------- Export ---------- */
function download(file) {
  const link = el('a', { href: URL.createObjectURL(file), download: file.name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

$('#export').onclick = async () => {
  const batch = [...inView()];
  const label = view === 'expo' ? currentExpo().name.replace(/[^\p{L}\p{N}]+/gu, '-')
    : view === 'none' ? 'unassigned' : 'all';
  const stamp = localDate(Date.now()).replace(' ', '_').replace(':', '');
  const file = new File([toCSV(batch, expoName, photoName)], `contacts_${label}_${stamp}.csv`, { type: 'text/csv' });
  // Card photos travel with the CSV; the "Card photo" column names the file of each contact.
  const photos = batch.filter(c => c.photo).map(c => new File([c.photo], photoName(c), { type: c.photo.type || 'image/jpeg' }));
  const all = [file, ...photos];
  try {
    if (navigator.canShare?.({ files: all })) await navigator.share({ files: all });
    else all.forEach(download);
  } catch (error) {
    if (error.name !== 'AbortError') showError('Export failed: ' + error.message);
    return;
  }
  // The browser cannot tell whether the file was really kept, so ask.
  const what = photos.length ? `the CSV file and the ${plural(photos.length, 'card photo')}` : 'the CSV file';
  if (!await ask(`Did you save ${what}?\n\nYes marks these contacts as exported.`, { ok: 'Yes, I saved it', cancel: 'Not yet' })) return;
  // Skip any contact changed while the question was open.
  const done = batch.filter(c => contacts.includes(c)).map(c => ({ ...c, exported: true }));
  try {
    await put('contacts', ...done);
    contacts = contacts.map(c => done.find(d => d.id === c.id) ?? c);
    renderContacts();
  } catch (error) { showError('Could not mark as exported: ' + error.message); }
};

/* ---------- Import ---------- */
// Adds contacts from a CSV file. Contacts already on this iPad are never changed.
async function importContacts(file) {
  const bytes = await file.arrayBuffer();
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { text = new TextDecoder('windows-1252').decode(bytes); } // older Excel files
  const rows = fromCSV(text);

  const key = c => [c.created && localDate(c.created), c.name, c.email, c.phone].join('|').toLowerCase();
  const ids = new Set(contacts.map(c => c.id));
  const keys = new Set(contacts.map(key));
  const added = [], newExpos = [];
  // Use the expo named in the file; without an expo column, use the selected one.
  const expoFor = name => {
    if (name === null) return currentId;
    if (!name) return '';
    let expo = [...expos(), ...newExpos].find(e => sameName(e.name, name));
    if (!expo) newExpos.push(expo = makeExpo(name, currentExpo().settings));
    return expo.id;
  };
  let repeated = 0, unnamed = 0, undated = 0;
  for (const row of rows) {
    if (!row.name) { unnamed++; continue; }
    if ((row.id && ids.has(row.id)) || keys.has(key(row))) { repeated++; continue; }
    const { expoName: name, ...data } = row;
    const record = { ...data, folder: expoFor(name), id: row.id || newId(), exported: true };
    ids.add(record.id);
    keys.add(key(record));
    if (record.created === null) { record.created = Date.now(); undated++; }
    added.push(record);
  }

  const notes = [
    newExpos.length && `New expos: ${newExpos.map(e => e.name).join(', ')}`,
    repeated && `${repeated} already on this device or repeated (skipped)`,
    unnamed && `${unnamed} without a name (skipped)`,
    undated && `${undated} with an unreadable date (today's date will be used)`
  ].filter(Boolean).join('\n');
  if (!added.length) { await tell(`No new contacts to import.\n${notes}`); return; }
  if (!await ask(`Import ${plural(added.length, 'new contact')}?\n${notes}`, { ok: 'Import' })) return;
  if (newExpos.length) {
    await put('files', ...newExpos);
    files = [...files, ...newExpos];
  }
  // One transaction: either all are saved or none.
  await put('contacts', ...added);
  contacts = [...contacts, ...added];
  renderAll();
  tell(`Imported ${plural(added.length, 'contact')}.`);
}
$('#importCsv').onchange = async e => {
  const input = e.target;
  const file = input.files[0];
  if (!file) return;
  input.disabled = true;
  try { await importContacts(file); }
  catch (error) { showError('Import failed, no contacts were added. ' + error.message); renderContacts(); }
  input.value = '';
  input.disabled = false;
};

/* ---------- Header, background and footer pictures ---------- */
const pictureBoxes = [...document.querySelectorAll('[data-picture]')];

function showFade(box, fade) {
  const slot = box.dataset.picture;
  for (const image of [$(`#${slot}Image`), box.querySelector('img')]) image.style.opacity = 1 - fade / 100;
  box.querySelector('output').textContent = fade + '%';
}

function renderPictures() {
  for (const box of pictureBoxes) {
    const slot = box.dataset.picture;
    const file = files.find(f => f.id === currentExpo().pictures[slot]);
    for (const image of [$(`#${slot}Image`), box.querySelector('img')]) {
      if (file) image.src = urlFor(file); else image.removeAttribute('src');
      image.hidden = !file;
    }
    box.querySelector('.remove').hidden = !file;
    box.querySelector('[type=range]').value = currentExpo().settings[slot + 'Fade'];
    showFade(box, currentExpo().settings[slot + 'Fade']);
    if (slot === 'background') $('#backdrop').classList.toggle('has-picture', !!file);
  }
  applyHomeOrder();
  if (currentTab === 'sectionEdit') renderSectionEditor();
}

// Replaces or removes a picture; the old one is deleted only if no expo uses it.
function setPicture(expoId, slot, record) {
  return updateExpo(expoId, e => {
    const old = e.pictures[slot];
    if (record) e.pictures[slot] = record.id; else delete e.pictures[slot];
    const keep = !old || usedElsewhere(old, e.id) || Object.values(e.pictures).includes(old) || e.content.includes(old);
    return { puts: record ? [record] : [], deletes: keep ? [] : [old] };
  });
}

async function choosePicture(slot, input, done = renderPictures) {
  const source = input.files[0];
  if (!source) return;
  const expoId = currentId;
  const test = URL.createObjectURL(source);
  try {
    // Check that it really is a picture before replacing the current one.
    await Object.assign(new Image(), { src: test }).decode();
    await setPicture(expoId, slot, { id: newId(), kind: 'picture', name: source.name, blob: source });
    done();
  } catch (error) {
    showError(error.name === 'EncodingError' ? 'This file is not a picture this device can show.'
      : 'Could not save the picture: ' + error.message);
  } finally {
    URL.revokeObjectURL(test);
    input.value = '';
  }
}

async function removePicture(slot, done = renderPictures, name = `${slot} picture`) {
  if (!await ask(`Remove the ${name} from this expo?`, { ok: 'Remove', danger: true })) return;
  try {
    await setPicture(currentId, slot);
    done();
  } catch (error) { showError('Could not remove the picture: ' + error.message); }
}

function saveSetting(key, value) {
  updateExpo(currentId, e => { e.settings[key] = value; })
    .catch(error => showError('This setting could not be saved: ' + error.message));
}

for (const box of pictureBoxes) {
  const slot = box.dataset.picture;
  box.querySelector('[type=file]').onchange = e => choosePicture(slot, e.target);
  box.querySelector('.remove').onclick = () => removePicture(slot);
  box.querySelector('[type=range]').oninput = e => {
    showFade(box, Number(e.target.value));
    saveSetting(slot + 'Fade', Number(e.target.value));
    if (currentTab === 'sectionEdit') showSectionPreview();
  };
}

/* ---------- Home sizes ---------- */
const SIZE_PARTS = [
  { key: 'titleSize', attribute: 'title', label: 'Title name' },
  { key: 'buttonSize', attribute: 'buttons', label: 'New contact and demo loop buttons' },
  { key: 'slideSize', attribute: 'slides', label: 'Presentation shortcuts' },
  { key: 'qrSize', attribute: 'qr', label: 'QR code' }
];
const SIZES = ['small', 'medium', 'large'];

function applySizes(settings) {
  for (const part of SIZE_PARTS) {
    // The big buttons are sized by their text size now (see sectionOf).
    // Only the title still uses Small / Medium / Large (until its size in pixels is set); the other parts use their text size.
    $('#home').dataset[part.attribute] = part.attribute === 'title' && SIZES.includes(settings[part.key]) ? settings[part.key] : 'medium';
  }
}

let sizeChanges = {};   // sizes chosen but not yet saved
function renderSizes() {
  sizeChanges = {};
  applySizes(currentExpo().settings);
}

/* ---------- Order of the Home page ---------- */
const HOME_PARTS = [
  { id: 'header', label: 'Header' },
  { id: 'title', label: 'Title name' },
  { id: 'buttons', label: 'Big buttons (New contact, Demo loop)' },
  { id: 'slides', label: 'Presentation shortcuts' },
  { id: 'qr', label: 'QR codes and labels' },
  { id: 'footer', label: 'Footer' }
];
// A saved order with missing or unknown parts is completed, so every part is always shown once.
function homeOrder(settings) {
  const saved = Array.isArray(settings.homeOrder) ? settings.homeOrder : [];
  const order = saved.filter((id, i) => HOME_PARTS.some(p => p.id === id) && saved.indexOf(id) === i);
  // A part missing from an older saved order goes where it is by default: right after the part
  // that comes before it in the original order (the header picture first, the footer picture last).
  HOME_PARTS.forEach((p, i) => {
    if (order.includes(p.id)) return;
    const before = HOME_PARTS.slice(0, i).reverse().find(q => order.includes(q.id));
    const anyAfter = HOME_PARTS.slice(i + 1).some(q => order.includes(q.id));
    if (!anyAfter) order.push(p.id);                 // last by default (the footer picture): at the end
    else if (!before) order.unshift(p.id);           // first by default (the header picture): at the top
    else order.splice(order.indexOf(before.id) + 1, 0, p.id);
  });
  return order;
}

// Moves the parts of Home into the chosen order. With a background picture, the title name and the
// big buttons stay together inside the picture (in their chosen order), where the picture belongs.
// Order changes not yet saved, so every redraw shows them at once.
let orderChanges = { expo: null, value: {} };
const homeSettings = () => ({ ...currentExpo().settings, ...(orderChanges.expo === currentId ? orderChanges.value : {}) });
function applyHomeOrder(settings = homeSettings()) {
  const home = $('#home'), backdrop = $('#backdrop'), end = $('#statusBlock');
  const parts = { header: $('#headerBlock'), title: $('#titleBlock'), buttons: $('#heroBlock'), slides: $('#slidesBlock'),
    qr: $('#qrBox'), footer: $('#homeFooter') };
  const together = backdrop.classList.contains('has-picture');
  const order = homeOrder(settings);
  let pictureOnPage = false;
  for (const id of order) {
    // The footer picture as the last part stays below the contact count, as it always was.
    if (id === 'footer' && id === order.at(-1)) { home.append(parts.footer); continue; }
    if (together && (id === 'title' || id === 'buttons')) {
      // The picture box takes the place of whichever of the two comes first.
      if (!pictureOnPage) { home.insertBefore(backdrop, end); pictureOnPage = true; }
      backdrop.append(parts[id]);
    } else {
      home.insertBefore(parts[id], end);
    }
  }
  // The contact count and the offline status come last, below all the parts (the footer too).
  home.append(end);
  // Without a picture the empty picture box takes no room.
  backdrop.hidden = !together;
  $('#heroBlock').classList.toggle('loopFirst', !!settings.loopFirst);
  // A header picture moved below another part gets some space around it.
  parts.header.classList.toggle('moved', order[0] !== 'header');
  $('#homeOrderNote').hidden = !together;
  applySections(settings);
}

function renderHomeOrder(settings = homeSettings()) {
  const order = homeOrder(settings);
  $('#homeOrderList').replaceChildren(...order.map((id, i) => el('li', { className: sectionOf(id, settings).hide ? 'hiddenPart' : '' },
    el('span', { textContent: HOME_PARTS.find(p => p.id === id).label + (sectionOf(id, settings).hide ? ' (hidden)' : '') }),
    eyeButton(id, sectionOf(id, settings).hide),
    gearButton(id, 'gearRow'),
    el('button', { type: 'button', textContent: '↑', ariaLabel: 'Move up', disabled: i === 0, onclick: () => moveHomePart(i, -1) }),
    el('button', { type: 'button', textContent: '↓', ariaLabel: 'Move down', disabled: i === order.length - 1, onclick: () => moveHomePart(i, 1) }))));
  $('#loopFirst').checked = !!settings.loopFirst;
  $('#loopStill').checked = !!settings.loopStill;
  const gap = sectionGapOf(settings);
  $('#sectionGap').value = gap ?? usualGap();
  $('#sectionGapOut').textContent = gap === null ? 'Default' : gap + ' px';
  $('#resetSectionGap').disabled = gap === null;
  applyHomeOrder(settings);
}
const sectionGapOf = settings => {
  const gap = Number(settings.sectionGap);
  return settings.sectionGap === null || settings.sectionGap === undefined || !Number.isFinite(gap) ? null : Math.min(120, Math.max(0, gap));
};
// Starting point of the slider while the space is Default: the space now between the title and the buttons.
const usualGap = () => {
  const a = $('#titleBlock').getBoundingClientRect(), b = $('#heroBlock').getBoundingClientRect();
  return a.height && b.height ? Math.max(0, Math.min(120, Math.round((b.top - a.bottom) / 4) * 4)) : 16;
};
$('#sectionGap').oninput = e => setHomeOrder({ sectionGap: Number(e.target.value) });
$('#resetSectionGap').onclick = () => setHomeOrder({ sectionGap: null });
function setHomeOrder(changes) {
  orderChanges = { expo: currentId, value: { ...(orderChanges.expo === currentId ? orderChanges.value : {}), ...changes } };
  const settings = homeSettings();
  renderHomeOrder(settings);
  for (const [key, value] of Object.entries(changes)) saveSetting(key, value);
}
function moveHomePart(index, step) {
  const order = homeOrder(homeSettings());
  [order[index], order[index + step]] = [order[index + step], order[index]];
  setHomeOrder({ homeOrder: order });
}
$('#loopFirst').onchange = e => setHomeOrder({ loopFirst: e.target.checked });
$('#loopStill').onchange = e => { setHomeOrder({ loopStill: e.target.checked }); renderFiles(); if (editingPart === 'buttons') renderSectionEditor(); };
$('#resetHomeOrder').onclick = () => setHomeOrder({ homeOrder: [...DEFAULTS.homeOrder] });

/* ---------- How each section of Home looks (⚙ button on each part) ---------- */
const SECTION_NODES = { header: '#headerBlock', title: '#titleBlock', buttons: '#heroBlock', slides: '#slidesBlock',
  qr: '#qrBox', footer: '#homeFooter' };
// The Size slider of Size and place makes the content of the section larger or smaller, not the section itself.
const SCALE_NAMES = { buttons: 'Size of the buttons', qr: 'Size of the QR codes and labels' };
const SCALE_HELP = { buttons: 'Makes the New contact and demo loop buttons larger or smaller, with their text and icon.',
  qr: 'Makes the QR codes, their captions and the labels larger or smaller.' };
const SECTION_NAMES = { header: 'Header', title: 'Title name', buttons: 'Big buttons', slides: 'Presentation shortcuts',
  qr: 'QR codes and labels', footer: 'Footer' };
// null means "default": the section keeps the look it has without changes.
const SECTION_DEFAULTS = {
  width: 100, height: 0, textScale: 100,
  text: '', textPos: 'below', textSize: 32, textColorOn: false, textColor: '#ffffff', textBold: true, textShadow: false,
  fade: 0, fit: 'cover', bgPos: 'center', picY: null, picX: null, picSize: '', colorOn: false, color: '#e0e7ff', colorFade: 0,
  align: '', shadow: '', fgOn: false, fg: '#111827', pad: null, gap: 0, gapBelow: 0, radius: null, picRadius: null, border: 0, borderColor: '#1d4ed8',
  titlePx: null, titlePos: '', showNames: true, showHeading: true, headingPx: null, thumbPx: null, namePx: null, newText: '', newAnim: '', picFull: true,
  hide: false
};
const QR_MAX = 8;
const TEXT_POSITIONS = ['above', 'below', 'tl', 'tc', 'tr', 'ml', 'c', 'mr', 'bl', 'bc', 'br'];
const HEX = /^#[0-9a-f]{6}$/i;
const sectionSlot = part => 'section-' + part;
let pendingSections = null;        // changes not yet written, so Home and the preview show them at once
let editingPart = 'title', sectionReturn = 'home';

function sectionsOf(settings) {
  if (pendingSections && pendingSections.expo === currentId) return pendingSections.value;
  return settings.sections && typeof settings.sections === 'object' ? settings.sections : {};
}
// Saved values are checked, so a damaged or edited backup can never put anything odd in the page.
function sectionOf(part, settings = currentExpo().settings) {
  const saved = sectionsOf(settings)[part] || {}, s = { ...SECTION_DEFAULTS };
  const num = (key, min, max) => { const v = Number(saved[key]); if (saved[key] !== null && saved[key] !== undefined && Number.isFinite(v)) s[key] = Math.min(max, Math.max(min, v)); };
  // Before version 1.19.4 the big buttons had Small, Medium and Large; now their text size makes them larger or smaller.
  if (part === 'buttons' && saved.textScale === undefined) s.textScale = { small: 70, large: 135 }[settings.buttonSize] ?? 100;
  // Version 1.20 did the same for the presentation shortcuts and the QR codes.
  if (part === 'slides' && saved.textScale === undefined) s.textScale = { small: 70, large: 145 }[settings.slideSize] ?? 100;
  // Since version 1.20.3 the presentation shortcuts have a size in pixels for the title and for each presentation.
  const oldScale = Number.isFinite(Number(saved.textScale)) ? Number(saved.textScale) : s.textScale;
  if (part === 'slides' && saved.thumbPx === undefined && oldScale !== 100) {
    s.thumbPx = Math.round(260 * oldScale / 1000) * 10;
    s.headingPx = Math.round(27 * oldScale / 200) * 2;
  }
  if (part === 'qr' && saved.textScale === undefined) s.textScale = { small: 65, large: 140 }[settings.qrSize] ?? 100;
  num('width', 30, 100); num('height', 0, 700); num('textScale', 50, 200); num('textSize', 12, 120); num('fade', 0, 90);
  num('colorFade', 0, 90); num('pad', 0, 80); num('gap', 0, 120); num('gapBelow', 0, 120); num('radius', 0, 48); num('titlePx', 12, 200); num('headingPx', 12, 120); num('thumbPx', 120, 700); num('namePx', 10, 80); num('picRadius', 0, 120); num('picY', 0, 100); num('picX', 0, 100); num('border', 0, 10);
  for (const key of ['textColorOn', 'textBold', 'textShadow', 'colorOn', 'fgOn', 'hide', 'showNames', 'showHeading', 'picFull']) if (typeof saved[key] === 'boolean') s[key] = saved[key];
  for (const key of ['textColor', 'color', 'fg', 'borderColor']) if (HEX.test(saved[key] || '')) s[key] = saved[key];
  if (typeof saved.text === 'string') s.text = saved.text.slice(0, 300);
  if (typeof saved.newText === 'string') s.newText = saved.newText.slice(0, 40);
  if (part === 'qr') {
    // Before version 1.18 the one QR code was set in Settings › Home page.
    const list = Array.isArray(saved.codes) ? saved.codes
      : (settings.qrText || '').trim() ? [{ text: settings.qrText, caption: settings.qrCaption ?? '' }] : [];
    s.codes = list.filter(c => c && typeof c === 'object').slice(0, QR_MAX)
      .map(c => ({ type: c.type === 'label' ? 'label' : 'qr', size: c.size === 'double' ? 'double' : 'single', text: String(c.text ?? '').slice(0, 1000), caption: String(c.caption ?? '').slice(0, 80) }));
  }
  if (TEXT_POSITIONS.includes(saved.textPos)) s.textPos = saved.textPos;
  if (['cover', 'contain'].includes(saved.fit)) s.fit = saved.fit;
  if (['center', 'top', 'bottom', 'left', 'right'].includes(saved.bgPos)) s.bgPos = saved.bgPos;
  if (['', 'keep'].includes(saved.picSize)) s.picSize = saved.picSize;
  if (['', 'left', 'center', 'right'].includes(saved.align)) s.align = saved.align;
  if (['', 'soft', 'strong'].includes(saved.shadow)) s.shadow = saved.shadow;
  if (['', 'breathe', 'pulse'].includes(saved.newAnim)) s.newAnim = saved.newAnim;
  if (['', ...TEXT_POSITIONS.slice(2)].includes(saved.titlePos)) s.titlePos = saved.titlePos;
  return s;
}
const sectionPicture = (part, expo = currentExpo()) => files.find(f => f.id === expo.pictures[sectionSlot(part)]);
const pictureRatios = new Map();   // file id → width / height of the picture
// Height of a section: its own height, or else the height of its picture at the section's width,
// plus the space above and below. The picture fills only the part between those spaces.
function sizeSection(node) {
  const d = node.dataset, gap = Number(d.secGap) || 0, below = Number(d.secBelow) || 0, border = Number(d.secBorder) || 0;
  const image = node.querySelector(':scope > .secBg');
  let core = Number(d.secHeight) || 0;
  if (!core && image && d.secRatio) {
    const [w, h] = d.secRatio.split('/').map(Number);
    // "Keep its size": the picture keeps the height it has with the full width, so a narrower section shows only
    // a part of it (chosen with the bar in the preview) instead of a smaller picture.
    const width = d.secKeep === 'keep' ? fullHomeWidth(node) : node.clientWidth;
    core = width * h / w;
  }
  if (d.secFull === 'true') {
    // The picture covers the whole section, the space above and below included. The section is as tall as
    // the picture (or its own height) plus those spaces, or taller when its content needs it.
    if (image) Object.assign(image.style, { top: '0', bottom: 'auto', height: '100%' });
    node.style.minHeight = core ? Math.round(core + gap + below + 2 * border) + 'px' : '';
  } else {
    if (image) Object.assign(image.style, core ? { top: gap + 'px', height: core + 'px', bottom: 'auto' }
      : { top: gap + 'px', bottom: 'auto', height: `calc(100% - ${gap + below}px)` });
    node.style.minHeight = core ? Math.round(core + gap + below + 2 * border) + 'px' : '';
  }
  if (image) keepPictureSize(node, image);
}
// The full width of Home (or of the preview), for a picture that keeps its size. Sections such as the QR codes
// are only as wide as their content, so their own width does not tell it.
function fullHomeWidth(node) {
  const area = node.closest('.homeArea') || node.parentElement;
  if (!area) return node.clientWidth * 100 / (Number(node.dataset.secWidth) || 100);   // a copy no longer on the page
  const cs = getComputedStyle(area);
  return Math.max(node.clientWidth, area.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
}
// "Keep its size": the picture keeps the size it has with the full width of Home, whatever the width and height
// of the section, and the section shows the part chosen with the two bars in the preview (secPx, secPy: 0–100).
function keepPictureSize(node, image) {
  const d = node.dataset;
  Object.assign(image.style, { left: '', width: '', right: '' });
  if (d.secKeep !== 'keep' || !d.secRatio) return;
  const [w, h] = d.secRatio.split('/').map(Number);
  const picW = fullHomeWidth(node), picH = picW * h / w;
  const full = d.secFull === 'true', top = full ? 0 : Number(d.secGap) || 0;
  const areaH = full ? node.clientHeight : (Number(d.secHeight) || parseFloat(image.style.height) || node.clientHeight - top - (Number(d.secBelow) || 0));
  const x = Number(d.secPx ?? 50), y = Number(d.secPy ?? 50);
  Object.assign(image.style, { width: picW + 'px', height: picH + 'px', right: 'auto', objectFit: 'fill', objectPosition: '50% 50%',
    left: (node.clientWidth - picW) * x / 100 + 'px', top: top + (areaH - picH) * y / 100 + 'px' });
}
const sectionSizer = new ResizeObserver(entries => { for (const entry of entries) sizeSection(entry.target); });
const withAlpha = (hex, fade) => hex + Math.round((1 - fade / 100) * 255).toString(16).padStart(2, '0');

const GEAR_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
// Shows or hides a part of Home, from its row in Settings › Home page.
const EYE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.4"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M3 3l18 18"/></svg>';
function eyeButton(part, hidden) {
  const name = SECTION_NAMES[part].toLowerCase();
  const button = el('button', { type: 'button', className: 'eyeRow' + (hidden ? ' off' : ''),
    title: hidden ? 'Hidden on Home: tap to show it' : 'Shown on Home: tap to hide it',
    ariaLabel: hidden ? `Show the ${name} section on Home` : `Hide the ${name} section on Home`, ariaPressed: String(hidden) });
  button.innerHTML = hidden ? EYE_OFF_SVG : EYE_SVG;   // fixed markup written here, never user text
  button.onclick = async () => {
    if (!hidden && part === 'buttons'
      && !await ask('Hide the New contact and demo loop buttons? Visitors then cannot add their details from Home.', { ok: 'Hide them' })) return;
    changeSection({ hide: !hidden }, part);
  };
  return button;
}
function gearButton(part, className = 'secGear') {
  const button = el('button', { type: 'button', className, title: 'Change how this section looks',
    ariaLabel: `Change how the ${SECTION_NAMES[part].toLowerCase()} section looks` });
  button.innerHTML = GEAR_SVG;   // fixed markup written here, never user text
  button.onclick = e => { e.stopPropagation(); e.preventDefault(); openSectionEditor(part); };
  return button;
}

// Puts the look of one section on its part of Home.
function styleSection(part, node, s, picture) {
  node.classList.add('homeSection');
  node.querySelectorAll(':scope > .secBg, :scope > .secText, :scope > .secGear').forEach(n => n.remove());
  const st = node.style;
  for (const prop of ['maxWidth', 'marginLeft', 'marginRight', 'minHeight', 'textAlign', 'color', 'padding',
    'borderRadius', 'border', 'boxShadow', 'backgroundColor', 'justifyContent', 'display', 'flexDirection', 'alignItems']) st[prop] = '';
  for (const key of ['secGap', 'secBelow', 'secHeight', 'secBorder', 'secRatio', 'secFull', 'secKeep', 'secWidth', 'secPx', 'secPy']) delete node.dataset[key];
  for (const prop of ['--ts', '--banner-h', '--banner-r', '--slide-min', '--slide-font']) st.removeProperty(prop);
  // The rounding of the picture also rounds the header or footer picture itself.
  if (s.picRadius !== null) st.setProperty('--banner-r', s.picRadius + 'px');
  node.classList.remove('secBox');
  if (s.width < 100) { st.maxWidth = s.width + '%'; st.marginLeft = st.marginRight = 'auto'; }
  if (s.height > 0) st.setProperty('--banner-h', s.height + 'px');
  if (s.textScale !== 100 && part !== 'slides') st.setProperty('--ts', s.textScale / 100);
  // Position on the page: where the section sits, with its content and text on the same side.
  if (s.align) {
    st.textAlign = s.align;
    st.marginLeft = s.align === 'left' ? '0' : 'auto';
    st.marginRight = s.align === 'right' ? '0' : 'auto';
    st.justifyContent = { left: 'flex-start', center: 'center', right: 'flex-end' }[s.align];
  }
  if (s.fgOn) st.color = s.fg;
  if (s.pad !== null) st.padding = s.pad + 'px';
  if (s.radius !== null) st.borderRadius = s.radius + 'px';
  if (part === 'title') styleTitle(node, s);
  // The text of the New contact button; the icon stays.
  if (part === 'buttons') {
    $('#newHomeText').textContent = s.newText.trim() || 'New contact';
    // An animation that draws visitors to the New contact button.
    $('#newHome').classList.remove('anim-breathe', 'anim-pulse');
    if (s.newAnim) $('#newHome').classList.add('anim-' + s.newAnim);
  }
  if (part === 'slides') {
    node.classList.toggle('noNames', !s.showNames);
    const heading = node.querySelector('h2');
    heading.style.display = s.showHeading ? '' : 'none';
    heading.style.fontSize = s.headingPx === null ? '' : s.headingPx + 'px';
    // Each presentation: its smallest width, and its name in proportion.
    node.classList.toggle('fixedThumbs', s.thumbPx !== null);
    if (s.thumbPx !== null) {
      st.setProperty('--slide-min', s.thumbPx + 'px');
      st.setProperty('--slide-font', (18 * s.thumbPx / 260).toFixed(1) + 'px');
    }
    // A size of their own for the names wins over the size that follows the presentations.
    if (s.namePx !== null) st.setProperty('--slide-font', s.namePx + 'px');
  }
  if (s.border > 0) st.border = `${s.border}px solid ${s.borderColor}`;
  if (s.shadow) st.boxShadow = s.shadow === 'soft' ? '0 4px 16px rgba(0,0,0,.15)' : '0 10px 32px rgba(0,0,0,.35)';
  if (picture) {
    node.classList.add('secBox');
    const image = el('img', { className: 'secBg', alt: '', src: urlFor(picture) });
    image.style.objectFit = s.fit;
    // The part of a tall picture to show: a place from the top (0%) to the bottom (100%), or the Picture position.
    image.style.objectPosition = picPosition(s); image.style.opacity = 1 - s.fade / 100;
    if (s.picRadius !== null) image.style.borderRadius = s.picRadius + 'px';
    node.prepend(image);
    // With an automatic height the section takes the height of its picture; content taller than that still fits.
    if (pictureRatios.has(picture.id)) node.dataset.secRatio = pictureRatios.get(picture.id);
    else image.addEventListener('load', () => {
      if (!image.naturalWidth || !image.naturalHeight) return;
      pictureRatios.set(picture.id, `${image.naturalWidth}/${image.naturalHeight}`);
      if (node.contains(image)) { node.dataset.secRatio = pictureRatios.get(picture.id); sizeSection(node); }
      if (currentTab === 'sectionEdit') showSectionPreview();
    }, { once: true });
  } else if (s.colorOn) {
    st.backgroundColor = withAlpha(s.color, s.colorFade);
  }
  if (picture || s.colorOn || s.radius !== null || s.border > 0) {
    node.classList.add('secBox');
    // A box of its own keeps the content away from its edge, unless the space inside was set.
    if (s.pad === null && (picture || s.colorOn || s.border > 0)) st.padding = '16px';
  }
  // Space above and below are inside the section: it grows by them, the picture keeps its size between them.
  if (s.gap || s.gapBelow) {
    const cs = getComputedStyle(node);
    if (s.gap) st.paddingTop = (parseFloat(cs.paddingTop) || 0) + s.gap + 'px';
    if (s.gapBelow) st.paddingBottom = (parseFloat(cs.paddingBottom) || 0) + s.gapBelow + 'px';
  }
  Object.assign(node.dataset, { secGap: s.gap, secBelow: s.gapBelow, secHeight: s.height, secBorder: s.border, secFull: s.picFull, secKeep: s.picSize, secWidth: s.width, secPx: picValue(s, 'x'), secPy: picValue(s, 'y') });
  sizeSection(node);
  sectionSizer.observe(node);
  if (s.text.trim()) {
    const over = !['above', 'below'].includes(s.textPos);
    const text = el('p', { className: 'secText' + (over ? ' over pos-' + s.textPos : '') + (s.textShadow ? ' shadowed' : ''),
      textContent: s.text });
    text.style.fontSize = s.textSize + 'px';
    text.style.fontWeight = s.textBold ? '700' : '400';
    if (s.textColorOn) text.style.color = s.textColor;
    if (s.textPos === 'above') node.prepend(text); else node.append(text);
  }
  node.append(gearButton(part));
  // The header and footer show up only when they have something to show.
  const empty = (part === 'header' || part === 'footer')
    && !picture && !s.text.trim() && !s.colorOn;
  node.classList.toggle('secOff', s.hide || empty);
  node.classList.toggle('secEmpty', empty);
}

// The title name: its size in pixels, and where it sits in its section (a 3 × 3 grid of places).
function styleTitle(node, s) {
  const title = node.querySelector('#title');
  title.style.fontSize = s.titlePx === null ? '' : s.titlePx + 'px';
  title.style.margin = '';
  if (!s.titlePos) return;
  title.style.margin = '.1em 0';   // its own wide margins would keep it away from the edge it is put against
  const [v, h] = s.titlePos === 'c' ? ['m', 'c'] : s.titlePos.split('');
  const side = { l: 'flex-start', c: 'center', r: 'flex-end' }[h];
  Object.assign(node.style, { display: 'flex', flexDirection: 'column', alignItems: side,
    justifyContent: { t: 'flex-start', m: 'center', b: 'flex-end' }[v], textAlign: { l: 'left', c: 'center', r: 'right' }[h] });
}

function applySections(settings = currentExpo().settings) {
  renderQr();
  // The same space between every two parts of Home that are shown, when one is set.
  const gap = sectionGapOf(homeSettings());
  $('#home').classList.toggle('secGapOn', gap !== null);
  $('#home').style.setProperty('--sec-gap', (gap ?? 0) + 'px');
  for (const [part, selector] of Object.entries(SECTION_NODES)) styleSection(part, $(selector), sectionOf(part, settings), sectionPicture(part));
  const shown = [...$('#home').querySelectorAll('.homeSection')].filter(n => !n.hidden && !n.classList.contains('secOff'));
  $('#home').querySelectorAll('.secFirst').forEach(n => n.classList.remove('secFirst'));
  shown[0]?.classList.add('secFirst');
  if (currentTab === 'sectionEdit') showSectionPreview();
}

function openSectionEditor(part) {
  markSectionChanged(false);
  takeSectionSnapshot(part);
  editingPart = part;
  if (currentTab !== 'sectionEdit') sectionReturn = currentTab;
  showTab('sectionEdit');
}

// A copy of the section as it looks on Home, without its ⚙ button and without playing anything.
function showSectionPreview() {
  const live = $(SECTION_NODES[editingPart]), s = sectionOf(editingPart);
  const copy = live.cloneNode(true);
  copy.classList.remove('secOff');
  copy.hidden = false;
  copy.querySelectorAll('.secGear').forEach(n => n.remove());
  copy.querySelectorAll('video').forEach(v => { v.autoplay = false; v.muted = true; v.removeAttribute('autoplay'); });
  const preview = $('#secPreview');
  Object.assign(preview.dataset, $('#home').dataset);
  // The preview keeps its height while the new copy loads its pictures, so the settings below it do not jump.
  if (preview.offsetHeight) preview.style.minHeight = preview.offsetHeight + 'px';
  preview.replaceChildren(copy);
  sizeSection(copy);
  sectionSizer.observe(copy);
  const pictures = [...copy.querySelectorAll('img')].filter(i => i.getAttribute('src')).map(i => i.decode().catch(() => {}));
  Promise.race([Promise.all(pictures), new Promise(done => setTimeout(done, 600))]).then(() => {
    if (preview.contains(copy)) { preview.style.minHeight = ''; keepTouchedInPlace(); }
  });
  copy.querySelectorAll('video').forEach(v => v.pause());
  const note = $('#secPreviewNote');
  if (s.hide) note.textContent = 'Preview. This section is hidden on Home.';
  else if (live.classList.contains('secEmpty')) note.textContent = `Preview. The ${SECTION_NAMES[editingPart].toLowerCase()} has nothing to show yet: add a background picture, a text or a color.`;
  else if (editingPart === 'qr' && $('#qrBox').hidden) note.textContent = 'Preview. Add a QR code with its web address, or a label with its text, below to show this section on Home.';
  else note.textContent = 'Preview';
  placePicScroll();
  copy.querySelector(':scope > .secBg')?.addEventListener('load', placePicScroll, { once: true });
}

// When the section cuts off part of its picture (a tall picture at the top and bottom, a wide one at the sides,
// for example with a fixed height or a width under 100%), a bar like a scroll bar over the picture in the preview
// chooses which part shows: on the right edge for top and bottom, on the bottom edge for left and right.
// The bar's handle is as long as the part of the picture that shows.
const PIC_AXES = {
  y: { key: 'picY', bar: '#picScroll', thumb: '#picThumb', start: 'top', end: 'bottom', name: v => v <= 0 ? 'the top' : v >= 100 ? 'the bottom' : v === 50 ? 'the middle' : v + '% down' },
  x: { key: 'picX', bar: '#picScrollX', thumb: '#picThumbX', start: 'left', end: 'right', name: v => v <= 0 ? 'the left side' : v >= 100 ? 'the right side' : v === 50 ? 'the middle' : v + '% to the right' }
};
const picValue = (s, axis) => s[PIC_AXES[axis].key] ?? ({ [PIC_AXES[axis].start]: 0, [PIC_AXES[axis].end]: 100 }[s.bgPos] ?? 50);
function picCut(image, picture) {
  // Which way the picture is cut: 'y' (top and bottom), 'x' (the sides) or '' (it all shows).
  const ratio = picture && pictureRatios.get(picture.id);
  if (!image || !ratio || !image.clientWidth || !image.clientHeight) return '';
  const [w, h] = ratio.split('/').map(Number), box = image.clientWidth / image.clientHeight;
  return w / h < box - 0.01 ? 'y' : w / h > box + 0.01 ? 'x' : '';
}
function picScrollState() {
  // Which bars show, and how much of the picture shows each way. With "Keep its size" both bars show:
  // the picture keeps its size whatever the width and height of the section.
  if (!currentExpo()) return null;
  const s = sectionOf(editingPart), picture = sectionPicture(editingPart), image = $('#secPreview .secBg');
  if (!picture || !image || s.fit !== 'cover' || !pictureRatios.has(picture.id)) return null;
  if (s.picSize === 'keep') {
    const box = image.parentElement, secH = Number(box.dataset.secFull === 'true' ? box.clientHeight : (Number(box.dataset.secHeight) || image.clientHeight));
    return { s, image, area: box, keep: true, axes: ['x', 'y'],
      shown: { x: Math.min(1, box.clientWidth / (image.clientWidth || 1)), y: Math.min(1, secH / (image.clientHeight || 1)) },
      value: { x: picValue(s, 'x'), y: picValue(s, 'y') } };
  }
  const axis = picCut(image, picture);
  if (!axis) return null;
  const [w, h] = pictureRatios.get(picture.id).split('/').map(Number);
  const shown = axis === 'y' ? image.clientHeight / (image.clientWidth * h / w) : image.clientWidth / (image.clientHeight * w / h);
  return { s, image, area: image, keep: false, axes: [axis], shown: { [axis]: Math.min(1, shown) }, value: { [axis]: picValue(s, axis) } };
}
function placePicScroll(override) {
  // override: { axis, value } while dragging (also called as an event listener, with an event)
  const state = picScrollState();
  for (const axis of ['x', 'y']) $(PIC_AXES[axis].bar).hidden = !state?.axes.includes(axis);
  $('#secPicYHelp').hidden = !state;
  if (!state) return;
  const wrap = $('#secPreviewWrap').getBoundingClientRect(), pic = state.area.getBoundingClientRect();
  // A tall section is cut off at the bottom of the preview: the bars go over the part of the picture that shows there.
  const view = $('#secPreview'), seen = view.getBoundingClientRect(), edge = view.clientTop;
  const top = Math.max(pic.top, seen.top + edge), bottom = Math.min(pic.bottom, seen.top + edge + view.clientHeight);
  const left = Math.max(pic.left, seen.left + edge), right = Math.min(pic.right, seen.left + edge + view.clientWidth);
  const box = { top, bottom, left, right, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  const both = state.axes.length === 2, names = [];
  for (const axis of state.axes) {
    const a = PIC_AXES[axis], v = override?.axis === axis ? override.value : state.value[axis];
    const vertical = axis === 'y', length = Math.max(60, (vertical ? box.height : box.width) - 20 - (both ? 30 : 0));
    const bar = $(a.bar), thumb = $(a.thumb), size = Math.max(32, length * state.shown[axis]);
    if (vertical) Object.assign(bar.style, { top: box.top - wrap.top + 10 + 'px', height: length + 'px', left: box.right - wrap.left - 30 + 'px' });
    else Object.assign(bar.style, { left: box.left - wrap.left + 10 + 'px', width: length + 'px', top: box.bottom - wrap.top - 30 + 'px' });
    Object.assign(thumb.style, vertical ? { height: size + 'px', top: (length - size) * v / 100 + 'px' } : { width: size + 'px', left: (length - size) * v / 100 + 'px' });
    thumb.ariaValueNow = String(v);
    thumb.ariaValueText = 'Showing ' + a.name(v);
    names.push(a.name(v));
  }
  $('#secPicYText').textContent = both ? 'The picture keeps its size. Drag the bars on the right and at the bottom of the preview to choose which part shows:'
    : state.axes[0] === 'y' ? 'The picture is taller than the section. Drag the bar on the right of the preview to choose which part shows:'
    : 'The picture is wider than the section. Drag the bar at the bottom of the preview to choose which part shows:';
  $('#secPicYNow').textContent = both ? `${PIC_AXES.y.name(override?.axis === 'y' ? override.value : state.value.y)}, ${PIC_AXES.x.name(override?.axis === 'x' ? override.value : state.value.x)}` : names[0];
  $('#secPicYDefault').disabled = state.axes.every(axis => state.s[PIC_AXES[axis].key] === null);
}
function picPosition(s, override = {}) {
  const x = override.x ?? s.picX, y = override.y ?? s.picY;
  if (x === null && y === null) return s.bgPos;
  return `${x ?? picValue(s, 'x')}% ${y ?? picValue(s, 'y')}%`;
}
function showPicPart(axis, value) {
  // While dragging only the pictures move; the setting is saved when the finger is lifted.
  const s = sectionOf(editingPart), position = picPosition(s, { [axis]: value });
  for (const node of [$('#secPreview .secBg'), $(SECTION_NODES[editingPart]).querySelector(':scope > .secBg')]) {
    if (!node) continue;
    if (s.picSize === 'keep') { node.parentElement.dataset[axis === 'x' ? 'secPx' : 'secPy'] = value; sizeSection(node.parentElement); }
    else node.style.objectPosition = position;
  }
  placePicScroll({ axis, value });
}
let picDrag = null;
for (const axis of ['x', 'y']) {
  const a = PIC_AXES[axis], bar = $(a.bar), thumbNode = $(a.thumb);
  bar.addEventListener('pointerdown', e => {
    const box = bar.getBoundingClientRect(), thumb = thumbNode.getBoundingClientRect();
    const along = axis === 'y' ? e.clientY : e.clientX, thumbStart = axis === 'y' ? thumb.top : thumb.left, thumbSize = axis === 'y' ? thumb.height : thumb.width;
    // Grabbing the handle keeps it under the finger; tapping the bar moves the handle's middle there.
    picDrag = { axis, grab: e.target === thumbNode ? along - thumbStart : thumbSize / 2, start: axis === 'y' ? box.top : box.left,
      room: (axis === 'y' ? box.height : box.width) - thumbSize, value: null };
    bar.setPointerCapture(e.pointerId);
    bar.classList.add('dragging');
    e.preventDefault();
    movePicDrag(e);
  });
  bar.addEventListener('pointermove', movePicDrag);
  for (const type of ['pointerup', 'pointercancel']) bar.addEventListener(type, () => {
    if (!picDrag) return;
    const value = picDrag.value;
    picDrag = null;
    bar.classList.remove('dragging');
    if (value !== null && value !== sectionOf(editingPart)[a.key]) changeSection({ [a.key]: value });
  });
  thumbNode.addEventListener('keydown', e => {
    const state = picScrollState(); if (!state || !state.axes.includes(axis)) return;
    const step = { ArrowUp: -5, ArrowLeft: -5, ArrowDown: 5, ArrowRight: 5, PageUp: -25, PageDown: 25 }[e.key];
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? 100 : step === undefined ? null : Math.min(100, Math.max(0, state.value[axis] + step));
    if (to === null) return;
    e.preventDefault();
    changeSection({ [a.key]: to });
  });
}
function movePicDrag(e) {
  if (!picDrag) return;
  const along = picDrag.axis === 'y' ? e.clientY : e.clientX;
  picDrag.value = picDrag.room > 0 ? Math.round(Math.min(1, Math.max(0, (along - picDrag.start - picDrag.grab) / picDrag.room)) * 100) : 50;
  showPicPart(picDrag.axis, picDrag.value);
}
$('#secPicYDefault').onclick = () => { const state = picScrollState(); if (state) changeSection(Object.fromEntries(state.axes.map(axis => [PIC_AXES[axis].key, null]))); };
new ResizeObserver(() => placePicScroll()).observe($('#secPreview'));
addEventListener('resize', () => placePicScroll());

const SEC_FIELDS = {
  width: ['#secWidth', v => v + '%'], height: ['#secHeight', v => v ? v + ' px' : 'Automatic'],
  textScale: ['#secTextScale', v => v + '%'], textSize: ['#secTextSize', v => v + ' px'],
  fade: ['#secFade', v => v + '%'], colorFade: ['#secColorFade', v => v + '%'],
  pad: ['#secPad', v => v === null ? 'Default' : v + ' px'], gap: ['#secGap', v => v ? v + ' px' : 'None'],
  gapBelow: ['#secGapBelow', v => v ? v + ' px' : 'None'],
  radius: ['#secRadius', v => v === null ? 'Default' : v + ' px'],
  picRadius: ['#secPicRadius', v => v === null ? 'Default' : v + ' px'],
  titlePx: ['#secTitlePx', v => v === null ? 'Default' : v + ' px'],
  headingPx: ['#secHeadingPx', v => v === null ? 'Default' : v + ' px'],
  thumbPx: ['#secThumbPx', v => v === null ? 'Default' : v + ' px'],
  namePx: ['#secNamePx', v => v === null ? 'Default' : v + ' px'], border: ['#secBorder', v => v ? v + ' px' : 'None']
};
const SEC_INPUTS = { titlePos: '#secTitlePos', newText: '#secNewText', newAnim: '#secNewAnim', text: '#secText', textPos: '#secTextPos', textColor: '#secTextColor', fit: '#secFit', bgPos: '#secBgPos', picSize: '#secPicSize',
  color: '#secColor', align: '#secAlign', shadow: '#secShadow', fg: '#secFg', borderColor: '#secBorderColor' };
const SEC_CHECKS = { picFull: '#secPicFull', showNames: '#secShowNames', showHeading: '#secShowHeading', textColorOn: '#secTextColorOn', textBold: '#secTextBold', textShadow: '#secTextShadow', colorOn: '#secColorOn',
  fgOn: '#secFgOn' };
// Starting point of a slider set to "default": what the section has now.
const usualValue = (key, node) => {
  const cs = getComputedStyle(node);
  return Math.round(parseFloat(key === 'titlePx' ? getComputedStyle(node.querySelector('#title') || node).fontSize : key === 'headingPx' ? getComputedStyle(node.querySelector('h2') || node).fontSize : key === 'thumbPx' ? (getComputedStyle(node).getPropertyValue('--slide-min') || '260px') : key === 'namePx' ? (getComputedStyle(node).getPropertyValue('--slide-font') || '18px') : key === 'pad' ? cs.paddingLeft : key === 'picRadius' ? getComputedStyle(node.querySelector(':scope > .secBg, .banner:not([hidden])') || node).borderTopLeftRadius : cs.borderTopLeftRadius) || 0);
};

function renderSectionEditor() {
  const part = editingPart, s = sectionOf(part), picture = sectionPicture(part), node = $(SECTION_NODES[part]);
  $('#secEditTitle').textContent = `⚙ ${SECTION_NAMES[part]}`;
  $('#secQrFields').hidden = part !== 'qr';
  // The header and footer pictures, and the picture behind the title and buttons, are set here too.
  document.querySelectorAll('#sectionEditor fieldset[data-for]').forEach(box => { box.hidden = !box.dataset.for.split(' ').includes(part); });
  for (const [key, [selector, show]] of Object.entries(SEC_FIELDS)) {
    const input = $(selector);
    const value = s[key];
    input.value = value === null ? (key === 'picY' ? ({ top: 0, bottom: 100 }[s.bgPos] ?? 50) : usualValue(key, node)) : value;
    input.parentElement.querySelector('output').textContent = show(value);
    input.parentElement.querySelector('.toDefault').disabled = value === SECTION_DEFAULTS[key];
  }
  for (const [key, selector] of Object.entries(SEC_INPUTS)) $(selector).value = s[key];
  for (const [key, selector] of Object.entries(SEC_CHECKS)) $(selector).checked = s[key];
  // Parts without text of their own only get the extra text.
  // The title name has its own size in pixels, so the title gets no percent size nor Small / Medium / Large.
  $('#secTextScale').disabled = ['header', 'footer', 'title', 'slides'].includes(part);
  // Says what this size changes: the big buttons, or the QR codes and labels.
  const scaleName = SCALE_NAMES[part] ?? 'Size of the content';
  $('#secTextScaleRow').firstChild.textContent = scaleName + ': ';
  const scaleRow = $('#sectionEditor .simpleRow[data-key="textScale"]');
  if (scaleRow) { scaleRow.querySelector('.simpleName').textContent = scaleName; scaleRow.querySelector('.segmented').ariaLabel = scaleName; }
  $('#secTextScaleHelp').textContent = SCALE_HELP[part] ?? '';
  $('#secTextScaleHelp').hidden = $('#secTextScale').disabled;
  $('#secHeadingRow').hidden = !s.showHeading;
  $('#secNameRow').hidden = !s.showNames;
  $('#secRemovePicture').hidden = !picture;
  if (picture && !s.height) $('#secHeight').parentElement.querySelector('output').textContent = 'Automatic, the height of the picture';
  for (const id of ['#secFade', '#secFit', '#secBgPos', '#secPicFull']) $(id).disabled = !picture;
  // Fit the picture to the section, or keep its size whatever the width and height of the section.
  $('#secPicSize').disabled = !picture || s.fit !== 'cover';
  // Rounding a picture needs a background picture, or the header or footer picture.
  $('#secPicRadius').disabled = !picture;
  for (const id of ['#secColorOn', '#secColor', '#secColorFade']) $(id).disabled = !!picture;
  $('#secColor').disabled = $('#secColorFade').disabled = !!picture || !s.colorOn;
  $('#secColorNote').textContent = picture ? 'The section has a background picture, so the background color is not used. Remove the picture to use a color.'
    : 'The background color is used while the section has no background picture.';
  $('#secTextColor').disabled = !s.textColorOn;
  $('#secFg').disabled = !s.fgOn;
  $('#secBorderColor').disabled = !s.border;
  const noText = !s.text.trim();
  for (const id of ['#secTextPos', '#secTextSize', '#secTextColorOn', '#secTextBold', '#secTextShadow']) $(id).disabled = noText;
  if (noText) $('#secTextColor').disabled = true;
  $('#secShow').checked = !s.hide;
  // A setting that does not apply now is left out, and shows as soon as it applies
  // (the picture settings once there is a picture, the color once its box is ticked, and so on).
  for (const input of $('#sectionEditor').querySelectorAll('.secGroup :is(input, select)')) {
    const label = input.closest('label');
    if (label && !label.classList.contains('button')) label.hidden = input.disabled;
  }
  $('#secColorNote').hidden = !picture;
  renderSimpleRows(s);
  renderGroupSummaries(s, picture);
  renderPresets(s, picture);
  fitAll($('#sectionEdit'));
  showSectionPreview();
}

/* ---------- Easier ⚙ pages: simple choices, advanced mode, folding groups, quick styles, help ---------- */

// Simple choices shown in place of a slider until Advanced mode is on. The slider stays for exact values.
const SIMPLE_CHOICES = {
  titlePx: [['Default', null], ['Small', 28], ['Medium', 44], ['Large', 64], ['Huge', 96]],
  headingPx: [['Default', null], ['Small', 20], ['Medium', 28], ['Large', 40]],
  thumbPx: [['Default', null], ['Small', 180], ['Medium', 260], ['Large', 400]],
  namePx: [['Default', null], ['Small', 14], ['Medium', 18], ['Large', 26]],
  width: [['Narrow', 50], ['Medium', 75], ['Full', 100]],
  height: [['Automatic', 0], ['Medium', 300], ['Tall', 500]],
  textScale: [['Small', 80], ['Normal', 100], ['Large', 130], ['Extra large', 160]],
  gap: [['None', 0], ['Small', 16], ['Medium', 40], ['Large', 80]],
  gapBelow: [['None', 0], ['Small', 16], ['Medium', 40], ['Large', 80]],
  textSize: [['Small', 20], ['Medium', 32], ['Large', 48], ['Huge', 72]],
  fade: [['None', 0], ['Light', 25], ['Medium', 50], ['Strong', 75]],
  radius: [['Default', null], ['Square', 0], ['Rounded', 20], ['Very rounded', 40]]
};
for (const [key, choices] of Object.entries(SIMPLE_CHOICES)) {
  const input = $(SEC_FIELDS[key][0]), slider = input.closest('label');
  slider.classList.add('adv');
  const name = slider.firstChild.textContent.replace(/:\s*$/, '');
  const row = el('div', { className: 'simpleRow', dataset: { key } },
    el('span', { className: 'simpleName', textContent: name }),
    el('div', { className: 'segmented', role: 'radiogroup', ariaLabel: name }, ...choices.map(([label, value]) =>
      el('label', {}, el('input', { type: 'radio', name: 'simple-' + key, value: String(value),
        onchange: () => changeSection({ [key]: value }) }), el('span', { textContent: label }))),
      // Custom: shown, and chosen, while the value was set exactly with the slider. Tapping it opens that slider.
      el('label', { className: 'customChoice', hidden: true, onclick: e => { e.preventDefault(); showSlider(key); } },
        el('input', { type: 'radio', name: 'simple-' + key, value: 'custom', tabIndex: -1 }), el('span')),
      ));
  slider.before(row);
}
function renderSimpleRows(s) {
  for (const row of $('#sectionEditor').querySelectorAll('.simpleRow')) {
    const key = row.dataset.key, input = $(SEC_FIELDS[key][0]);
    row.hidden = input.disabled || input.closest('label').hidden;
    let match = false;
    for (const radio of row.querySelectorAll('label:not(.customChoice) input')) {
      radio.checked = radio.value === String(s[key]);
      match ||= radio.checked;
    }
    // A value set exactly with the slider shows as Custom, chosen, with the value.
    const custom = row.querySelector('.customChoice');
    custom.hidden = match;
    custom.querySelector('input').checked = !match;
    custom.querySelector('span').textContent = 'Custom · ' + SEC_FIELDS[key][1](s[key]);
  }
}

// Advanced mode: everything; without it only what most people need. Kept on this device.
let moreOptions = !!read('secAdvanced', false);
function renderMoreOptions() {
  $('#sectionEditor').classList.toggle('advanced', moreOptions);
  // A switch: Advanced mode, marked ✓ while it is on.
  $('#secMore').textContent = moreOptions ? '✓ Advanced mode' : 'Advanced mode';
  $('#secMore').ariaPressed = String(moreOptions);
  $('#secMore').title = moreOptions ? 'Tap to show only the main settings' : 'Tap to show all the settings';
}
// Custom opens Advanced mode at the slider of that setting.
function showSlider(key) {
  if (!moreOptions) { moreOptions = true; write('secAdvanced', true); renderMoreOptions(); }
  const slider = $(SEC_FIELDS[key][0]);
  const box = slider.closest('fieldset.secGroup');
  if (box && !openGroups.has(box.dataset.group)) { openGroups.add(box.dataset.group); foldGroups(); }
  slider.closest('label').scrollIntoView({ block: 'center', behavior: 'smooth' });
  slider.focus({ preventScroll: true });
}
$('#secMore').onclick = () => { moreOptions = !moreOptions; write('secAdvanced', moreOptions); renderMoreOptions(); };
renderMoreOptions();

// Groups fold away; folded, they say in one line what they hold.
const openGroups = new Set(['Size and place']);
for (const box of $('#sectionEditor').querySelectorAll('fieldset.secGroup')) {
  const legend = box.querySelector('legend'), title = legend.textContent;
  box.dataset.group = title;
  const toggle = el('button', { type: 'button', className: 'groupToggle', ariaExpanded: 'false' },
    el('span', { className: 'groupArrow', ariaHidden: 'true', textContent: '▸' }), el('span', { className: 'groupTitle', textContent: title }),
    el('span', { className: 'groupSum' }));
  toggle.onclick = () => { openGroups.has(title) ? openGroups.delete(title) : openGroups.add(title); foldGroups(); };
  legend.replaceChildren(toggle);
}
function foldGroups() {
  for (const box of $('#sectionEditor').querySelectorAll('fieldset.secGroup')) {
    const open = openGroups.has(box.dataset.group);
    box.classList.toggle('folded', !open);
    box.querySelector('.groupToggle').ariaExpanded = String(open);
    box.querySelector('.groupArrow').textContent = open ? '▾' : '▸';
  }
}
foldGroups();
const positionName = value => $('#secTextPos').querySelector(`option[value="${value}"]`)?.textContent.toLowerCase() || '';
function renderGroupSummaries(s, picture) {
  const say = (group, parts) => { const box = $('#sectionEditor').querySelector(`fieldset[data-group="${group}"] .groupSum`); if (box) box.textContent = parts.filter(Boolean).join(' · ') || 'Default'; };
  say('Size and place', [s.width < 100 && `width ${s.width}%`, s.height && `height ${s.height} px`, !$('#secTextScale').disabled && s.textScale !== 100 && `${editingPart === 'qr' ? 'QR codes' : 'buttons'} ${s.textScale}%`,
    s.align && `on the ${s.align}`, s.gap && `space above ${s.gap} px`, s.gapBelow && `space below ${s.gapBelow} px`, s.pad !== null && `space inside ${s.pad} px`]);
  say('Text', [s.fgOn && 'custom text color', s.text.trim() ? `“${s.text.trim().slice(0, 28)}${s.text.trim().length > 28 ? '…' : ''}”, ${positionName(s.textPos)}` : 'no text of your own']);
  say('Background', [picture ? `picture${s.fade ? `, ${s.fade}% transparent` : ''}` : s.colorOn ? 'background color' : 'no background']);
  say('Border and shadow', [s.radius !== null && (s.radius ? `corners ${s.radius} px` : 'square corners'), s.border && `border ${s.border} px`, s.shadow && `${s.shadow} shadow`]);
}

// Quick styles: one tap sets several settings at once.
const cssToHex = color => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = '#000'; c.fillStyle = color; return HEX.test(c.fillStyle) ? c.fillStyle : '#1d4ed8'; };
const accent = () => cssToHex(getComputedStyle(document.documentElement).getPropertyValue('--blue').trim());
// Every style starts from this, so it undoes what another style set (the picture's transparency too). The picture itself stays.
const PLAIN = { colorOn: false, colorFade: 0, border: 0, radius: null, shadow: '', pad: null, fgOn: false, textShadow: false, fade: 0, picFull: true };
const PRESETS = [
  { id: 'plain', name: 'Plain', note: 'No color, border or shadow', look: () => ({ ...PLAIN }) },
  { id: 'card', name: 'Card', note: 'White, rounded, soft shadow',
    look: () => ({ ...PLAIN, colorOn: true, color: '#ffffff', colorFade: 0, radius: 20, shadow: 'soft', pad: 24, fgOn: true, fg: '#111827' }) },
  { id: 'highlight', name: 'Highlighted', note: 'Main color, white text',
    look: () => ({ ...PLAIN, colorOn: true, color: accent(), colorFade: 0, radius: 20, shadow: 'soft', pad: 24, fgOn: true, fg: '#ffffff' }) },
  { id: 'outline', name: 'Outline', note: 'A line around it',
    look: () => ({ ...PLAIN, border: 2, borderColor: accent(), radius: 20, pad: 20 }) },
  { id: 'banner', name: 'Picture banner', note: 'Picture behind, white text',
    look: () => ({ ...PLAIN, picFull: true, fade: 30, radius: 20, shadow: 'strong', pad: 32, fgOn: true, fg: '#ffffff', textShadow: true }) }
];
$('#secPresets .presetList').replaceChildren(...PRESETS.map(preset => el('button', { type: 'button', className: 'preset', dataset: { preset: preset.id },
  onclick: () => {
    changeSection(preset.look());
    // The banner needs a picture: without one, the picture chooser opens.
    if (preset.id === 'banner' && !sectionPicture(editingPart)) $('#secPicture').click();
  } },
  el('span', { className: 'presetSample pv-' + preset.id, ariaHidden: 'true' }, el('i'), el('i')),
  el('strong', { textContent: preset.name }), el('small', { textContent: preset.note }))));
function renderPresets(s, picture) {
  for (const button of $('#secPresets').querySelectorAll('.preset')) {
    const look = PRESETS.find(p => p.id === button.dataset.preset).look();
    const same = Object.entries(look).every(([key, value]) => key === 'color' || key === 'borderColor' ? true : s[key] === value)
      && (button.dataset.preset !== 'banner' || !!picture);
    button.ariaPressed = String(same);
  }
}

// Help: a short ⓘ button in the heading of a group shows its explanations, which are hidden otherwise.
const INFO_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r=".6" fill="currentColor"/></svg>';
for (const box of $('#sectionEditor').querySelectorAll('fieldset')) {
  const tips = [...box.querySelectorAll(':scope > small:not(#secColorNote)')];
  if (!tips.length) continue;
  tips.forEach(tip => tip.classList.add('tip'));
  const legend = box.querySelector('legend');
  const name = box.dataset.group || legend.textContent;
  const info = el('button', { type: 'button', className: 'infoBtn', ariaLabel: 'Help: ' + name, ariaExpanded: 'false', title: 'Help' });
  info.innerHTML = INFO_SVG;   // fixed markup written here
  info.onclick = e => {
    e.stopPropagation();
    const show = !box.classList.contains('showTips');
    box.classList.toggle('showTips', show);
    info.ariaExpanded = String(show);
    if (show && box.classList.contains('folded')) { openGroups.add(box.dataset.group); foldGroups(); }
  };
  legend.append(info);
}

let sectionSaveTimer;
// What was last touched in the ⚙ page stays where it is on the screen when something above it changes size.
// Chrome does this by itself; Safari on iPad does not, so the page seemed to jump after choosing in a list.
let touched = null, touchedTop = 0;
function rememberTouched(target) {
  touched = target.closest('label, button, .qrRow') || target;
  touchedTop = touched.getBoundingClientRect().top;
}
for (const type of ['pointerdown', 'focusin']) $('#sectionEditor').addEventListener(type, e => rememberTouched(e.target));
function keepTouchedInPlace() {
  if (!touched || !touched.isConnected || touched.closest('[hidden]') || currentTab !== 'sectionEdit') return;
  const moved = touched.getBoundingClientRect().top - touchedTop;
  if (Math.abs(moved) > 1) { ownScroll = true; scrollBy(0, moved); }
}
// When the person scrolls, where the touched setting is then becomes its place.
let ownScroll = false;
addEventListener('scroll', () => {
  if (ownScroll) { ownScroll = false; return; }
  if (touched && touched.isConnected && currentTab === 'sectionEdit') touchedTop = touched.getBoundingClientRect().top;
}, { passive: true });

function changeSection(changes, part = editingPart) {
  const expo = currentExpo();
  // A new Text color is for all the text of the section, your own text too: it ends "Different color for your text",
  // which is easy to miss because it shows only in Advanced mode.
  if ('bgPos' in changes && !('picY' in changes)) changes = { ...changes, picY: null, picX: null };
  if (('fg' in changes || changes.fgOn === true) && !('textColorOn' in changes)) {
    changes = { ...changes, textColorOn: false };
    if (part === editingPart) { $('#secTextColorOn').checked = false; $('#secTextColor').disabled = true; }
  }
  const all = { ...sectionsOf(expo.settings) };
  all[part] = { ...(all[part] || {}), ...changes };
  pendingSections = { expo: expo.id, value: all };
  applySections();
  renderHomeOrder();
  if (currentTab === 'sectionEdit') {
    renderSectionEditor();
    keepTouchedInPlace();
    requestAnimationFrame(keepTouchedInPlace);
  }
  clearTimeout(sectionSaveTimer);
  sectionSaveTimer = setTimeout(saveSections, 250);
}
function saveSections() {
  if (!pendingSections) return;
  const { expo, value } = pendingSections;
  updateExpo(expo, e => { e.settings.sections = value; })
    .then(() => { if (pendingSections && pendingSections.value === value) pendingSections = null; })
    .catch(error => showError('This setting could not be saved: ' + error.message));
}
addEventListener('pagehide', saveSections);

for (const [key, [selector]] of Object.entries(SEC_FIELDS)) {
  const input = $(selector);
  input.oninput = e => changeSection({ [key]: Number(e.target.value) });
  // A Default button next to each slider puts that one setting back to how the section looks at first.
  input.parentElement.querySelector('output').after(el('button', { type: 'button', className: 'toDefault', textContent: 'Default',
    ariaLabel: 'Back to default: ' + input.parentElement.firstChild.textContent.replace(/:\s*$/, ''),
    onclick: e => { e.preventDefault(); changeSection({ [key]: SECTION_DEFAULTS[key] }); } }));
}
for (const [key, selector] of Object.entries(SEC_INPUTS)) {
  const input = $(selector);
  input[input.tagName === 'TEXTAREA' || input.type === 'text' ? 'oninput' : 'onchange'] = e => changeSection({ [key]: e.target.value });
  if (input.type === 'color') input.oninput = input.onchange;
}
for (const [key, selector] of Object.entries(SEC_CHECKS)) $(selector).onchange = e => changeSection({ [key]: e.target.checked });
$('#secShow').onchange = async e => {
  if (!e.target.checked && editingPart === 'buttons'
    && !await ask('Hide the New contact and demo loop buttons? Visitors then cannot add their details from Home.', { ok: 'Hide them' })) { e.target.checked = true; return; }
  changeSection({ hide: !e.target.checked });
};
// The QR codes of the QR section: one row each, rebuilt only when one is added or removed so typing keeps its place.
function qrStatus(text) {
  if (!text.trim()) return 'Type a web address or text to show this code.';
  const made = qrMarkup(text.trim());
  if (made.error) return '⚠ ' + made.error + '. Use a shorter address.';
  return text.trim().length > 300 ? '✓ Shown on Home. A long text makes a dense code that is harder to scan; a shorter address works better.' : '✓ Shown on Home.';
}
function renderQrRows() {
  if (editingPart !== 'qr') return;
  const codes = sectionOf('qr').codes;
  let qrNumber = 0, labelNumber = 0;
  $('#secQrList').replaceChildren(...codes.map((code, i) => {
    if (code.type === 'label') {
      const n = ++labelNumber;
      const box = el('textarea', { value: code.text, rows: 2, maxLength: 300, placeholder: 'For example: Visit us at stand B12' });
      const note = el('p', { className: 'qrStatus muted', textContent: code.text.trim() ? '✓ Shown on Home.' : 'Type the text of this label.' });
      box.oninput = () => { note.textContent = box.value.trim() ? '✓ Shown on Home.' : 'Type the text of this label.'; setQrCode(i, { text: box.value }); fitTextarea(box); };
      const size = el('select', { ariaLabel: `Size of label ${n}` },
        el('option', { value: 'single', textContent: 'Same as a QR code' }), el('option', { value: 'double', textContent: 'Double: as wide as two QR codes' }));
      size.value = code.size;
      size.onchange = () => setQrCode(i, { size: size.value });
      return el('div', { className: 'qrRow labelRow' },
        el('label', { className: 'wide' }, `Label ${n}: text`, box),
        el('label', { className: 'labelSize' }, 'Size of the label', size),
        el('button', { type: 'button', textContent: 'Remove', ariaLabel: `Remove label ${n}`, onclick: async () => {
          if (sectionOf('qr').codes[i].text.trim() && !await ask(`Remove label ${n}?`, { ok: 'Remove', danger: true })) return;
          changeSection({ codes: sectionOf('qr').codes.filter((_, k) => k !== i) });
          renderQrRows();
        } }),
        note);
    }
    const qrN = ++qrNumber;
    const status = el('p', { className: 'qrStatus muted', textContent: qrStatus(code.text) });
    const text = el('input', { value: code.text, placeholder: 'https://www.yourcompany.com', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, maxLength: 1000 });
    const caption = el('input', { value: code.caption, placeholder: 'Scan for our brochure', autocomplete: 'off', maxLength: 80 });
    text.oninput = () => { status.textContent = qrStatus(text.value); setQrCode(i, { text: text.value }); };
    caption.oninput = () => setQrCode(i, { caption: caption.value });
    return el('div', { className: 'qrRow' },
      el('label', {}, `QR code ${qrN}: web address or text`, text),
      el('label', {}, 'Caption under the code', caption),
      el('button', { type: 'button', textContent: 'Remove', ariaLabel: `Remove QR code ${qrN}`, onclick: async () => {
        if ((code.text.trim() || codes[i].text.trim()) && !await ask(`Remove QR code ${qrN}?`, { ok: 'Remove', danger: true })) return;
        changeSection({ codes: sectionOf('qr').codes.filter((_, n) => n !== i) });
        renderQrRows();
      } }),
      status);
  }));
  const full = codes.length >= QR_MAX;
  $('#secAddQr').disabled = $('#secAddLabel').disabled = full;
  $('#secAddQr').textContent = full ? `At most ${QR_MAX} QR codes and labels` : '＋ Add QR code';
  $('#secAddLabel').hidden = full;
  fitAll($('#secQrList'));
}
function setQrCode(index, changes) {
  const codes = sectionOf('qr').codes.map((c, n) => n === index ? { ...c, ...changes } : c);
  changeSection({ codes });
}
function addQrItem(type) {
  const codes = sectionOf('qr').codes;
  if (codes.length >= QR_MAX) return;
  changeSection({ codes: [...codes, { type, text: '', caption: '' }] });
  renderQrRows();
  $('#secQrList .qrRow:last-child :is(input, textarea)').focus();
}
$('#secAddQr').onclick = () => addQrItem('qr');
$('#secAddLabel').onclick = () => addQrItem('label');

$('#secPicture').onchange = e => {
  const part = editingPart;
  choosePicture(sectionSlot(part), e.target, () => { applySections(); renderSectionEditor(); });
};
$('#secRemovePicture').onclick = () => removePicture(sectionSlot(editingPart), () => { applySections(); renderSectionEditor(); },
  'background picture of this section');
$('#secReset').onclick = async () => {
  if (!await ask(`Put the ${SECTION_NAMES[editingPart].toLowerCase()} section back to how it looked at first? Its own text and background picture are removed.`, { ok: 'Back to the start', danger: true })) return;
  const all = { ...sectionsOf(currentExpo().settings) };
  delete all[editingPart];
  pendingSections = { expo: currentId, value: all };
  saveSections();
  if (sectionPicture(editingPart)) {
    try { await setPicture(currentId, sectionSlot(editingPart)); } catch (error) { showError('Could not remove the picture: ' + error.message); }
  }
  // The buttons go back to New contact first.
  if (editingPart === 'buttons') { setHomeOrder({ loopFirst: false, loopStill: false }); renderFiles(); }
  applySections(); renderHomeOrder(); renderQrRows(); renderSectionEditor();
};
$('#secBack').onclick = () => { saveSections(); markSectionChanged(false); showTab(sectionReturn === 'sectionEdit' ? 'home' : sectionReturn); };
// Done pulses once something was changed in the ⚙ page, as a reminder to finish there.
function markSectionChanged(changed = true) {
  $('#secBack').classList.toggle('pending', changed);
  $('#secCancel').hidden = !changed;
  $('#secBack').title = changed ? 'Your changes are saved. Tap Done to go back.' : '';
}
for (const type of ['input', 'change']) $('#sectionEditor').addEventListener(type, () => markSectionChanged());
$('#sectionEditor').addEventListener('click', e => { if (e.target.closest('button:not(:disabled)')) markSectionChanged(); });

// How the section was when its ⚙ page was opened, so Cancel changes can bring it back.
let sectionSnapshot = null;
function takeSectionSnapshot(part) {
  const saved = sectionsOf(currentExpo().settings)[part];
  sectionSnapshot = { expo: currentId, part, section: saved === undefined ? undefined : structuredClone(saved),
    picture: sectionPicture(part) || null, loopFirst: !!homeSettings().loopFirst, loopStill: !!homeSettings().loopStill };
}
$('#secCancel').onclick = async () => {
  const snap = sectionSnapshot;
  if (!snap || snap.expo !== currentId || snap.part !== editingPart) return;
  if (!await ask(`Undo the changes made to the ${SECTION_NAMES[snap.part].toLowerCase()} since you opened this page?`, { ok: 'Undo changes', cancel: 'Keep changes' })) return;
  const all = { ...sectionsOf(currentExpo().settings) };
  if (snap.section === undefined) delete all[snap.part]; else all[snap.part] = structuredClone(snap.section);
  pendingSections = { expo: snap.expo, value: all };
  saveSections();
  // The picture it had comes back too, also when it was replaced or removed (its file is kept in memory).
  if ((sectionPicture(snap.part)?.id ?? null) !== (snap.picture?.id ?? null)) {
    try { await setPicture(snap.expo, sectionSlot(snap.part), snap.picture || undefined); }
    catch (error) { showError('The picture could not be brought back: ' + error.message); }
  }
  if (snap.part === 'buttons' && !!homeSettings().loopFirst !== snap.loopFirst) setHomeOrder({ loopFirst: snap.loopFirst });
  if (snap.part === 'buttons' && !!homeSettings().loopStill !== snap.loopStill) { setHomeOrder({ loopStill: snap.loopStill }); renderFiles(); }
  applySections(); renderHomeOrder(); renderQrRows(); renderSectionEditor();
  markSectionChanged(false);
  toast('Changes undone');
};

/* ---------- Import the Home layout of another expo ---------- */
const LAYOUT_KEYS = ['titleSize', 'buttonSize', 'slideSize', 'qrSize', 'homeOrder', 'loopFirst', 'loopStill', 'sectionGap', 'sections', 'qrText', 'qrCaption'];
const COLOR_KEYS = ['accent', 'accent2', 'background'];
function renderLayoutImport() {
  $('#layoutInto').textContent = currentExpo().name;
  const others = expos().filter(e => e.id !== currentId);
  $('#layoutFrom').replaceChildren(...others.map(e => el('option', { value: e.id, textContent: e.name })));
  $('#layoutNone').hidden = others.length > 0;
  for (const id of ['#layoutFrom', '#layoutColors', '#importLayout']) $(id).disabled = !others.length;
}
$('#importLayout').onclick = async () => {
  const source = findExpo($('#layoutFrom').value), target = currentExpo();
  if (!source) return;
  const colors = $('#layoutColors').checked, pictures = false;   // the pictures of the sections always come along
  if (!await ask(`Use the Home page layout of "${source.name}" in "${target.name}"?\n\nThe current layout of "${target.name}" is replaced. Contacts, videos and presentations do not change.`, { ok: 'Import layout' })) return;
  saveSections();
  const keys = [...LAYOUT_KEYS, ...(colors ? COLOR_KEYS : []), ...(pictures ? SLOTS.map(slot => slot + 'Fade') : [])];
  const slots = [...Object.keys(SECTION_NODES).map(sectionSlot), ...(pictures ? SLOTS : [])];
  try {
    await updateExpo(target.id, e => {
      for (const key of keys) e.settings[key] = structuredClone(source.settings[key] ?? DEFAULTS[key]);
      // Pictures are shared, not copied: both expos use the same file, kept while any expo uses it.
      const old = [];
      for (const slot of slots) {
        if (e.pictures[slot] && e.pictures[slot] !== source.pictures[slot]) old.push(e.pictures[slot]);
        if (source.pictures[slot]) e.pictures[slot] = source.pictures[slot]; else delete e.pictures[slot];
      }
      const deletes = old.filter(id => !usedElsewhere(id, e.id) && !Object.values(e.pictures).includes(id) && !e.content.includes(id));
      return { deletes };
    });
    pendingSections = null;
    orderChanges = { expo: null, value: {} };
    renderAll();
    toast(`✓ Layout of "${source.name}" imported`);
  } catch (error) { showError('The layout could not be imported: ' + error.message); }
};

/* ---------- Contact settings, in the Contacts tab ---------- */
// Your name, the contact form and the follow-up message of the selected expo. Staff only.
function showContactSettings(show) {
  if (show && $('#contactSettings').hidden) takeContactSnapshot();
  if (!show) markContactChanged(false);
  $('#contactSettings').hidden = !show;
  $('#contactSettingsButton').ariaExpanded = String(show);
  if (show) { $('#contactSettingsFor').textContent = currentExpo().name; fitAll($('#contactSettings')); }
}
$('#contactSettingsButton').onclick = () => {
  const show = $('#contactSettings').hidden;
  showContactSettings(show);
  if (show) $('#contactSettings').scrollIntoView({ block: 'start', behavior: 'smooth' });
};
$('#contactSettingsDone').onclick = () => showContactSettings(false);

// As in the ⚙ page of a section: once something is changed Done pulses and stays on the screen,
// and Cancel changes brings back what the settings were when the panel was opened.
let contactSnapshot = {};
function takeContactSnapshot() {
  contactSnapshot = { expo: currentId, values: {} };
  for (const input of $('#contactSettings').querySelectorAll('[data-setting]')) contactSnapshot.values[input.dataset.setting] = setting(input.dataset.setting);
}
function markContactChanged(changed = true) {
  $('#contactSettingsDone').classList.toggle('pending', changed);
  $('#contactCancel').hidden = !changed;
  $('#contactSettingsDone').title = changed ? 'Your changes are saved. Tap Done to close.' : '';
}
for (const type of ['input', 'change']) $('#contactSettings').addEventListener(type, e => { if (!e.target.closest('#contactActions')) markContactChanged(); });
$('#contactSettings').addEventListener('click', e => { if (e.target.closest('fieldset button:not(:disabled)')) markContactChanged(); });
$('#contactCancel').onclick = async () => {
  if (contactSnapshot.expo !== currentId) return markContactChanged(false);
  if (!await ask('Undo the changes made to the contact settings since you opened them?', { ok: 'Undo changes', cancel: 'Keep changes' })) return;
  for (const [key, value] of Object.entries(contactSnapshot.values)) if (setting(key) !== value) saveSetting(key, value);
  await queue;
  renderSettings();
  markContactChanged(false);
  toast('Changes undone');
};

/* ---------- Export and import expos (one .expobooth file) ---------- */
// The file: "EXPOBOOTH\n", the length of the manifest in 12 digits and "\n", the manifest (JSON),
// then the files one after another. Large videos are never read into memory: the file is built from,
// and read as, slices of blobs.
const EXPORT_MAGIC = 'EXPOBOOTH\n';
const HOME_PICTURE = slot => slot.startsWith('section-') || SLOTS.includes(slot);
const FORM_KEYS = ['staff', 'interests', 'consent', 'priority', 'customFields', 'followSubject', 'followMessage'];
const PARTS = [
  { id: 'home', name: 'Home page', note: 'Order, spacing and look of each section, with its texts, QR codes, labels and pictures' },
  { id: 'slides', name: 'Presentations' },
  { id: 'videos', name: 'Videos' },
  { id: 'contacts', name: 'Contacts', note: 'With their card photos' },
  { id: 'colors', name: 'Colors' },
  { id: 'form', name: 'Contact form and follow-up', note: 'Your name, products, priority, extra fields, consent and follow-up message' },
  { id: 'modes', name: 'Modes settings', note: 'Kiosk and attract mode settings of this device' }
];
const PART_KEYS = { home: LAYOUT_KEYS, colors: COLOR_KEYS, form: FORM_KEYS };
const fmtSize = bytes => bytes >= 1e9 ? (bytes / 1e9).toFixed(1) + ' GB' : bytes >= 1e6 ? Math.round(bytes / 1e6) + ' MB' : Math.max(1, Math.round(bytes / 1e3)) + ' KB';

function exportContents(expo) {
  const own = kind => files.filter(f => f.kind === kind && expo.content.includes(f.id));
  const pictures = Object.entries(expo.pictures).filter(([slot]) => HOME_PICTURE(slot)).map(([, id]) => files.find(f => f.id === id)).filter(Boolean);
  const people = contacts.filter(c => c.folder === expo.id);
  const sum = list => list.reduce((n, f) => n + (f.blob?.size || 0), 0);
  return {
    home: { size: sum(pictures), say: pictures.length ? plural(pictures.length, 'picture') : '' },
    slides: { size: sum(own('slides')), say: plural(own('slides').length, 'file') },
    videos: { size: sum(own('video')), say: plural(own('video').length, 'video') },
    contacts: { size: people.reduce((n, c) => n + (c.photo?.size || 0), 0), say: plural(people.length, 'contact') },
    colors: { size: 0, say: '' }, form: { size: 0, say: '' }, modes: { size: 0, say: '' }
  };
}
function partRows(box, parts, info, onChange) {
  box.replaceChildren(...parts.map(part => el('label', { className: 'check partRow' },
    el('input', { type: 'checkbox', value: part.id, checked: true, onchange: onChange }),
    el('span', {}, el('strong', { textContent: part.name }),
      el('small', { textContent: [info[part.id]?.say, info[part.id]?.size ? fmtSize(info[part.id].size) : '', part.note].filter(Boolean).join(' · ') })))));
}
const chosenParts = box => [...box.querySelectorAll('input:checked')].map(i => i.value);

$('#exportExpo').onclick = () => {
  const expo = currentExpo(), info = exportContents(expo);
  $('#exportName').textContent = expo.name;
  $('#exportError').hidden = true;
  const total = () => {
    const parts = chosenParts($('#exportParts'));
    $('#exportSize').textContent = parts.length ? 'About ' + fmtSize(parts.reduce((n, id) => n + info[id].size, 0) + 20000) : 'Choose at least one thing.';
    $('#exportGo').disabled = !parts.length;
  };
  partRows($('#exportParts'), PARTS, info, total);
  total();
  $('#exportDialog').showModal();
};
$('#exportCancel').onclick = () => $('#exportDialog').close();
$('#exportGo').onclick = async () => {
  const expo = currentExpo(), parts = new Set(chosenParts($('#exportParts')));
  saveSections();
  await queue;
  const blobs = [];
  const keep = (id, blob) => { blobs.push({ id, blob }); return id; };
  const manifest = { format: 'expobooth', version: 1, app: RELEASE.version, exported: new Date().toISOString(), name: expo.name, parts: [...parts],
    settings: {}, pictures: {}, files: [], pins: [], contacts: [], modes: null, blobs: [] };
  for (const part of ['home', 'colors', 'form']) if (parts.has(part)) for (const key of PART_KEYS[part]) if (key in expo.settings) manifest.settings[key] = expo.settings[key];
  const addFile = f => { manifest.files.push({ id: f.id, kind: f.kind, name: f.name, blob: keep(f.id, f.blob) }); };
  if (parts.has('home')) for (const [slot, id] of Object.entries(expo.pictures)) {
    const f = files.find(x => x.id === id);
    if (HOME_PICTURE(slot) && f) { manifest.pictures[slot] = id; if (!manifest.files.some(x => x.id === id)) addFile(f); }
  }
  if (parts.has('slides')) files.filter(f => f.kind === 'slides' && expo.content.includes(f.id)).forEach(addFile);
  if (parts.has('videos')) { const videos = videosOf(expo); videos.forEach(addFile); manifest.videoOrder = videos.map(f => f.id); }
  if (parts.has('slides')) manifest.pins = expo.pins.filter(id => manifest.files.some(f => f.id === id));
  if (parts.has('contacts')) for (const c of contacts.filter(c => c.folder === expo.id)) {
    const { photo, ...fields } = c;
    manifest.contacts.push({ ...fields, photo: photo ? keep('photo:' + c.id, photo) : undefined });
  }
  if (parts.has('modes')) manifest.modes = { ...modes };
  manifest.blobs = blobs.map(b => ({ id: b.id, size: b.blob.size, type: b.blob.type || '' }));
  const json = new TextEncoder().encode(JSON.stringify(manifest));
  const head = EXPORT_MAGIC + String(json.length).padStart(12, '0') + '\n';
  const name = (expo.name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'expo') + '.expobooth';
  const file = new File([head, json, ...blobs.map(b => b.blob)], name, { type: 'application/octet-stream' });
  $('#exportDialog').close();
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else download(file);
  } catch (error) {
    if (error.name !== 'AbortError') showError('Export failed: ' + error.message);
  }
};

// Reading: nothing in the file is trusted. Lengths, kinds, names and settings are checked one by one.
const safeType = type => typeof type === 'string' && /^[\w.+-]+\/[\w.+-]+$/.test(type) ? type : '';
const safeText = (text, max) => typeof text === 'string' ? text.slice(0, max) : '';
function cleanValue(value, depth = 0) {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') return value.slice(0, 20000);
  if (Array.isArray(value)) return depth > 4 ? [] : value.slice(0, 200).map(v => cleanValue(v, depth + 1));
  if (value && typeof value === 'object') {
    if (depth > 4) return {};
    const out = {};
    for (const [key, v] of Object.entries(value)) if (!UNSAFE_KEYS.has(key)) out[key] = cleanValue(v, depth + 1);
    return out;
  }
  return null;
}
async function readExpoFile(file) {
  const head = await file.slice(0, 23).text();
  if (!head.startsWith(EXPORT_MAGIC) || head[22] !== '\n') throw new Error('This is not an ExpoBooth export file.');
  const length = Number(head.slice(10, 22));
  if (!Number.isInteger(length) || length <= 0 || length > 50e6 || 23 + length > file.size) throw new Error('The file is damaged.');
  let manifest;
  try { manifest = JSON.parse(await file.slice(23, 23 + length).text()); } catch { throw new Error('The file is damaged.'); }
  if (manifest?.format !== 'expobooth' || manifest.version !== 1) throw new Error('This export was made by a newer ExpoBooth. Update the app first.');
  const blobs = new Map();
  let offset = 23 + length;
  for (const b of Array.isArray(manifest.blobs) ? manifest.blobs : []) {
    const size = Number(b?.size);
    if (typeof b?.id !== 'string' || !Number.isInteger(size) || size < 0 || offset + size > file.size) throw new Error('The file is damaged or incomplete.');
    blobs.set(b.id, file.slice(offset, offset + size, safeType(b.type)));
    offset += size;
  }
  const parts = PARTS.map(p => p.id).filter(id => Array.isArray(manifest.parts) && manifest.parts.includes(id));
  const fileList = (Array.isArray(manifest.files) ? manifest.files : [])
    .filter(f => f && typeof f.id === 'string' && f.id.length <= 64 && ['slides', 'video', 'picture'].includes(f.kind) && blobs.has(f.blob))
    .map(f => ({ id: f.id, kind: f.kind, name: safeText(f.name, 200) || 'file', blob: blobs.get(f.blob) }));
  return { manifest, blobs, parts, fileList, name: safeText(manifest.name, 80) || 'Imported expo' };
}

let importing = null;
$('#importExpo').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try { importing = await readExpoFile(file); }
  catch (error) { showError(error.message); return; }
  const { manifest, parts, fileList, name } = importing;
  const count = kind => fileList.filter(f => f.kind === kind);
  const sum = list => list.reduce((n, f) => n + f.blob.size, 0);
  const people = Array.isArray(manifest.contacts) ? manifest.contacts : [];
  const info = {
    home: { say: count('picture').length ? plural(count('picture').length, 'picture') : '', size: sum(count('picture')) },
    slides: { say: plural(count('slides').length, 'file'), size: sum(count('slides')) },
    videos: { say: plural(count('video').length, 'video'), size: sum(count('video')) },
    contacts: { say: plural(people.length, 'contact') }, colors: {}, form: {}, modes: {}
  };
  $('#importName').textContent = name;
  const when = Date.parse(manifest.exported);
  $('#importFrom').textContent = `Exported${Number.isFinite(when) ? ' on ' + localDate(when) : ''} with ExpoBooth ${safeText(manifest.app, 20)}.`;
  partRows($('#importParts'), PARTS.filter(p => parts.includes(p.id)), info, () => { $('#importGo').disabled = !chosenParts($('#importParts')).length; });
  let unique = name;
  for (let n = 2; expos().some(x => sameName(x.name, unique)); n++) unique = `${name} (${n})`;
  $('#importNewName').value = unique;
  $('#importCurrent').textContent = currentExpo().name;
  $('#importDialog').querySelector('input[value=new]').checked = true;
  $('#importError').hidden = true;
  $('#importGo').disabled = !parts.length;
  $('#importDialog').showModal();
};
$('#importCancel').onclick = () => { importing = null; $('#importDialog').close(); };
$('#importNewName').onfocus = () => { $('#importDialog').querySelector('input[value=new]').checked = true; };
$('#importGo').onclick = async () => {
  const fail = message => { $('#importError').textContent = message; $('#importError').hidden = false; };
  const parts = new Set(chosenParts($('#importParts')));
  const intoNew = $('#importDialog').querySelector('input[value=new]').checked;
  const newName = $('#importNewName').value.trim();
  if (intoNew && !newName) return fail('Type a name for the new expo.');
  if (intoNew && expos().some(x => sameName(x.name, newName))) return fail('There is already an expo with this name.');
  const { manifest, blobs, fileList } = importing;
  $('#importGo').disabled = true;
  $('#importGo').textContent = 'Importing…';
  try {
    saveSections();
    await queue;
    let expoId = currentId;
    if (intoNew) {
      const expo = makeExpo(newName);
      await put('files', expo);
      files.push(expo);
      expoId = expo.id;
    }
    const onDevice = new Set(files.map(f => f.id));
    const record = f => onDevice.has(f.id) ? [] : [{ id: f.id, kind: f.kind, name: f.name, blob: f.blob }];
    const settings = manifest.settings && typeof manifest.settings === 'object' ? manifest.settings : {};
    await updateExpo(expoId, e => {
      const puts = [];
      for (const part of ['home', 'colors', 'form']) {
        if (!parts.has(part)) continue;
        for (const key of PART_KEYS[part]) {
          if (!(key in settings)) continue;
          const value = cleanValue(settings[key]), usual = DEFAULTS[key];
          // Only a value of the kind the setting expects is taken.
          if (usual === null ? value === null || typeof value === 'number' : Array.isArray(usual) ? Array.isArray(value) : typeof value === typeof usual) e.settings[key] = value;
        }
      }
      if (parts.has('home')) {
        for (const slot of Object.keys(e.pictures)) if (HOME_PICTURE(slot)) delete e.pictures[slot];
        for (const [slot, id] of Object.entries(manifest.pictures && typeof manifest.pictures === 'object' ? manifest.pictures : {})) {
          const f = fileList.find(x => x.id === id && x.kind === 'picture');
          if (f && HOME_PICTURE(slot) && !UNSAFE_KEYS.has(slot)) { e.pictures[slot] = f.id; if (!puts.some(p => p.id === f.id)) puts.push(...record(f)); }
        }
      }
      for (const [part, kind] of [['slides', 'slides'], ['videos', 'video']]) {
        if (!parts.has(part)) continue;
        for (const f of fileList.filter(x => x.kind === kind)) {
          if (!e.content.includes(f.id)) e.content.push(f.id);
          puts.push(...record(f));
        }
      }
      if (parts.has('videos')) {
        // Videos already in this expo keep their place; the imported ones follow in the order of the file.
        const theirs = (Array.isArray(manifest.videoOrder) ? manifest.videoOrder : fileList.filter(f => f.kind === 'video').map(f => f.id))
          .filter(id => typeof id === 'string' && fileList.some(f => f.id === id && f.kind === 'video'));
        const mine = videosOf(e).map(f => f.id).filter(id => onDevice.has(id));
        e.videoOrder = intoNew ? theirs : [...mine, ...theirs.filter(id => !mine.includes(id))];
      }
      if (parts.has('slides') && Array.isArray(manifest.pins)) {
        e.pins = [...new Set([...e.pins, ...manifest.pins.filter(id => fileList.some(f => f.id === id && f.kind === 'slides'))])];
      }
      return { puts };
    });
    let added = 0;
    if (parts.has('contacts')) {
      const known = new Set(contacts.map(c => c.id));
      const event = findExpo(expoId).name;
      const fresh = (Array.isArray(manifest.contacts) ? manifest.contacts : [])
        .filter(c => c && typeof c.id === 'string' && c.id.length <= 64 && !known.has(c.id))
        .map(c => {
          const { photo, id, folder, ...fields } = cleanValue(c);
          const picture = typeof c.photo === 'string' ? blobs.get(c.photo) : undefined;
          return { ...fields, id: c.id, folder: expoId, event, photo: picture && picture.type.startsWith('image/') ? picture : undefined };
        });
      if (fresh.length) { await put('contacts', ...fresh); contacts = [...contacts, ...fresh]; added = fresh.length; }
    }
    if (parts.has('modes') && manifest.modes && typeof manifest.modes === 'object') {
      // The settings of the modes are taken; whether kiosk or attract mode is on stays as it is on this device.
      const taken = {};
      for (const [key, usual] of Object.entries(MODE_DEFAULTS)) {
        if (key === 'kiosk' || key === 'attract') continue;
        if (typeof manifest.modes[key] === typeof usual) taken[key] = cleanValue(manifest.modes[key]);
      }
      saveModes(taken);
    }
    $('#importDialog').close();
    importing = null;
    selectExpo(expoId);
    toast(`✓ Imported${added ? ` with ${plural(added, 'contact')}` : ''}`);
  } catch (error) {
    fail((error.name === 'QuotaExceededError' ? 'There is not enough space on this device. ' : 'The import stopped: ') + error.message);
  } finally {
    $('#importGo').disabled = false;
    $('#importGo').textContent = 'Import';
  }
};

/* ---------- Tap feedback on buttons */
const PRESSABLE = 'button, .button, .segmented label, a.tile, [role="button"]';
document.addEventListener('pointerdown', e => {
  const target = e.target.closest(PRESSABLE);
  if (!target || target.disabled || target.closest('[inert], #picScroll, #picScrollX') || target.querySelector('input:disabled')) return;
  const start = performance.now();
  target.classList.add('pressable', 'pressing');
  const release = () => {
    for (const type of ['pointerup', 'pointercancel']) removeEventListener(type, release, true);
    target.removeEventListener('pointerleave', release);
    // A quick tap still shows the press before the button springs back.
    setTimeout(() => target.classList.remove('pressing'), Math.max(0, 120 - (performance.now() - start)));
  };
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, release, true);
  target.addEventListener('pointerleave', release);
}, { passive: true });
// A button pressed with the keyboard (Enter or Space) gets the same feedback.
document.addEventListener('keydown', e => {
  if (e.repeat || !['Enter', ' '].includes(e.key)) return;
  const target = e.target.closest?.(PRESSABLE);
  if (!target || target.disabled) return;
  target.classList.add('pressable', 'pressing');
  setTimeout(() => target.classList.remove('pressing'), 140);
});

/* ---------- Colors ---------- */
const COLOR_SETS = [
  { name: 'Blue', accent: '#1d4ed8', accent2: '#4338ca' },
  { name: 'Green', accent: '#15803d', accent2: '#0f766e' },
  { name: 'Red', accent: '#b91c1c', accent2: '#9f1239' },
  { name: 'Orange', accent: '#c2410c', accent2: '#b45309' },
  { name: 'Teal', accent: '#0e7490', accent2: '#0369a1' },
  { name: 'Purple', accent: '#7e22ce', accent2: '#a21caf' },
  { name: 'Graphite', accent: '#334155', accent2: '#52525b' }
];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const toHex = parts => '#' + parts.map(n => Math.round(n).toString(16).padStart(2, '0')).join('');
const mix = (a, b, amount) => toHex(rgb(a).map((n, i) => n + (rgb(b)[i] - n) * amount));
function luminance(hex) {
  const [r, g, b] = rgb(hex).map(n => { n /= 255; return n <= .03928 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b;
}
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
// White or black, whichever is easier to read on the given color.
const textOn = hex => contrast(hex, '#ffffff') >= contrast(hex, '#000000') ? '#ffffff' : '#000000';
const validColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value ?? '') ? value : fallback;

function applyColors(settings) {
  const accent = validColor(settings.accent, DEFAULTS.accent);
  const accent2 = validColor(settings.accent2, DEFAULTS.accent2);
  const background = validColor(settings.background, '');
  const root = document.documentElement.style;
  root.setProperty('--blue', accent);
  root.setProperty('--on-blue', textOn(accent));
  root.setProperty('--alt', accent2);
  root.setProperty('--on-alt', textOn(accent2));
  if (background) {
    // Cards, lines and text are worked out from the background so everything stays readable.
    const dark = textOn(background) === '#ffffff';
    const text = dark ? '#f1f2f4' : '#16181d';
    root.setProperty('--bg', background);
    root.setProperty('--card', mix(background, '#ffffff', dark ? .08 : .7));
    root.setProperty('--line', mix(background, text, .2));
    root.setProperty('--text', text);
    root.setProperty('--muted', mix(background, text, .65));
    root.setProperty('--warn', dark ? '#f59e0b' : '#b45309');   // warnings stay readable on the chosen background
  } else {
    for (const name of ['--bg', '--card', '--line', '--text', '--muted', '--warn']) root.removeProperty(name);
  }
  // Links use the main color only where it can be read on the background.
  const page = background || getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  root.setProperty('--link', /^#[0-9a-f]{6}$/i.test(page) && contrast(accent, page) < 3 ? 'currentColor' : accent);
  document.querySelector('meta[name=theme-color]').content = accent;
  // Remembered so the next start shows the right colors at once.
  write('colors', { accent, accent2, background });
}
applyColors(read('colors', DEFAULTS));

function renderColors() {
  const settings = currentExpo().settings;
  $('[data-color=accent]').value = validColor(settings.accent, DEFAULTS.accent);
  $('[data-color=accent2]').value = validColor(settings.accent2, DEFAULTS.accent2);
  $('[data-color=background]').value = validColor(settings.background, '#f4f5f7');
  $('[data-color=background]').disabled = $('#autoBackground').checked = !settings.background;
  $('#swatches').replaceChildren(...COLOR_SETS.map(set => el('button', {
    type: 'button', className: 'swatch', ariaLabel: set.name + ' colors',
    ariaPressed: String(settings.accent === set.accent && settings.accent2 === set.accent2),
    onclick: () => setColors({ accent: set.accent, accent2: set.accent2 })
  }, el('i', { style: `background:${set.accent}` }), el('i', { style: `background:${set.accent2}` }), set.name)));
}

// Shows the new colors at once and saves them for the selected expo.
function setColors(changes) {
  const settings = currentExpo().settings;
  applyColors({ ...settings, ...changes });
  updateExpo(currentId, e => { Object.assign(e.settings, changes); })
    .then(renderColors)
    .catch(error => showError('The colors could not be saved: ' + error.message));
}

document.querySelectorAll('[data-color]').forEach(input => {
  // While dragging only the screen changes; the color is saved when the picker closes.
  input.oninput = () => applyColors({ ...currentExpo().settings, [input.dataset.color]: input.value });
  input.onchange = () => setColors({ [input.dataset.color]: input.value });
});
$('#autoBackground').onchange = e => setColors({ background: e.target.checked ? '' : $('[data-color=background]').value });
$('#resetColors').onclick = () => setColors({ accent: DEFAULTS.accent, accent2: DEFAULTS.accent2, background: '' });

/* ---------- Settings categories ---------- */
/* ---------- Display: wide screens (this device) ---------- */
const DISPLAY_SIZES = ['auto', '1.25', '1.5', '1.75', '2', '2.5', '3'];
let display = { wide: false, size: 'auto', ...read('display', {}) };
// The app is laid out for about 1100 pixels; on a wider screen it is made larger to fill it.
const displayZoom = () => !display.wide ? 1
  : display.size === 'auto' ? Math.min(3, Math.max(1, innerWidth / 1100)) : Number(display.size) || 1;
function applyDisplay() {
  document.body.classList.toggle('wide', !!display.wide);
  document.documentElement.style.setProperty('--wz', displayZoom().toFixed(3));
  if (!$('#settings').hidden) renderDisplay();
}
function renderDisplay() {
  if (!DISPLAY_SIZES.includes(display.size)) display.size = 'auto';
  $('#wideOn').checked = !!display.wide;
  $('#wideSize').value = display.size;
  $('#wideSize').disabled = !display.wide;
  const size = `${Math.round(innerWidth)} × ${Math.round(innerHeight)}`;
  $('#wideStatus').textContent = display.wide
    ? `This screen is ${size} pixels. Everything is shown at ${Math.round(displayZoom() * 100)}%.`
      + (display.size === 'auto' && displayZoom() === 1 ? ' The screen is not wider than the app, so nothing changes here.' : '')
    : `This screen is ${size} pixels. The app uses at most 1100 pixels of its width.`;
}
function saveDisplay(changes) { display = { ...display, ...changes }; write('display', display); applyDisplay(); renderDisplay(); }
$('#wideOn').onchange = e => saveDisplay({ wide: e.target.checked });
$('#wideSize').onchange = e => saveDisplay({ size: e.target.value });
let displayTimer;
addEventListener('resize', () => { clearTimeout(displayTimer); displayTimer = setTimeout(applyDisplay, 100); });
applyDisplay();

const SETTINGS_GROUPS = ['look', 'device'];
// Categories of earlier versions, so the one opened last still comes back.
const OLD_GROUPS = { form: 'look', follow: 'look', contacts: 'look', home: 'look', colors: 'look', display: 'device' };
// The button on Home opens the order of the sections in Settings › Home & colors.
$('#arrangeHome').onclick = function arrange() {
  if (pin() && !unlocked) return openPin({ mode: 'check', then: arrange });   // Settings asks for the staff PIN first
  showTab('settings');
  showSettingsGroup('look');
  requestAnimationFrame(() => $('#homeOrderBox').scrollIntoView({ block: 'start', behavior: 'smooth' }));
};
function showSettingsGroup(name) {
  name = OLD_GROUPS[name] ?? name;
  if (!SETTINGS_GROUPS.includes(name)) name = 'look';
  write('settingsGroup', name);   // the category opened last comes back next time
  document.querySelectorAll('.settingsGroup').forEach(group => { group.hidden = group.dataset.group !== name; });
  document.querySelectorAll('#settingsNav button').forEach(button => {
    button.setAttribute('aria-selected', String(button.dataset.group === name));
  });
  $('#settingsScope').hidden = name === 'device';
  $('#deviceScope').hidden = name !== 'device';
  if (name === 'device') renderDisplay();
  fitAll($('#settings'));
}
$('#settingsNav').onclick = e => {
  const button = e.target.closest('button');
  if (button) { showSettingsGroup(button.dataset.group); scrollTo(0, 0); }
};
showSettingsGroup(read('settingsGroup', 'form'));

/* ---------- Settings and start ---------- */
function renderSettings() {
  $('#settingsFor').textContent = currentExpo().name;
  $('#contactSettingsFor').textContent = currentExpo().name;
  renderLayoutImport();
  renderPinButtons();
  applyColors(currentExpo().settings);
  renderColors();
  renderSizes();
  renderHomeOrder();
  document.querySelectorAll('[data-setting]').forEach(input => {
    input.value = setting(input.dataset.setting) ?? '';
  });
  showFieldsSummary(setting('customFields'));
}
document.querySelectorAll('[data-setting]').forEach(input => {
  input.oninput = () => {
    saveSetting(input.dataset.setting, input.value);
    if (input.dataset.setting === 'customFields') showFieldsSummary(input.value);
  };
});

// Says in plain words what the contact form of this expo will show.
function showFieldsSummary(text) {
  const fields = parseFields(text);
  $('#fieldsSummary').textContent = fields.length
    ? '✓ The contact form of this expo shows: ' + fields.map(f => f.choices ? `${f.name} (choice of ${f.choices.length})` : f.name).join(', ') + '.'
    : 'No extra fields yet for this expo. The contact form shows only the standard fields.';
  $('#exampleFields').hidden = !!fields.length;
}
$('#exampleFields').onclick = () => {
  const box = $('[data-setting=customFields]');
  box.value = 'Country: Mexico, Switzerland, USA, Other\nIndustry\nTimeline: Now, This year, Later';
  box.dispatchEvent(new Event('input', { bubbles: true }));
  box.focus();
};

// Before version 1.18.3 the header, footer and background pictures had their own settings.
// They become the background pictures of their sections, so nothing is lost and each is changed in its ⚙.
async function movePicturesIntoSections() {
  const old = expos().filter(e => SLOTS.some(slot => e.pictures[slot]));
  if (!old.length) return;
  // Height of the title and the buttons now, so a picture that was behind both keeps about the same space.
  const tall = (selector, fallback) => Math.round($(selector).offsetHeight) || fallback;
  const titleHeight = tall('#titleBlock', 120) + 40, buttonsHeight = tall('#heroBlock', 180) + 40;
  for (const expo of old) {
    try {
      await updateExpo(expo.id, e => {
        const sections = { ...(e.settings.sections || {}) };
        const fade = slot => Number(e.settings[slot + 'Fade'] ?? DEFAULTS[slot + 'Fade']) || 0;
        const give = (part, id, look) => {
          if (e.pictures[sectionSlot(part)]) return;   // the section already has a picture of its own
          e.pictures[sectionSlot(part)] = id;
          sections[part] = { ...look, ...(sections[part] || {}) };
        };
        for (const slot of ['header', 'footer']) {
          if (e.pictures[slot]) give(slot, e.pictures[slot], { fade: fade(slot), fit: 'contain', picRadius: 16 });
        }
        if (e.pictures.background) {
          const look = { fade: fade('background'), fit: 'cover', radius: 24, pad: 20 };
          give('title', e.pictures.background, { ...look, height: titleHeight });
          give('buttons', e.pictures.background, { ...look, height: buttonsHeight });
        }
        for (const slot of SLOTS) delete e.pictures[slot];
        e.settings.sections = sections;
      });
    } catch (error) { console.warn('A picture could not be moved into its section', error); }
  }
  renderAll();
}

// Turns the data of earlier versions into expos. Nothing is deleted.
async function createFirstExpos() {
  const old = read('settings', {});
  const { event, ...settings } = old;
  const folders = sortedFiles('folder');
  // Earlier folders keep their id, so their contacts stay inside.
  const created = folders.length ? folders.map(f => makeExpo(f.name, settings, {}, f.id))
    : [makeExpo(event?.trim() || 'My first expo', settings)];
  const first = created.find(e => e.id === read('folder', '')) ?? created[0];
  first.content = files.filter(f => f.kind === 'video' || f.kind === 'slides').map(f => f.id);
  first.pins = read('pins', []).filter(id => first.content.includes(id));
  for (const slot of SLOTS) if (files.some(f => f.id === slot)) first.pictures[slot] = slot;
  await change('files', created);
  const ids = new Set(created.map(e => e.id));
  files = [...files.filter(f => !ids.has(f.id)), ...created];
  write('expo', first.id);
}

async function showStorage() {
  try {
    const { usage, quota } = await navigator.storage.estimate();
    const kept = await navigator.storage.persisted() || await navigator.storage.persist?.();
    $('#storage').textContent = `Storage used: ${(usage / 1e6).toFixed(0)} MB of about ${(quota / 1e9).toFixed(1)} GB available. ` +
      `Protected storage: ${kept ? 'yes' : notInstalled() ? 'no. ' + HOME_SCREEN_TIP : 'not confirmed; export contacts often'}.`;
  } catch { $('#storage').textContent = 'Storage information is not available.'; }
}

// Safari can clear the data of a website that is not on the Home Screen after some days without use.
// navigator.standalone exists only in Safari on iPad and iPhone.
const notInstalled = () => navigator.standalone === false;
const HOME_SCREEN_TIP = 'Add ExpoBooth to the Home Screen (Share › Add to Home Screen) and use it from there, so the iPad or iPhone keeps your contacts';

/* ---------- Version and updates ---------- */
const RELEASE = self.EXPOBOOTH_RELEASE;
const CHECK_EVERY = 60 * 60e3;

function renderVersion() {
  const updated = localDate(Date.parse(RELEASE.released));
  $('#appVersion').textContent = `ExpoBooth ${RELEASE.version} · Last updated ${updated}`;
  $('#versionInfo').textContent = `Version ${RELEASE.version}, last updated ${updated}.`;
  // All versions stay folded under one line until it is tapped.
  $('#versionSummary').textContent = `Release notes (${plural(RELEASE.notes.length, 'version')})`;
  $('#releaseNotes').replaceChildren(...RELEASE.notes.map((release, index) =>
    el('details', { open: index === 0 },
      el('summary', { textContent: `${release.version} · ${release.date}` }),
      el('ul', {}, ...release.changes.map(change => el('li', { textContent: change }))))));
}

// Reads the version number of the files on the website, bypassing every saved copy.
async function latestVersion() {
  const response = await fetch('version.js?check=' + Date.now(), { cache: 'no-store' });
  if (!response.ok) throw new Error(`the website answered ${response.status}`);
  const match = /version:\s*'([^']+)'/.exec(await response.text());
  if (!match) throw new Error('the version file could not be read');
  return match[1];
}

function offerUpdate(version) {
  const bar = $('#update');
  bar.hidden = false;
  bar.textContent = `Version ${version} is available. Tap here to update (it takes a few seconds).`;
  $('#updateNow').hidden = false;
}

// Progress of an update is shown both in the bar at the top and in Settings.
function updateProgress(text) {
  $('#update').textContent = text;
  $('#updateStatus').textContent = text;
}

async function checkForUpdates(manual) {
  const say = text => { if (manual) $('#updateStatus').textContent = text; };
  if (!navigator.onLine) return say(`No internet connection. You have version ${RELEASE.version}.`);
  say('Checking…');
  try {
    const latest = await latestVersion();
    write('lastCheck', Date.now());
    write('latest', latest);
    if (latest === RELEASE.version) {
      $('#update').hidden = true;
      $('#updateNow').hidden = true;
      return say(`You have the latest version (${RELEASE.version}). Checked ${localDate(Date.now())}.`);
    }
    offerUpdate(latest);
    say(modes.kiosk || modes.attract ? `Version ${latest} is available. Tap "Update now".`
      : `Version ${latest} is available. Tap "Update now" or the bar at the top of the screen.`);
  } catch (error) { say('Could not check for updates: ' + error.message + '.'); }
}

// The offline worker is registered with the version in its address. A new version therefore always
// means a new worker that downloads fresh files; 'none' stops the browser from using copies it kept.
const workerUrl = version => 'sw.js?v=' + encodeURIComponent(version);
const registerWorker = version =>
  navigator.serviceWorker.register(workerUrl(version), { updateViaCache: 'none' });

// Waits until the worker of the given version has downloaded all app files.
function workerReady(registration, version) {
  const wanted = worker => worker?.scriptURL.endsWith(workerUrl(version));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('the download took too long')), 90e3);
    const finish = (settle, value) => { clearTimeout(timer); settle(value); };
    const follow = worker => {
      if (['installed', 'activating', 'activated'].includes(worker.state)) return finish(resolve, worker);
      worker.addEventListener('statechange', () => {
        if (['installed', 'activating', 'activated'].includes(worker.state)) finish(resolve, worker);
        if (worker.state === 'redundant') finish(reject, new Error('the new files could not be downloaded'));
      });
    };
    const find = () => {
      const worker = [registration.installing, registration.waiting, registration.active].find(wanted);
      if (worker) follow(worker);
      return !!worker;
    };
    if (!find()) registration.addEventListener('updatefound', find);
  });
}

// Downloads the new files, lets the new version take over and reloads the page.
// Contacts and files are not touched: they live in the iPad's storage, not in the app files.
async function installUpdate() {
  const bar = $('#update');
  if (document.querySelector('dialog[open]') || bar.dataset.busy) return;
  bar.dataset.busy = 'yes';
  updateProgress('Downloading the update…');
  try {
    if (!navigator.serviceWorker) return location.reload();
    const latest = await latestVersion();
    write('latest', latest);
    if (latest === RELEASE.version) { bar.hidden = $('#updateNow').hidden = true; return; }
    const worker = await workerReady(await registerWorker(latest), latest);
    updateProgress('Starting the new version…');
    if (worker.state !== 'installed') return location.reload();
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    worker.postMessage('skipWaiting');
  } catch (error) {
    updateProgress(`Update failed: ${error.message}. Check the internet connection and try again.`);
  } finally { delete bar.dataset.busy; }
}
$('#update').onclick = $('#updateNow').onclick = installUpdate;
$('#checkUpdates').onclick = () => checkForUpdates(true);

function autoCheck() {
  // A newer version seen earlier stays offered until it is installed.
  const seen = read('latest', '');
  if (seen && seen !== RELEASE.version) offerUpdate(seen);
  if (Date.now() - read('lastCheck', 0) > CHECK_EVERY) checkForUpdates(false);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) autoCheck(); });

async function offline() {
  const status = $('#offline');
  if (!('serviceWorker' in navigator)) { status.textContent = '⚠ Offline use is not available here. Open the https link.'; return; }
  try {
    const registration = await registerWorker(RELEASE.version);
    // A worker of this same version waiting in the background can take over at once:
    // it holds exactly the files that are already running.
    workerReady(registration, RELEASE.version).then(worker => {
      if (worker.state === 'installed') worker.postMessage('skipWaiting');
    }).catch(() => { /* the current worker keeps working */ });
    await navigator.serviceWorker.ready;
    status.textContent = '✓ App ready to work offline';
    if (notInstalled()) { status.textContent = '⚠ ' + HOME_SCREEN_TIP + '.'; status.className = 'warn'; }
  } catch { status.textContent = '⚠ Offline setup failed. Connect to the internet and reopen the app.'; }
}

async function start() {
  showTab('home');
  renderVersion();
  offline();
  autoCheck();
  navigator.storage?.persist?.().catch(() => {});
  // Nothing can be edited until the saved data is loaded.
  $('main').inert = true;
  try {
    [files, contacts] = await Promise.all([getAll('files'), getAll('contacts')]);
    if (!expos().length) await createFirstExpos();
    pruneThumbs();
    selectExpo(read('expo', ''));
    await movePicturesIntoSections();
    $('main').inert = false;
    document.body.dataset.ready = 'yes';
  } catch (error) {
    showError('Saved data could not be opened. Close the app and open it again. ' + error.message);
  }
}
start();
