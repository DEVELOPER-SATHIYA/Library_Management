/**
 * @OnlyCurrentDoc
 *
 * Library backend: keeps all books and loans in this Google Sheet.
 * Paste into Extensions > Apps Script of the Sheet. Setup steps: google-sheet/SETUP.md.
 *
 * Script Properties (Project Settings > Script Properties):
 *   ADMIN_EMAIL     email typed on the Admin Login page
 *   ADMIN_PASSWORD  password for that page (at least 10 characters)
 *
 * GET               -> public book list (no borrower names, phones, remarks or loan history)
 * POST login        -> checks email + password, returns a session token
 * POST load         -> everything (token needed)
 * POST save         -> writes changed rows (token needed)
 * POST replace      -> replaces everything (token needed)
 */

var REGISTER = 'data';
var LOANS = 'Loans';
var META = 'Meta';
var REGISTER_HEADERS = ['sl', 'accno', 'title', 'author', 'price', 'page', 'currency', 'purchase_date', 'publisher',
  'publish_year', 'remarks', 'Availability', 'issuename', 'issuedate', 'edition', 'isbn', 'added_at'];
var LOAN_HEADERS = ['issue_id', 'accno', 'title', 'borrower_id', 'borrower_name', 'class', 'phone', 'issue_date',
  'status', 'return_date', 'condition', 'return_remarks', 'notes', 'shelf_when_issued'];

var SESSION_HOURS = 12;
var KEEP_BACKUPS = 10;
var MIN_PASSWORD = 10;
var MAX_FAILED_LOGINS = 15; // per 10 minutes
var CACHE_SECONDS = 300;
var SHELF_CODE = /^[A-Z]+\d*-\d+$/i;

/* ---------- entry points ---------- */

function doGet() {
  return respond(function () {
    return { ok: true, data: publicRows() };
  });
}

function doPost(e) {
  return respond(function () {
    var req = JSON.parse(e.postData.contents);
    if (req.action === 'login') return login(req);
    checkToken(req.token);
    if (req.action === 'load') return withLock(function () { return fullData(); });
    if (req.action === 'save') return withLock(function () { return once(req, save); });
    if (req.action === 'replace') return withLock(function () { return once(req, replaceAll); });
    throw problem('bad_request', 'Unknown action.');
  });
}

/** Someone typed in the Sheet by hand: mark the data as changed so open pages don't overwrite it. */
function onEdit(e) {
  var name = e.range.getSheet().getName();
  if (name === REGISTER || name === LOANS) bumpRev();
}

/** Run once from the editor: approves access, creates the tabs and checks the settings. */
function setup() {
  sheet(REGISTER);
  sheet(LOANS);
  readRev();
  credentials();
  Logger.log('All set. Now use Deploy > New deployment > Web app.');
}

/* ---------- replies ---------- */

