/*
  Expenses Report app - main script. It runs entirely in the browser: there is no server.

  Sections, top to bottom:
    1. Basic helpers            9. Downloads, PDF preview, ZIP, PDF export
    2. State (S, ITEMS)        10. Language (English / Spanish)
    3. Current report          11. Settings tab, tabs, updates
    4. Storage                 12. Currency lists
    5. Files and dialogs       13. Hotel and flight dates
    6. Report list and fields  14. PDF header and logo
    7. Archiving               15. Colors
    8. Expense form and list   16. Startup

  Things worth knowing:
    - $('some-id') is a shortcut for document.getElementById('some-id').
    - S holds the settings and the list of reports (saved in localStorage).
    - ITEMS[reportId] holds the expenses of each report, with their ticket and invoice files
      (saved in IndexedDB, key 'items:' + reportId).
    - Every text shown to the user is written in English here; translations.js translates it.
    - The PDF header comes from config.js and the logo from logo.png (owner-only files).
    - Release notes are in releases.js (RELEASES).
    - Publishing a new version: add the notes to releases.js, change BUILD below, the ?v= date of the files in index.html and its marker comment,
      and V in sw.js.
*/

// Date and time of this version. It is shown in the footer and compared by Check for updates.
const BUILD = '2026-12-05T02:12Z';

// Release notes live in releases.js (loaded before this file). The first entry is the installed version.
const VERSION = RELEASES[0].v;

// ---------------------------------------------------------------------------
// 1. BASIC HELPERS
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id),
  KEY = 'expense-report-v2',
  OLD = 'expense-report-v1';
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const mon = () => new Date().toISOString().slice(0, 7),
  pad = (n, l = 3) => String(n).padStart(l, '0');
let S = null,
  ITEMS = {},
  DB = null,
  LEG = null,
  tks = [],
  invs = [];
try {
  S = JSON.parse(localStorage.getItem(KEY));
} catch (e) {}
if (!S) {
  S = { p: { name: '', id: '', approver: '', cur: 'USD' }, seq: 1, cur: null, reports: [] };
  try {
    const o = JSON.parse(localStorage.getItem(OLD));
    if (o && o.hdr) {
      const h = o.hdr,
        r = {
          id: 'r' + Date.now(),
          no: o.seq || 1,
          period: h.period || mon(),
          reason: h.reason || '',
        };
      S.p = { name: h.name || '', id: h.id || '', approver: h.approver || '', cur: h.cur || 'USD' };
      S.reports.push(r);
      S.cur = r.id;
      S.seq = r.no + 1;
      ITEMS[r.id] = o.items || [];
      LEG = r.id;
    }
  } catch (e) {}
}
// ---------------------------------------------------------------------------
// 3. CURRENT REPORT, LANGUAGE AND DEFAULTS
// VIEW lets the Archived tab show an archived report without selecting it.
// ---------------------------------------------------------------------------
let LANG = S.lang || (/^es/i.test(navigator.language || '') ? 'es' : 'en');
S.lang = LANG;
let VIEW = null,
  ARCHV = null;
const R = () => S.reports.find((r) => r.id === (VIEW || S.cur)),
  IT = () => {
    const k = VIEW || S.cur;
    return ITEMS[k] || (ITEMS[k] = []);
  };