function respond(run) {
  var out;
  try {
    out = run();
  } catch (err) {
    if (!err.code) console.error(err && err.stack ? err.stack : err);
    out = { ok: false, code: err.code || 'server', message: err.code ? err.message : 'Google Sheet error: ' + err.message };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function problem(code, message) {
  var err = new Error(message);
  err.code = code;
  return err;
}

/** One request at a time, so two admins can never write over each other. */
function withLock(run) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw problem('busy', 'The library is busy right now. Please try again.');
  try {
    var out = run();
    SpreadsheetApp.flush();
    return out;
  } finally {
    lock.releaseLock();
  }
}

/** A request resent after a dropped connection gets its first answer again instead of running twice. */
function once(req, run) {
  var cache = CacheService.getScriptCache();
  var key = 'req:' + String(req.requestId || '').slice(0, 80);
  var before = req.requestId && cache.get(key);
  if (before) return JSON.parse(before);
  var out = run(req);
  if (req.requestId && out.ok) {
    SpreadsheetApp.flush();
    cache.put(key, JSON.stringify(out), 600);
  }
  return out;
}

/* ---------- login ---------- */

function credentials() {
  var p = PropertiesService.getScriptProperties();
  var email = (p.getProperty('ADMIN_EMAIL') || '').trim().toLowerCase();
  var password = p.getProperty('ADMIN_PASSWORD') || '';
  if (!email || !password)
    throw problem('setup', 'Set ADMIN_EMAIL and ADMIN_PASSWORD in the script\'s Script Properties first.');
  if (password.length < MIN_PASSWORD)
    throw problem('setup', 'ADMIN_PASSWORD in Script Properties must have at least ' + MIN_PASSWORD + ' characters.');
  return { email: email, password: password };
}

function login(req) {
  var c = credentials();
  var cache = CacheService.getScriptCache();
  var failed = Number(cache.get('failed') || 0);
  if (failed >= MAX_FAILED_LOGINS)
    throw problem('locked', 'Too many wrong attempts. Please wait 10 minutes and try again.');
  var ok = sameText(String(req.email || '').trim().toLowerCase(), c.email) && sameText(String(req.password || ''), c.password);
  if (!ok) {
    cache.put('failed', String(failed + 1), 600);
    throw problem('login', 'Incorrect email or password.');
  }
  cache.remove('failed');
  var expires = Date.now() + SESSION_HOURS * 3600 * 1000;
  return { ok: true, token: expires + '.' + sign(String(expires), c) };
}

/** Changing the email or password signs everyone out, because both are part of the signing key. */
function sign(text, c) {
  var p = PropertiesService.getScriptProperties();
  var secret = p.getProperty('TOKEN_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    p.setProperty('TOKEN_SECRET', secret);
  }
  var bytes = Utilities.computeHmacSha256Signature(text, secret + '|' + c.email + '|' + c.password);
  return Utilities.base64EncodeWebSafe(bytes);
}

function sameText(a, b) {
  var diff = a.length ^ b.length;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function checkToken(token) {
  var parts = String(token || '').split('.');
  var valid = parts.length === 2 && Number(parts[0]) > Date.now() && sameText(parts[1], sign(parts[0], credentials()));
  if (!valid) throw problem('auth', 'Your session has ended. Please log in again.');
}

/* ---------- sheet helpers ---------- */

function book() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function headersOf(name) {
  return name === REGISTER ? REGISTER_HEADERS : LOAN_HEADERS;
}

/** Returns the tab, creating it (with headers) when missing or empty. */
function sheet(name) {
  var s = book().getSheetByName(name) || book().insertSheet(name);
  var headers = headersOf(name);
  if (s.getLastRow() === 0) {
    s.getRange(1, 1, 1, headers.length).setNumberFormat('@').setValues([headers]).setFontWeight('bold');
    s.setFrozenRows(1);
    return s;
  }
  var current = s.getRange(1, 1, 1, headers.length).getDisplayValues()[0];
  for (var i = 0; i < headers.length; i++) {
    if (current[i].trim().toLowerCase() !== headers[i].toLowerCase())
      throw problem('columns', 'The first row of the "' + name + '" tab was changed. Column ' + (i + 1) + ' should be "' + headers[i] + '".');
  }
  return s;
}

/** All rows below the header, as text. */
function readRows(name) {
  var s = sheet(name);
  var n = s.getLastRow() - 1;
  return n > 0 ? s.getRange(2, 1, n, headersOf(name).length).getDisplayValues() : [];
}

/** Writes rows as plain text so Google doesn't turn "18-06-2019" or "007" into something else. */
function writeRows(s, firstRow, rows, width) {
  if (!rows.length) return;
  var clean = rows.map(function (r) {
    var out = [];
    for (var i = 0; i < width; i++) {
      var v = r[i] === null || r[i] === undefined ? '' : String(r[i]);
      out.push(v.charAt(0) === '=' ? "'" + v : v); // never a formula
    }
    return out;
  });
  var missing = firstRow + rows.length - 1 - s.getMaxRows();
  if (missing > 0) s.insertRowsAfter(s.getMaxRows(), missing);
  s.getRange(firstRow, 1, rows.length, width).setNumberFormat('@').setFontWeight('normal').setValues(clean);
}

function meta() {
  var s = book().getSheetByName(META);
  if (!s) {
    s = book().insertSheet(META);
    s.getRange(1, 1, 1, 2).setValues([['revision', 1]]);
    s.hideSheet();
  }
  return s;
}

function readRev() {
  return Number(meta().getRange(1, 2).getValue()) || 1;
}

function bumpRev() {
  var next = readRev() + 1;
  meta().getRange(1, 2).setValue(next);
  return next;
}

/* ---------- reading ---------- */

function fullData() {
  return {
    ok: true,
    rev: readRev(),
    data: {
      register: [REGISTER_HEADERS].concat(readRows(REGISTER)),
      loans: [LOAN_HEADERS].concat(readRows(LOANS)),
    },
  };
}

/** Book list for students. Built from a fixed list of columns, so nothing private can slip through. */
function publicRows() {
  var cached = readCache(readRev());
  if (cached) return cached;
  return withLock(function () {
    var c = {};
    REGISTER_HEADERS.forEach(function (h, i) { c[h] = i; });
    var out = {};
    readRows(LOANS).forEach(function (r) {
      if (r[8].trim().toLowerCase() !== 'returned') out[r[1].trim().toLowerCase()] = true;
    });
    var rows = readRows(REGISTER).filter(function (r) { return r[c.title].trim(); }).map(function (r) {
      var place = r[c.Availability].trim();
      var withdrawn = place && !SHELF_CODE.test(place);
      var issued = !withdrawn && out[r[c.accno].trim().toLowerCase()];
      return [r[c.accno], r[c.title], r[c.author], r[c.publisher], r[c.publish_year],
        withdrawn ? 'Not available' : issued ? '' : place, issued ? 'Issued' : ''];
    });
    var data = { register: [['accno', 'title', 'author', 'publisher', 'publish_year', 'Availability', 'issuename']].concat(rows) };
    writeCache(readRev(), data);
    return data;
  });
}

/** The public list is cached (zipped, in pieces of under 100 KB) so many students can load it quickly. */
function writeCache(rev, data) {
  try {
    var zipped = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify(data))).getBytes());
    var parts = zipped.match(/.{1,90000}/g);
    var all = {};
    parts.forEach(function (p, i) { all['pub:' + rev + ':' + i] = p; });
    all['pub:' + rev] = String(parts.length);
    CacheService.getScriptCache().putAll(all, CACHE_SECONDS);
  } catch (err) {
    console.warn('Cache not written: ' + err.message);
  }
}

function readCache(rev) {
  try {
    var cache = CacheService.getScriptCache();
    var n = Number(cache.get('pub:' + rev) || 0);
    if (!n) return null;
    var text = '';
    for (var i = 0; i < n; i++) {
      var p = cache.get('pub:' + rev + ':' + i);
      if (!p) return null;
      text += p;
    }
    var bytes = Utilities.base64Decode(text);
    return JSON.parse(Utilities.ungzip(Utilities.newBlob(bytes, 'application/x-gzip')).getDataAsString());
  } catch (err) {
    return null;
  }
}

/* ---------- writing ---------- */

/** The page worked on older data than the Sheet holds: send the latest so it can check and try again. */
function conflict() {
  var latest = fullData();
  return { ok: false, code: 'conflict', message: 'The data was changed on another device.', rev: latest.rev, data: latest.data };
}

/** req: { rev, backup, copies: [{ key, row }], loans: [{ key, row }] }. key = current Book ID / issue ID, null for a new row. */
function save(req) {
  if (Number(req.rev) !== readRev()) return conflict();
  var copies = applyChanges(REGISTER, 1, req.copies || []);
  var loans = applyChanges(LOANS, 0, req.loans || []);
  if (!copies || !loans) return conflict();
  if (req.backup) backup();
  copies();
  loans();
  return { ok: true, rev: bumpRev() };
}

/** Checks every change first and returns a function that writes them, or null when a row has gone or an ID is taken. */
function applyChanges(name, keyColumn, changes) {
  if (!changes.length) return function () {};
  var s = sheet(name);
  var width = headersOf(name).length;
  var rows = readRows(name);
  var at = {};
  rows.forEach(function (r, i) { at[r[keyColumn].trim().toLowerCase()] = i; });
  var updates = [];
  var added = [];
  for (var i = 0; i < changes.length; i++) {
    var ch = changes[i];
    var newKey = String(ch.row[keyColumn]).trim().toLowerCase();
    var oldKey = ch.key === null || ch.key === undefined ? null : String(ch.key).trim().toLowerCase();
    if (oldKey === null) {
      if (at[newKey] !== undefined) return null;
      added.push(ch.row);
    } else {
      if (at[oldKey] === undefined || (newKey !== oldKey && at[newKey] !== undefined)) return null;
      updates.push({ index: at[oldKey], row: ch.row });
    }
  }
  return function () {
    if (updates.length > 20) {
      updates.forEach(function (u) { rows[u.index] = u.row; });
      writeRows(s, 2, rows, width);
    } else {
      updates.forEach(function (u) { writeRows(s, u.index + 2, [u.row], width); });
    }
    if (!added.length) return;
    if (name === LOANS && rows.length) {
      s.insertRowsBefore(2, added.length); // newest loans first
      writeRows(s, 2, added, width);
    } else {
      writeRows(s, rows.length + 2, added, width);
    }
  };
}

/** req: { rev, register: rows, loans: rows } (without header rows). */
function replaceAll(req) {
  if (Number(req.rev) !== readRev()) return conflict();
  if (!req.register || !req.register.length || !req.loans) throw problem('bad_request', 'The upload has no books in it.');
  backup();
  [[REGISTER, req.register], [LOANS, req.loans]].forEach(function (pair) {
    var s = sheet(pair[0]);
    var width = headersOf(pair[0]).length;
    writeRows(s, 2, pair[1], width);
    var extra = s.getLastRow() - 1 - pair[1].length;
    if (extra > 0) s.getRange(pair[1].length + 2, 1, extra, width).clearContent();
  });
  return { ok: true, rev: bumpRev() };
}

/** Copies both tabs to hidden "backup ..." tabs and removes the oldest ones. */
function backup() {
  if (!readRows(REGISTER).length) return;
  var stamp = Utilities.formatDate(new Date(), book().getSpreadsheetTimeZone(), 'yyyy-MM-dd HH.mm.ss');
  [REGISTER, LOANS].forEach(function (name) {
    sheet(name).copyTo(book()).setName('backup ' + stamp + ' ' + name).hideSheet();
  });
  var old = book().getSheets().filter(function (s) { return s.getName().indexOf('backup ') === 0; })
    .sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; });
  old.slice(KEEP_BACKUPS * 2).forEach(function (s) { book().deleteSheet(s); });
}