const pre = () => (S.p.id || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'XX';
const rno = (r) => pre() + '-' + pad(r.no),
  rname = (r) => (LANG === 'es' ? 'Reporte de Gastos ' : 'Expenses Report ') + rno(r);
// Creates the next numbered report (SR3-001, SR3-002, ...) and selects it.
function newReport() {
  while (S.reports.some((r) => r.no === S.seq)) S.seq++;
  const r = {
    id: 'r' + Date.now(),
    no: S.seq,
    period: mon(),
    reason: '',
    rev: 1,
    updated: new Date().toISOString(),
  };
  S.seq++;
  S.reports.push(r);
  S.cur = r.id;
  ITEMS[r.id] = [];
  saveMeta();
}
if (!S.reports.length) newReport();
if (!R() || R().arch) {
  const a = S.reports.find((r) => !r.arch);
  if (a) S.cur = a.id;
  else newReport();
}
// ---------------------------------------------------------------------------
// 3b. DEFAULT EXPENSE TYPES AND CURRENCIES
// The defaults cannot be edited; users can add their own types and currencies.
// ---------------------------------------------------------------------------
const DEFTYPES = [
    'Breakfast',
    'Lunch',
    'Dinner',
    'Flight',
    'Hotel',
    'Gasoline',
    'Transport',
    'Others',
  ],
  DEFES = ['Desayuno', 'Comida', 'Cena', 'Vuelo', 'Hotel', 'Gasolina', 'Transporte', 'Otros'],
  OLDT = [
    ['Breakfast', 'Lunch', 'Dinner', 'Snack'],
    ['Desayuno', 'Comida', 'Cena', 'Snack'],
  ],
  defT = () => [...(LANG === 'es' ? DEFES : DEFTYPES)],
  isDef = (t) => DEFTYPES.includes(t) || DEFES.includes(t);
if (
  !Array.isArray(S.types) ||
  !S.types.length ||
  OLDT.some((o) => o.length === S.types.length && o.every((x, i) => x === S.types[i]))
)
  S.types = defT();
else {
  const idx = (t) => {
      const k = DEFTYPES.indexOf(t);
      return k >= 0 ? k : DEFES.indexOf(t);
    },
    have = new Set(S.types.map(idx).filter((k) => k >= 0));
  defT().forEach((t, k) => {
    if (!have.has(k)) S.types.push(t);
  });
}
if (S.v !== 2) {
  S.base = 'MXN';
  S.v = 2;
}
const DEFCURS = ['MXN', 'CHF', 'USD', 'EUR'];
if (!Array.isArray(S.currs)) S.currs = [];
if (S.base && !DEFCURS.includes(S.base) && !S.currs.includes(S.base)) S.currs.push(S.base);
const allCurs = () => [...DEFCURS, ...S.currs.filter((c) => !DEFCURS.includes(c))];
S.reports.forEach((r) => {});
// ---------------------------------------------------------------------------
// 4. STORAGE
// Settings and the report list go to localStorage; tickets and invoices (big files) go to IndexedDB.
// ---------------------------------------------------------------------------
// Opens the IndexedDB database where tickets and invoices are stored.
function idb() {
  return new Promise((r) => {
    try {
      const q = indexedDB.open('exp-rep', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('s');
      q.onsuccess = () => r(q.result);
      q.onerror = () => r(null);
    } catch (e) {
      r(null);
    }
  });
}
const rq = (m, mode, ...a) =>
  new Promise((r) => {
    try {
      const q = DB.transaction('s', mode)
        .objectStore('s')
        [m](...a);
      q.onsuccess = () => r(q.result);
      q.onerror = () => r();
    } catch (e) {
      r();
    }
  });
async function getI(k) {
  if (DB) return rq('get', 'readonly', k);
  try {
    return JSON.parse(localStorage.getItem('i:' + k));
  } catch (e) {}
}
function putI(k, v) {
  if (DB) return rq('put', 'readwrite', v, k);
  try {
    localStorage.setItem('i:' + k, JSON.stringify(v));
  } catch (e) {
    $('x-msg').textContent = 'Storage is full: export a report and delete it.';
  }
}
function delI(k) {
  if (DB) return rq('delete', 'readwrite', k);
  try {
    localStorage.removeItem('i:' + k);
  } catch (e) {}
}
// Saves settings and the report list (small data) to localStorage.
function saveMeta() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {}
}
// Saves the expenses of the selected report, with their files, to IndexedDB.
function save() {
  const r = R();
  if (r) r.exp = false;
  touch(r);
  saveMeta();
  putI('items:' + S.cur, IT());
}
// ---------------------------------------------------------------------------
// 5. FILES AND DIALOGS
// Reading ticket/invoice files, and the in-page confirmation box and picture viewer.
// ---------------------------------------------------------------------------
// Reads a photo, shrinks it to 1100 px and compresses it as JPEG to save space.
function img(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => {
      const im = new Image();
      im.onerror = rej;
      im.onload = () => {
        const m = 1100,
          k = Math.min(1, m / Math.max(im.width, im.height)),
          w = Math.round(im.width * k),
          h = Math.round(im.height * k),
          c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(im, 0, 0, w, h);
        res({ d: c.toDataURL('image/jpeg', 0.6), w, h });
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
const fdata = (f) =>
  new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.onerror = rej;
    fr.readAsDataURL(f);
  });
// Opens a PDF file attached to an expense (ticket or invoice) in the full-screen preview.
function previewFile(f) {
  if (!f || !f.b) return;
  try {
    const [head, data] = f.b.split(','),
      bin = atob(data),
      u = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    const type = (head.match(/^data:([^;]+)/) || [])[1] || 'application/pdf';
    preview(new Blob([u], { type }), f.name);
  } catch (e) {
    toast('Could not open the file.');
  }
}
const PDFTHUMB =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="72"><rect width="56" height="72" fill="#ccc"/><text x="28" y="42" font-size="14" text-anchor="middle" fill="#444">PDF</text></svg>',
  );
const hasPdf = (i) => i.invs.some((f) => f.pdf || f.d),
  hasXml = (i) => i.invs.some((f) => f.xml);
// Reads an invoice file (PDF or XML) so it can be attached to an expense.
async function readInv(file, xml) {
  const isX = /\.xml$/i.test(file.name) || /xml/.test(file.type),
    isP = file.type === 'application/pdf' || /\.pdf$/i.test(file.name),
    isI = file.type.startsWith('image/');
  if (!isI && !isP && !(xml && isX)) throw new Error('type');
  if (isI) {
    const o = await img(file);
    return { name: file.name, ...o };
  }
  return { name: file.name, pdf: isP, xml: isX, b: await fdata(file) };
}
// Shows the in-page confirmation box (window.confirm is blocked on published pages).
// alt = { label, fn } (or a list of them) adds more buttons (for example "Update without backup").
function ask(msg, label, fn, alt) {
  $('dlg-t').textContent = msg;
  $('dlg').style.display = 'flex';
  setButtons(label, fn, alt ? [].concat(alt) : []);
}
// Sets the dialog buttons: Cancel, the extra ones, and the main one (last). Each closes the dialog.
function setButtons(label, fn, alts, onCancel) {
  const close = () => ($('dlg').style.display = 'none');
  document.querySelectorAll('#dlg .dlg-x').forEach((b) => b.remove());
  alts.forEach((a, k) => {
    const b = document.createElement('button');
    b.className = 'dlg-x';
    if (k === 0) b.id = 'dlg-alt';
    b.textContent = a.label;
    b.onclick = () => {
      close();
      a.fn();
    };
    $('dlg-ok').before(b);
  });
  $('dlg-ok').textContent = label;
  $('dlg-ok').onclick = () => {
    close();
    fn();
  };
  $('dlg-no').onclick = () => {
    close();
    if (onCancel) onCancel();
  };
}
function open(src) {
  $('view').firstElementChild.src = src;
  $('view').style.display = 'flex';
}
$('view').onclick = () => {
  $('view').style.display = 'none';
};
// ---------------------------------------------------------------------------
// 6. REPORT LIST AND REPORT FIELDS
// The report selector, new/delete report, and the fields of the selected report.
// ---------------------------------------------------------------------------
function refTitle() {
  const t = rname(R());
  $('title').textContent = t;
  document.title = t;
}
function renderSel() {
  const cur = S.reports.find((r) => r.id === S.cur);
  if ($('rep-ver')) $('rep-ver').textContent = cur ? L('Report ', 'Reporte ') + verText(cur) : '';
  const o = S.reports.filter((r) => !r.arch).sort((a, b) => a.no - b.no);
  $('sel').innerHTML = o
    .map(
      (r) =>
        `<option value="${esc(r.id)}"${r.id === S.cur ? ' selected' : ''}>${esc(rname(r))} · ${esc(r.period)} · ${(ITEMS[r.id] || []).length} exp. · v${revOf(r)}${r.exp ? ' · exported' : ''}</option>`,
    )
    .join('');
}
function showAdv() {
  $('adv-wrap').hidden = !$('h-adv').checked;
}
function fillRep() {
  $('h-period').value = R().period || '';
  $('h-reason').value = R().reason || '';
  $('h-adv').checked = !!R().adv;
  $('h-advform').value = R().advForm || '';
  showAdv();
}
$('h-adv').onchange = () => {
  const r = R();
  r.adv = $('h-adv').checked;
  r.exp = false;
  touch(r);
  saveMeta();
  showAdv();
  renderSel();
  gate();
};
// Enables or disables the export buttons and shows what is still missing.
function gate() {
  const it = IT(),
    r = R(),
    need = [];
  if (!S.p.id.trim()) need.push('user ID');
  if (!(r.reason || '').trim()) need.push('reason');
  if (r.adv && !(r.advForm || '').trim()) need.push('advance payment form');
  const noTk = missingTickets(it);
  $('export').disabled = !it.length || need.length > 0 || noTk.length > 0;
  $('zip').disabled = !it.length || noTk.length > 0;
  $('all').disabled = $('export').disabled;
  $('x-hint').textContent =
    (need.length ? 'Also required before export: ' + need.join(' and ') + '.' : '') +
    (noTk.length
      ? (need.length ? ' ' : '') +
        L(
          `Expense(s) without a ticket: #${noTk.join(', #')}.`,
          `Gasto(s) sin ticket: #${noTk.join(', #')}.`,
        )
      : '');
}
// Numbers (01, 02...) of the expenses that have no ticket file. Export is blocked while any exist.
function missingTickets(it) {
  return it.map((i, k) => (i.tickets && i.tickets.length ? null : pad(k + 1, 2))).filter(Boolean);
}
[
  ['h-name', 'name'],
  ['h-id', 'id'],
  ['h-approver', 'approver'],
].forEach(([i, k]) => {
  $(i).value = S.p[k] || '';
  $(i).oninput = () => {
    S.p[k] = $(i).value;
    saveMeta();
    refTitle();
    renderSel();
    gate();
  };
});
[
  ['h-period', 'period'],
  ['h-reason', 'reason'],
  ['h-advform', 'advForm'],
].forEach(([i, k]) => {
  $(i).oninput = () => {
    R()[k] = $(i).value;
    R().exp = false;
    touch(R());
    saveMeta();
    renderSel();
    gate();
  };
});
$('h-seq').value = S.seq;
$('h-seq').oninput = () => {
  S.seq = Math.max(1, parseInt($('h-seq').value) || 1);
  saveMeta();
};
// Clears the New expense form.
function resetForm() {
  tks = [];
  invs = [];
  drawPrev();
  drawInv();
  $('f-dc').checked = false;
  $('f-cur').selectedIndex = 0;
  $('f-famt').value = '';
  syncFx();
  $('f-sd').value = '';
  $('f-ed').value = '';
  $('f-tip').checked = false;
  $('tip-wrap').hidden = true;
  $('f-tipamt').value = '';
  $('f-desc').value = '';
  $('f-amt').value = '';
  ['f-ticket', 'f-ticket2', 'f-ticket3', 'f-inv'].forEach((i) => ($(i).value = ''));
  $('f-err').textContent = '';
}
$('sel').onchange = () => {
  S.cur = $('sel').value;
  saveMeta();
  resetForm();
  fillRep();
  $('x-msg').textContent = '';
  render();
};
$('newr').onclick = () => {
  newReport();
  $('h-seq').value = S.seq;
  resetForm();
  fillRep();
  $('x-msg').textContent = '';
  render();
};
$('delr').onclick = () => {
  const r = R(),
    n = IT().length;
  ask(
    `Delete ${rname(r)} with its ${n} expense(s) and all their ticket and invoice files? This cannot be undone. Export the PDF and ZIP first if you still need them.`,
    'Delete report',
    () => {
      S.reports = S.reports.filter((x) => x.id !== r.id);
      delete ITEMS[r.id];
      delI('items:' + r.id);
      {
        const a = S.reports.filter((x) => !x.arch).sort((x, y) => x.no - y.no);
        if (!a.length) newReport();
        else S.cur = a[0].id;
      }
      saveMeta();
      $('h-seq').value = S.seq;
      resetForm();
      fillRep();
      render();
    },
  );
};
// ---------------------------------------------------------------------------
// 6b. REPORT VERSIONS, SAVE TO FILE AND OPEN FROM FILE
// Every report has a version number (rev) and the date of its last change (updated).
// The version goes up once each time the report is changed after it was opened, saved to a file
// or imported, so the version in a file can be compared with the one on the device.
// ---------------------------------------------------------------------------
const BUMPED = new Set(); // reports whose version already went up in this editing session
// Text in the current language (for messages built from several parts).
function L(en, es) {
  return LANG === 'es' ? es : en;
}
// Same as L(), for code where a local variable is already called L (render()).
function tl(en, es) {
  return L(en, es);
}
function revOf(r) {
  return r.rev || 1;
}
function fmtWhen(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(LANG === 'es' ? 'es-MX' : 'en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch (e) {
    return '';
  }
}
// "version 3 · 2 Dec 2026, 21:10"
function verText(r) {
  const w = fmtWhen(r.updated);
  return L('version ', 'versión ') + revOf(r) + (w ? ' · ' + w : '');
}
// Call whenever a report changes: raises its version (once per editing session) and its date.
function touch(r) {
  if (!r) return;
  if (!BUMPED.has(r.id)) {
    r.rev = revOf(r) + 1;
    BUMPED.add(r.id);
  }
  r.updated = new Date().toISOString();
  showBackupReminder(); // a change may make the backup notice appear
}
// The saved-file contents of one report.
// sync = true when the file is meant for another device: both copies are then "in sync" (base),
// so later changes on either side can be detected. A security backup does not count as a sync.
function reportData(r, sync = true) {
  BUMPED.delete(r.id); // the next change after saving makes a new version
  if (sync) r.base = revOf(r);
  return {
    app: 'expenses-report',
    format: 2,
    appVersion: VERSION,
    saved: new Date().toISOString(),
    profile: S.p,
    report: Object.assign({}, r, { rev: revOf(r) }),
    items: ITEMS[r.id] || [],
  };
}
// Report number as the file names it (SR3-004), using the user ID saved in the file.
function fileNo(d) {
  const id = ((d.profile && d.profile.id) || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return (id || pre()) + '-' + pad(d.report.no || 0);
}
function fileName(d) {
  return (LANG === 'es' ? 'Reporte de Gastos ' : 'Expenses Report ') + fileNo(d);
}
function reportFileName(r) {
  return `${rname(r)} (v${revOf(r)}).json`;
}
// Save the selected report (fields, expenses, tickets and invoices) to a file, so the same
// report can be opened and continued on another device.
$('saver').onclick = () => {
  const r = R();
  if (!r) return;
  const blob = new Blob([JSON.stringify(reportData(r))], { type: 'application/json' });
  saveMeta();
  fileReady(blob, reportFileName(r));
};
// Export every archived report as its own .json file, all inside one ZIP.
$('arch-all').onclick = async () => {
  const a = S.reports.filter((r) => r.arch).sort((x, y) => x.no - y.no);
  if (!a.length) return toast(L('There are no archived reports.', 'No hay reportes archivados.'));
  if (!window.JSZip)
    return toast('The ZIP tool did not load. Check your connection and reload the page.');
  const btn = $('arch-all'),
    lbl = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Preparing ZIP...';
  try {
    const blob = await zipReports(a);
    const day = new Date().toISOString().slice(0, 10);
    fileReady(blob, `${L('Archived reports', 'Reportes archivados')} ${pre()} ${day}.zip`);
  } catch (e) {
    toast('Could not create the file: ' + ((e && e.message) || e), 9000);
  } finally {
    btn.textContent = lbl;
    btn.disabled = false;
  }
};
// One ZIP with a .json file per report (+ settings.json when withSettings is true).
async function zipReports(list, withSettings) {
  const z = new JSZip();
  list.forEach((r) => z.file(reportFileName(r), JSON.stringify(reportData(r, !withSettings))));
  saveMeta();
  if (withSettings)
    z.file(
      'settings.json',
      JSON.stringify({
        app: 'expenses-report-settings',
        appVersion: VERSION,
        saved: new Date().toISOString(),
        p: S.p,
        seq: S.seq,
        types: S.types,
        currs: S.currs,
        base: S.base,
        accent: S.accent,
        theme: S.theme,
      }),
    );
  return z.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
// SECURITY BACKUP: every report (open and archived) with its tickets and invoices, plus the
// settings, in one ZIP. It is restored with "Restore from backup" / "Open reports from file".
// onClose (optional) runs when the user closes the Share / Download box.
async function createBackup(onClose) {
  if (!window.JSZip) {
    toast('The ZIP tool did not load. Check your connection and reload the page.');
    return false;
  }
  const btn = $('bk-make'),
    lbl = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Preparing ZIP...';
  try {
    const list = [...S.reports].sort((x, y) => x.no - y.no);
    const blob = await zipReports(list, true);
    const now = new Date(),
      stamp = now.toISOString().slice(0, 16).replace('T', ' ').replace(':', '');
    S.lastBackup = now.toISOString();
    saveMeta();
    showBackupInfo();
    fileReady(blob, `${L('Backup', 'Respaldo')} ${pre()} ${stamp}.zip`, onClose);
    return true;
  } catch (e) {
    toast('Could not create the file: ' + ((e && e.message) || e), 9000);
    return false;
  } finally {
    btn.textContent = lbl;
    btn.disabled = false;
  }
}
function showBackupInfo() {
  $('bk-last').textContent =
    (S.lastBackup
      ? L('Last backup on this device: ', 'Último respaldo en este dispositivo: ') +
        fmtWhen(S.lastBackup)
      : L(
          'No backup has been created on this device yet.',
          'Aún no se ha creado un respaldo en este dispositivo.',
        )) +
    (STORE_OK === true
      ? L(
          ' · Storage protected on this device.',
          ' · Almacenamiento protegido en este dispositivo.',
        )
      : STORE_OK === false
        ? L(
            ' · The browser may delete data if the device runs out of space: keep backups.',
            ' · El navegador podría borrar datos si el dispositivo se queda sin espacio: mantén respaldos.',
          )
        : '');
  showBackupReminder();
}
// ---- Backup reminder ------------------------------------------------------
// A notice on the Reports tab (no buttons: backups are made in Settings → Security backup).
// Shown only when reports were changed after the last backup AND that backup is 7+ days old,
// or when there are expenses and no backup was ever made.
var REMIND_DAYS = 7; // var (not const): save() may run before this line at startup
function backupDue() {
  const hasData = S.reports.some((r) => (ITEMS[r.id] || []).length);
  if (!hasData) return false;
  if (!S.lastBackup) return true;
  const old = Date.now() - new Date(S.lastBackup).getTime() >= REMIND_DAYS * 864e5;
  const changed = S.reports.some((r) => (r.updated || '') > S.lastBackup);
  return old && changed;
}
function showBackupReminder() {
  const b = $('bk-remind');
  if (!b) return;
  if (!backupDue()) return (b.hidden = true);
  b.textContent = S.lastBackup
    ? L(
        `Your reports changed and the last security backup is more than ${REMIND_DAYS} days old (${fmtWhen(S.lastBackup)}). Create a new one in Settings → Security backup.`,
        `Tus reportes cambiaron y el último respaldo de seguridad tiene más de ${REMIND_DAYS} días (${fmtWhen(S.lastBackup)}). Crea uno nuevo en Ajustes → Respaldo de seguridad.`,
      )
    : L(
        'You have not made a security backup yet. Your reports are only saved on this device. Create one in Settings → Security backup.',
        'Aún no has hecho un respaldo de seguridad. Tus reportes solo están guardados en este dispositivo. Créalo en Ajustes → Respaldo de seguridad.',
      );
  b.hidden = false;
}
// ---- Persistent storage ---------------------------------------------------
// Asks the browser not to delete this app's data when the device is low on space.
// STORE_OK: true = granted, false = not granted, null = not supported.
let STORE_OK = null;
async function askPersist() {
  try {
    if (!navigator.storage || !navigator.storage.persist) return;
    STORE_OK = (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch (e) {
    STORE_OK = null;
  }
  showBackupInfo();
}
$('bk-make').onclick = () => createBackup();
// Restores the settings saved in a backup (types, currencies, colors; employee data only if empty).
function applySettings(st) {
  ['types', 'currs', 'base', 'accent', 'theme'].forEach((k) => {
    if (st[k] !== undefined) S[k] = st[k];
  });
  const p = st.p || {};
  ['name', 'id', 'approver'].forEach((k) => {
    if (!(S.p[k] || '').trim() && p[k]) S.p[k] = p[k];
  });
  S.seq = Math.max(S.seq, st.seq || 1);
  $('h-name').value = S.p.name;
  $('h-id').value = S.p.id;
  $('h-approver').value = S.p.approver;
  $('h-seq').value = S.seq;
  if (typeof applyColors === 'function') applyColors();
  if (typeof renderTypes === 'function') renderTypes();
  if (typeof fillTypes === 'function') fillTypes();
  if (typeof renderCurs === 'function') renderCurs();
}
// Reads a .json report file or a .zip with several of them. Returns the valid reports found.
async function readReportFiles(file) {
  const ok = (d) =>
    d && d.app === 'expenses-report' && d.report && d.report.id && Array.isArray(d.items);
  const out = [];
  if (/\.zip$/i.test(file.name) || /zip/.test(file.type)) {
    if (!window.JSZip) throw new Error('zip');
    const z = await JSZip.loadAsync(file);
    for (const n of Object.keys(z.files)) {
      if (z.files[n].dir || !/\.json$/i.test(n) || /(^|\/)\._/.test(n)) continue;
      try {
        const d = JSON.parse(await z.files[n].async('string'));
        if (ok(d)) out.push(d);
        else if (d && d.app === 'expenses-report-settings') out.settings = d;
      } catch (e) {}
    }
  } else {
    try {
      const d = JSON.parse(await file.text());
      if (ok(d)) out.push(d);
    } catch (e) {}
  }
  return out;
}
// An empty report (no expenses and no reason), like the blank report a new device starts with.
function isBlank(x) {
  return !(ITEMS[x.id] || []).length && !(x.reason || '').trim();
}
// The next report number nobody uses on this device.
function nextFreeNo() {
  return Math.max(S.seq, ...S.reports.map((x) => (x.no || 0) + 1));
}
// Compares the report in a file with the one on this device. kind is:
//   'new'      not on this device ('dup' = a DIFFERENT report on this device has the same number)
//   'newer'    only the file changed since the two copies were last in sync
//   'older'    only this device changed (the file is out of date)
//   'same'     nothing changed
//   'conflict' BOTH copies changed since they were last in sync (edited on two devices)
// "In sync" = report.base: the version the copy had when it was last saved to a file or imported.
function compareReport(d) {
  const f = d.report,
    dev = S.reports.find((x) => x.id === f.id);
  if (!dev) {
    const dup = S.reports.find((x) => x.no === f.no && !isBlank(x));
    return { kind: 'new', f, dev, dup };
  }
  const fr = revOf(f),
    dr = revOf(dev),
    fu = f.updated || '',
    du = dev.updated || '';
  let kind;
  if (fr === dr && fu === du) kind = 'same';
  else if (dev.base != null) {
    const devChanged = dr > dev.base,
      fileChanged = fr > dev.base;
    if (devChanged && fileChanged) kind = 'conflict';
    else if (fileChanged) kind = 'newer';
    else if (devChanged) kind = 'older';
    else kind = fu > du ? 'newer' : 'older';
  } else {
    // reports saved before v1.10.0 have no base: compare versions and dates only
    kind = fr > dr || (fr === dr && fu > du) ? 'newer' : 'older';
  }
  return { kind, f, dev };
}
// Puts one report from a file on this device. opts.no gives it another number; opts.copy adds it
// as a separate report (new internal id) instead of replacing the one with the same id.
async function applyReport(d, keepArch, opts = {}) {
  const r = Object.assign({}, d.report);
  if (opts.copy) r.id = 'r' + Date.now() + Math.floor(Math.random() * 1000);
  if (!keepArch) r.arch = false;
  r.rev = revOf(r);
  r.base = r.rev; // both copies are now in sync
  const i = S.reports.findIndex((x) => x.id === r.id);
  if (i >= 0) r.no = S.reports[i].no; // a report keeps its number on this device
  if (opts.no) r.no = opts.no;
  if (i >= 0) S.reports[i] = r;
  else S.reports.push(r);
  BUMPED.delete(r.id);
  // An empty report with the same number (for example the blank report a new install starts
  // with) is removed, so the number is not shown twice.
  S.reports
    .filter((x) => x.id !== r.id && x.no === r.no && isBlank(x))
    .forEach((x) => {
      S.reports = S.reports.filter((y) => y !== x);
      delete ITEMS[x.id];
      delI('items:' + x.id);
    });
  const p = d.profile || {};
  if (!S.p.id.trim() && p.id) {
    S.p.name = p.name || S.p.name;
    S.p.id = p.id;
    S.p.approver = p.approver || S.p.approver;
    $('h-name').value = S.p.name;
    $('h-id').value = S.p.id;
    $('h-approver').value = S.p.approver;
  }
  S.seq = Math.max(S.seq, (r.no || 0) + 1);
  $('h-seq').value = S.seq;
  const items = JSON.parse(JSON.stringify(d.items));
  items.forEach(normItem);
  byDate(items);
  ITEMS[r.id] = items;
  await putI('items:' + r.id, items);
  if (!r.arch) S.cur = r.id;
  return r;
}
function refreshAll() {
  if (!S.reports.some((x) => x.id === S.cur && !x.arch)) {
    const a = S.reports.find((x) => !x.arch);
    if (a) S.cur = a.id;
    else newReport(); // every device always has one open report
  }
  saveMeta();
  fillRep();
  renderSel();
  resetForm();
  render();
  renderArch();
}
// "SR3-006" for a report from a file, with another number
function noAs(d, no) {
  return fileNo({ profile: d.profile, report: { no } });
}
// Open a report file (.json) or several reports (.zip). Each report is checked first.
async function openReports(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let list = [];
  try {
    list = await readReportFiles(file);
  } catch (err) {
    return toast('The ZIP tool did not load. Check your connection and reload the page.');
  }
  if (!list.length && !list.settings)
    return toast('This file is not a saved report from this app.');
  const fromZip = list.length > 1 || /\.zip$/i.test(file.name);
  if (!fromZip) return openOne(list[0]);
  return openMany(list, list.settings);
}
// One report: explain how it compares and ask whenever something would be replaced or duplicated.
function openOne(d) {
  const c = compareReport(d),
    name = c.dev ? rname(c.dev) : fileName(d), // the name it has on this device
    fv = verText(c.f);
  const done = (r) => {
    refreshAll();
    toast(L('Report opened: ', 'Reporte abierto: ') + rname(r) + ' (' + verText(r) + ')');
  };
  const apply = async (opts) => done(await applyReport(d, false, opts));
  if (c.kind === 'new' && !c.dup) return apply();
  if (c.kind === 'new') {
    const nn = nextFreeNo();
    return ask(
      L(
        `⚠ A DIFFERENT report with the number ${fileNo(d)} already exists on this device (created separately).\nGive the report from the file the number ${noAs(d, nn)}, or keep both with the same number?`,
        `⚠ En este dispositivo ya existe un reporte DIFERENTE con el número ${fileNo(d)} (creado por separado).\n¿Asignar al reporte del archivo el número ${noAs(d, nn)}, o conservar ambos con el mismo número?`,
      ),
      L(`Use number ${noAs(d, nn)}`, `Usar número ${noAs(d, nn)}`),
      () => apply({ no: nn }),
      { label: L('Keep the same number', 'Conservar el mismo número'), fn: () => apply() },
    );
  }
  const dv = verText(c.dev);
  if (c.kind === 'same')
    return ask(
      L(
        `${name} on this device is already up to date (${dv}). Open the file anyway?`,
        `${name} en este dispositivo ya está actualizado (${dv}). ¿Abrir el archivo de todos modos?`,
      ),
      L('Open', 'Abrir'),
      () => apply(),
    );
  if (c.kind === 'newer')
    return ask(
      L(
        `The file has a newer version of ${name}.\nFile: ${fv}\nThis device: ${dv}\nReplace it with the newer version?`,
        `El archivo tiene una versión más reciente de ${name}.\nArchivo: ${fv}\nEste dispositivo: ${dv}\n¿Reemplazarlo con la versión más reciente?`,
      ),
      L('Replace', 'Reemplazar'),
      () => apply(),
    );
  if (c.kind === 'conflict') {
    const nn = nextFreeNo();
    return ask(
      L(
        `⚠ ${name} was CHANGED ON BOTH DEVICES since they were last in sync.\nFile: ${fv}\nThis device: ${dv}\nYou can merge the expenses and files from the file that this device does not have, use the file's version, or keep both reports (the file's copy gets the number ${noAs(d, nn)}). Cancel keeps this device's version.`,
        `⚠ ${name} se MODIFICÓ EN AMBOS DISPOSITIVOS desde la última vez que estuvieron sincronizados.\nArchivo: ${fv}\nEste dispositivo: ${dv}\nPuedes combinar los gastos y archivos del archivo que este dispositivo no tiene, usar la versión del archivo o conservar ambos reportes (la copia del archivo recibe el número ${noAs(d, nn)}). Cancelar conserva la versión de este dispositivo.`,
      ),
      L('Merge expenses…', 'Combinar gastos…'),
      async () => {
        if (await resolveConflict(d, c, nn, false)) refreshAll();
      },
      [
        { label: L("Use the file's version", 'Usar la versión del archivo'), fn: () => apply() },
        { label: L('Keep both', 'Conservar ambos'), fn: () => apply({ copy: true, no: nn }) },
      ],
    );
  }

  return ask(
    L(
      `⚠ The file is OUT OF DATE.\n${name}\nFile: ${fv}\nThis device: ${dv}\nIf you replace it, the newer changes on this device are lost.`,
      `⚠ El archivo está DESACTUALIZADO.\n${name}\nArchivo: ${fv}\nEste dispositivo: ${dv}\nSi lo reemplazas, se pierden los cambios más recientes de este dispositivo.`,
    ),
    L('Replace anyway', 'Reemplazar de todos modos'),
    () => apply(),
  );
}
// Several reports (ZIP or backup): show a summary, then import. Nothing is replaced when both
// copies changed: those come in as a separate copy with a new number.
function openMany(list, st) {
  const res = list
    .map((d) => ({ d, c: compareReport(d) }))
    .sort((a, b) => (a.d.report.no || 0) - (b.d.report.no || 0));
  const take = res.filter((x) => ['new', 'newer', 'conflict'].includes(x.c.kind));
  // numbers for duplicates and for the copies of conflicting reports
  let next = nextFreeNo();
  take.forEach((x) => {
    if ((x.c.kind === 'new' && x.c.dup) || x.c.kind === 'conflict') x.no = next++;
  });
  const hasDup = take.some((x) => x.c.kind === 'new' && x.c.dup);
  const line = (x, keepNos) => {
    const { d, c } = x,
      n = c.dev ? rno(c.dev) : fileNo(d),
      fv = 'v' + revOf(c.f);
    if (c.kind === 'new' && c.dup && !keepNos)
      return `• ${n} (${fv}): ⚠ ${L('a different report has this number here → added as', 'aquí hay otro reporte con este número → se agrega como')} ${noAs(d, x.no)}`;
    if (c.kind === 'new' && c.dup)
      return `• ${n} (${fv}): ⚠ ${L('a different report has this number here → both kept with the same number', 'aquí hay otro reporte con este número → se conservan ambos con el mismo número')}`;
    if (c.kind === 'new') return `• ${n} (${fv}): ${L('new, will be added', 'nuevo, se agrega')}`;
    const dv = 'v' + revOf(c.dev);
    if (c.kind === 'newer')
      return `• ${n}: ${L('newer', 'más reciente')} (${dv} → ${fv}), ${L('will be updated', 'se actualiza')}`;
    if (c.kind === 'conflict')
      return `• ${n}: ⚠ ${L('changed on both devices', 'modificado en ambos dispositivos')} (${L('file', 'archivo')} ${fv}, ${L('device', 'dispositivo')} ${dv}) → ${L("you will be asked to merge its new expenses, or to keep the file's copy as", 'se te preguntará si combinar sus gastos nuevos, o conservar la copia del archivo como')} ${noAs(d, x.no)}`;
    if (c.kind === 'same')
      return `• ${n} (${fv}): ${L('already up to date', 'ya está actualizado')}`;
    return `• ${n}: ⚠ ${L('file out of date', 'archivo desactualizado')} (${fv}, ${L('device', 'dispositivo')} ${dv}), ${L('skipped', 'se omite')}`;
  };
  const summary = (keepNos) =>
    L(`${list.length} report(s) in the file:`, `${list.length} reporte(s) en el archivo:`) +
    '\n' +
    res.map((x) => line(x, keepNos)).join('\n') +
    (st
      ? '\n• ' +
        L(
          'Settings (expense types, currencies, colors): will be restored',
          'Ajustes (tipos de gasto, monedas, colores): se restauran',
        )
      : '');
  if (!take.length && !st)
    return ask(
      summary() + '\n\n' + L('Nothing to import.', 'No hay nada que importar.'),
      'OK',
      () => {},
    );
  const run = async (keepNos) => {
    let n = 0;
    for (const x of take) {
      if (x.c.kind === 'conflict') {
        if (await resolveConflict(x.d, x.c, x.no, true)) n++;
      } else {
        await applyReport(x.d, true, x.c.kind === 'new' && x.c.dup && !keepNos ? { no: x.no } : {});
        n++;
      }
    }
    if (st) applySettings(st);
    refreshAll();
    toast(L(`${n} report(s) imported or merged.`, `${n} reporte(s) importado(s) o combinado(s).`));
  };
  ask(
    summary(false) +
      '\n\n' +
      (take.length
        ? L(`Import ${take.length} report(s)?`, `¿Importar ${take.length} reporte(s)?`)
        : L('Restore the settings?', '¿Restaurar los ajustes?')),
    take.length ? L('Import', 'Importar') : L('Restore', 'Restaurar'),
    () => run(false),
    hasDup
      ? {
          label: L('Import, keep the same numbers', 'Importar con los mismos números'),
          fn: () => run(true),
        }
      : undefined,
  );
}
$('openr').onchange = openReports;
$('openr2').onchange = openReports;
$('openr3').onchange = openReports;

// ---------------------------------------------------------------------------
// 6c. MERGING A REPORT CHANGED ON TWO DEVICES
// Expenses are matched by their internal id (an expense keeps its id on every device).
// The file can bring: expenses this device does not have, and ticket/invoice files that an
// expense here does not have. The user picks which ones to merge. Everything else on this device
// stays as it is (report fields, and expenses whose values differ keep this device's values).
// ---------------------------------------------------------------------------
const fileKey = (f) => (f.name || '') + '|' + ((f.b || f.d || '').length || 0);
function mergePlan(devItems, fileItems) {
  const byId = new Map(devItems.map((i) => [String(i.id), i]));
  const added = [],
    files = [],
    differs = [];
  const F = [
    'date',
    'description',
    'sd',
    'ed',
    'amt',
    'tip',
    'tipAmt',
    'dc',
    'fcur',
    'famt',
    'meal',
  ];
  fileItems.forEach((fi) => {
    const di = byId.get(String(fi.id));
    if (!di) return added.push(fi);
    ['tickets', 'invs'].forEach((kind) => {
      const have = new Set((di[kind] || []).map(fileKey));
      (fi[kind] || []).forEach((f) => {
        if (!have.has(fileKey(f))) files.push({ item: di, kind, f });
      });
    });
    if (F.some((k) => String(fi[k] ?? '') !== String(di[k] ?? ''))) differs.push(di);
  });
  const fileIds = new Set(fileItems.map((i) => String(i.id)));
  const onlyHere = devItems.filter((i) => !fileIds.has(String(i.id)));
  return { added, files, differs, onlyHere };
}
const itemText = (i) =>
  `${i.date || ''} · ${descFull(i)} · ${(i.amt + (i.tipAmt || 0)).toFixed(2)} ${base()}`;
// Shows the merge choices. Resolves with 'merge', 'copy' or 'cancel'; with 'merge' the plan keeps
// only the checked expenses and files.
function mergeDialog(name, plan, nn) {
  return new Promise((resolve) => {
    const T = $('dlg-t'),
      nothing = !plan.added.length && !plan.files.length;
    let h = `<b>${esc(L('Merge', 'Combinar'))} ${esc(name)}</b><br>`;
    if (nothing)
      h += esc(
        L(
          'The file has no expenses or files that this device does not have.',
          'El archivo no tiene gastos ni archivos que este dispositivo no tenga.',
        ),
      );
    if (plan.added.length)
      h +=
        `<br>${esc(L('New expenses in the file (not on this device):', 'Gastos nuevos en el archivo (no están en este dispositivo):'))}<br>` +
        plan.added
          .map(
            (i, k) =>
              `<label class="mrg"><input type="checkbox" data-ma="${k}" checked> ${esc(itemText(i))}</label>`,
          )
          .join('');
    if (plan.files.length)
      h +=
        `<br>${esc(L('Files in the file that these expenses do not have:', 'Archivos del archivo que estos gastos no tienen:'))}<br>` +
        plan.files
          .map(
            (x, k) =>
              `<label class="mrg"><input type="checkbox" data-mf="${k}" checked> ${esc(x.kind === 'tickets' ? L('Ticket', 'Ticket') : L('Invoice', 'Factura'))} “${esc(x.f.name)}” → ${esc(descFull(x.item))}</label>`,
          )
          .join('');
    if (plan.differs.length)
      h += `<br>ℹ ${esc(L(`${plan.differs.length} expense(s) have different values in the file; this device's values are kept.`, `${plan.differs.length} gasto(s) tienen valores distintos en el archivo; se conservan los de este dispositivo.`))}`;
    if (plan.onlyHere.length)
      h += `<br>ℹ ${esc(L(`${plan.onlyHere.length} expense(s) exist only on this device; they are kept.`, `${plan.onlyHere.length} gasto(s) solo existen en este dispositivo; se conservan.`))}`;
    h += `<br>ℹ ${esc(L("The report fields (reason, period) of this device are kept. Or keep the file's copy as a separate report", 'Se conservan los campos del reporte (motivo, periodo) de este dispositivo. O conserva la copia del archivo como reporte aparte'))} (${esc(nn)}).`;
    T.innerHTML = h;
    $('dlg').style.display = 'flex';
    setButtons(
      nothing
        ? L("Keep this device's version", 'Conservar la de este dispositivo')
        : L('Merge selected', 'Combinar lo seleccionado'),
      () => {
        if (nothing) return resolve('cancel');
        plan.added = plan.added.filter((_, k) => T.querySelector(`[data-ma="${k}"]`).checked);
        plan.files = plan.files.filter((_, k) => T.querySelector(`[data-mf="${k}"]`).checked);
        resolve('merge');
      },
      [{ label: L('Keep both reports', 'Conservar ambos reportes'), fn: () => resolve('copy') }],
      () => resolve('cancel'),
    );
  });
}
// Applies a merge plan to the report on this device and makes it a new version.
async function doMerge(dev, d, plan) {
  const items = ITEMS[dev.id] || (ITEMS[dev.id] = []);
  plan.added.forEach((i) => {
    const c = JSON.parse(JSON.stringify(i));
    normItem(c);
    items.push(c);
  });
  plan.files.forEach((x) => (x.item[x.kind] = x.item[x.kind] || []).push(x.f));
  byDate(items);
  const top = Math.max(revOf(dev), revOf(d.report));
  dev.base = top; // includes everything the other device had
  dev.rev = top + 1; // ...plus this device's own changes
  dev.updated = new Date().toISOString();
  dev.exp = false;
  BUMPED.add(dev.id);
  await putI('items:' + dev.id, items);
  saveMeta();
  return plan.added.length + plan.files.length;
}
// Conflict on one report: shows the merge dialog and does what the user chose.
// Returns false when nothing was imported.
async function resolveConflict(d, c, nn, keepArch) {
  const plan = mergePlan(ITEMS[c.dev.id] || [], d.items);
  const choice = await mergeDialog(rname(c.dev), plan, noAs(d, nn));
  if (choice === 'merge') {
    const n = await doMerge(c.dev, d, plan);
    toast(
      L(`${rname(c.dev)}: ${n} item(s) merged.`, `${rname(c.dev)}: ${n} elemento(s) combinado(s).`),
    );
    return true;
  }
  if (choice === 'copy') {
    await applyReport(d, keepArch, { copy: true, no: nn });
    return true;
  }
  return false;
}
// ---------------------------------------------------------------------------
// 7. ARCHIVING
// Archive/restore reports and the Archived tab (read-only detail view).
// ---------------------------------------------------------------------------
$('archr').onclick = () => {
  const r = R(),
    go = () => {
      r.arch = true;
      const a = S.reports.filter((x) => !x.arch).sort((x, y) => x.no - y.no);
      if (!a.length) newReport();
      else S.cur = a[0].id;
      saveMeta();
      $('h-seq').value = S.seq;
      resetForm();
      fillRep();
      render();
      // Short message that disappears by itself after a few seconds.
      toast(rname(r) + ' archived. Find it in the Archived tab.');
    };
  r.exp
    ? go()
    : ask(
        rname(r) + ' has not been exported yet. Archive it anyway? You can restore it later.',
        'Archive',
        go,
      );
};
// Adds up the amounts in other currencies, one total for each currency.
const fxTotals = (its) => {
  const o = {};
  its.forEach((i) => {
    if (i.dc && i.fcur && i.famt > 0) o[i.fcur] = (o[i.fcur] || 0) + i.famt;
  });
  return o;
};
// Turns the totals from fxTotals() into text, for example CHF 120.00 · EUR 45.00.
const fxText = (o) =>
  Object.entries(o)
    .map(([k, v]) => k + ' ' + v.toFixed(2))
    .join(' · ');
// Upgrades an expense saved by an older version of the app to the current format.
const normItem = (i) => {
  if (!i.tickets) {
    i.tickets = i.ticket ? [i.ticket] : [];
    delete i.ticket;
  }
  if (!i.invs) {
    i.invs = i.inv ? [i.inv] : [];
    delete i.inv;
  }
  if (i.dc == null) {
    i.dc = !!(i.cur && i.cur !== base());
    i.fcur = i.dc ? i.cur : '';
    i.famt = null;
  }
  delete i.cur;
  if (i.tipAmt == null) i.tipAmt = 0;
  if (i.tip == null) i.tip = i.tipAmt > 0;
  delete i.fx;
};
// Keeps the expenses in date order (oldest first). Same date: the one entered first stays first.
// The expense numbers (01, 02, ...) follow this order.
const byDate = (it) => it.sort((x, y) => (x.date || '').localeCompare(y.date || '') || x.id - y.id);
// Total of a report: amounts plus tips, in the report currency.
const rtot = (id) => (ITEMS[id] || []).reduce((a, i) => a + i.amt + (i.tipAmt || 0), 0);
function closeDetail() {
  ARCHV = null;
  $('arch-detail').hidden = true;
  $('arch-detail').innerHTML = '';
  $('arch-main').hidden = false;
}
function renderArch() {
  const a = S.reports.filter((r) => r.arch).sort((x, y) => y.no - x.no),
    L = $('arch-list');
  $('t-arch').textContent = `Archived (${a.length})`;
  $('arch-empty').hidden = !!a.length;
  L.innerHTML = a
    .map(
      (r) =>
        `<div class="row"><div class="grow"><b>${esc(rname(r))}</b><div class="sub" style="margin:0">${esc(r.period)} · ${(ITEMS[r.id] || []).length} expense(s) · ${rtot(r.id).toFixed(2)} ${esc(base())} · v${revOf(r)}${r.exp ? ' · exported' : ' · not exported'}</div></div><button data-av="${esc(r.id)}" class="pri" style="min-height:40px;padding:6px 14px">View</button></div>`,
    )
    .join('');
  L.querySelectorAll('[data-av]').forEach((e) => (e.onclick = () => archDetail(e.dataset.av)));
  if (ARCHV && !S.reports.some((r) => r.id === ARCHV && r.arch)) closeDetail();
}
// Shows one archived report (read-only) with its export, restore and delete buttons.
function archDetail(id) {
  const r = S.reports.find((x) => x.id === id);
  if (!r) return;
  const it = ITEMS[id] || [];
  it.forEach(normItem);
  byDate(it);
  ARCHV = id;
  const tips = it.reduce((a, i) => a + i.tipAmt, 0),
    fxt = fxText(fxTotals(it)),
    D = $('arch-detail');
  D.innerHTML = `<button id="ad-back" style="margin-bottom:12px">← Archived reports</button>
<section class="card"><h2>${esc(rname(r))}</h2>
<div class="sub" style="margin:0 0 6px">Period: ${esc(r.period)} · ${r.exp ? 'exported' : 'not exported'}</div>
<div class="sub" style="margin:0 0 6px">${esc(L('Report ', 'Reporte ') + verText(r))}</div>
<div style="margin-bottom:4px"><b>Reason:</b> ${esc(r.reason || '-')}</div>${r.adv ? `<div style="margin-bottom:4px"><b>Advance payment form:</b> ${esc(r.advForm || '-')}</div>` : ''}
<div class="sum" style="margin-top:12px"><div><b>${it.length}</b>expenses</div><div><b>${rtot(id).toFixed(2)}</b>total (${esc(base())})</div><div><b>${tips.toFixed(2)}</b>tips included</div></div>${fxt ? `<div class="sub" style="margin:10px 0 0">Totals in other currencies (not included in the total): ${esc(fxt)}</div>` : ''}
<div class="bar"><button class="pri" id="ad-pdf">Export PDF</button><button id="ad-zip">Download tickets &amp; invoices (ZIP)</button></div>
<div class="bar" style="margin-top:8px"><button class="pri" id="ad-all">Export all (PDF + files) and share</button></div>
<div class="bar" style="margin-top:8px"><button id="ad-res">Restore report</button><button id="ad-del">Delete report</button></div></section>
<section class="card"><h2>Expenses</h2>${
    it.length
      ? it
          .map(
            (
              i,
              k,
            ) => `<div class="row" style="align-items:flex-start"><span class="num">#${pad(k + 1, 2)}</span><div class="grow"><div><b>${esc(descFull(i))}</b> · ${esc(i.meal || '')}</div><div class="sub" style="margin:0">${esc(i.date)}${i.dc && i.fcur ? ' · ' + esc(i.fcur) + (i.famt ? ' ' + i.famt.toFixed(2) : '') : ''}${i.tipAmt ? ' · tip ' + i.tipAmt.toFixed(2) : ''}</div>
<div class="acts">${i.tickets.map((t, j) => (t.d ? `<img class="thumb" data-avi="${k}:${j}" src="${t.d}" alt="Ticket ${k + 1}-${j + 1}">` : `<span class="chip" style="color:var(--ink)"><span class="cn"><a data-avp="${k}:${j}" class="pdfname" aria-label="Preview ${esc(t.name)}">${esc(t.name)}</a></span></span>`)).join('')}</div>
<div class="acts">${i.invs.length ? i.invs.map((f, j) => `<span class="chip"><span class="cn">${f.pdf ? `<a data-avip="${k}:${j}" class="pdfname" aria-label="Preview ${esc(f.name)}">${esc(f.name)}</a>` : esc(f.name)}</span></span>`).join('') : '<span class="tag warn">No invoice</span>'}</div></div><div class="amt">${(i.amt + i.tipAmt).toFixed(2)} ${esc(base())}</div></div>`,
          )
          .join('')
      : '<p class="sub">This report has no expenses.</p>'
  }</section>`;
  $('arch-main').hidden = true;
  D.hidden = false;
  scrollTo(0, 0);
  $('ad-back').onclick = closeDetail;
  $('ad-pdf').onclick = () => {
    VIEW = id;
    try {
      $('export').onclick();
    } finally {
      VIEW = null;
    }
  };
  $('ad-zip').onclick = () => {
    VIEW = id;
    try {
      $('zip').onclick();
    } finally {
      VIEW = null;
    }
  };
  $('ad-all').onclick = () => {
    VIEW = id;
    try {
      $('all').onclick();
    } finally {
      VIEW = null;
    }
  };
  $('ad-res').onclick = () => {
    r.arch = false;
    S.cur = id;
    saveMeta();
    closeDetail();
    resetForm();
    fillRep();
    render();
    tab('main');
  };
  $('ad-del').onclick = () =>
    ask(
      `Delete ${rname(r)} with its ${it.length} expense(s) and all their files? This cannot be undone.`,
      'Delete report',
      () => {
        S.reports = S.reports.filter((x) => x.id !== id);
        delete ITEMS[id];
        delI('items:' + id);
        saveMeta();
        closeDetail();
        renderArch();
      },
    );
  D.querySelectorAll('[data-avi]').forEach(
    (m) =>
      (m.onclick = () => {
        const [k, j] = m.dataset.avi.split(':'),
          t = it[+k].tickets[+j];
        if (t.d) open(t.d);
      }),
  );
  D.querySelectorAll('[data-avp]').forEach(
    (a) =>
      (a.onclick = () => {
        const [k, j] = a.dataset.avp.split(':');
        previewFile(it[+k].tickets[+j]);
      }),
  );
  D.querySelectorAll('[data-avip]').forEach(
    (a) =>
      (a.onclick = () => {
        const [k, j] = a.dataset.avip.split(':');
        previewFile(it[+k].invs[+j]);
      }),
  );
}
// ---------------------------------------------------------------------------
// 8. EXPENSE FORM AND EXPENSE LIST
// Adding an expense, and render() which redraws the whole expense list.
// ---------------------------------------------------------------------------
$('f-date').value = new Date().toISOString().slice(0, 10);
function drawPrev() {
  const P = $('f-prev');
  P.innerHTML = tks
    .map((t, k) =>
      t.d
        ? `<span style="position:relative"><img class="thumb" src="${t.d}" alt="Ticket file ${k + 1}" data-pv="${k}"><button data-px="${k}" aria-label="Remove file" class="x">✕</button></span>`
        : `<span class="chip" style="color:var(--ink)"><span class="cn"><a data-pp="${k}" class="pdfname" aria-label="Preview ${esc(t.name)}">${esc(t.name)}</a></span><a data-px="${k}" aria-label="Remove file">✕</a></span>`,
    )
    .join('');
  $('f-hint').textContent = tks.length
    ? tks.length + ' ticket file(s) added. Add more if the expense has several tickets or vouchers.'
    : 'Add one or more ticket files (photos or PDFs)';
  P.querySelectorAll('[data-px]').forEach(
    (b) =>
      (b.onclick = () => {
        tks.splice(+b.dataset.px, 1);
        drawPrev();
      }),
  );
  P.querySelectorAll('[data-pv]').forEach(
    (m) =>
      (m.onclick = () => {
        const t = tks[+m.dataset.pv];
        if (t.d) open(t.d);
      }),
  );
  // PDF tickets: tap the name to preview the file
  P.querySelectorAll('[data-pp]').forEach(
    (a) => (a.onclick = () => previewFile(tks[+a.dataset.pp])),
  );
}
const gotT = async (e) => {
  const fs = [...e.target.files];
  e.target.value = '';
  let bad = 0;
  for (const f of fs) {
    try {
      tks.push(await readInv(f));
    } catch {
      bad++;
    }
  }
  drawPrev();
  $('f-err').textContent = bad ? 'Some files were skipped: choose PDFs or photos.' : '';
};
$('f-ticket').onchange = gotT;
$('f-ticket2').onchange = gotT;
$('f-ticket3').onchange = gotT;
function drawInv() {
  const P = $('f-invname');
  P.innerHTML = invs
    .map(
      (f, k) =>
        `<span class="chip"><span class="cn">${f.pdf ? `<a data-ip="${k}" class="pdfname" aria-label="Preview ${esc(f.name)}">${esc(f.name)}</a>` : esc(f.name)}</span><a data-ix="${k}" aria-label="Remove">✕</a></span>`,
    )
    .join('');
  P.querySelectorAll('[data-ix]').forEach(
    (b) =>
      (b.onclick = () => {
        invs.splice(+b.dataset.ix, 1);
        drawInv();
      }),
  );
  // PDF invoices: tap the name to preview the file
  P.querySelectorAll('[data-ip]').forEach(
    (a) => (a.onclick = () => previewFile(invs[+a.dataset.ip])),
  );
}
$('f-inv').onchange = async (e) => {
  const fs = [...e.target.files];
  e.target.value = '';
  let bad = 0;
  for (const f of fs) {
    try {
      invs.push(await readInv(f, true));
    } catch {
      bad++;
    }
  }
  drawInv();
  $('f-err').textContent = bad ? 'Some files were skipped: choose PDF, XML or photo.' : '';
};
$('add').onclick = () => {
  const m = $('f-desc').value.trim(),
    a = parseFloat($('f-amt').value),
    d = $('f-date').value;
  if (!tks.length) return ($('f-err').textContent = 'Add at least one ticket file first.');
  if (!m || !(a >= 0) || !d)
    return ($('f-err').textContent = 'Date, description and amount are required.');
  const hf = isHF($('f-meal').value),
    sd = hf ? $('f-sd').value : '',
    ed = hf ? $('f-ed').value : '';
  if (hf && (!sd || !ed)) return ($('f-err').textContent = 'Enter the start and end dates.');
  if (hf && ed < sd)
    return ($('f-err').textContent = 'The end date cannot be before the start date.');
  const dcOn = $('f-dc').checked,
    fcur = dcOn ? $('f-cur').value.trim().toUpperCase() : '',
    famt = dcOn ? parseFloat($('f-famt').value) || 0 : 0;
  if (dcOn && (!fcur || !(famt > 0)))
    return ($('f-err').textContent = 'Enter the currency and the amount in that currency.');
  const tipOn = $('f-tip').checked,
    tipv = tipOn ? Math.max(0, parseFloat($('f-tipamt').value) || 0) : 0;
  if (tipOn && !(tipv > 0)) return ($('f-err').textContent = 'Enter the tip amount.');
  const it = IT();
  it.push({
    id: Date.now(),
    date: d,
    description: m,
    sd,
    ed,
    amt: a,
    dc: dcOn,
    fcur,
    famt: dcOn ? famt : null,
    meal: $('f-meal').value,
    tip: tipOn,
    tipAmt: tipv,
    tickets: tks,
    invs,
  });
  byDate(it);
  save();
  resetForm();
  render();
};
// Redraws the summary, the warnings and the expense list of the selected report.
function render() {
  const it = IT();
  byDate(it);
  it.forEach((i) => {
    if (!i.tickets) {
      i.tickets = i.ticket ? [i.ticket] : [];
      delete i.ticket;
    }
    if (!i.invs) {
      i.invs = i.inv ? [i.inv] : [];
      delete i.inv;
    }
    if (i.dc == null) {
      i.dc = !!(i.cur && i.cur !== base());
      i.fcur = i.dc ? i.cur : '';
      i.famt = null;
    }
    delete i.cur;
    delete i.fx;
    if (i.tipAmt == null) i.tipAmt = 0;
    if (i.tip == null) i.tip = i.tipAmt > 0;
  });
  const t = it.reduce((a, i) => a + i.tickets.length, 0),
    n = it.filter((i) => i.invs.length).length,
    tot = it.reduce((s, i) => s + tv(i), 0);
  $('s-n').textContent = it.length;
  $('s-t').textContent = t;
  $('s-i').textContent = n;
  $('s-tot').textContent = tot.toFixed(2);
  $('s-tips').textContent = it.reduce((a, i) => a + (i.tipAmt || 0), 0).toFixed(2);
  const miss = it.filter((i) => !i.invs.length),
    part = it.filter((i) => i.invs.length && !(hasPdf(i) && hasXml(i)));
  const noTk = it.filter((i) => !i.tickets.length);
  $('alert').innerHTML =
    (noTk.length
      ? `<div class="msg bad">${esc(tl(`${noTk.length} expense(s) have no ticket (#${noTk.map((i) => pad(it.indexOf(i) + 1, 2)).join(', #')}). Add the ticket with "+ Ticket files" before exporting the PDF or the ZIP.`, `${noTk.length} gasto(s) no tienen ticket (#${noTk.map((i) => pad(it.indexOf(i) + 1, 2)).join(', #')}). Agrega el ticket con "+ Archivos de ticket" antes de exportar el PDF o el ZIP.`))}</div>`
      : '') +
    (miss.length
      ? `<div class="msg">${miss.length} expense(s) have no invoice (#${miss.map((i) => pad(it.indexOf(i) + 1, 2)).join(', #')}). You can still export the PDF; these will be marked "No invoice".</div>`
      : '') +
    (part.length
      ? `<div class="msg">${part.length} expense(s) have an incomplete invoice (PDF and XML expected): #${part.map((i) => pad(it.indexOf(i) + 1, 2)).join(', #')}.</div>`
      : '');
  refTitle();
  renderSel();
  renderArch();
  gate();
  $('s-base').textContent = base();
  $('f-base2').textContent = $('f-base3').textContent = base();
  {
    const ft = fxText(fxTotals(it));
    $('fx-sum').hidden = !ft;
    $('fx-sum').textContent = ft
      ? 'Totals in other currencies (not included in the total): ' + ft
      : '';
  }
  $('list').innerHTML = it.length
    ? it
        .map(
          (i, k) => `<div class="row"><span class="num">#${pad(k + 1, 2)}</span>
 ${i.tickets.some((t) => t.d) ? `<div class="thumbs">${i.tickets.map((t, j) => (t.d ? `<span style="position:relative"><img class="thumb" data-v="${i.id}:${j}" src="${t.d}" alt="Ticket ${k + 1}-${j + 1}"><button data-rt="${i.id}:${j}" aria-label="Remove file" class="x">✕</button></span>` : '')).join('')}</div>` : ''}
 <div class="grow"><div><b>${esc(descFull(i))}</b> · ${esc(i.meal)}</div><div class="sub" style="margin:0">${esc(i.date)}</div>
 ${i.tickets.some((t) => !t.d) ? `<div class="acts">${i.tickets.map((t, j) => (t.d ? '' : `<span class="chip" style="color:var(--ink)"><span class="cn"><a data-vp="${i.id}:${j}" class="pdfname" aria-label="Preview ${esc(t.name)}">${esc(t.name)}</a></span><a data-rt="${i.id}:${j}" aria-label="Remove file">✕</a></span>`)).join('')}</div>` : ''}<div class="acts"><span class="tag" style="display:inline-flex;align-items:center;gap:8px;color:var(--ink)"><label style="display:inline-flex;align-items:center;gap:6px;margin:0;color:var(--ink);font-size:13px">Amount</label><input type="number" step="0.01" min="0.01" inputmode="decimal" data-amt="${i.id}" value="${i.amt}" aria-label="Amount without tip" style="width:96px;min-height:32px;padding:3px 8px;font-size:14px"><span style="font-size:13px">${esc(base())}</span></span>${i.tickets.length ? `<span class="tag ok">Tickets ✓ ${i.tickets.length}</span>` : '<span class="tag bad">No ticket</span>'}<span class="tag" style="display:inline-flex;align-items:center;gap:8px;color:var(--ink)"><label style="display:inline-flex;align-items:center;gap:6px;margin:0;color:var(--ink);font-size:13px"><input type="checkbox" data-tipc="${i.id}"${i.tip ? ' checked' : ''} style="width:18px;height:18px;min-height:0;padding:0">Tip</label>${i.tip ? `<input type="number" step="0.01" min="0" inputmode="decimal" data-tip="${i.id}" value="${i.tipAmt || ''}" placeholder="0.00" style="width:84px;min-height:32px;padding:3px 8px;font-size:14px">` : ''}</span><span class="tag" style="display:inline-flex;align-items:center;gap:8px;color:var(--ink)"><label style="display:inline-flex;align-items:center;gap:6px;margin:0;color:var(--ink);font-size:13px"><input type="checkbox" data-dcc="${i.id}"${i.dc ? ' checked' : ''} style="width:18px;height:18px;min-height:0;padding:0">Different currency</label>${i.dc ? `<select data-fc="${i.id}" style="width:88px;min-height:32px;padding:3px 8px;font-size:14px">${curOpts(i.fcur)}</select><input type="number" step="0.01" min="0" inputmode="decimal" data-fa="${i.id}" value="${i.famt || ''}" placeholder="0.00" style="width:96px;min-height:32px;padding:3px 8px;font-size:14px">` : ''}</span>${i.invs.length ? `<span class="tag ${hasPdf(i) ? 'ok' : 'warn'}">Invoice PDF ${hasPdf(i) ? '✓' : 'missing'}</span><span class="tag ${hasXml(i) ? 'ok' : 'warn'}">XML ${hasXml(i) ? '✓' : 'missing'}</span>` : '<span class="tag warn">No invoice</span>'}</div>${i.invs.length ? `<div class="acts">${i.invs.map((f, j) => `<span class="chip"><span class="cn">${f.d ? `<a data-vi="${i.id}:${j}" style="text-decoration:underline;padding:0;margin:0;font-size:inherit">${esc(f.name)}</a>` : f.pdf ? `<a data-vip="${i.id}:${j}" class="pdfname" aria-label="Preview ${esc(f.name)}">${esc(f.name)}</a>` : esc(f.name)}</span><a data-ri="${i.id}:${j}" aria-label="Remove">✕</a></span>`).join('')}</div>` : ''}
 <div class="acts"><label class="btn">+ Ticket files<input type="file" multiple hidden data-at="${i.id}"></label><label class="btn">+ Invoice files (PDF + XML)<input type="file" multiple hidden data-a="${i.id}"></label><button data-del="${i.id}">Delete</button></div></div>
 <div class="amt" style="text-align:right">${tv(i).toFixed(2)} ${esc(base())}${i.tipAmt ? `<div class="sub" style="margin:0;font-weight:400;font-size:13px">incl. tip ${i.tipAmt.toFixed(2)}</div>` : ''}${i.dc && i.fcur ? `<div class="sub" style="margin:0;font-weight:400;font-size:13px">Different currency: ${esc(i.fcur)}${i.famt ? ' ' + i.famt.toFixed(2) : ''}</div>` : ''}</div></div>`,
        )
        .join('')
    : '<p class="sub">No expenses in this report yet. Scan your first ticket above.</p>';
  const L = $('list');
  L.querySelectorAll('[data-v]').forEach(
    (e) =>
      (e.onclick = () => {
        const [id, j] = e.dataset.v.split(':'),
          t = it.find((x) => x.id == id).tickets[+j];
        if (t.d) open(t.d);
      }),
  );
  // PDF tickets in the list: tap the name to preview the file
  L.querySelectorAll('[data-vp]').forEach(
    (a) =>
      (a.onclick = () => {
        const [id, j] = a.dataset.vp.split(':');
        previewFile(it.find((x) => x.id == id).tickets[+j]);
      }),
  );
  // PDF invoices in the list: tap the name to preview the file
  L.querySelectorAll('[data-vip]').forEach(
    (a) =>
      (a.onclick = () => {
        const [id, j] = a.dataset.vip.split(':');
        previewFile(it.find((x) => x.id == id).invs[+j]);
      }),
  );
  L.querySelectorAll('[data-rt]').forEach(
    (e) =>
      (e.onclick = () => {
        const [id, j] = e.dataset.rt.split(':'),
          x = it.find((y) => y.id == id);
        const n = pad(it.indexOf(x) + 1, 2);
        ask(
          x.tickets.length === 1
            ? tl(
                `Remove the only ticket file of expense #${n}? It will be deleted. This cannot be undone.\nThe PDF and the ZIP cannot be exported until you add a ticket again.`,
                `¿Quitar el único archivo de ticket del gasto #${n}? Se eliminará. Esto no se puede deshacer.\nNo se podrán exportar el PDF ni el ZIP hasta que agregues un ticket de nuevo.`,
              )
            : `Remove this ticket file from expense #${n}? It will be deleted. This cannot be undone.`,
          'Remove file',
          () => {
            x.tickets.splice(+j, 1);
            save();
            render();
          },
        );
      }),
  );
  L.querySelectorAll('[data-at]').forEach(
    (e) =>
      (e.onchange = async () => {
        const x = it.find((y) => y.id == e.dataset.at);
        let bad = 0;
        for (const f of [...e.files]) {
          try {
            x.tickets.push(await readInv(f));
          } catch {
            bad++;
          }
        }
        save();
        render();
        if (bad) $('x-msg').textContent = 'Some files were skipped: choose PDFs or photos.';
      }),
  );
  L.querySelectorAll('[data-dcc]').forEach(
    (e) =>
      (e.onchange = () => {
        const x = it.find((y) => y.id == e.dataset.dcc);
        x.dc = e.checked;
        if (!e.checked) {
          x.fcur = '';
          x.famt = null;
        } else if (!x.fcur) x.fcur = allCurs().filter((c) => c !== base())[0] || '';
        save();
        render();
      }),
  );
  L.querySelectorAll('[data-fc]').forEach(
    (e) =>
      (e.onchange = () => {
        const x = it.find((y) => y.id == e.dataset.fc);
        x.fcur = e.value.trim().toUpperCase();
        save();
        render();
      }),
  );
  L.querySelectorAll('[data-fa]').forEach(
    (e) =>
      (e.onchange = () => {
        const x = it.find((y) => y.id == e.dataset.fa),
          v = parseFloat(e.value);
        x.famt = v > 0 ? v : null;
        save();
        render();
      }),
  );
  L.querySelectorAll('[data-tipc]').forEach(
    (e) =>
      (e.onchange = () => {
        const x = it.find((y) => y.id == e.dataset.tipc);
        x.tip = e.checked;
        if (!e.checked) x.tipAmt = 0;
        save();
        render();
      }),
  );
  // Amount (without tip) can be corrected after the expense was added
  L.querySelectorAll('[data-amt]').forEach(
    (e) =>
      (e.onchange = () => {
        const x = it.find((y) => y.id == e.dataset.amt),
          v = parseFloat(e.value);
        if (!(v > 0)) {
          toast('Enter an amount greater than 0.');
          return render();
        }
        x.amt = Math.round(v * 100) / 100;
        save();
        render();
      }),
  );
  L.querySelectorAll('[data-tip]').forEach(
    (e) =>
      (e.onchange = () => {
        const x = it.find((y) => y.id == e.dataset.tip);
        x.tipAmt = Math.max(0, parseFloat(e.value) || 0);
        save();
        render();
      }),
  );
  L.querySelectorAll('[data-vi]').forEach(
    (e) =>
      (e.onclick = () => {
        const [id, j] = e.dataset.vi.split(':');
        open(it.find((x) => x.id == id).invs[+j].d);
      }),
  );
  L.querySelectorAll('[data-a]').forEach(
    (e) =>
      (e.onchange = async () => {
        const x = it.find((y) => y.id == e.dataset.a);
        let bad = 0;
        for (const f of [...e.files]) {
          try {
            x.invs.push(await readInv(f, true));
          } catch {
            bad++;
          }
        }
        save();
        render();
        if (bad) $('x-msg').textContent = 'Some files were skipped: choose PDF, XML or photo.';
      }),
  );
  L.querySelectorAll('[data-ri]').forEach(
    (e) =>
      (e.onclick = () => {
        const [id, j] = e.dataset.ri.split(':'),
          x = it.find((y) => y.id == id);
        ask(
          `Remove invoice file "${x.invs[+j].name}" from expense #${pad(it.indexOf(x) + 1, 2)}?`,
          'Remove file',
          () => {
            x.invs.splice(+j, 1);
            save();
            render();
          },
        );
      }),
  );
  L.querySelectorAll('[data-del]').forEach(
    (e) =>
      (e.onclick = () => {
        const k = it.findIndex((x) => x.id == e.dataset.del),
          x = it[k];
        ask(
          `Delete expense #${pad(k + 1, 2)} "${descFull(x)}" (${x.amt.toFixed(2)})? Its ticket and invoice files will be deleted too, and the remaining expenses will be renumbered. This cannot be undone.`,
          'Delete',
          () => {
            ITEMS[S.cur] = IT().filter((y) => y.id !== x.id);
            save();
            render();
          },
        );
      }),
  );
}
// ---------------------------------------------------------------------------
// 9. DOWNLOADS, PDF PREVIEW, ZIP AND PDF EXPORT
// Saving or sharing files, the full-screen PDF preview, the ZIP of tickets and invoices, and the PDF.
// ---------------------------------------------------------------------------
// Downloads a file by clicking a temporary link.
async function dl(blob, fn) {
  try {
    const u = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = u;
    a.download = fn;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(u);
    }, 300000);
    toast('Download started: ' + fn);
  } catch (e) {
    toast('Could not download the file.');
  }
}
// Opens the phone's share menu, or downloads the file when sharing is not supported.
async function shareOrSave(blob, fn) {
  const file = new File([blob], fn, { type: blob.type || 'application/octet-stream' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: fn });
      $('x-msg').textContent = 'Shared: ' + fn;
      return true;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return false;
  }
  await dl(blob, fn);
  return true;
}
let PV = null;
function closePv() {
  $('pv').hidden = true;
  $('pv-body').innerHTML = '';
  document.body.style.overflow = '';
  if (PV && PV.url) URL.revokeObjectURL(PV.url);
  PV = null;
}
$('pv-close').onclick = closePv;
$('pv-save').onclick = async () => {
  if (!PV) return;
  const ok = await shareOrSave(PV.blob, PV.fn);
  if (ok && PV.done) PV.done();
};
// Shows the PDF full screen (drawn with pdf.js) with a Save / Share button.
async function preview(blob, fn, done) {
  PV = { blob, fn, done };
  $('pv-t').textContent = fn;
  const B = $('pv-body');
  B.innerHTML = '<p style="color:#fff">Preparing preview...</p>';
  $('pv').hidden = false;
  document.body.style.overflow = 'hidden';
  try {
    if (!window.pdfjsLib) throw new Error('no pdfjs');
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) })
      .promise;
    B.innerHTML = '';
    const w = Math.max(200, Math.min(B.clientWidth - 24, 820)),
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    for (let n = 1; n <= doc.numPages; n++) {
      const pg = await doc.getPage(n),
        v0 = pg.getViewport({ scale: 1 }),
        v = pg.getViewport({ scale: (w / v0.width) * dpr }),
        c = document.createElement('canvas');
      c.width = v.width;
      c.height = v.height;
      B.appendChild(c);
      await pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
    }
  } catch (e) {
    if (!PV) return;
    B.innerHTML = '';
    const f = document.createElement('iframe');
    f.src = PV.url = URL.createObjectURL(blob);
    f.style.cssText = 'width:100%;height:100%;border:0;background:#fff';
    B.appendChild(f);
  }
}
let TT;
function toast(m, ms = 5000) {
  const t = $('toast');
  t.textContent = m;
  t.hidden = false;
  clearTimeout(TT);
  TT = setTimeout(() => {
    t.hidden = true;
  }, ms);
}
// Shows the box with Share and Download buttons when the ZIP is ready.
// onClose (optional) runs when the user closes the box.
function fileReady(blob, fn, onClose) {
  const file = new File([blob], fn, { type: blob.type || 'application/octet-stream' }),
    can = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  $('fr-t').textContent = `${fn} is ready (${(blob.size / 1048576).toFixed(1)} MB).`;
  $('fr-share').hidden = !can;
  $('fr').style.display = 'flex';
  $('fr-share').onclick = async () => {
    try {
      await navigator.share({ files: [file], title: fn });
    } catch (e) {
      if (!e || e.name !== 'AbortError')
        toast('The share menu could not open. Use Download instead.');
    }
  };
  $('fr-dl').onclick = () => dl(blob, fn);
  $('fr-close').onclick = () => {
    $('fr').style.display = 'none';
    if (onClose) onClose();
  };
}
// Builds the ZIP of tickets and invoices of the selected report. When pdf = {blob, fn} is given,
// the report PDF is also placed inside the ZIP. Returns {blob, fn}.
async function buildZip(pdf) {
  const noTk = missingTickets(IT());
  if (noTk.length)
    throw new Error(
      L(
        `expense(s) without a ticket: #${noTk.join(', #')}`,
        `gasto(s) sin ticket: #${noTk.join(', #')}`,
      ),
    );
  const r = R(),
    z = new JSZip(),
    f = z.folder(rname(r)),
    clean = (s) => s.replace(/[\\/:*?"<>|]/g, '_');
  IT().forEach((i, k) => {
    const n = pad(k + 1, 2),
      put = (o, nm, ext) => {
        const s = o.b || o.d;
        if (s) f.file(clean(nm) + '.' + ext, s.split(',')[1], { base64: true });
      };
    // Names: tickets  <number>-<description> <type>.ext   (e.g. 01-Walmart Lunch.jpg)
    //        invoices <number>-<description> invoice.pdf  and  <number>-<description> xml.xml
    const desc = clean(i.description || i.merchant || '')
        .trim()
        .slice(0, 60),
      typ = clean(i.meal || '').trim(),
      T = i.tickets || [];
    T.forEach((t, j) =>
      put(
        t,
        `${n}-${[desc, typ].filter(Boolean).join(' ')}` + (T.length > 1 ? ' ' + (j + 1) : ''),
        t.pdf ? 'pdf' : 'jpg',
      ),
    );
    const V = i.invs || [],
      same = (v) => V.filter((o) => !!o.xml === !!v.xml);
    V.forEach((v) => {
      const sfx = v.xml ? 'xml' : 'invoice',
        num = same(v).length > 1 ? ' ' + (same(v).indexOf(v) + 1) : '';
      put(v, `${n}-${desc} ${sfx}${num}`, v.xml ? 'xml' : v.pdf ? 'pdf' : 'jpg');
    });
  });
  if (pdf) f.file(pdf.fn, pdf.blob);
  const blob = await z.generateAsync({ type: 'blob', compression: 'STORE' });
  return { blob, fn: rname(r) + (pdf ? ' - PDF + files' : '') + '.zip' };
}
$('zip').onclick = async () => {
  if (!window.JSZip)
    return toast('The ZIP tool did not load. Check your connection and reload the page.');
  const btn = $('zip'),
    lbl = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Preparing ZIP...';
  try {
    const o = await buildZip();
    fileReady(o.blob, o.fn);
  } catch (e) {
    toast('Could not create the ZIP: ' + ((e && e.message) || e), 9000);
  } finally {
    btn.textContent = lbl;
    gate();
  }
};
// Export all: one ZIP with the report PDF + tickets and invoices, ready to share.
$('all').onclick = async () => {
  if (!window.JSZip)
    return toast('The ZIP tool did not load. Check your connection and reload the page.');
  const btn = $('all'),
    lbl = btn.textContent;
  let pdf = null;
  if (!makePdf((blob, fn, r) => (pdf = { blob, fn, r }))) return;
  btn.disabled = true;
  btn.textContent = 'Preparing ZIP...';
  try {
    const o = await buildZip(pdf);
    pdf.r.exp = true;
    saveMeta();
    renderSel();
    fileReady(o.blob, o.fn);
  } catch (e) {
    toast('Could not create the file: ' + ((e && e.message) || e), 9000);
  } finally {
    btn.textContent = lbl;
    gate();
  }
};
// PDF export: header box, report fields, expenses table, totals and signatures, then the preview.
// Builds the PDF of the selected report and hands it to after(blob, fileName).
// Returns false when the PDF library is missing.
const makePdf = (after) => {
  const noTk = missingTickets(IT());
  if (noTk.length) {
    toast(
      L(
        `Cannot export: expense(s) without a ticket: #${noTk.join(', #')}.`,
        `No se puede exportar: gasto(s) sin ticket: #${noTk.join(', #')}.`,
      ),
      7000,
    );
    return false;
  }
  if (!window.jspdf) {
    $('x-msg').textContent = 'PDF library did not load. Check your connection.';
    return false;
  }
  const { jsPDF } = window.jspdf,
    d = new jsPDF({ unit: 'mm', format: 'a4' }),
    r = R(),
    H = S.p,
    it = IT(),
    c = base(),
    HD = hdrOf();
  let y = 18;
  const hxc = /^#[0-9a-f]{6}$/i.test(HD.color || '') ? HD.color : '#2B4BA0',
    AC = [1, 3, 5].map((i) => parseInt(hxc.slice(i, i + 2), 16)),
    TINT = AC.map((v) => Math.round(v + (255 - v) * 0.9)),
    setAC = () => d.setTextColor(AC[0], AC[1], AC[2]);
  {
    const X0 = 14,
      Y0 = 12,
      Hh = 16, // header height in mm (two rows of 8 mm on the right side)
      half = Hh / 2;
    d.setFillColor(TINT[0], TINT[1], TINT[2]);
    d.rect(94, Y0, 54, Hh, 'F');
    d.setDrawColor(AC[0], AC[1], AC[2]);
    d.setLineWidth(0.5);
    d.roundedRect(X0, Y0, 182, Hh, 2, 2, 'S');
    d.setLineWidth(0.25);
    d.line(94, Y0, 94, Y0 + Hh);
    d.line(148, Y0, 148, Y0 + Hh);
    d.line(94, Y0 + half, 148, Y0 + half);
    d.line(118, Y0, 118, Y0 + Hh); // divider between Area and Department, and above the date
    d.line(133, Y0 + half, 133, Y0 + Hh); // divider between Version and Code
    setAC(); // title: accent-colored text on a white box (no filled background)
    d.setFont(undefined, 'bold');
    d.setFontSize(12.5);
    const tl = d.splitTextToSize(HD.title || '', 72).slice(0, 3);
    d.text(tl, 18, Y0 + Hh / 2 + 1.7 - (tl.length - 1) * 2.7);
    setAC();
    d.setFont(undefined, 'bold');
    d.setFontSize(8.5);
    // text baseline = middle of each row + half the letter height (about 1.2 mm)
    d.text(HD.area || '', 106, Y0 + half / 2 + 1.2, { align: 'center' });
    d.text(HD.dept || '', 133, Y0 + half / 2 + 1.2, { align: 'center' });
    d.setFont(undefined, 'normal');
    d.setTextColor(60, 60, 60);
    d.text(HD.date || '', 106, Y0 + half * 1.5 + 1.2, { align: 'center' });
    d.text(HD.ver || '', 125.5, Y0 + half * 1.5 + 1.2, { align: 'center' });
    d.text(HD.code || '', 140.5, Y0 + half * 1.5 + 1.2, { align: 'center' });
    const LG = REPO_LOGO;
    if (LG) {
      try {
        const l = LG,
          k = Math.min(44 / l.w, (Hh - 4) / l.h),
          lw = l.w * k,
          lh = l.h * k;
        d.addImage(l.d, l.t, 148 + (48 - lw) / 2, Y0 + (Hh - lh) / 2, lw, lh);
      } catch (e) {}
    }
    d.setFillColor(AC[0], AC[1], AC[2]);
    d.rect(X0, Y0 + Hh + 1.8, 182, 0.8, 'F'); // accent bar under the header
    y = Y0 + Hh + 14;
  }
  const fld = (label, val, x, x2, w2) => {
    setAC();
    d.setFont(undefined, 'bold');
    d.setFontSize(8.5);
    d.text(label, x, y);
    const vx = Math.max(x2, x + d.getTextWidth(label) + 2),
      ve = x2 + w2;
    d.setTextColor(25, 25, 25);
    d.setFont(undefined, 'normal');
    d.setFontSize(10);
    const L = d.splitTextToSize(String(val || ''), ve - vx).slice(0, 3);
    d.text(L, vx, y);
    d.setDrawColor(AC[0], AC[1], AC[2]);
    d.setLineWidth(0.3);
    const uy = y + 4.6 * (L.length - 1) + 1.8;
    d.line(vx, uy, ve, uy);
    return uy - y + 5;
  };
  const rowF = (a, b) => {
    const h1 = a ? fld(a[0], a[1], 14, 38, 72) : 0,
      h2 = b ? fld(b[0], b[1], 118, 140, 56) : 0;
    y += Math.max(h1, h2) + 3;
  };
  rowF([tr('Name:'), H.name], [tr('Report:'), rno(r)]);
  rowF([tr('Reason:'), r.reason], [tr('Period:'), r.period]);
  rowF([tr('User ID:'), H.id], [tr('Currency:'), c]);
  rowF([tr('Approver:'), H.approver], null);
  if (r.adv) y += fld(tr('Advance payment form:'), r.advForm, 14, 14, 182) + 3;
  y += 2;
  d.setTextColor(0, 0, 0);
  d.setDrawColor(0, 0, 0);
  d.setLineWidth(0.4);
  const hdr = () => {
    d.setFontSize(8);
    d.setFont(undefined, 'bold');
    d.text('#', 14, y);
    d.text(tr('Date'), 22, y);
    d.text(tr('Description'), 42, y);
    d.text(tr('Type'), 82, y);
    d.text(tr('Amount'), 114, y, { align: 'right' });
    d.text(tr('Tip'), 130, y, { align: 'right' });
    d.text(tr('Total ') + c, 148, y, { align: 'right' });
    d.text(tr('Other curr.'), 151, y);
    d.text(tr('Invoice'), 170, y);
    y += 2.5;
    d.line(14, y, 196, y);
    y += 4.5;
  };
  hdr();
  it.forEach((i, k) => {
    const L = d.splitTextToSize(descFull(i), 38),
      h = Math.max(6, L.length * 3.8 + 2.2),
      tp = i.tipAmt || 0;
    if (y + h > 272) {
      d.addPage();
      y = 18;
      hdr();
    }
    d.setFont(undefined, 'normal');
    d.setFontSize(8);
    d.text(pad(k + 1, 2), 14, y);
    d.text(i.date, 22, y);
    d.text(L, 42, y);
    d.text((i.meal || '').slice(0, 11), 82, y);
    d.text(i.amt.toFixed(2), 114, y, { align: 'right' });
    d.text(tp ? tp.toFixed(2) : '-', 130, y, { align: 'right' });
    d.text((i.amt + tp).toFixed(2), 148, y, { align: 'right' });
    d.text(i.dc && i.fcur ? i.fcur + (i.famt ? ' ' + i.famt.toFixed(2) : '') : '-', 151, y);
    {
      const ni = !i.invs.length;
      if (ni) d.setTextColor(200, 0, 0);
      d.text(
        ni
          ? tr('No invoice')
          : hasPdf(i) && hasXml(i)
            ? 'PDF+XML'
            : hasXml(i)
              ? tr('XML only')
              : tr('PDF only'),
        170,
        y,
      );
      if (ni) d.setTextColor(0, 0, 0);
    }
    y += h;
  });
  const sA = it.reduce((q, i) => q + i.amt, 0),
    sT = it.reduce((q, i) => q + (i.tipAmt || 0), 0);
  d.setFont(undefined, 'bold');
  d.setFontSize(9);
  d.line(14, y - 2, 196, y - 2);
  d.text(tr('TOTAL ') + c, 42, y + 4);
  d.text(sA.toFixed(2), 114, y + 4, { align: 'right' });
  d.text(sT.toFixed(2), 130, y + 4, { align: 'right' });
  d.text((sA + sT).toFixed(2), 148, y + 4, { align: 'right' });
  // Total to pay (amount + tips) on its own line, centered on the page, so it is easy to find.
  d.setFontSize(10);
  d.text(tr('Total (amount + tips): ') + (sA + sT).toFixed(2) + ' ' + c, 105, y + 11, {
    align: 'center',
  });
  y += 7;
  d.setFont(undefined, 'normal');
  d.setFontSize(8);
  d.text(
    tr('Amounts are in ') +
      c +
      tr(', as charged by the bank. Total = amount + tip. Tips total: ') +
      sT.toFixed(2) +
      ' ' +
      c +
      '.',
    14,
    y + 11,
  );
  {
    const fxl = fxText(fxTotals(it));
    if (fxl) {
      const fl = d.splitTextToSize(
        tr('Other currencies (reference, not included in the total): ') + fxl,
        182,
      );
      d.text(fl, 14, y + 16);
      y += 4 * fl.length;
    }
  }
  y += 26;
  if (y > 260) {
    d.addPage();
    y = 30;
  }
  d.setFont(undefined, 'normal');
  d.setFontSize(9);
  d.line(14, y, 70, y);
  d.line(77, y, 133, y);
  d.line(140, y, 196, y);
  d.text(tr('Employee signature'), 14, y + 5);
  d.text(d.splitTextToSize(tr('Approved by: ') + (H.approver || ''), 56), 77, y + 5);
  d.text(tr('Accounting personnel'), 140, y + 5);
  after(d.output('blob'), rname(r) + '.pdf', r);
  return true;
};
$('export').onclick = () =>
  makePdf((blob, fn, r) =>
    preview(blob, fn, () => {
      r.exp = true;
      saveMeta();
      renderSel();
    }),
  );
// ---------------------------------------------------------------------------
// 10. LANGUAGE (English / Spanish)
// The app is written in English. In Spanish, tr() translates texts using translations.js and a
// MutationObserver translates anything the app draws on screen.
// ---------------------------------------------------------------------------
// Returns the Spanish text when the language is Spanish (translations.js), otherwise the text as is.
function tr(s) {
  if (LANG !== 'es' || typeof s !== 'string') return s;
  if (Object.prototype.hasOwnProperty.call(ES, s)) return ES[s];
  for (const [re, f] of RULES) {
    const m = s.match(re);
    if (m) return typeof f === 'function' ? f(m) : s.replace(re, f);
  }
  return s;
}
const ORIG = new WeakMap(),
  AT = ['placeholder', 'aria-label', 'title', 'alt'];
let OBS = null;
function trS(raw) {
  const m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/),
    k = m[2];
  if (!k) return raw;
  const v = tr(k);
  return v === k ? raw : m[1] + v + m[3];
}
function trText(n) {
  const raw = n.nodeValue,
    v = trS(raw);
  if (v !== raw) {
    ORIG.set(n, raw);
    n.nodeValue = v;
  }
}
function trAttr(el, a) {
  const raw = el.getAttribute(a);
  if (!raw) return;
  const v = trS(raw);
  if (v !== raw) {
    if (!el.hasAttribute('data-o-' + a)) el.setAttribute('data-o-' + a, raw);
    el.setAttribute(a, v);
  }
}
function walk(r) {
  if (r.nodeType === 3) {
    trText(r);
    return;
  }
  if (r.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(r.tagName)) return;
  for (const a of AT) if (r.hasAttribute(a)) trAttr(r, a);
  r.childNodes.forEach(walk);
}
function restoreAll() {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT),
    arr = [];
  let n;
  while ((n = w.nextNode())) arr.push(n);
  arr.forEach((n) => {
    if (ORIG.has(n)) {
      n.nodeValue = ORIG.get(n);
      ORIG.delete(n);
    }
  });
  document.querySelectorAll('*').forEach((el) => {
    for (const a of AT) {
      const o = el.getAttribute('data-o-' + a);
      if (o !== null) {
        el.setAttribute(a, o);
        el.removeAttribute('data-o-' + a);
      }
    }
  });
}
function startObs() {
  const cfg = {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: AT,
  };
  OBS = new MutationObserver((ms) => {
    if (LANG !== 'es') return;
    OBS.disconnect();
    try {
      ms.forEach((m) => {
        if (m.type === 'childList') m.addedNodes.forEach(walk);
        else if (m.type === 'characterData') trText(m.target);
        else if (m.type === 'attributes') trAttr(m.target, m.attributeName);
      });
    } finally {
      OBS.observe(document.body, cfg);
    }
  });
  OBS.observe(document.body, cfg);
}
// Switches the app between English and Spanish.
function setLang(l) {
  S.types = S.types.map((t) => {
    if (l === 'es') {
      const k = DEFTYPES.indexOf(t);
      return k >= 0 ? DEFES[k] : t;
    }
    const k = DEFES.indexOf(t);
    return k >= 0 ? DEFTYPES[k] : t;
  });
  LANG = S.lang = l;
  saveMeta();
  document.documentElement.lang = l;
  if (l === 'en') restoreAll();
  ['x-msg', 'arch-msg', 'upd-msg'].forEach((i) => ($(i).textContent = ''));
  $('upd-go').hidden = true;
  setFoot();
  fillTypes();
  renderTypes();
  fillRep();
  drawPrev();
  drawInv();
  render();
  if (ARCHV && !$('arch-detail').hidden) archDetail(ARCHV);
  if (l === 'es') walk(document.body);
}
$('set-lang').value = LANG;
$('set-lang').onchange = () => setLang($('set-lang').value);

// ---------------------------------------------------------------------------
// 11. SETTINGS TAB, TABS AND UPDATES
// Expense types, tab switching, report currency, version label and the Check for updates button.
// ---------------------------------------------------------------------------
// Fills the Type drop-down of the New expense form.
function fillTypes() {
  const sel = $('f-meal'),
    cur = sel.value;
  sel.innerHTML = S.types.map((t) => `<option>${esc(t)}</option>`).join('');
  if (S.types.includes(cur)) sel.value = cur;
  else if (S.types.includes('Lunch')) sel.value = 'Lunch';
  syncHF();
}
// Draws the list of expense types in Settings (default types are locked).
function renderTypes() {
  const L = $('type-list'),
    n = S.types.length;
  L.innerHTML = S.types
    .map(
      (t, k) =>
        `<div class="trow">${isDef(t) ? `<div class="tname">${esc(t)}</div>` : `<input value="${esc(t)}" data-tn="${k}" aria-label="Type name">`}<button data-tu="${k}" aria-label="Move up"${k ? '' : ' disabled'}>▲</button><button data-td="${k}" aria-label="Move down"${k < n - 1 ? '' : ' disabled'}>▼</button>${isDef(t) ? '<span style="flex:0 0 46px"></span>' : `<button data-tx="${k}" aria-label="Remove type">✕</button>`}</div>`,
    )
    .join('');
  L.querySelectorAll('[data-tn]').forEach(
    (e) =>
      (e.onchange = () => {
        const k = +e.dataset.tn,
          v = e.value.trim();
        if (!v || S.types.some((x, j) => j !== k && x.toLowerCase() === v.toLowerCase())) {
          $('type-err').textContent = 'Type names must be unique and not empty.';
          e.value = S.types[k];
          return;
        }
        S.types[k] = v;
        $('type-err').textContent = '';
        saveMeta();
        fillTypes();
      }),
  );
  L.querySelectorAll('[data-tu]').forEach(
    (e) =>
      (e.onclick = () => {
        const k = +e.dataset.tu;
        [S.types[k - 1], S.types[k]] = [S.types[k], S.types[k - 1]];
        saveMeta();
        fillTypes();
        renderTypes();
      }),
  );
  L.querySelectorAll('[data-td]').forEach(
    (e) =>
      (e.onclick = () => {
        const k = +e.dataset.td;
        [S.types[k + 1], S.types[k]] = [S.types[k], S.types[k + 1]];
        saveMeta();
        fillTypes();
        renderTypes();
      }),
  );
  L.querySelectorAll('[data-tx]').forEach(
    (e) =>
      (e.onclick = () => {
        const k = +e.dataset.tx;
        ask(
          `Remove the type "${S.types[k]}"? Expenses already saved with this type keep it.`,
          'Remove type',
          () => {
            S.types.splice(k, 1);
            saveMeta();
            fillTypes();
            renderTypes();
          },
        );
      }),
  );
}
$('type-add').onclick = () => {
  const v = $('type-new').value.trim();
  if (!v) return;
  if (S.types.some((x) => x.toLowerCase() === v.toLowerCase()))
    return ($('type-err').textContent = 'That type already exists.');
  S.types.push(v);
  $('type-new').value = '';
  $('type-err').textContent = '';
  saveMeta();
  fillTypes();
  renderTypes();
};
$('type-new').onkeydown = (e) => {
  if (e.key === 'Enter') $('type-add').click();
};
$('type-reset').onclick = () =>
  ask(
    'Restore the default types and their order? Types you added are kept. Expenses already saved keep their type.',
    'Restore',
    () => {
      S.types = [...defT(), ...S.types.filter((t) => !isDef(t))];
      saveMeta();
      fillTypes();
      renderTypes();
    },
  );
// Switches between the Reports, Archived and Settings tabs.
function tab(n) {
  $('v-main').hidden = n !== 'main';
  $('v-arch').hidden = n !== 'arch';
  $('v-set').hidden = n !== 'set';
  ['main', 'arch', 'set'].forEach((k) => $('t-' + k).classList.toggle('on', k === n));
  if (n === 'set') {
    renderTypes();
    renderCurs();
  }
  if (n === 'arch') {
    closeDetail();
    renderArch();
  }
  scrollTo(0, 0);
}
$('t-main').onclick = () => tab('main');
$('t-arch').onclick = () => tab('arch');
$('t-set').onclick = () => tab('set');
const base = () => S.base || 'MXN',
  tv = (i) => i.amt + (i.tipAmt || 0);
$('f-tip').onchange = () => {
  $('tip-wrap').hidden = !$('f-tip').checked;
  if (!$('f-tip').checked) $('f-tipamt').value = '';
  else $('f-tipamt').focus();
};
function syncFx() {
  const on = $('f-dc').checked;
  $('dc-wrap').hidden = !on;
  $('f-conv').textContent = on ? 'Enter the amount in ' + base() + ' as charged by the bank.' : '';
}
$('f-dc').onchange = () => {
  syncFx();
  if ($('f-dc').checked) $('f-cur').focus();
};
$('set-base').onchange = () => {
  S.base = $('set-base').value || 'MXN';
  saveMeta();
  fillCurs();
  syncFx();
  render();
};
const fmtB = (iso) =>
  new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
// Writes the Last updated label in the footer.
function setFoot() {
  $('foot').textContent = 'v' + VERSION + ' · ' + tr('Last updated: ') + fmtB(BUILD);
  $('upd-cur').textContent = tr('Installed version: ') + 'v' + VERSION + ' · ' + fmtB(BUILD);
  renderReleases();
  showBackupInfo();
}
// Draws the release notes list in Settings, in the current language.
function renderReleases() {
  $('rel-list').innerHTML = RELEASES.map(
    (r, k) =>
      `<details><summary><b>v${r.v}</b>${k === 0 ? ' · ' + tr('Installed') : ''}</summary><ul>${(LANG === 'es' ? r.es : r.en).map((n) => `<li>${esc(n)}</li>`).join('')}</ul></details>`,
  ).join('');
}
setFoot();
$('upd-btn').onclick = async () => {
  const m = $('upd-msg'),
    b = $('upd-btn');
  b.disabled = true;
  $('upd-go').hidden = true;
  m.textContent = 'Checking...';
  try {
    const r = await fetch('app.js?v=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('http');
    const x = (await r.text()).match(/const BUILD\s*=\s*'([^']+)'/);
    if (!x) throw new Error('parse');
    if (x[1] !== BUILD) {
      m.textContent =
        'A new version is available (updated ' + fmtB(x[1]) + '). Your reports and files are kept.';
      $('upd-go').hidden = false;
    } else m.textContent = 'You have the latest version.';
  } catch (e) {
    m.textContent = 'Could not check for updates. Connect to the internet and try again.';
  }
  b.disabled = false;
};
// True when the New expense form has data that was not added yet (tickets, invoices, text, amount).
function formHasData() {
  return !!(
    tks.length ||
    invs.length ||
    $('f-desc').value.trim() ||
    $('f-amt').value ||
    $('f-tipamt').value ||
    $('f-famt').value
  );
}
// Update now: 1) the New expense form must be empty, 2) offer a security backup, 3) update.
$('upd-go').onclick = () => {
  if (formHasData())
    return ask(
      L(
        'The New expense form has a ticket or data that has not been added yet.\nAdd the expense (or clear the form) before updating, so nothing is lost.',
        'El formulario Nuevo gasto tiene un ticket o datos que aún no se han agregado.\nAgrega el gasto (o limpia el formulario) antes de actualizar, para no perder nada.',
      ),
      L('Go to the form', 'Ir al formulario'),
      () => {
        tab('main');
        $('f-desc').scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
    );
  ask(
    L(
      'Create a security backup before updating?\nYour reports are kept during the update. The backup protects them in case something goes wrong. Save the file in Files, iCloud Drive or OneDrive.',
      '¿Crear un respaldo de seguridad antes de actualizar?\nTus reportes se conservan durante la actualización. El respaldo los protege por si algo sale mal. Guarda el archivo en Archivos, iCloud Drive o OneDrive.',
    ),
    L('Create backup', 'Crear respaldo'),
    () =>
      createBackup(() =>
        ask(
          L('Backup created. Update now?', 'Respaldo creado. ¿Actualizar ahora?'),
          L('Update now', 'Actualizar ahora'),
          doUpdate,
        ),
      ),
    { label: L('Update without backup', 'Actualizar sin respaldo'), fn: doUpdate },
  );
};
async function doUpdate() {
  $('upd-go').disabled = true;
  $('upd-msg').textContent = 'Updating...';
  try {
    if ('serviceWorker' in navigator) {
      const rs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(rs.map((r) => r.unregister()));
    }
    if (window.caches) {
      const ks = await caches.keys();
      await Promise.all(ks.map((k) => caches.delete(k)));
    }
  } catch (e) {}
  // Also refresh the browser's own HTTP cache (GitHub Pages lets browsers keep files for ~10 min),
  // otherwise the page could reload with the old app.js / styles.css.
  const files = [
    'index.html',
    'app.js',
    'styles.css',
    'releases.js',
    'translations.js',
    'config.js',
    'logo.png',
    'manifest.webmanifest',
    'sw.js',
  ];
  await Promise.all(files.map((f) => fetch(f, { cache: 'reload' }).catch(() => null)));
  location.replace(location.pathname + '?u=' + Date.now());
}
fillTypes();
fillCurs();
renderCurs();
fillRep();
resetForm();
render();
// ---------------------------------------------------------------------------
// 12. CURRENCY LISTS
// Report currency list (Settings) and the Different currency drop-downs.
// ---------------------------------------------------------------------------
function curOpts(sel) {
  const l = allCurs().filter((c) => c !== base());
  if (sel && sel !== base() && !l.includes(sel)) l.push(sel);
  return l.map((c) => `<option${c === sel ? ' selected' : ''}>${esc(c)}</option>`).join('');
}
function fillCurs() {
  const f = $('f-cur'),
    cur = f.value;
  f.innerHTML = curOpts('');
  if (cur && [...f.options].some((o) => o.value === cur)) f.value = cur;
  $('set-base').innerHTML = allCurs()
    .map((c) => `<option${c === base() ? ' selected' : ''}>${esc(c)}</option>`)
    .join('');
}
// Draws the list of currencies in Settings (default currencies are locked).
function renderCurs() {
  const L = $('curr-list');
  L.innerHTML = allCurs()
    .map((c) =>
      DEFCURS.includes(c)
        ? `<div class="trow"><div class="tname">${esc(c)}</div></div>`
        : `<div class="trow"><div class="tname" style="color:var(--ink)">${esc(c)}</div><button data-cx="${esc(c)}" aria-label="Remove currency">✕</button></div>`,
    )
    .join('');
  L.querySelectorAll('[data-cx]').forEach(
    (e) =>
      (e.onclick = () => {
        const c = e.dataset.cx;
        if (c === base()) {
          $('curr-err').textContent = 'The report currency cannot be removed.';
          return;
        }
        ask(
          `Remove the currency "${c}"? Expenses already saved with this currency keep it.`,
          'Remove currency',
          () => {
            S.currs = S.currs.filter((x) => x !== c);
            saveMeta();
            fillCurs();
            renderCurs();
          },
        );
      }),
  );
}
$('curr-add').onclick = () => {
  const v = $('curr-new').value.trim().toUpperCase();
  if (!/^[A-Z]{3,4}$/.test(v))
    return ($('curr-err').textContent = 'Enter a 3-letter currency code.');
  if (allCurs().includes(v)) return ($('curr-err').textContent = 'That currency already exists.');
  S.currs.push(v);
  $('curr-new').value = '';
  $('curr-err').textContent = '';
  saveMeta();
  fillCurs();
  renderCurs();
};
$('curr-new').onkeydown = (e) => {
  if (e.key === 'Enter') $('curr-add').click();
};
// ---------------------------------------------------------------------------
// 13. HOTEL AND FLIGHT DATES
// Start/end dates are added to the end of the description in DD/MM/YYYY.
// ---------------------------------------------------------------------------
// True when the expense type is Hotel or Flight (Vuelo in Spanish).
function isHF(t) {
  return /^(hotel|flight|vuelo)$/i.test((t || '').trim());
}
function fmtD(x) {
  return /^\d{4}-\d{2}-\d{2}$/.test(x || '') ? x.split('-').reverse().join('/') : x || '';
}
// Description plus the start and end dates for Hotel and Flight expenses.
function descFull(i) {
  return (
    (i.description || i.merchant || '') +
    (i.sd && i.ed ? ` (${fmtD(i.sd)} ${LANG === 'es' ? 'al' : 'to'} ${fmtD(i.ed)})` : '')
  );
}
function syncHF() {
  const on = isHF($('f-meal').value);
  $('hf-wrap').hidden = !on;
  if (!on) {
    $('f-sd').value = '';
    $('f-ed').value = '';
  }
}
$('f-meal').onchange = syncHF;
// ---------------------------------------------------------------------------
// 14. PDF HEADER AND LOGO
// Header values come from config.js and the logo from logo.png (both owner-only).
// They are used by the PDF export in section 9.
// ---------------------------------------------------------------------------
const HDDEF = {
    title: 'U4 VL 007 Expenses Report',
    area: 'U4',
    dept: 'Administration',
    date: '01.20.2024',
    ver: 'V1.1',
    code: 'PG',
    color: '#2B4BA0',
  },
  hdrOf = () => Object.assign({}, HDDEF, (window.APP_CONFIG && window.APP_CONFIG.pdfHeader) || {});
delete S.hdrDoc;
let REPO_LOGO = null;
(async () => {
  try {
    const r = await fetch('logo.png', { cache: 'no-cache' });
    if (!r.ok || !/image/.test(r.headers.get('content-type') || '')) throw new Error('no logo');
    const b = await r.blob(),
      d = await new Promise((res) => {
        const fr = new FileReader();
        fr.onload = () => res(fr.result);
        fr.readAsDataURL(b);
      }),
      im = await new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = rej;
        i.src = d;
      });
    REPO_LOGO = { d, w: im.width, h: im.height, t: 'PNG' };
  } catch (e) {}
})();
// ---------------------------------------------------------------------------
// 15. COLORS
// Accent color and light/dark appearance (saved on each device).
// ---------------------------------------------------------------------------
const SWS = ['#0f6b57', '#1d6fd1', '#6d3fc0', '#d9622b', '#c2334d', '#0f7c8a', '#444444'];
const lumOf = (h) => {
  const c = [1, 3, 5]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
// Applies the saved accent color and light/dark appearance.
function applyColors() {
  const r = document.documentElement,
    a = S.accent,
    th = S.theme || 'auto';
  if (a) {
    r.style.setProperty('--acc', a);
    r.style.setProperty('--accink', lumOf(a) > 0.4 ? '#10201c' : '#ffffff');
  } else {
    r.style.removeProperty('--acc');
    r.style.removeProperty('--accink');
  }
  if (th === 'auto') r.removeAttribute('data-theme');
  else r.setAttribute('data-theme', th);
  $('set-acc').value = a || '#0f6b57';
  $('set-theme').value = th;
  document.querySelector('meta[name=theme-color]').setAttribute('content', a || '#0f6b57');
}
$('swatches').innerHTML = SWS.map(
  (c) =>
    `<button data-sw="${c}" aria-label="${c}" style="background:${c};width:40px;height:40px;min-height:0;padding:0;border-radius:99px"></button>`,
).join('');
$('swatches')
  .querySelectorAll('[data-sw]')
  .forEach(
    (b) =>
      (b.onclick = () => {
        S.accent = b.dataset.sw;
        saveMeta();
        applyColors();
      }),
  );
$('set-acc').oninput = () => {
  S.accent = $('set-acc').value;
  saveMeta();
  applyColors();
};
$('set-theme').onchange = () => {
  S.theme = $('set-theme').value;
  saveMeta();
  applyColors();
};
$('col-reset').onclick = () => {
  delete S.accent;
  S.theme = 'auto';
  saveMeta();
  applyColors();
};
applyColors();
document.documentElement.lang = LANG;
if (LANG === 'es') walk(document.body);
startObs();
// ---------------------------------------------------------------------------
// 16. STARTUP
// Loads saved expenses from IndexedDB, then draws the screen for the first time.
// ---------------------------------------------------------------------------
(async () => {
  DB = await idb();
  await Promise.all(
    S.reports.map(async (r) => {
      let v = await getI('items:' + r.id);
      if (!v && r.id === LEG) v = await getI('items');
      if (v) ITEMS[r.id] = v;
      else if (!ITEMS[r.id]) ITEMS[r.id] = [];
    }),
  );
  if (LEG) {
    saveMeta();
    S.reports.forEach((r) => putI('items:' + r.id, ITEMS[r.id]));
  }
  render();
  showBackupReminder();
  askPersist();
})();
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
