/* Kosh 2: Shivansh's money app. Local first, synced to the private kosh-data repo.
   Money maths lives in core.js (shared with the alert job); this file is the screens. */
(() => {
'use strict';
const C = window.KOSH_CONTENT, K = window.KOSH_CORE;
const VAPID = 'BH51w1nNyotJ1483v5NAzLbosin9HmidfuJ35A5GR8ltQvSByOl9p3KZzr_o3LLuvgH1Xow5EKFJWawm16xB3Ak';

/* ---------- small helpers ---------- */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const { pad, key, parse, add, monday, monthOf, daysBetween, r2 } = K;
const todayKey = () => key(new Date());
const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDM = k => { const d = parse(k); return d.getDate() + ' ' + MN[d.getMonth()]; };
const fmtLong = k => { const d = parse(k); return DN[d.getDay()] + ' ' + d.getDate() + ' ' + MN[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };
const fmtMonth = m => MN[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
const rel = k => { const n = daysBetween(todayKey(), k); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n < 0 ? fmtDM(k) + ' (late)' : n < 7 ? DN[parse(k).getDay()] : fmtDM(k); };
const clone = o => JSON.parse(JSON.stringify(o == null ? {} : o));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[,₹\s]/g, '')); return isFinite(n) ? n : NaN; };
const inr = (n, dp) => { if (n == null || !isFinite(n)) return '—'; const s = n < 0 ? '−' : ''; const a = Math.abs(n);
  return s + '₹' + a.toLocaleString('en-IN', { minimumFractionDigits: dp == null ? (a % 1 && a < 1000 ? 2 : 0) : dp, maximumFractionDigits: dp == null ? (a < 1000 ? 2 : 0) : dp }); };
const pct = (n, dp = 2) => (n == null || !isFinite(n)) ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(dp) + '%';
const sgn = n => n > 0 ? 'up' : n < 0 ? 'dn' : '';
const hhmm = iso => { if (!iso) return ''; const d = new Date(iso); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
function ago(iso) { if (!iso) return 'never'; const m = Math.round((Date.now() - new Date(iso)) / 6e4); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : fmtDM(key(new Date(iso))); }
const CAT = Object.fromEntries(C.CATS.map(c => [c.id, c]));
const BOX = Object.fromEntries(C.BOXES.map(b => [b.id, b]));
const catOf = id => CAT[id] || { id, n: id === 'income' ? 'Money in' : id || 'Other', e: id === 'income' ? '💰' : '•', kind: 'want' };
const boxName = b => BOX[b] ? BOX[b].n : b;

/* ---------- state ---------- */
const EMPTY = () => ({ profile: null, tx: {}, paydays: { items: [] }, owe: { items: [] }, checks: { items: [] }, goals: { items: [] }, fixed: { items: [] },
  plans: { items: [] }, wish: { items: [] }, paper: { items: [] }, real: { items: [] }, feedback: { items: [] }, errors: { items: [] },
  feeds: { market: null, news: null, funds: null }, brief: null });
const S = EMPTY();
const LS = 'kosh.v1';
try { const c = JSON.parse(localStorage.getItem(LS) || 'null'); if (c) for (const k in S) if (c[k]) S[k] = c[k]; } catch (e) {}
const fresh = !S.profile;
{ const raw = S.profile, mg = K.migrateGoals(raw, S.goals); S.profile = K.normProfile(raw, todayKey()); if (fresh) S.profile.start = todayKey(); if (mg) S.goals = mg; }
for (const k of ['goals', 'fixed', 'plans', 'wish', 'owe', 'checks', 'paydays', 'paper', 'real']) if (!S[k] || !Array.isArray(S[k].items)) S[k] = { items: [] };
const P = () => S.profile;
const persist = () => { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} };

/* ---------- sync with the private GitHub data repo ---------- */
const CK = 'kosh.cfg', MK = 'kosh.meta';
const G = { owner: 'xfluffysnowfox', repo: 'kosh-data', branch: 'main', token: '', exp: '', skip: false };
try { Object.assign(G, JSON.parse(localStorage.getItem(CK) || '{}')); } catch (e) {}
const saveCfg = () => { try { localStorage.setItem(CK, JSON.stringify(G)); } catch (e) {} };
const M = { shas: {}, pend: {}, last: null };
try { Object.assign(M, JSON.parse(localStorage.getItem(MK) || '{}')); } catch (e) {}
const saveMeta = () => { try { localStorage.setItem(MK, JSON.stringify(M)); } catch (e) {} };
let sst = 'idle', syncing = false, stimer = null, installEvt = null;

function put(path, data) { persist(); M.pend[path] = clone(data); saveMeta(); status(); schedule(2000); }
function schedule(ms) { clearTimeout(stimer); stimer = setTimeout(sync, ms); }
async function gh(method, url, body, raw) {
  const r = await fetch('https://api.github.com/repos/' + encodeURIComponent(G.owner) + '/' + encodeURIComponent(G.repo) + url, { method, cache: 'no-store',
    headers: Object.assign({ 'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + G.token, 'X-GitHub-Api-Version': '2022-11-28' }, body ? { 'Content-Type': 'application/json' } : {}),
    body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) { const e = new Error('GitHub ' + r.status); e.status = r.status; throw e; }
  if (raw) return r;
  return r.status === 204 ? null : r.json();
}
const dec = b => new TextDecoder().decode(Uint8Array.from(atob(String(b).replace(/\s/g, '')), c => c.charCodeAt(0)));
async function blobSha(txt) { const b = new TextEncoder().encode(txt), h = new TextEncoder().encode('blob ' + b.length + '\0'), a = new Uint8Array(h.length + b.length); a.set(h); a.set(b, h.length);
  const d = await crypto.subtle.digest('SHA-1', a); return Array.from(new Uint8Array(d), x => x.toString(16).padStart(2, '0')).join(''); }
const fileText = o => JSON.stringify(o, null, 1) + '\n';
const FILES = { 'meta/profile.json': 'profile', 'meta/paydays.json': 'paydays', 'meta/owe.json': 'owe', 'meta/checks.json': 'checks', 'meta/goals.json': 'goals',
  'meta/fixed.json': 'fixed', 'meta/plans.json': 'plans', 'meta/wish.json': 'wish', 'trades/paper.json': 'paper', 'trades/real.json': 'real',
  'meta/feedback.json': 'feedback', 'meta/errors.json': 'errors' };
const PATH = Object.fromEntries(Object.entries(FILES).map(([p, k]) => [k, p]));
function applyFile(p, o) { let m;
  if (FILES[p]) {
    if (FILES[p] === 'profile') { const mg = K.migrateGoals(o, S.goals); S.profile = K.normProfile(o, todayKey()); if (mg && !(S.goals.items || []).length) { S.goals = mg; put(PATH.goals, S.goals); } }
    else S[FILES[p]] = Object.assign({ items: [] }, o);
    return true; }
  if ((m = p.match(/^tx\/(\d{4}-\d\d)\.json$/))) { S.tx[m[1]] = Object.assign({ items: [] }, o); return true; }
  if ((m = p.match(/^feeds\/(market|news|funds)\.json$/))) { S.feeds[m[1]] = o; return true; }
  if (p === 'brief/latest.json') { S.brief = o; return true; }
  return false; }
function dropFile(p) { let m;
  if ((m = p.match(/^tx\/(.+)\.json$/))) delete S.tx[m[1]];
  else if ((m = p.match(/^feeds\/(market|news|funds)\.json$/))) S.feeds[m[1]] = null;
  else if (p === 'brief/latest.json') S.brief = null; }
async function pushPending() {
  const paths = Object.keys(M.pend); if (!paths.length) return;
  const snap = {}; for (const p of paths) snap[p] = fileText(M.pend[p]);
  for (let n = 0; n < 5; n++) {
    const ref = await gh('GET', '/git/ref/heads/' + G.branch), base = ref.object.sha;
    const cm = await gh('GET', '/git/commits/' + base);
    const tree = await gh('POST', '/git/trees', { base_tree: cm.tree.sha, tree: paths.map(p => ({ path: p, mode: '100644', type: 'blob', content: snap[p] })) });
    const nc = await gh('POST', '/git/commits', { message: 'Kosh app: ' + (paths.length === 1 ? paths[0] : paths.length + ' files'), tree: tree.sha, parents: [base] });
    try { await gh('PATCH', '/git/refs/heads/' + G.branch, { sha: nc.sha, force: false }); }
    catch (e) { if (e.status === 422 || e.status === 409) { await new Promise(r => setTimeout(r, 500 + Math.random() * 900)); continue; } throw e; }
    for (const p of paths) { M.shas[p] = await blobSha(snap[p]); if (M.pend[p] && fileText(M.pend[p]) === snap[p]) delete M.pend[p]; }
    saveMeta(); return;
  }
  const e = new Error('conflict'); e.status = 409; throw e;
}
async function pull() {
  const t = await gh('GET', '/git/trees/' + G.branch + '?recursive=1');
  const files = (t.tree || []).filter(x => x.type === 'blob' && /^(meta|tx|trades|feeds|brief)\/[^/]+\.json$/.test(x.path));
  const seen = new Set(files.map(x => x.path));
  const todo = files.filter(x => M.shas[x.path] !== x.sha && !M.pend[x.path]);
  let i = 0;
  const worker = async () => { while (i < todo.length) { const x = todo[i++];
    try { const b = await gh('GET', '/git/blobs/' + x.sha); const o = JSON.parse(dec(b.content)); if (o && typeof o === 'object') { applyFile(x.path, o); M.shas[x.path] = x.sha; } } catch (e) { if (e.status) throw e; } } };
  await Promise.all(Array.from({ length: Math.min(6, todo.length) }, worker));
  if (!t.truncated) for (const p of Object.keys(M.shas)) if (!seen.has(p) && !M.pend[p] && !FILES[p]) { dropFile(p); delete M.shas[p]; }
  saveMeta(); persist();
}
async function sync() {
  if (!G.token) { status(); return; }
  if (syncing) { schedule(1500); return; }
  if (!navigator.onLine) { sst = 'offline'; status(); return; }
  syncing = true; sst = 'saving'; status();
  try { await pushPending(); await pull(); M.last = new Date().toISOString(); saveMeta(); sst = 'ok'; }
  catch (e) { sst = e.status === 401 || e.status === 403 ? 'auth' : e.status === 404 ? 'norepo' : navigator.onLine ? 'error' : 'offline'; if (sst === 'error' || sst === 'offline') schedule(30000); }
  finally { syncing = false; status(); if (!$('#sheet').classList.contains('open')) render(); }
}
function statusText() {
  const np = Object.keys(M.pend).length;
  if (!G.token) return G.skip ? 'Not connected: saved on this phone only.' : '';
  if (sst === 'saving') return 'Syncing…';
  if (sst === 'offline') return 'Offline: saved on this phone' + (np ? ' (' + np + ' to sync)' : '');
  if (sst === 'auth') return 'Token rejected or expired. Paste a new one in Settings.';
  if (sst === 'norepo') return "Can't find " + G.owner + '/' + G.repo + '. Check it in Settings.';
  if (sst === 'error') return "Couldn't sync. Saved on this phone; retrying.";
  let s = M.last ? 'Synced ' + ago(M.last) : 'Not synced yet';
  if (np) s += ' · ' + np + ' waiting';
  if (G.exp) { const d = daysBetween(todayKey(), G.exp); if (d <= 14) s += d < 0 ? ' · token expired' : ' · token expires in ' + d + ' days'; }
  return s;
}
function status() { const n = $('#sync'); if (n) n.textContent = statusText(); }
async function connect(tk, owner, repo, exp) {
  const old = { ...G };
  if (tk) G.token = tk; G.owner = owner || G.owner; G.repo = repo || G.repo; G.exp = exp || '';
  try { const r = await gh('GET', '', null, true); const x = r.headers.get('github-authentication-token-expiration'); if (x && !exp) G.exp = x.slice(0, 10);
    G.skip = false; saveCfg(); if (old.owner !== G.owner || old.repo !== G.repo) { M.shas = {}; saveMeta(); }
    return null; }
  catch (e) { Object.assign(G, old); return e.status === 401 ? 'GitHub rejected that token. Copy it again, the whole thing.' : (e.status === 404 || e.status === 403) ? "That token can't see " + (owner || G.owner) + '/' + (repo || G.repo) + '. Give it access to that repo with Contents: Read and write.' : "Couldn't reach GitHub. Check your internet and try again."; }
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
addEventListener('online', () => sync());
document.addEventListener('visibilitychange', () => { if (!document.hidden && G.token) schedule(300); if (!document.hidden && !$('#sheet').classList.contains('open')) render(); });
setInterval(() => { if (!document.hidden && G.token) sync(); }, 300000);

/* error log, so bugs can be fixed on Sunday */
function logError(msg) { try { const it = S.errors.items || (S.errors.items = []); if (it.some(x => x.m === msg)) return; it.push({ at: new Date().toISOString(), m: String(msg).slice(0, 400), v: C.VERSION }); while (it.length > 30) it.shift(); put(PATH.errors, S.errors); } catch (e) {} }
addEventListener('error', e => logError((e.message || 'error') + ' @' + (e.lineno || '') + ':' + (e.colno || '')));
addEventListener('unhandledrejection', e => logError('promise: ' + (e.reason && e.reason.message || e.reason)));

/* ---------- saving, finding, undo ---------- */
const saveProfile = () => put(PATH.profile, S.profile);
const saveFile = k => put(PATH[k], S[k]);
const txMonth = m => (S.tx[m] && S.tx[m].items) || [];
function saveTx(m) { put('tx/' + m + '.json', S.tx[m] || { items: [] }); }
function addTx(rec) { const m = monthOf(rec.day); S.tx[m] = S.tx[m] || { items: [] }; S.tx[m].items = txMonth(m).filter(x => x.id !== rec.id && !(x.type === 'none' && x.day === rec.day)); S.tx[m].items.push(rec); saveTx(m); }
function findTx(id) { for (const m in S.tx) { const t = txMonth(m).find(x => x.id === id); if (t) return { t, m }; } return null; }
function removeTx(id) { const f = findTx(id); if (!f) return; S.tx[f.m].items = txMonth(f.m).filter(x => x.id !== id); saveTx(f.m); }
/* snapshot a set of files before a change so Undo can put them back exactly */
function snap(keys) { const o = {}; for (const k of keys) o[k] = k.startsWith('tx:') ? clone(S.tx[k.slice(3)] || { items: [] }) : clone(S[k]); return o; }
function restore(o) { for (const k in o) { if (k.startsWith('tx:')) { S.tx[k.slice(3)] = o[k]; saveTx(k.slice(3)); } else { S[k] = o[k]; if (k === 'profile') saveProfile(); else saveFile(k); } } }
let undoFn = null;
function toast(m, undo) { const t = $('#toast'); undoFn = undo || null; t.innerHTML = esc(m) + (undo ? ' <button class="lnk" data-act="undo">Undo</button>' : ''); t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; undoFn = null; }, undo ? 5200 : 2800); }

/* ---------- market helpers ---------- */
const mk = () => S.feeds.market || { indices: {}, quotes: {} };
function quote(sym) { const m = mk(); return (m.quotes && m.quotes[sym]) || (m.indices && m.indices[sym]) || null; }
function nifty() { const q = quote('NIFTY'); return q && q.p || null; }
function navOf(code) { const f = S.feeds.funds; return f && f.schemes && f.schemes[code] || null; }
const shortFund = n => String(n).replace(/\s*-\s*(direct( plan)?|growth( option| plan)?|plan)\b/gi, '').replace(/\s{2,}/g, ' ').trim();
function fundName(code) { const n = navOf(code); if (n) return shortFund(n.n); const f = S.feeds.funds; const x = f && (f.index || []).find(z => String(z.c) === String(code)); return x ? shortFund(x.n) : 'Fund ' + code; }
function marketOpen() { const d = new Date(), wd = d.getDay(), m = d.getHours() * 60 + d.getMinutes(); return wd > 0 && wd < 6 && m >= 555 && m <= 930; }
function liveFeed(m) { return !!(m && m.open && marketOpen() && Date.now() - new Date(m.fetchedAt || m.at) < 40 * 60e3); }

/* ---------- trade maths ---------- */
function charges(type, side, value) {
  const R = C.RATES, x = { brok: 0, stt: 0, txn: 0, sebi: 0, stamp: 0, gst: 0, dp: 0 };
  if (!(value > 0)) return Object.assign(x, { total: 0 });
  if (type === 'fund') { if (side === 'buy') x.stamp = value * R.fund.stampBuy; else x.stt = value * R.fund.sttSell; }
  else { const r = R[type];
    x.brok = type === 'option' ? r.brokFlat : type === 'intraday' ? Math.min(r.brokMax, value * r.brokPct) : 0;
    x.stt = value * (side === 'buy' ? r.sttBuy : r.sttSell); x.txn = value * r.txn; x.sebi = value * R.sebi;
    x.stamp = side === 'buy' ? value * r.stampBuy : 0; x.gst = R.gst * (x.brok + x.txn + x.sebi); x.dp = side === 'sell' ? r.dp : 0; }
  for (const k in x) x[k] = r2(x[k]);
  x.total = r2(x.brok + x.stt + x.txn + x.sebi + x.stamp + x.gst + x.dp); return x;
}
const units = t => t.type === 'option' ? (t.lots || 1) * C.LOT : t.qty;
function livePrice(t) { if (t.type === 'fund') { const n = navOf(t.code); return n ? n.nav : null; } if (t.type === 'option') return t.mark || null; const q = quote(t.sym); return q ? q.p : null; }
function tradePnl(t, exitPrice) {
  const u = units(t), ex = exitPrice != null ? exitPrice : (t.status === 'closed' ? t.exit : livePrice(t)); if (ex == null) return null;
  const cin = t.chIn != null ? t.chIn : charges(t.type, 'buy', t.entry * u).total, cout = t.status === 'closed' && exitPrice == null ? t.chOut : charges(t.type, 'sell', ex * u).total;
  return r2((ex - t.entry) * u - cin - cout);
}
const expPot = () => K.balance(S, 'exp');
function cashOf(book) { let c = book === 'paper' ? P().paperCash : expPot();
  for (const t of (S[book].items || [])) { const u = units(t); c -= t.entry * u + (t.chIn || 0); if (t.status === 'closed') c += t.exit * u - (t.chOut || 0); } return r2(c); }
function score(book) {
  const items = S[book].items || []; let pnl = 0, idx = 0, wins = 0, losses = 0, closed = 0, sumW = 0, sumL = 0, unknown = 0; const nNow = nifty();
  for (const t of items) { const p = tradePnl(t); if (p == null) { unknown++; continue; } pnl += p; const c = t.entry * units(t);
    const nEnd = t.status === 'closed' ? (t.niftyExit || nNow) : nNow; if (t.niftyIn && nEnd) idx += c * (nEnd / t.niftyIn - 1);
    if (t.status === 'closed') { closed++; if (p > 0) { wins++; sumW += p; } else { losses++; sumL += p; } } }
  return { pnl: r2(pnl), idx: r2(idx), wins, losses, closed, avgW: wins ? sumW / wins : 0, avgL: losses ? sumL / losses : 0, unknown, n: items.length };
}
function paperCount(type) { return (S.paper.items || []).filter(t => t.type === type && (type === 'stock' || type === 'fund' ? true : t.status === 'closed')).length; }
const realUnlocked = type => !P().practiceFirst || paperCount(type) >= C.REAL_NEEDS[type];
function autoSquareOff() {
  let ch = false; const t0 = todayKey(), late = new Date().getHours() * 60 + new Date().getMinutes() >= 920;
  for (const book of ['paper', 'real']) for (const t of S[book].items || []) {
    if (t.type !== 'intraday' || t.status !== 'open') continue; const q = quote(t.sym); if (!q) continue;
    const qDay = q.t ? key(new Date(q.t)) : null; let ex = null;
    if (t.day < t0) ex = qDay && qDay > t.day ? (q.pc || q.p) : q.p; else if (late) ex = q.p;
    if (ex == null) continue;
    Object.assign(t, { status: 'closed', exit: ex, exitDay: t.day, exitAt: new Date().toISOString(), why2: 'Auto-sold before close (intraday)', chOut: charges('intraday', 'sell', ex * t.qty).total, niftyExit: nifty() });
    ch = true; saveFile(book);
  }
  return ch;
}

/* ---------- UI shell ---------- */
const VIEWS = ['home', 'plan', 'history', 'markets', 'trades'], LEGACY = { money: 'plan', exp: 'trades', learn: 'home' };
let view = (location.hash || '#home').slice(1) || 'home'; view = LEGACY[view] || view; if (!VIEWS.includes(view)) view = 'home';
let book = 'paper', newsTab = 'you', histMonth = monthOf(todayKey()), histQ = '', histF = 'all';
const glossBtn = (k, label) => C.GLOSSARY[k] ? `<button class="gl" data-act="gloss" data-k="${k}" aria-label="What is ${esc(C.GLOSSARY[k][0])}?">${label ? esc(label) : '?'}</button>` : '';
function render() {
  try {
    autoSquareOff();
    $$('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === view));
    $('#main').innerHTML = ({ home: vHome, plan: vPlan, history: vHistory, markets: vMarkets, trades: vTrades }[view] || vHome)();
    $('#ttl').textContent = { home: 'Kosh', plan: 'Plan', history: 'History', markets: 'Markets', trades: 'Trades' }[view];
    status();
    if (!P().setupDone && !$('#sheet').classList.contains('open')) openSetup();
  } catch (e) { logError('render: ' + e.message); $('#main').innerHTML = `<div class="card"><p>Something went wrong showing this page.</p><p class="mute small">${esc(e.message)}</p></div>`; }
}
function go(v) { view = LEGACY[v] || v; history.replaceState(null, '', '#' + view); window.scrollTo(0, 0); render(); }
function sheet(html, cls = '') { const s = $('#sheet'); s.className = 'open ' + cls; $('#sheetbody').innerHTML = html; $('#sheetbody').scrollTop = 0; document.body.classList.add('noscroll'); const f = $('#sheetbody [autofocus]'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} if (document.activeElement !== f) setTimeout(() => f.focus(), 60); } }
function closeSheet() { $('#sheet').className = ''; $('#sheetbody').innerHTML = ''; document.body.classList.remove('noscroll'); render(); }
function confirmTap(el, label) { if (el.dataset.sure) return true; el.dataset.sure = '1'; const old = el.textContent; el.textContent = label || 'Tap again to confirm'; setTimeout(() => { if (el.isConnected) { delete el.dataset.sure; el.textContent = old; } }, 3000); return false; }

/* ---------- Home ---------- */
function safeCard() {
  const w = K.weekInfo(S, todayKey());
  if (!w) return `<div class="card cta"><h2>Get your safe-to-spend number</h2><p class="mute small">Do your payday split. Kosh turns your Free box into a weekly allowance and a number for today.</p><button class="btn" data-act="payday">Payday split</button></div>`;
  const neg = w.safeToday < 0, lab = { on: 'On track', ahead: 'Spending fast', over: 'Over this week' }[w.st];
  const rule = lastRule();
  return `<div class="card pace ${w.st}" data-act="week" role="button" tabindex="0">
    <div class="row sb"><h2>Safe to spend today ${glossBtn('safe')}</h2><span class="tag ${w.st}">${lab}</span></div>
    <div class="big num ${neg ? 'dn' : ''}">${neg ? '₹0' : inr(Math.floor(w.safeToday))}</div>
    <p class="small ${neg ? 'dn' : 'mute'}">${neg ? 'Over today by ' + inr(Math.ceil(-w.safeToday)) + '. ' : ''}${w.daysToPayday > 1 ? 'Spend nothing more today and each day until payday gets ' + inr(w.tomorrow) + '.' : 'Payday is tomorrow.'}</p>
    <div class="row sb small"><span>This week ${inr(w.spent)} of ${inr(w.eff)}</span><span class="mute">Free ${inr(Math.max(0, w.freeLeft))} for ${w.daysToPayday} day${w.daysToPayday === 1 ? '' : 's'}</span></div>
    <div class="bar pacebar"><i style="width:${Math.min(100, w.spent / Math.max(1, w.eff) * 100)}%"></i><b style="left:${Math.min(100, w.expected / Math.max(1, w.eff) * 100)}%"></b></div>
    ${rule ? `<p class="small rule">Your rule: ${esc(rule)}</p>` : ''}</div>`;
}
function lastRule() { const c = (S.checks.items || []).filter(x => x.rule).sort((a, b) => a.day < b.day ? -1 : 1).pop(); return c && daysBetween(c.day, todayKey()) <= 7 ? c.rule : ''; }
function todayItems() {
  const t = todayKey(), out = [];
  for (const { b, covered } of K.billCover(S, t)) if (b.next <= t) out.push(`<div class="ti"><span>📱 <b>${esc(b.name)}</b> ${inr(b.amt)} · due ${rel(b.next)}${covered ? '' : ' <small class="dn">Bills box short</small>'}</span><span class="acts"><button class="btn sm" data-act="billpaid" data-id="${b.id}">Paid</button><button class="btn sm ghost" data-act="billlog" data-id="${b.id}">Other ₹</button><button class="lnk small" data-act="billskip" data-id="${b.id}">Skip</button></span></div>`);
  for (const p of K.plansDue(S, t)) out.push(`<div class="ti"><span>🎟️ <b>${esc(p.name)}</b> ${inr(p.amt)} · ${rel(p.date)}</span><span class="acts"><button class="btn sm" data-act="plandone" data-id="${p.id}">Done</button><button class="btn sm ghost" data-act="planlog" data-id="${p.id}">Other ₹</button><button class="lnk small" data-act="planskip" data-id="${p.id}">Skip</button></span></div>`);
  for (const w of K.wishReady(S, new Date().toISOString())) out.push(`<div class="ti"><span>⏳ <b>${esc(w.name)}</b> ${inr(w.amt)} · still want it?</span><span class="acts"><button class="btn sm" data-act="wishbuy" data-id="${w.id}">Buy</button><button class="btn sm ghost" data-act="wishgoal" data-id="${w.id}">Make goal</button><button class="lnk small" data-act="wishdrop" data-id="${w.id}">No</button></span></div>`);
  for (const p of K.owePeople(S)) if (p.net > 0 && daysBetween(p.oldest, t) >= 7) out.push(`<div class="ti"><span>🤝 <b>${esc(p.who)}</b> owes you ${inr(p.net)} · ${daysBetween(p.oldest, t)} days</span><span class="acts"><button class="btn sm ghost" data-act="person" data-who="${esc(p.who)}">Settle</button></span></div>`);
  return out;
}
function soonItems() {
  const t = todayKey(), out = [];
  for (const b of K.billsSoon(S, t, 7)) if (b.next > t) out.push([b.next, `📱 ${esc(b.name)} ${inr(b.amt)}`]);
  for (const p of K.plansOpen(S)) if (p.date && p.date > t && p.date <= add(t, 7)) out.push([p.date, `🎟️ ${esc(p.name)} ${inr(p.amt)}`]);
  return out.sort((a, b) => a[0] < b[0] ? -1 : 1).slice(0, 4).map(([d, s]) => `<div class="li small"><span>${s}</span><span class="mute">${rel(d)}</span></div>`);
}
function marketStrip() {
  const m = S.feeds.market; if (!m) return '';
  const row = (s, n) => { const q = m.indices && m.indices[s]; return q ? `<div class="mi"><span>${n}</span><b class="num">${q.p.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</b><i class="${sgn(q.cp)}">${pct(q.cp)}</i></div>` : ''; };
  return `<a class="card strip" href="#markets" data-act="go" data-v="markets">${row('NIFTY', 'Nifty 50')}${row('SENSEX', 'Sensex')}<small class="mute">${liveFeed(m) ? 'Live · ' : ''}as of ${hhmm(m.at)}</small></a>`;
}
function goalCard(mini) {
  const g = K.focusGoal(S), bal = K.balance(S, 'goal');
  if (!g) return `<div class="card mini" data-act="goal" role="button" tabindex="0"><h3>🎯 Goal</h3><p class="small">${bal > 0 ? inr(bal) + ' saved. ' : ''}<span class="lnk">Set your focus goal</span></p></div>`;
  const p = g.target ? Math.min(100, bal / g.target * 100) : 0, more = r2(g.target - bal);
  return `<div class="card ${mini ? 'mini' : ''}" data-act="go" data-v="plan" role="button" tabindex="0"><h3>🎯 ${esc(g.name)}</h3>
    <div class="num med">${inr(bal)} <span class="mute small">of ${inr(g.target)}</span></div><div class="bar"><i style="width:${p}%"></i></div>
    <p class="small mute">${more > 0 ? inr(more) + ' to go' : 'Covered. Buy it from Plan → Goal.'}</p></div>`;
}
function vHome() {
  const t = todayKey(), w = K.weekInfo(S, t), un = K.unassigned(S), brief = S.brief && daysBetween(S.brief.date || t, t) <= 7 ? S.brief : null;
  let h = '';
  if (G.exp && daysBetween(t, G.exp) <= 14) h += `<div class="card warnc"><p class="small"><b>Your GitHub token ${daysBetween(t, G.exp) < 0 ? 'has expired' : 'expires ' + rel(G.exp)}.</b> Regenerate it on GitHub, then paste it in Settings → New token.</p></div>`;
  if (!P().guideDone) h += `<div class="card cta" data-act="guide" role="button" tabindex="0"><h2>How Kosh works</h2><p class="small">Two minutes: the one number, 3-tap logging, the six boxes and where everything is.</p></div>`;
  if (K.paydayDue(S, t)) h += `<div class="card cta"><h2>Payday</h2><p class="small">Give every rupee a job before you spend any. Kosh has filled in last month's split for you.</p><button class="btn" data-act="payday">Split ${inr(P().monthly)}</button></div>`;
  if (un > 0) h += `<div class="card cta"><p class="small"><b>${inr(un)} came in without a job.</b> Decide where it goes.</p><button class="btn sm" data-act="assign">Give it a job</button></div>`;
  h += safeCard();
  h += `<button class="logbtn" data-act="log"><span>＋</span> Add spending</button>
    <div class="quick"><button class="btn sm ghost" data-act="login">Got money</button><button class="btn sm ghost" data-act="move">Move money</button><button class="btn sm ghost" data-act="wish">I want…</button></div>
    ${K.loggedOn(S, t) ? '' : '<p class="center small"><button class="lnk" data-act="none">Nothing spent today</button></p>'}`;
  const ti = todayItems(); if (ti.length) h += `<div class="card"><h2>Today</h2>${ti.join('')}</div>`;
  if (parse(t).getDay() === 0 && !(S.checks.items || []).some(c => c.day === t)) h += `<div class="card cta"><h2>Sunday check · 2 min</h2><p class="small">Your balance, the week, and where leftover money goes.</p><button class="btn" data-act="check">Start</button></div>`;
  const si = soonItems(); if (si.length) h += `<div class="card"><h3 class="mt0">Next 7 days</h3>${si.join('')}</div>`;
  h += `<div class="grid2">${goalCard(true)}<div class="card mini" data-act="go" data-v="plan" role="button" tabindex="0"><h3>🛟 Safety</h3><div class="num med">${inr(K.balance(S, 'safety'))}</div><p class="small mute">${w ? 'Weeks on plan: ' + w.weeksOnPlan + (w.weeksDone ? ' of ' + w.weeksDone : '') : 'Weeks on plan start after payday'}</p></div></div>`;
  if (brief) h += `<div class="card brief"><h2>${esc(brief.title || 'Sunday brief')}</h2>${(brief.lines || []).map(l => `<p class="small">${esc(l)}</p>`).join('')}<p class="mute small">From Claude · ${esc(fmtDM(brief.date || t))}</p></div>`;
  h += marketStrip();
  return h;
}

/* ---------- Plan ---------- */
function vPlan() {
  const t = todayKey(), m = monthOf(t), mb = K.monthBoxes(S, m), sp = K.splitFor(S, m);
  let h = `<div class="card"><div class="row sb"><h2>${fmtMonth(m)}</h2><span class="row nm"><button class="btn sm ghost" data-act="move">Move money</button><button class="btn sm ${sp ? 'ghost' : ''}" data-act="payday">${sp ? 'Edit split' : 'Payday split'}</button></span></div>
    <p class="mute small">${sp ? inr(sp.amt) + ' split on ' + fmtDM(sp.day) + '.' : 'No split yet this month.'} "Left" includes money carried from earlier months.</p>
    <div class="boxes">${C.BOXES.map(b => { const x = mb[b.id]; return `<div class="bx ${x.left < 0 ? 'neg' : ''}" data-act="boxinfo" data-b="${b.id}" role="button" tabindex="0"><span>${b.e} ${esc(b.n)}</span><b class="num">${inr(x.left)}</b><small>${x.put ? 'put ' + inr(x.put) : ''}${x.put && x.spent ? ' · ' : ''}${x.spent ? 'spent ' + inr(x.spent) : ''}</small></div>`; }).join('')}</div></div>`;
  /* goals */
  const goals = K.goalsAll(S).filter(g => !g.done), fg = K.focusGoal(S), gb = K.balance(S, 'goal');
  h += `<div class="card"><div class="row sb"><h2>🎯 Goals</h2><button class="btn sm ghost" data-act="goal">＋ Goal</button></div>`;
  if (fg) { const p = fg.target ? Math.min(100, gb / fg.target * 100) : 0;
    h += `<div class="focus"><div class="row sb"><b>${esc(fg.name)}</b><span class="tag on">Focus</span></div><div class="num med">${inr(gb)} <span class="mute small">of ${inr(fg.target)}</span></div><div class="bar"><i style="width:${p}%"></i></div>
      <div class="row"><button class="btn sm" data-act="goaluse" data-id="${fg.id}">Buy it</button><button class="btn sm ghost" data-act="goal" data-id="${fg.id}">Edit</button></div></div>`; }
  else h += `<p class="mute small">${gb > 0 ? inr(gb) + ' is in the Goal box. ' : ''}One goal at a time saves more than several: add the one thing you want most.</p>`;
  const queue = goals.filter(g => !fg || g.id !== fg.id);
  if (queue.length) h += `<h3>Waiting their turn</h3>` + queue.map(g => `<div class="li"><span>${esc(g.name)} <small class="mute">${inr(g.target)}</small></span><span class="acts"><button class="lnk small" data-act="goalfocus" data-id="${g.id}">Make focus</button><button class="lnk small" data-act="goal" data-id="${g.id}">Edit</button></span></div>`).join('');
  const doneG = K.goalsAll(S).filter(g => g.done).slice(-3);
  if (doneG.length) h += `<p class="mute small">Done: ${doneG.map(g => esc(g.name) + ' (' + fmtDM(g.done) + ')').join(', ')}</p>`;
  h += `<p class="mute small">Money in the Goal box always belongs to your focus goal.</p></div>`;
  /* bills */
  const bills = K.billsOn(S), cover = Object.fromEntries(K.billCover(S, t).map(x => [x.b.id, x.covered])), rp = K.repeats(S);
  h += `<div class="card"><div class="row sb"><h2>📱 Bills</h2><button class="btn sm ghost" data-act="bill">＋ Bill</button></div>
    ${bills.length ? bills.slice().sort((a, b) => a.next < b.next ? -1 : 1).map(b => `<div class="li"><span><b>${esc(b.name)}</b> ${inr(b.amt)}<small class="mute"> · ${b.cycle === 'days' ? 'every ' + b.days + ' days' : 'monthly'} · next ${rel(b.next)}</small>${cover[b.id] === false ? ' <small class="dn">short</small>' : cover[b.id] ? ' <small class="up">✓ covered</small>' : ''}</span><button class="lnk small" data-act="bill" data-id="${b.id}">Edit</button></div>`).join('') + `<p class="mute small">Set aside each month: <b>${inr(K.fixedSuggestion(S))}</b> ${glossBtn('sinking')}</p>`
      : '<p class="mute small">Add recharges and subscriptions once. Kosh reminds you on the day and keeps money aside for them.</p>'}
    ${rp.length ? `<h3>Found in your log</h3>` + rp.slice(0, 4).map((r, i) => `<div class="li"><span>${esc(r.name)} ${inr(r.amt)} <small class="mute">last ${fmtDM(r.last)}</small></span><button class="btn sm ghost" data-act="billfrom" data-i="${i}">Add as monthly bill</button></div>`).join('') : ''}</div>`;
  /* plans */
  const plans = K.plansOpen(S), pf = K.plansFree(S);
  h += `<div class="card"><div class="row sb"><h2>🎟️ Plans</h2><button class="btn sm ghost" data-act="plan">＋ Plan</button></div>
    ${plans.length ? plans.map(p => `<div class="li"><span><b>${esc(p.name)}</b> ${inr(p.amt)}<small class="mute"> · ${p.date ? rel(p.date) : 'no date'}</small></span><span class="acts"><button class="lnk small" data-act="plandone" data-id="${p.id}">Done</button><button class="lnk small" data-act="plan" data-id="${p.id}">Edit</button></span></div>`).join('') : '<p class="mute small">Decided on a movie, a trip or a birthday? Add it with its date. Paying it ahead makes it more fun later.</p>'}
    <p class="small ${pf < 0 ? 'dn' : 'mute'}">${pf < 0 ? 'Plans need ' + inr(-pf) + ' more than the Plans box has. <button class="lnk" data-act="move" data-to="plans">Move money in</button>' : inr(pf) + ' in the Plans box is not given to a plan yet.'}</p></div>`;
  /* wishlist */
  const wl = (S.wish.items || []).filter(x => x.status === 'waiting').sort((a, b) => a.readyAt < b.readyAt ? -1 : 1), now = new Date().toISOString();
  h += `<div class="card"><div class="row sb"><h2>⏳ Wishlist</h2><button class="btn sm ghost" data-act="wish">＋ I want…</button></div>
    ${wl.length ? wl.map(x => { const ready = x.readyAt <= now, dleft = Math.ceil((new Date(x.readyAt) - Date.now()) / 864e5); return `<div class="li"><span><b>${esc(x.name)}</b> ${inr(x.amt)}<small class="mute"> · ${ready ? 'ready to decide' : 'decide in ' + dleft + (dleft === 1 ? ' day' : ' days')}</small></span><span class="acts">${ready ? `<button class="lnk small" data-act="wishbuy" data-id="${x.id}">Buy</button><button class="lnk small" data-act="wishgoal" data-id="${x.id}">Goal</button>` : ''}<button class="lnk small" data-act="wishdrop" data-id="${x.id}">Drop</button></span></div>`; }).join('')
      : `<p class="mute small">Want something you did not plan? Park it here. Kosh asks again after ${P().wish.waits[0]} day (under ${inr(P().wish.mid)}), ${P().wish.waits[1]} days (under ${inr(P().wish.big)}) or ${P().wish.waits[2]} days.</p>`}</div>`;
  /* safety */
  const sf = K.safetyInfo(S, t), target = sf.stage === 'starting' ? sf.first : sf.full;
  h += `<div class="card"><div class="row sb"><h2>🛟 Safety</h2><span class="num med">${inr(sf.bal)}</span></div><div class="bar"><i style="width:${Math.min(100, sf.bal / Math.max(1, target) * 100)}%"></i></div>
    <p class="small mute">${sf.stage === 'starting' ? 'First aim: one month of spending, ' + inr(sf.first) + '. The Experiment box opens after that.' : sf.stage === 'growing' ? sf.months + ' months covered. Next aim: ' + inr(sf.full) + ' (six months).' : 'Six months covered. New Safety money now goes to your goal.'}</p></div>`;
  /* owe */
  const ppl = K.owePeople(S);
  h += `<div class="card"><div class="row sb"><h2>🤝 Owe list</h2><button class="btn sm ghost" data-act="owe">＋ Add</button></div>
    ${ppl.length ? ppl.map(p => `<div class="li" data-act="person" data-who="${esc(p.who)}" role="button" tabindex="0"><span>${p.net > 0 ? `<b>${esc(p.who)}</b> owes you` : `You owe <b>${esc(p.who)}</b>`} <small class="mute">· since ${fmtDM(p.oldest)}</small></span><b class="num ${p.net > 0 ? 'up' : 'dn'}">${inr(Math.abs(p.net))}</b></div>`).join('') : '<p class="mute small">Split a bill from the log (More → Split), or add who owes whom here.</p>'}</div>`;
  /* Sunday check */
  const gp = K.checkGap(S), lastC = (S.checks.items || []).slice().sort((a, b) => a.day < b.day ? -1 : 1).pop();
  h += `<div class="card"><div class="row sb"><h2>Sunday check ${glossBtn('gap')}</h2><button class="btn sm ${parse(t).getDay() === 0 ? '' : 'ghost'}" data-act="check">Check now</button></div>
    ${gp ? `<p class="small">${fmtDM(gp.from)} to ${fmtDM(gp.to)}: expected ${inr(gp.expected)}, real ${inr(gp.actual)}.</p><p class="small ${Math.abs(gp.gap) > 50 ? 'dn' : 'up'}"><b>${gp.gap > 50 ? inr(gp.gap) + ' went unlogged.' : gp.gap < -50 ? inr(-gp.gap) + ' more than expected: maybe money came in that you did not log.' : 'Everything adds up.'}</b></p>` : `<p class="mute small">${lastC ? 'First check saved on ' + fmtDM(lastC.day) + '. The next one shows anything you forgot to log.' : 'Every Sunday, type your GPay balance and cash. Kosh compares them with your log.'}</p>`}</div>`;
  const rv = K.splits(S).filter(x => x.review && x.review.better).pop();
  if (rv) h += `<div class="card"><h3 class="mt0">This month's aim</h3><p class="small">${esc(rv.review.better)}</p></div>`;
  return h;
}

/* ---------- History ---------- */
function histItems(m) {
  const q = histQ.trim().toLowerCase();
  return txMonth(m).filter(t => t.type !== 'none' && (histF === 'all' || histF === t.type) && (!q || (t.note || '').toLowerCase().includes(q) || catOf(t.cat).n.toLowerCase().includes(q) || String(t.amt).includes(q)))
    .sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : (b.at || '') < (a.at || '') ? -1 : 1);
}
function txRow(t) {
  if (t.type === 'move') return `<div class="li tx" data-act="tx" data-id="${t.id}"><span>↔️ ${esc(boxName(t.from))} → ${esc(boxName(t.to))}${t.note ? ' <small class="mute">· ' + esc(t.note) + '</small>' : ''}</span><b class="num mute">${inr(t.amt)}</b></div>`;
  const c = catOf(t.cat), b = K.txBox(t);
  return `<div class="li tx" data-act="tx" data-id="${t.id}"><span>${c.e} ${esc(t.note || c.n)} <small class="mute">${t.type === 'spend' && b !== 'free' ? '· ' + esc(boxName(b)) : ''}${t.how === 'cash' ? ' · cash' : ''}${t.paid ? ' · paid ' + inr(t.paid) : ''}${t.type === 'in' && !K.isPayIn(t) && !t.alloc ? ' · <span class="dn">no job yet</span>' : ''}</small></span><b class="num ${t.type === 'in' ? 'up' : ''}">${t.type === 'in' ? '+' : ''}${inr(t.amt)}</b></div>`;
}
function drawHistList() {
  const el = $('#h-list'); if (!el) return; const items = histItems(histMonth); let h = '', day = '';
  for (const t of items) { if (t.day !== day) { day = t.day; const tot = r2(items.filter(x => x.day === day && x.type === 'spend').reduce((s, x) => s + x.amt, 0)); h += `<div class="dayh"><span>${fmtLong(day)}</span><span>${tot ? inr(tot) : ''}</span></div>`; } h += txRow(t); }
  el.innerHTML = h || '<p class="mute small">Nothing here.</p>';
}
function vHistory() {
  const m = histMonth, ms = [...new Set([monthOf(todayKey()), ...Object.keys(S.tx)])].sort().reverse();
  const prev = monthOf(K.addMonths(m + '-01', -1)), spent = K.spentBetween(S, m + '-01', m + '-31'), spentP = K.spentBetween(S, prev + '-01', prev + '-31');
  const inc = r2(txMonth(m).filter(t => t.type === 'in').reduce((s, t) => s + t.amt, 0)), byCat = {};
  for (const t of txMonth(m)) if (t.type === 'spend') byCat[t.cat] = (byCat[t.cat] || 0) + t.amt;
  const maxC = Math.max(1, ...Object.values(byCat)), mb = K.monthBoxes(S, m);
  let h = `<div class="row sb mb"><select id="hm" aria-label="Month">${ms.map(x => `<option value="${x}" ${x === m ? 'selected' : ''}>${fmtMonth(x)}</option>`).join('')}</select><button class="btn sm ghost" data-act="year" data-y="${m.slice(0, 4)}">Year review</button></div>`;
  h += `<div class="card"><div class="grid2"><div><small class="mute">Spent</small><div class="num med">${inr(spent)}</div><small class="${spentP ? (spent > spentP ? 'dn' : 'up') : 'mute'}">${spentP ? (spent > spentP ? '+' : '−') + Math.abs(Math.round((spent / spentP - 1) * 100)) + '% vs ' + MN[+prev.slice(5) - 1] : ''}</small></div><div><small class="mute">Came in</small><div class="num med up">${inr(inc)}</div><small class="mute">saved ${inr(r2(mb.safety.put + mb.goal.put))}</small></div></div>
    ${Object.keys(byCat).length ? `<h3>Where it went</h3>` + Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div class="catrow"><span>${catOf(c).e} ${esc(catOf(c).n)}</span><b class="num">${inr(r2(v))}</b><div class="bar thin"><i style="width:${v / maxC * 100}%"></i></div></div>`).join('') : ''}</div>`;
  h += `<div class="card"><input id="hq" type="search" placeholder="Search notes, categories, amounts" value="${esc(histQ)}" aria-label="Search">
    <div class="seg wide mt8">${[['all', 'All'], ['spend', 'Spent'], ['in', 'Came in'], ['move', 'Moves']].map(([k, n]) => `<button class="${histF === k ? 'on' : ''}" data-act="hf" data-v="${k}">${n}</button>`).join('')}</div>
    <div id="h-list"></div></div>`;
  h += `<div class="card"><h3 class="mt0">Your data</h3><p class="mute small">Everything you log stays in your private kosh-data repo with its full history.</p><div class="row"><button class="btn sm ghost" data-act="csv">Download CSV</button><button class="btn sm ghost" data-act="export">Download all (JSON)</button></div></div>`;
  setTimeout(drawHistList, 0);
  return h;
}

/* ---------- Markets ---------- */
function qRow(sym, name, q, extra = '') { return `<div class="li q"><span><b>${esc(name)}</b>${extra}</span>${q ? `<span class="qv"><b class="num">${q.p.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</b><i class="${sgn(q.cp)}">${pct(q.cp)}</i></span>` : '<span class="mute small">waiting for update</span>'}</div>`; }
function spark(arr, cls) { if (!arr || arr.length < 3) return ''; const mn = Math.min(...arr), mx = Math.max(...arr), w = 120, h = 32; const pts = arr.map((v, i) => (i / (arr.length - 1) * w).toFixed(1) + ',' + (h - (v - mn) / ((mx - mn) || 1) * h).toFixed(1)).join(' ');
  return `<svg class="spark ${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}"/></svg>`; }
function upcoming() {
  const t = todayKey(), out = C.CALENDAR.filter(x => x.date >= t).map(x => Object.assign({}, x));
  out.push({ date: K.nextPayday(S, t), t: 'Payday split' });
  let s = t; while (parse(s).getDay() !== 0) s = add(s, 1); out.push({ date: s, t: 'Sunday check' });
  return out.sort((a, b) => a.date < b.date ? -1 : 1);
}
function vMarkets() {
  const m = S.feeds.market, n = S.feeds.news;
  let h = `<div class="card"><div class="row sb"><h2>India today</h2><small class="mute">${m ? (liveFeed(m) ? 'Market open · ' : 'Market closed · ') + 'as of ' + hhmm(m.at) + ' ' + fmtDM(key(new Date(m.at))) : 'no data yet'}</small></div>`;
  for (const [s, nm, gk] of [['NIFTY', 'Nifty 50', 'nifty'], ['SENSEX', 'Sensex', 'sensex'], ['BANKNIFTY', 'Nifty Bank', 'banknifty'], ['INDIAVIX', 'India VIX', 'vix']]) { const q = m && m.indices && m.indices[s]; h += `<div class="ix">${qRow(s, nm, q, ' ' + glossBtn(gk))}${q ? spark(q.spark, sgn(q.cp)) : ''}</div>`; }
  h += `<p class="mute small">Prices: ${esc(m && m.source || 'Google Finance')}, can lag a few minutes. For information, not for trading.</p></div>`;
  h += `<div class="card"><div class="row sb"><h2>Watchlist</h2><button class="btn sm ghost" data-act="watchadd">＋ Add</button></div>
    ${P().watch.length ? P().watch.map(s => { const q = quote(s), al = P().alerts.filter(a => a.sym === s && a.on); return `<div class="wrow">${qRow(s, s, q, al.length ? ' <small class="mute">🔔 ' + al.map(a => (a.above ? '≥' + a.above : '') + (a.below ? ' ≤' + a.below : '')).join(' ') + '</small>' : '')}<div class="row"><button class="lnk" data-act="alert" data-sym="${esc(s)}">Alert</button><button class="lnk" data-act="unwatch" data-sym="${esc(s)}">Remove</button></div></div>`; }).join('') : '<p class="mute small">Add NSE symbols like RELIANCE, TCS or INFY. Prices update every 15 minutes while the market is open.</p>'}</div>`;
  const f = S.feeds.funds;
  h += `<div class="card"><div class="row sb"><h2>Funds ${glossBtn('nav', 'NAV?')}</h2><button class="btn sm ghost" data-act="fundadd">＋ Add</button></div>
    ${P().funds.length ? P().funds.map(c => { const v = navOf(c); return `<div class="li q"><span><b>${esc(fundName(c))}</b></span><span class="qv">${v ? `<b class="num">₹${v.nav}</b><small class="mute">${esc(v.d)}</small>` : '<span class="mute small">waiting</span>'}<button class="lnk" data-act="unfund" data-c="${esc(c)}">✕</button></span></div>`; }).join('') : `<p class="mute small">${f ? 'Add an index fund to follow its NAV.' : 'Fund prices arrive with the nightly update.'}</p>`}</div>`;
  const items = (n && n.items) || [], shown = newsTab === 'you' ? items.filter(x => x.imp) : items;
  h += `<div class="card"><div class="row sb"><h2>News</h2><div class="seg"><button class="${newsTab === 'you' ? 'on' : ''}" data-act="news" data-v="you">Important</button><button class="${newsTab === 'all' ? 'on' : ''}" data-act="news" data-v="all">All</button></div></div>
    ${shown.length ? shown.slice(0, 30).map(x => `<a class="news" href="${esc(x.link)}" target="_blank" rel="noopener"><span class="src ${esc(x.src.toLowerCase())}">${esc(x.src)}</span><span>${esc(x.title)}</span><small class="mute">${x.date ? esc(fmtDM(x.date)) : ''}</small></a>`).join('') : `<p class="mute small">${n ? (newsTab === 'you' ? 'Nothing important right now. "All" shows everything.' : 'No news yet.') : 'News arrives with the next update.'}</p>`}</div>`;
  h += `<div class="card"><h2>Calendar</h2>${upcoming().slice(0, 6).map(d => `<div class="li"><span>${esc(d.t)} ${d.g ? glossBtn(d.g) : ''}</span><b class="small">${fmtLong(d.date)}</b></div>`).join('')}</div>`;
  return h;
}

/* ---------- Trades ---------- */
function vTrades() {
  let h = `<div class="row sb mb"><div class="seg wide grow"><button class="${book === 'paper' ? 'on' : ''}" data-act="book" data-v="paper">Practice</button><button class="${book === 'real' ? 'on' : ''}" data-act="book" data-v="real">Real</button></div>${glossBtn('paper')}</div>`;
  const items = (S[book].items || []).slice().sort((a, b) => (b.at || '') < (a.at || '') ? -1 : 1), open = items.filter(t => t.status === 'open'), closed = items.filter(t => t.status === 'closed'), sc = score(book), cash = cashOf(book);
  if (book === 'real') {
    const sf = K.safetyInfo(S, todayKey());
    h += `<div class="card"><h2>Real trades</h2><p class="mute small">Log trades you placed in your broker app. Kosh never connects to your broker. Experiment box: <b>${inr(expPot())}</b> put in, <b>${inr(cash)}</b> cash left.</p>
      ${P().expNeedsSafety && sf.bal < sf.first ? `<p class="small warn">Experiment opens once Safety holds one month (${inr(sf.first)}). Now: ${inr(sf.bal)}.</p>` : ''}
      ${P().practiceFirst ? `<p class="small">Practice-first is on ${glossBtn('learnfirst')}</p>` + Object.keys(C.TYPES).map(tp => `<div class="li"><span>${esc(C.TYPES[tp].n)}</span><span class="small">${realUnlocked(tp) ? '<b class="up">Open</b>' : '🔒 ' + paperCount(tp) + '/' + C.REAL_NEEDS[tp] + ' practice trades'}</span></div>`).join('') : ''}</div>`;
  } else h += `<div class="card"><div class="row sb"><h2>Practice money</h2><span class="num med">${inr(cash)}</span></div><p class="mute small">Started with ${inr(P().paperCash)} of pretend money. Prices are real.</p></div>`;
  h += `<div class="card score"><h2>Scoreboard</h2>${sc.n ? `<div class="grid2"><div><small class="mute">Your result ${glossBtn('pnl')}</small><div class="num med ${sgn(sc.pnl)}">${inr(sc.pnl)}</div><small class="mute">after charges</small></div><div><small class="mute">Same money in the Nifty</small><div class="num med ${sgn(sc.idx)}">${inr(sc.idx)}</div><small class="mute">${sc.pnl >= sc.idx ? 'You are ahead of the Nifty' : 'The Nifty is ahead of you'}</small></div></div>
    <p class="small">${sc.closed} closed · ${sc.wins} wins, ${sc.losses} losses ${glossBtn('winrate')}${sc.wins ? ' · avg win ' + inr(sc.avgW) : ''}${sc.losses ? ' · avg loss ' + inr(sc.avgL) : ''}</p>` : '<p class="mute small">No trades yet. Every trade is compared with simply buying the Nifty at the same time.</p>'}</div>`;
  h += `<div class="card"><h2>New ${book === 'paper' ? 'practice' : 'real'} trade</h2><div class="types">${Object.keys(C.TYPES).map(tp => { const ok = book === 'paper' || realUnlocked(tp); return `<button class="btn ${ok ? '' : 'ghost'}" data-act="${ok ? 'trade' : 'lockedtype'}" data-t="${tp}">${ok ? '' : '🔒 '}${esc(C.TYPES[tp].n)}</button>`; }).join('')}</div></div>`;
  h += `<div class="card"><h2>Open (${open.length})</h2>${open.length ? open.map(tradeRow).join('') : '<p class="mute small">Nothing open.</p>'}</div>`;
  if (closed.length) h += `<div class="card"><h2>Closed (${closed.length})</h2>${closed.slice(0, 40).map(tradeRow).join('')}</div>`;
  const r = P().rules;
  h += `<div class="card"><div class="row sb"><h2>Your rulebook ${glossBtn('rulebook')}</h2><button class="btn sm ghost" data-act="rules">Edit</button></div>
    <ul class="rules"><li>Most I'll lose on one trade: <b>${inr(r.maxLoss)}</b></li><li>Most intraday trades a day: <b>${r.maxTrades}</b></li><li>${r.alwaysStop ? 'Every trade has a stop loss' : 'Stop loss optional'}</li><li>${r.noTips ? 'No trades from tips or Telegram calls' : 'Tips allowed'}</li>${r.notes ? `<li>${esc(r.notes)}</li>` : ''}</ul>
    <p class="mute small">Want a second opinion? Open a trade, tap "Copy for Claude" and paste it in chat: you get the numbers and the case against, not a buy or sell call.</p></div>`;
  return h;
}
const tradeName = t => t.type === 'fund' ? fundName(t.code) : t.type === 'option' ? 'NIFTY ' + t.strike + ' ' + t.opt + (t.expiry ? ' · ' + fmtDM(t.expiry) : '') : t.sym;
function tradeRow(t) {
  const p = tradePnl(t), lp = t.status === 'closed' ? t.exit : livePrice(t);
  const hit = t.status === 'open' && lp != null ? (t.stop && lp <= t.stop ? 'Stop hit' : t.target && lp >= t.target ? 'Target hit' : '') : '';
  return `<div class="trade" data-act="tradeopen" data-id="${t.id}" role="button" tabindex="0"><div class="row sb"><b>${esc(tradeName(t))}</b><b class="num ${sgn(p)}">${p == null ? '—' : inr(p)}</b></div>
    <small class="mute">${esc(C.TYPES[t.type].n)} · ${t.type === 'fund' ? r2(t.qty) + ' units' : t.type === 'option' ? (t.lots || 1) + ' lot' : t.qty + ' sh'} @ ${inr(t.entry)}${lp != null ? ' → ' + inr(lp) : ''} · ${fmtDM(t.day)}${t.status === 'closed' ? ' to ' + fmtDM(t.exitDay) : ''}${hit ? ' · <b class="dn">' + hit + '</b>' : ''}</small></div>`;
}

/* ================= sheets ================= */

/* ---------- the log sheet: 3 taps for anything you have logged before ---------- */
let L = null;
const BOXOPTS = [['free', 'Free'], ['plans', 'Plans'], ['fixed', 'Bills'], ['goal', 'Goal'], ['safety', 'Safety']];
function topCats() { const c = {}; K.txList(S).filter(t => t.type === 'spend').slice(-200).forEach(t => c[t.cat] = (c[t.cat] || 0) + 1);
  const order = C.CATS.map(x => x.id).sort((a, b) => (c[b] || 0) - (c[a] || 0)); return order; }
function openLog(o = {}) {
  L = Object.assign({ id: null, type: 'spend', amt: '', cat: '', note: '', how: 'gpay', day: todayKey(), box: 'free', boxSet: false, planId: '', fixedId: '', goalId: '',
    allCats: false, split: false, mode: 'ipaid', people: [], share: '', payday: false, sug: [] }, o);
  if (L.planId || L.fixedId || L.goalId) L.boxSet = true;
  drawLog();
}
function sugHtml() {
  if (L.type !== 'spend' || L.id) return '';
  L.sug = K.suggestions(S, new Date().getHours(), num($('#l-amt') ? $('#l-amt').value : L.amt) || 0, 6);
  return L.sug.map((s, i) => `<button class="sg" data-act="lsug" data-i="${i}">${catOf(s.cat).e} ${esc(s.note || catOf(s.cat).n)}${s.amt ? ' <b>' + inr(s.amt) + '</b>' : ''}</button>`).join('');
}
function drawLog() {
  const t = L, edit = !!t.id, isIn = t.type === 'in', fr = K.friends(S);
  const cats = topCats(), shown = t.allCats ? cats : cats.slice(0, 6);
  if (t.cat && !shown.includes(t.cat)) shown.push(t.cat);
  const plans = K.plansOpen(S), bills = K.billsOn(S);
  sheet(`<div class="seg wide"><button class="${!isIn ? 'on' : ''}" data-act="ltype" data-v="spend">Spent</button><button class="${isIn ? 'on' : ''}" data-act="ltype" data-v="in">Got money</button></div>
    <label class="amt"><span>₹</span><input id="l-amt" inputmode="decimal" enterkeyhint="done" placeholder="0" value="${esc(t.amt)}" autofocus aria-label="Amount"></label>
    ${isIn ? '' : `<div id="l-sug" class="sugs">${sugHtml()}</div>`}
    ${isIn ? '' : `<div class="cats">${shown.map(id => { const c = catOf(id); return `<button class="cat ${t.cat === id ? 'on' : ''}" data-act="lcat" data-c="${id}"><span>${c.e}</span>${esc(c.n)}</button>`; }).join('')}</div>
      <p class="small"><button class="lnk" data-act="lallcats">${t.allCats ? 'Fewer categories' : 'All categories'}</button></p>`}
    <label>Note<input id="l-note" value="${esc(t.note)}" placeholder="${isIn ? 'From whom, or why' : 'e.g. Maggi, auto to station'}" maxlength="60"></label>
    ${isIn ? `<label class="chk"><input type="checkbox" id="l-payday" ${t.payday ? 'checked' : ''}> This is my monthly money (payday)</label>` : `
    <div class="lbl">Paid from</div><div class="seg wide small" role="group" aria-label="Paid from">${BOXOPTS.map(([b, n]) => `<button class="${t.box === b ? 'on' : ''}" data-act="lbox" data-v="${b}">${n}</button>`).join('')}</div>
    ${t.box === 'plans' && plans.length ? `<label>Which plan<select id="l-plan"><option value="">None</option>${plans.map(p => `<option value="${p.id}" ${t.planId === p.id ? 'selected' : ''}>${esc(p.name)} (${inr(p.amt)})</option>`).join('')}</select></label>` : ''}
    ${t.box === 'fixed' && bills.length ? `<label>Which bill<select id="l-bill"><option value="">None</option>${bills.map(b => `<option value="${b.id}" ${t.fixedId === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>` : ''}`}
    <details id="l-more" ${t.split || t.how === 'cash' || t.day !== todayKey() ? 'open' : ''}><summary>More: date, cash${isIn ? '' : ', split with friends'}</summary>
      <div class="row wrap gap"><div class="seg"><button class="${t.how === 'gpay' ? 'on' : ''}" data-act="lhow" data-v="gpay">GPay</button><button class="${t.how === 'cash' ? 'on' : ''}" data-act="lhow" data-v="cash">Cash</button></div>
      <input id="l-day" type="date" value="${t.day}" max="${todayKey()}" style="width:auto" aria-label="Date"></div>
      ${isIn || edit ? '' : `<label class="chk"><input type="checkbox" id="l-split" ${t.split ? 'checked' : ''}> Split with friends</label>
      <div id="l-splitbox" ${t.split ? '' : 'hidden'}>
        <div class="seg wide small"><button class="${t.mode === 'ipaid' ? 'on' : ''}" data-act="lmode" data-v="ipaid">I paid for everyone</button><button class="${t.mode === 'theypaid' ? 'on' : ''}" data-act="lmode" data-v="theypaid">A friend paid</button></div>
        <div class="lbl">${t.mode === 'ipaid' ? 'Who was in on it' : 'Who paid'}</div>
        <div class="words">${[...new Set([...fr, ...t.people])].map(n => `<button class="chip ${t.people.includes(n) ? 'on' : ''}" data-act="lpers" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>
        <div class="row nm"><input id="l-newp" placeholder="Add a name" maxlength="24" class="grow"><button class="btn sm ghost" data-act="laddp">Add</button></div>
        <label>${t.mode === 'ipaid' ? 'Your share (₹)' : 'Your share of the bill (₹)'}<input id="l-share" inputmode="decimal" value="${esc(t.share)}" placeholder="auto: split equally"></label>
        <p id="l-splitmsg" class="small mute"></p>
      </div>`}
    </details>
    <p id="l-msg" class="msg" role="status"></p>
    <div class="row"><button class="btn grow" data-act="lsave">Save</button>${edit ? '<button class="btn ghost danger" data-act="ldel">Delete</button>' : '<button class="btn ghost" data-act="close">Cancel</button>'}</div>`, 'tall');
  splitMsg();
}
function readLog() {
  if (!$('#l-amt')) return;
  L.amt = $('#l-amt').value; L.note = $('#l-note').value; L.day = ($('#l-day') && $('#l-day').value) || todayKey();
  if ($('#l-payday')) L.payday = $('#l-payday').checked;
  if ($('#l-split')) L.split = $('#l-split').checked;
  if ($('#l-share')) L.share = $('#l-share').value;
  if ($('#l-plan')) L.planId = $('#l-plan').value; if ($('#l-bill')) L.fixedId = $('#l-bill').value;
}
function shareOf() {
  const total = num(L.amt) || 0, typed = num(L.share);
  if (typed >= 0) return r2(typed);
  if (L.mode === 'ipaid') return r2(total / (L.people.length + 1));
  return r2(total / 2);
}
function splitMsg() { const el = $('#l-splitmsg'); if (!el) return; readLog(); const total = num(L.amt) || 0, sh = shareOf();
  if (!L.people.length) { el.textContent = L.mode === 'ipaid' ? 'Pick who was in on it.' : 'Pick who paid.'; return; }
  if (L.mode === 'ipaid') { const each = r2((total - sh) / L.people.length); el.textContent = `You log ${inr(sh)}. ${L.people.join(', ')} ${L.people.length > 1 ? 'each owe' : 'owes'} you ${inr(each)}.`; }
  else el.textContent = `You log ${inr(sh)} and owe ${L.people[0]} ${inr(sh)} until you pay them back.`; }
function saveLog() {
  readLog(); const t = L, a = num(t.amt), msg = $('#l-msg');
  if (!(a > 0)) { msg.textContent = 'Type the amount first.'; $('#l-amt').focus(); return; }
  if (t.type === 'spend' && !t.cat) { msg.textContent = 'Tap a suggestion or a category.'; return; }
  if (a > 200000) { msg.textContent = 'That looks too big. Check the amount.'; return; }
  if (t.day > todayKey()) t.day = todayKey();
  const id = t.id || uid(), old = t.id ? findTx(t.id) : null, m = monthOf(t.day);
  const keys = ['tx:' + m, 'plans', 'fixed', 'goals', 'owe', 'wish']; if (old && old.m !== m) keys.push('tx:' + old.m);
  const before = snap(keys);
  let rec;
  if (t.type === 'in') {
    rec = Object.assign(old ? clone(old.t) : {}, { id, type: 'in', amt: r2(a), cat: 'income', note: t.note.trim().slice(0, 60), how: t.how, day: t.day, at: (old && old.t.at) || new Date().toISOString() });
    delete rec.box; delete rec.planId; delete rec.fixedId;
    if (t.payday) { rec.payday = true; delete rec.alloc; } else delete rec.payday;
  } else {
    let amt = r2(a);
    if (t.split && !t.id) {
      if (!t.people.length) { msg.textContent = t.mode === 'ipaid' ? 'Pick who was in on it, or untick Split.' : 'Pick who paid, or untick Split.'; return; }
      if (t.mode === 'theypaid' && t.people.length !== 1) { msg.textContent = 'Pick only the one friend who paid.'; return; }
      const sh = shareOf(); if (!(sh >= 0) || sh > a) { msg.textContent = 'Your share must be between ₹0 and the total.'; return; }
      amt = sh;
    }
    rec = Object.assign(old ? clone(old.t) : {}, { id, type: 'spend', amt, cat: t.cat, note: t.note.trim().slice(0, 60), how: t.how, day: t.day, at: (old && old.t.at) || new Date().toISOString(), box: t.box });
    delete rec.jar;
    for (const k of ['planId', 'fixedId', 'goalId']) { if (t[k]) rec[k] = t[k]; else delete rec[k]; }
    if (rec.box !== 'plans') delete rec.planId; if (rec.box !== 'fixed') delete rec.fixedId; if (rec.box !== 'goal') delete rec.goalId;
    if (t.split && !t.id) {
      rec.paid = t.mode === 'ipaid' ? r2(a) : 0; rec.group = id;
      const each = t.mode === 'ipaid' ? r2((a - amt) / t.people.length) : amt;
      for (const p of t.people) S.owe.items.push({ id: uid(), who: p, amt: each, dir: t.mode === 'ipaid' ? 'me' : 'i', note: rec.note || catOf(rec.cat).n, day: rec.day, settled: null, group: id });
      saveFile('owe');
    }
  }
  if (old && old.m !== m) { S.tx[old.m].items = txMonth(old.m).filter(x => x.id !== id); saveTx(old.m); }
  addTx(rec);
  /* side effects: plan done, bill paid, goal bought, wish bought */
  if (rec.planId && t.fromPlan) { const p = S.plans.items.find(x => x.id === rec.planId); if (p) { p.status = 'done'; p.spent = rec.amt; p.doneAt = rec.day; saveFile('plans'); } }
  if (rec.fixedId && t.fromBill) { const b = S.fixed.items.find(x => x.id === rec.fixedId); if (b) { b.last = rec.day; b.next = K.nextDue(b, b.next || rec.day); saveFile('fixed'); } }
  if (t.goalDone && rec.goalId) { const g = S.goals.items.find(x => x.id === rec.goalId); if (g) { g.done = rec.day; g.focus = false; const nx = K.goalsAll(S).find(x => !x.done); if (nx) nx.focus = true; saveFile('goals'); } }
  if (t.wishId) { const w = S.wish.items.find(x => x.id === t.wishId); if (w) { w.status = 'bought'; w.decided = rec.day; saveFile('wish'); } }
  const isNewIn = rec.type === 'in' && !t.id;
  closeSheet();
  if (isNewIn && rec.payday) { openPayday({ amt: rec.amt, fromTx: rec.id }); return; }
  if (isNewIn) { openAssign(rec.id); return; }
  let note = t.id ? 'Updated' : 'Logged ' + inr(rec.amt);
  if (rec.type === 'spend' && rec.box === 'free') { const w = K.weekInfo(S, todayKey()); if (w) note += w.safeToday >= 0 ? ' · ' + inr(Math.floor(w.safeToday)) + ' safe today' : ' · over today by ' + inr(Math.ceil(-w.safeToday)); }
  toast(note, () => { restore(before); render(); toast('Undone'); });
  bigDayNote(rec);
}
function bigDayNote(rec) {
  if (rec.type !== 'spend' || rec.box !== 'free' || rec.day !== todayKey()) return;
  const b = K.bigDay(S, todayKey()), k = 'kosh.big.' + todayKey();
  if (!b) return; try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch (e) {}
  setTimeout(() => toast('Big day: ' + inr(b.spent) + ' today, about ' + b.times.toFixed(1) + '× your usual day.'), 5400);
}

/* ---------- give extra money a job ---------- */
function openAssign(txId) {
  const t = txId ? (findTx(txId) || {}).t : K.txList(S).filter(x => x.type === 'in' && !K.isPayIn(x) && !x.alloc && !x.noJob).sort((a, b) => a.day < b.day ? -1 : 1)[0];
  if (!t) return;
  const sf = K.safetyInfo(S, todayKey()), saveBox = sf.stage === 'full' ? 'goal' : 'safety', sv = Math.round(t.amt * (P().raise || 0) / 100);
  const d = { safety: 0, goal: 0, fixed: 0, plans: 0, free: 0, exp: 0 }; d[saveBox] = sv; d.free = r2(t.amt - sv);
  sheet(`<h2>Give ${inr(t.amt)} a job</h2><p class="mute small">${esc(t.note || 'Money in')} · ${fmtDM(t.day)}. Your rule: ${P().raise}% of extra money goes to saving. Change any number; the rest stays in Free.</p>
    ${C.BOXES.map(b => `<label class="jarin"><span><b>${b.e} ${esc(b.n)}</b></span><input data-as="${b.id}" inputmode="decimal" value="${d[b.id] || 0}"></label>`).join('')}
    <p id="as-left" class="msg"></p>
    <div class="row"><button class="btn" data-act="assave" data-id="${t.id}">Save</button><button class="btn ghost" data-act="close">Decide later</button></div>`);
  asLeft(t.amt);
}
function asLeft(total) { const t = total != null ? total : num($('[data-act="assave"]') && (findTx($('[data-act="assave"]').dataset.id) || { t: { amt: 0 } }).t.amt); let s = 0; $$('[data-as]').forEach(i => s += num(i.value) || 0);
  const l = r2(t - s), el = $('#as-left'); if (!el) return l; el.textContent = Math.abs(l) < 0.5 ? 'Every rupee has a job.' : l > 0 ? inr(l) + ' still without a job.' : inr(-l) + ' more than came in.'; el.className = 'msg ' + (Math.abs(l) < 0.5 ? 'up' : 'dn'); return l; }

/* ---------- payday: every rupee gets a box ---------- */
let PD = null;
function openPayday(o = {}) {
  const t = todayKey(), m = monthOf(t), ex = K.splitFor(S, m), amt = o.amt || (ex ? ex.amt : P().monthly), base = ex && !o.amt ? ex.split : K.suggestSplit(S, t, amt);
  PD = { m, ex, fromTx: o.fromTx || null };
  const prevM = monthOf(K.addMonths(m + '-01', -1)), pb = K.monthBoxes(S, prevM), pIn = r2(txMonth(prevM).filter(x => x.type === 'in').reduce((s, x) => s + x.amt, 0)), pSp = K.spentBetween(S, prevM + '-01', prevM + '-31');
  const sf = K.safetyInfo(S, t), fg = K.focusGoal(S), plansM = K.plansOpen(S).filter(p => !p.date || monthOf(p.date) <= m).reduce((s, p) => s + p.amt, 0);
  const help = { safety: `Now ${inr(sf.bal)}. First aim ${inr(sf.first)} (one month).`, goal: fg ? `Focus: ${esc(fg.name)}, ${inr(K.balance(S, 'goal'))} of ${inr(fg.target)}.` : 'No focus goal yet.',
    fixed: K.billsOn(S).length ? `Your bills need about ${inr(K.fixedSuggestion(S))} a month.` : 'Add bills in Plan → Bills so Kosh fills this in.', plans: plansM ? `Plans so far: ${inr(plansM)}.` : 'Movies, outings, trips you decide this month.',
    exp: P().expNeedsSafety && sf.bal < sf.first ? 'Opens once Safety holds one month.' : `Cap: ${P().expCap}% of what came in.` };
  sheet(`<h2>${ex ? 'Edit ' + fmtMonth(m) + ' split' : 'Payday: give every rupee a job'}</h2>
    ${pIn || pSp ? `<div class="box"><h3>Last month (${MN[+prevM.slice(5) - 1]})</h3><div class="grid3 small"><div><span class="mute">Came in</span><b class="num">${inr(pIn)}</b></div><div><span class="mute">Saved</span><b class="num">${inr(r2(pb.safety.put + pb.goal.put))}</b></div><div><span class="mute">Spent</span><b class="num">${inr(pSp)}</b></div></div></div>` : ''}
    <label>Money that came in (₹)<input id="p-amt" inputmode="decimal" value="${amt}"></label>
    ${['safety', 'goal', 'fixed', 'plans', 'exp'].map(b => `<label class="jarin"><span><b>${BOX[b].e} ${esc(BOX[b].n)}</b><small class="mute">${help[b]}</small></span><input data-pd="${b}" inputmode="decimal" value="${base[b] || 0}"></label>`).join('')}
    <div class="box free"><div class="row sb"><b>${BOX.free.e} Free (everything left)</b><b class="num" id="p-free"></b></div><p class="small mute" id="p-week"></p></div>
    <label>One thing to do better this month (optional)<input id="p-better" maxlength="120" value="${esc(ex && ex.review ? ex.review.better || '' : '')}" placeholder="e.g. Canteen only after 6 pm"></label>
    <p id="p-msg" class="msg"></p>
    <div class="row"><button class="btn grow" data-act="pdsave">Save split</button><button class="btn ghost" data-act="close">Cancel</button></div>`, 'tall');
  pdCalc();
}
function pdRead() { const a = num($('#p-amt').value) || 0, s = {}; $$('[data-pd]').forEach(i => s[i.dataset.pd] = r2(num(i.value) || 0)); s.free = r2(a - (s.safety + s.goal + s.fixed + s.plans + s.exp)); return { a, s }; }
function pdCalc() { if (!$('#p-amt')) return; const { a, s } = pdRead(); $('#p-free').textContent = inr(s.free); $('#p-free').className = 'num ' + (s.free < 0 ? 'dn' : '');
  const t0 = todayKey(), cy = K.daysToPayday(S, t0, PD.m), avail = K.freeAvail(S, t0) - (PD.ex ? PD.ex.split.free : 0) + s.free - K.spentOn(S, t0, 'free');
  $('#p-week').textContent = s.free < 0 ? 'The boxes add up to more than came in.' : 'About ' + inr(Math.max(0, Math.floor(avail / cy.days))) + ' a day until ' + fmtDM(cy.end) + ' (' + cy.days + ' days), counting Free money already left.';
  const sf = K.safetyInfo(S, todayKey()), cap = Math.floor(a * (P().expCap || 0) / 100), msg = $('#p-msg');
  const newExp = s.exp - (PD.ex ? PD.ex.split.exp : 0);
  msg.textContent = newExp > 0 && P().expNeedsSafety && sf.bal + s.safety < sf.first ? 'Your rule: Experiment opens once Safety holds ' + inr(sf.first) + '. (Settings to change.)' : newExp > 0 && s.exp > cap ? 'Your rule caps Experiment at ' + inr(cap) + ' (' + P().expCap + '%). (Settings to change.)' : ''; }
function savePayday() {
  const { a, s } = pdRead(), msg = $('#p-msg'); pdCalc();
  if (!(a > 0)) { msg.textContent = 'Type how much came in.'; return; }
  if (s.free < 0) { msg.textContent = 'The boxes add up to more than came in. Lower one of them.'; return; }
  if (msg.textContent) return;
  const t = todayKey(), m = PD.m, before = snap(['paydays', 'profile', 'tx:' + m]);
  const items = (S.paydays.items || []).filter(x => x.month !== m);
  items.push({ month: m, amt: a, split: s, day: PD.ex ? PD.ex.day : t, at: new Date().toISOString(), review: { better: ($('#p-better').value || '').trim() } });
  S.paydays = { items }; saveFile('paydays');
  P().boxes = s; P().monthly = a; saveProfile();
  const hasIn = txMonth(m).some(x => K.isPayIn(x));
  if (PD.fromTx) { const f = findTx(PD.fromTx); if (f && f.t.amt !== a) { f.t.amt = a; saveTx(f.m); } }
  else if (!hasIn) addTx({ id: uid(), type: 'in', amt: a, cat: 'income', note: 'Monthly money', payday: true, how: 'gpay', day: t, at: new Date().toISOString() });
  const w = K.weekInfo(S, t); closeSheet(); toast('Split saved.' + (w ? ' Safe today: ' + inr(Math.max(0, Math.floor(w.safeToday))) + '.' : ''), () => { restore(before); render(); });
}

/* ---------- move money between boxes ---------- */
function openMove(o = {}) {
  const bal = K.balances(S), from = o.from || (o.to === 'free' ? 'plans' : 'free'), to = o.to || 'goal';
  const opt = sel => C.BOXES.map(b => `<option value="${b.id}" ${sel === b.id ? 'selected' : ''}>${b.e} ${esc(b.n)} (${inr(bal[b.id])})</option>`).join('');
  sheet(`<h2>Move money</h2><p class="mute small">Nothing is spent: you just change which box holds it. Kosh keeps a record.</p>
    <div class="grid2"><label>From<select id="mv-from">${opt(from)}</select></label><label>To<select id="mv-to">${opt(to)}</select></label></div>
    <label>Amount (₹)<input id="mv-amt" inputmode="decimal" value="${o.amt || ''}" autofocus></label><label>Why (optional)<input id="mv-note" maxlength="60" value="${esc(o.note || '')}"></label>
    <p id="mv-msg" class="msg"></p><div class="row"><button class="btn" data-act="mvsave">Move</button><button class="btn ghost" data-act="close">Cancel</button></div>`);
}
function saveMove() {
  const from = $('#mv-from').value, to = $('#mv-to').value, a = num($('#mv-amt').value), msg = $('#mv-msg');
  if (from === to) { msg.textContent = 'Pick two different boxes.'; return; }
  if (!(a > 0)) { msg.textContent = 'Type an amount.'; return; }
  const t = todayKey(), before = snap(['tx:' + monthOf(t)]);
  addTx({ id: uid(), type: 'move', from, to, amt: r2(a), note: ($('#mv-note').value || '').trim(), day: t, at: new Date().toISOString() });
  closeSheet(); toast('Moved ' + inr(a) + ' from ' + boxName(from) + ' to ' + boxName(to), () => { restore(before); render(); });
}

/* ---------- goals ---------- */
function openGoal(id) { const g = id ? S.goals.items.find(x => x.id === id) : null, hasFocus = !!K.focusGoal(S);
  sheet(`<h2>${g ? 'Edit goal' : 'New goal'}</h2><p class="mute small">One focus goal at a time: people save more for one clear thing than for several.</p>
    <label>What for?<input id="g-name" value="${esc(g ? g.name : '')}" placeholder="e.g. drone parts, new earphones" maxlength="40" autofocus></label>
    <label>Target (₹)<input id="g-t" inputmode="decimal" value="${g ? g.target : ''}"></label>
    ${!g && hasFocus ? '<label class="chk"><input type="checkbox" id="g-focus"> Make this my focus now (the current one waits)</label>' : ''}
    <p id="g-msg" class="msg"></p><div class="row"><button class="btn" data-act="gsave" data-id="${g ? g.id : ''}">Save</button>${g ? '<button class="btn ghost danger" data-act="gdel" data-id="' + g.id + '">Delete</button>' : '<button class="btn ghost" data-act="close">Cancel</button>'}</div>`); }
function saveGoal(id) {
  const name = $('#g-name').value.trim(), target = num($('#g-t').value);
  if (!name || !(target > 0)) { $('#g-msg').textContent = 'Add what it is for and a target.'; return; }
  if (id) { const g = S.goals.items.find(x => x.id === id); Object.assign(g, { name, target: r2(target) }); }
  else { const focus = !K.focusGoal(S) || ($('#g-focus') && $('#g-focus').checked); if (focus) S.goals.items.forEach(x => x.focus = false);
    S.goals.items.push({ id: uid(), name, target: r2(target), focus, order: S.goals.items.length, done: null, at: new Date().toISOString() }); }
  saveFile('goals'); closeSheet();
}

/* ---------- bills ---------- */
function openBill(id, pre) { const b = id ? S.fixed.items.find(x => x.id === id) : Object.assign({ name: '', amt: '', cycle: 'month', days: 28, next: add(todayKey(), 1), cat: 'fixed' }, pre || {});
  sheet(`<h2>${id ? 'Edit bill' : 'New bill'}</h2>
    <label>Name<input id="b-name" value="${esc(b.name)}" placeholder="e.g. Jio recharge, Spotify" maxlength="40" ${id ? '' : 'autofocus'}></label>
    <label>Amount (₹)<input id="b-amt" inputmode="decimal" value="${b.amt}"></label>
    <div class="lbl">Repeats</div><div class="seg wide"><button class="${b.cycle !== 'days' ? 'on' : ''}" data-act="bcyc" data-v="month">Every month</button><button class="${b.cycle === 'days' ? 'on' : ''}" data-act="bcyc" data-v="days">Every N days</button></div>
    <label id="b-dayswrap" ${b.cycle === 'days' ? '' : 'hidden'}>Every how many days (28, 56, 84, 365)<input id="b-days" inputmode="numeric" value="${b.days || 28}"></label>
    <label>Next due<input id="b-next" type="date" value="${b.next}"></label>
    <p id="b-msg" class="msg"></p><div class="row"><button class="btn" data-act="bsave" data-id="${id || ''}" data-cyc="${b.cycle === 'days' ? 'days' : 'month'}">Save</button>${id ? '<button class="btn ghost danger" data-act="bdel" data-id="' + id + '">Delete</button>' : '<button class="btn ghost" data-act="close">Cancel</button>'}</div>`); }
function saveBill(el) {
  const name = $('#b-name').value.trim(), amt = num($('#b-amt').value), cycle = el.dataset.cyc, days = Math.round(num($('#b-days').value)), next = $('#b-next').value, msg = $('#b-msg');
  if (!name || !(amt > 0) || !next) { msg.textContent = 'Add a name, an amount and the next due date.'; return; }
  if (cycle === 'days' && !(days >= 1 && days <= 400)) { msg.textContent = 'Days must be between 1 and 400.'; return; }
  const id = el.dataset.id, rec = { name, amt: r2(amt), cycle, days: cycle === 'days' ? days : null, next, cat: 'fixed', on: true };
  if (id) Object.assign(S.fixed.items.find(x => x.id === id), rec); else S.fixed.items.push(Object.assign({ id: uid(), at: new Date().toISOString() }, rec));
  saveFile('fixed'); closeSheet(); toast('Bill saved. Kosh reminds you on ' + fmtDM(next) + '.');
}
function billPaid(id) { const b = S.fixed.items.find(x => x.id === id); if (!b) return; const t = todayKey(), before = snap(['tx:' + monthOf(t), 'fixed']);
  addTx({ id: uid(), type: 'spend', amt: b.amt, cat: b.cat || 'fixed', note: b.name, how: 'gpay', day: t, at: new Date().toISOString(), box: 'fixed', fixedId: b.id });
  b.last = t; b.next = K.nextDue(b, b.next || t); saveFile('fixed'); render(); toast('Paid ' + b.name + ' ' + inr(b.amt) + '. Next ' + fmtDM(b.next) + '.', () => { restore(before); render(); }); }
function billSkip(id) { const b = S.fixed.items.find(x => x.id === id); if (!b) return; const before = snap(['fixed']); b.next = K.nextDue(b, b.next || todayKey()); saveFile('fixed'); render(); toast('Skipped. Next ' + fmtDM(b.next) + '.', () => { restore(before); render(); }); }

/* ---------- plans ---------- */
function nextSat() { let s = todayKey(); while (parse(s).getDay() !== 6) s = add(s, 1); return s; }
function openPlan(id, pre) { const p = id ? S.plans.items.find(x => x.id === id) : Object.assign({ name: '', amt: '', date: nextSat() }, pre || {});
  sheet(`<h2>${id ? 'Edit plan' : 'New plan'}</h2><p class="mute small">Something you have decided to spend on. Kosh reminds you on the day; leftover goes back to the Plans box.</p>
    <label>What<input id="pl-name" value="${esc(p.name)}" placeholder="e.g. Movie with friends" maxlength="40" ${id ? '' : 'autofocus'}></label>
    <div class="grid2"><label>Amount (₹)<input id="pl-amt" inputmode="decimal" value="${p.amt}"></label><label>When<input id="pl-date" type="date" value="${p.date || ''}"></label></div>
    <p class="small mute">Plans box now: ${inr(K.plansFree(S))} not yet given to a plan.</p>
    <p id="pl-msg" class="msg"></p><div class="row"><button class="btn" data-act="plsave" data-id="${id || ''}">Save</button>${id ? `<button class="btn ghost" data-act="planskip" data-id="${id}">Cancel plan</button>` : '<button class="btn ghost" data-act="close">Cancel</button>'}</div>`); }
function savePlan(id) {
  const name = $('#pl-name').value.trim(), amt = num($('#pl-amt').value), date = $('#pl-date').value;
  if (!name || !(amt > 0)) { $('#pl-msg').textContent = 'Add what it is and how much.'; return; }
  if (id) Object.assign(S.plans.items.find(x => x.id === id), { name, amt: r2(amt), date });
  else S.plans.items.push({ id: uid(), name, amt: r2(amt), date, status: 'open', at: new Date().toISOString() });
  saveFile('plans'); closeSheet();
  const pf = K.plansFree(S); if (pf < 0) toast('Plans need ' + inr(-pf) + ' more than the Plans box has. Move money in from Plan.'); else toast('Plan saved');
}
function planDone(id) { const p = S.plans.items.find(x => x.id === id); if (!p) return; const t = todayKey(), before = snap(['tx:' + monthOf(t), 'plans']);
  addTx({ id: uid(), type: 'spend', amt: p.amt, cat: 'fun', note: p.name, how: 'gpay', day: t, at: new Date().toISOString(), box: 'plans', planId: p.id });
  p.status = 'done'; p.spent = p.amt; p.doneAt = t; saveFile('plans'); render(); toast('Done: ' + p.name + ' ' + inr(p.amt), () => { restore(before); render(); }); }
function planSkip(id) { const p = S.plans.items.find(x => x.id === id); if (!p) return; const before = snap(['plans']); p.status = 'skipped'; p.doneAt = todayKey(); saveFile('plans'); closeSheet(); toast(inr(p.amt) + ' stays in the Plans box.', () => { restore(before); render(); }); }

/* ---------- wishlist ---------- */
function openWish() { sheet(`<h2>I want…</h2><p class="mute small">Park it instead of buying now. Kosh asks you again after a short wait; most wants fade, the real ones stay.</p>
  <label>What<input id="w-name" maxlength="40" autofocus placeholder="e.g. Earphones"></label><label>Price (₹)<input id="w-amt" inputmode="decimal"></label><p id="w-wait" class="small mute"></p>
  <p id="w-msg" class="msg"></p><div class="row"><button class="btn" data-act="wsave2">Park it</button><button class="btn ghost" data-act="close">Cancel</button></div>`); }
function saveWish() { const name = $('#w-name').value.trim(), amt = num($('#w-amt').value); if (!name || !(amt > 0)) { $('#w-msg').textContent = 'Add what and the price.'; return; }
  const d = K.waitDays(P(), amt), readyAt = new Date(Date.now() + d * 864e5).toISOString();
  S.wish.items.push({ id: uid(), name, amt: r2(amt), at: new Date().toISOString(), readyAt, status: 'waiting' }); saveFile('wish'); closeSheet();
  toast('Parked. Kosh asks again on ' + fmtDM(key(new Date(readyAt))) + '.'); }
function wishSet(id, status) { const w = S.wish.items.find(x => x.id === id); if (!w) return; const before = snap(['wish', 'goals']); w.status = status; w.decided = todayKey();
  if (status === 'goal') S.goals.items.push({ id: uid(), name: w.name, target: w.amt, focus: !K.focusGoal(S), order: S.goals.items.length, done: null, at: new Date().toISOString() });
  saveFile('wish'); if (status === 'goal') saveFile('goals'); render(); toast(status === 'dropped' ? inr(w.amt) + ' stays with you.' : 'Added to goals.', () => { restore(before); render(); }); }

/* ---------- owe list ---------- */
function openOwe() { sheet(`<h2>Owe list</h2><div class="seg wide"><button class="on" data-act="odir" data-v="me">They owe me</button><button data-act="odir" data-v="i">I owe them</button></div>
  <label>Who<input id="o-who" maxlength="24" autofocus list="o-fr"><datalist id="o-fr">${K.friends(S).map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
  <label>Amount (₹)<input id="o-amt" inputmode="decimal"></label><label>For what (optional)<input id="o-note" maxlength="40"></label>
  <p class="small mute">Only for money not already in your log (like lending cash). For a shared bill, use the log's Split option.</p>
  <p id="o-msg" class="msg"></p><div class="row"><button class="btn" data-act="osave">Save</button><button class="btn ghost" data-act="close">Cancel</button></div>`); }
function openPerson(who) { const k = who.toLowerCase(), it = (S.owe.items || []).filter(o => !o.settled && o.who.trim().toLowerCase() === k), p = K.owePeople(S).find(x => x.who.toLowerCase() === k);
  sheet(`<h2>${esc(who)}</h2><p class="${p && p.net > 0 ? 'up' : 'dn'}"><b>${p ? (p.net > 0 ? esc(who) + ' owes you ' + inr(p.net) : 'You owe ' + esc(who) + ' ' + inr(-p.net)) : 'All settled'}</b></p>
    ${it.map(o => `<div class="li"><span>${o.dir === 'me' ? 'Owes you' : 'You owe'} ${inr(o.amt)} <small class="mute">· ${esc(o.note || '')} · ${fmtDM(o.day)}</small></span><button class="btn sm ghost" data-act="settle" data-id="${o.id}">Settled</button></div>`).join('')}
    <div class="row">${it.length > 1 ? `<button class="btn" data-act="settleall" data-who="${esc(who)}">Settle all</button>` : ''}<button class="btn ghost" data-act="close">Close</button></div>`); }

/* ---------- Sunday check ---------- */
function openCheck() { const w = K.weekInfo(S, todayKey()), fg = K.focusGoal(S), dest = fg ? 'goal' : 'safety';
  sheet(`<h2>Sunday check</h2><p class="mute small">Open GPay (or your bank app) and count your cash. Nothing is read from your bank.</p>
    <div class="grid2"><label>GPay / bank balance (₹)<input id="c-bank" inputmode="decimal" autofocus></label><label>Cash in hand (₹)<input id="c-cash" inputmode="decimal" value="0"></label></div>
    ${w ? `<div class="box"><h3>This week</h3><p class="small">Spent ${inr(w.spent)} of ${inr(w.eff)}. ${w.left > 0 ? inr(w.left) + ' under your week plan.' : 'Over by ' + inr(-w.left) + '; the days ahead get a little less.'}</p>
      ${w.left > 0 ? `<div class="seg wide small"><button class="on" data-act="croll" data-v="keep">Keep (later days get more)</button><button data-act="croll" data-v="send">Send ${inr(Math.floor(w.left))} to ${fg ? esc(fg.name) : 'Safety'}</button></div>` : ''}</div>` : ''}
    <label>One rule for next week (optional)<input id="c-rule" maxlength="120" placeholder="If friends plan an outing, I pay from Plans"></label>
    <p id="c-msg" class="msg"></p><div class="row"><button class="btn" data-act="csave" data-dest="${dest}">Save</button><button class="btn ghost" data-act="close">Cancel</button></div>`); }
function saveCheck(el) {
  const b = num($('#c-bank').value), c = num($('#c-cash').value) || 0; if (!(b >= 0)) { $('#c-msg').textContent = 'Type your GPay or bank balance.'; return; }
  const t = todayKey(), before = snap(['checks', 'tx:' + monthOf(t)]), roll = ($('.seg .on[data-act="croll"]') || {}).dataset;
  S.checks.items = (S.checks.items || []).filter(x => x.day !== t); S.checks.items.push({ id: uid(), day: t, bank: r2(b), cash: r2(c), rule: ($('#c-rule').value || '').trim(), at: new Date().toISOString() }); saveFile('checks');
  const w = K.weekInfo(S, t); let extra = '';
  if (roll && roll.v === 'send' && w && w.left > 0) { const amt = Math.floor(w.left); addTx({ id: uid(), type: 'move', from: 'free', to: el.dataset.dest, amt, note: 'Sunday leftover', day: t, at: new Date().toISOString() }); extra = ' ' + inr(amt) + ' sent to ' + boxName(el.dataset.dest) + '.'; }
  closeSheet(); const gp = K.checkGap(S);
  toast((gp ? (gp.gap > 50 ? inr(gp.gap) + ' went unlogged since ' + fmtDM(gp.from) + '.' : 'Everything adds up.') : 'Saved. Next Sunday shows anything you forgot to log.') + extra, () => { restore(before); render(); });
}
function openWeek() { const w = K.weekInfo(S, todayKey()); if (!w) return;
  sheet(`<h2>Your daily number</h2><div class="li"><span>Free money left</span><b>${inr(w.freeLeft)}</b></div><div class="li"><span>Days until payday (${fmtDM(w.payday)})</span><b>${w.daysToPayday}</b></div>
    <div class="li"><span>Per day</span><b>${inr(w.perDay)}</b></div><div class="li"><span>Spent today</span><b>${inr(w.today)}</b></div><div class="li"><span>Safe to spend today</span><b class="${w.safeToday < 0 ? 'dn' : 'up'}">${inr(Math.floor(w.safeToday))}</b></div>
    <h3>This week</h3><div class="li"><span>Week plan</span><b>${inr(w.eff)}</b></div><div class="li"><span>Spent</span><b>${inr(w.spent)}</b></div><div class="li"><span>Weeks on plan</span><b>${w.weeksOnPlan} of ${w.weeksDone}</b></div>
    <p class="small mute">Spend less today and every later day gets a little more; spend more and they get a little less. Money moved into or out of Free spreads over the days left the same way.</p>
    <div class="row"><button class="btn ghost" data-act="move" data-to="free">Top up from another box</button><button class="btn ghost" data-act="close">Close</button></div>`); }

/* ---------- guide, year review ---------- */
function openGuide() { sheet(`<h2>How Kosh works</h2>${C.GUIDE.map(([h, p], i) => `<div class="gstep"><b>${i + 1}. ${esc(h)}</b><p class="small">${esc(p)}</p></div>`).join('')}
  <div class="row"><button class="btn" data-act="guidedone">Got it</button></div>`, 'tall'); }
function openYear(y) {
  const a = y + '-01-01', b = y + '-12-31', sp = K.txList(S).filter(t => t.type === 'spend' && t.day >= a && t.day <= b), inc = K.txList(S).filter(t => t.type === 'in' && t.day >= a && t.day <= b);
  const tot = r2(sp.reduce((s, t) => s + t.amt, 0)), tin = r2(inc.reduce((s, t) => s + t.amt, 0)), byCat = {}, byM = {}; let exp = 0, things = 0, others = 0;
  for (const t of sp) { byCat[t.cat] = (byCat[t.cat] || 0) + t.amt; byM[monthOf(t.day)] = (byM[monthOf(t.day)] || 0) + t.amt; const k = catOf(t.cat).kind; if (k === 'experience' || K.txBox(t) === 'plans') exp += t.amt; else if (k === 'thing') things += t.amt; else if (k === 'others') others += t.amt; }
  let saved = 0; for (const x of K.flows(S)) if (x.day >= a && x.day <= b && (x.box === 'safety' || x.box === 'goal')) saved += x.amt;
  const top = Object.entries(byCat).sort((p, q) => q[1] - p[1]).slice(0, 5), big = Object.entries(byM).sort((p, q) => q[1] - p[1])[0], w = K.weekInfo(S, b < todayKey() ? b : todayKey());
  const done = K.goalsAll(S).filter(g => g.done && g.done >= a && g.done <= b);
  sheet(`<h2>${y} in Kosh</h2><div class="grid2"><div><small class="mute">Came in</small><div class="num med up">${inr(tin)}</div></div><div><small class="mute">Spent</small><div class="num med">${inr(tot)}</div></div><div><small class="mute">Saved (Safety + Goal)</small><div class="num med">${inr(r2(saved))}</div></div><div><small class="mute">Weeks on plan</small><div class="num med">${w ? w.weeksOnPlan + ' / ' + w.weeksDone : '—'}</div></div></div>
    <h3>Experiences vs things</h3><p class="small">Experiences and plans ${inr(r2(exp))} · things ${inr(r2(things))} · for others ${inr(r2(others))}</p>
    <h3>Top categories</h3>${top.map(([c, v]) => `<div class="li small"><span>${catOf(c).e} ${esc(catOf(c).n)}</span><b>${inr(r2(v))}</b></div>`).join('') || '<p class="mute small">No spending logged.</p>'}
    ${big ? `<p class="small">Biggest month: <b>${fmtMonth(big[0])}</b> (${inr(r2(big[1]))}).</p>` : ''}${done.length ? `<p class="small">Goals reached: ${done.map(g => esc(g.name)).join(', ')}</p>` : ''}
    <div class="row"><button class="btn ghost" data-act="close">Close</button></div>`, 'tall'); }

/* ---------- export ---------- */
function download(name, text, type) { const blob = new Blob([text], { type }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
function exportCsv() { const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const rows = [['date', 'type', 'amount', 'box', 'category', 'note', 'paid_with', 'from', 'to']].concat(K.txList(S).filter(t => t.type !== 'none').sort((a, b) => a.day < b.day ? -1 : 1).map(t => [t.day, t.type, t.amt, t.type === 'spend' ? K.txBox(t) : '', t.type === 'move' ? '' : catOf(t.cat).n, t.note || '', t.how || '', t.from || '', t.to || '']));
  download('kosh-' + todayKey() + '.csv', rows.map(r => r.map(q).join(',')).join('\n'), 'text/csv'); }

/* ---------- trades (unchanged rules, no lessons) ---------- */
let tf = null;
function openTrade(type) {
  const isReal = book === 'real'; tf = { type, book, opt: 'CE' }; const wl = P().watch; let f = '';
  if (type === 'stock' || type === 'intraday') f = `<label>NSE symbol<input id="t-sym" list="wl" autocapitalize="characters" placeholder="e.g. RELIANCE" autofocus><datalist id="wl">${wl.map(s => `<option value="${esc(s)}">`).join('')}</datalist></label>
      <div class="grid2"><label>Shares<input id="t-qty" inputmode="numeric" value="1"></label><label>Price (₹)<input id="t-px" inputmode="decimal"></label></div><p id="t-pxnote" class="mute small"></p>
      <div class="grid2"><label>Stop loss ${glossBtn('stop')}<input id="t-stop" inputmode="decimal"></label><label>Target ${glossBtn('target')}<input id="t-tgt" inputmode="decimal"></label></div>`;
  else if (type === 'fund') { const list = (S.feeds.funds && S.feeds.funds.index) || [];
    f = `<label>Fund<select id="t-fund">${P().funds.map(c => `<option value="${esc(c)}">${esc(fundName(c))}</option>`).join('')}${list.filter(x => !P().funds.includes(String(x.c))).slice(0, 60).map(x => `<option value="${esc(x.c)}">${esc(shortFund(x.n))}</option>`).join('')}</select></label>
      <div class="grid2"><label>Amount (₹)<input id="t-amt" inputmode="decimal" value="500" autofocus></label><label>NAV (₹) ${glossBtn('nav')}<input id="t-px" inputmode="decimal"></label></div><p id="t-pxnote" class="mute small"></p>`; }
  else { const n = nifty();
    f = `<p class="small">Nifty now: <b>${n ? n.toLocaleString('en-IN') : 'unknown'}</b> · 1 lot = ${C.LOT} units ${glossBtn('lot')}</p>
      <div class="seg wide"><button class="on" data-act="topt" data-v="CE">Call (CE)</button><button data-act="topt" data-v="PE">Put (PE)</button></div>
      <div class="grid2"><label>Strike ${glossBtn('strike')}<input id="t-strike" inputmode="numeric" value="${n ? Math.round(n / 50) * 50 : ''}"></label><label>Expiry ${glossBtn('expiry')}<input id="t-exp" type="date" min="${todayKey()}"></label></div>
      <div class="grid2"><label>Premium (₹) ${glossBtn('premium')}<input id="t-px" inputmode="decimal" autofocus placeholder="from your broker app"></label><label>Lots<input id="t-qty" inputmode="numeric" value="1"></label></div>
      <div class="grid2"><label>Stop (premium)<input id="t-stop" inputmode="decimal"></label><label>Target (premium)<input id="t-tgt" inputmode="decimal"></label></div>`; }
  sheet(`<span class="tag">${isReal ? 'Real' : 'Practice'} · ${esc(C.TYPES[type].n)}</span><h2>New trade</h2>${f}
    <label>Why this trade? (required)<textarea id="t-why" rows="2" maxlength="300" placeholder="Your reason in one or two lines"></textarea></label>
    <div id="pre" class="pre"></div><div class="row"><button class="btn" data-act="tsave">${isReal ? 'Log real trade' : 'Place practice trade'}</button><button class="btn ghost" data-act="close">Cancel</button></div>`, 'tall');
  fillPrice(); preTrade();
}
function fillPrice() { if (!tf) return; const n = $('#t-pxnote');
  if (tf.type === 'fund') { const c = $('#t-fund') && $('#t-fund').value, v = c && navOf(c); if (v && $('#t-px')) { $('#t-px').value = v.nav; if (n) n.textContent = 'NAV of ' + v.d; } else if (n) n.textContent = 'No NAV yet: type it yourself.'; return; }
  if (tf.type === 'option') return;
  const s = ($('#t-sym').value || '').trim().toUpperCase(), q = s && quote(s);
  if (q && $('#t-px') && !$('#t-px').dataset.touched) { $('#t-px').value = q.p; n.textContent = 'Price as of ' + hhmm(q.t || mk().at); } else if (s && !q) n.textContent = 'No price for ' + s + ' yet. Type the price you see; Kosh adds it to your watchlist.'; }
function readTrade() { const g = id => $(id) ? num($(id).value) : NaN, t = { type: tf.type };
  if (tf.type === 'fund') { t.code = $('#t-fund').value; t.entry = g('#t-px'); const amt = g('#t-amt'); t.qty = t.entry > 0 ? r2(amt / t.entry * 1000) / 1000 : NaN; t.amt = amt; }
  else if (tf.type === 'option') { t.opt = tf.opt; t.strike = g('#t-strike'); t.expiry = $('#t-exp').value; t.entry = g('#t-px'); t.lots = Math.max(1, Math.round(g('#t-qty') || 1)); t.qty = t.lots * C.LOT; t.stop = g('#t-stop'); t.target = g('#t-tgt'); }
  else { t.sym = ($('#t-sym').value || '').trim().toUpperCase(); t.qty = Math.round(g('#t-qty')); t.entry = g('#t-px'); t.stop = g('#t-stop'); t.target = g('#t-tgt'); }
  t.why = ($('#t-why').value || '').trim(); return t; }
function preTrade() {
  if (!tf || !$('#pre')) return; const t = readTrade(), r = P().rules, u = t.qty;
  if (!(t.entry > 0) || !(u > 0)) { $('#pre').innerHTML = '<p class="mute small">Fill in the price and size to see the costs.</p>'; return; }
  const val = t.entry * u, cin = charges(t.type, 'buy', val), stopV = t.stop > 0 ? t.stop * u : null, cout = charges(t.type, 'sell', (stopV || val)), coutT = t.target > 0 ? charges(t.type, 'sell', t.target * u) : null;
  const worst = stopV != null ? r2(val - stopV + cin.total + cout.total) : (t.type === 'option' ? r2(val + cin.total) : null), be = r2(t.entry + (cin.total + charges(t.type, 'sell', val).total) / u);
  const cash = cashOf(tf.book), todayIntra = (S[tf.book].items || []).filter(x => x.type === 'intraday' && x.day === todayKey()).length, tgtP = t.target > 0 ? r2((t.target - t.entry) * u - cin.total - coutT.total) : null;
  const checks = [[!!t.why, 'Reason written'], [!r.alwaysStop || t.stop > 0 || t.type === 'fund', 'Stop loss set'], [worst == null || worst <= r.maxLoss, 'Worst case ≤ ' + inr(r.maxLoss) + ' (your max loss)'],
    [t.type !== 'intraday' || todayIntra < r.maxTrades, 'Under ' + r.maxTrades + ' intraday trades today'], [val + cin.total <= cash + 0.01, 'Fits in ' + (tf.book === 'paper' ? 'practice money' : 'Experiment box') + ' (' + inr(cash) + ')']];
  const chPct = (cin.total + charges(t.type, 'sell', val).total) / val * 100;
  $('#pre').innerHTML = `<h3>Before you trade</h3><div class="li"><span>Cost</span><b class="num">${inr(val)}</b></div><div class="li"><span>Charges in + out ${glossBtn('charges')}</span><b class="num">${inr(cin.total)} + ${inr(charges(t.type, 'sell', val).total)}</b></div>
    <div class="li"><span>Breakeven price ${glossBtn('breakeven')}</span><b class="num">${inr(be)}</b></div>${worst != null ? `<div class="li"><span>Worst case ${t.type === 'option' && !(t.stop > 0) ? '(premium goes to 0)' : '(stop hit)'}</span><b class="num dn">−${inr(worst)}</b></div>` : ''}
    ${tgtP != null ? `<div class="li"><span>If target hit</span><b class="num up">${inr(tgtP)}</b></div>` : ''}${chPct > 2 ? `<p class="warn">Charges eat ${chPct.toFixed(1)}% of this trade.</p>` : ''}
    <div class="checks">${checks.map(([ok, s]) => `<span class="${ok ? 'up' : 'dn'}">${ok ? '✓' : '✗'} ${esc(s)}</span>`).join('')}</div><p class="mute small">Charges at ${esc(C.RATES.asOf)} reference broker rates (Zerodha).</p>`;
  return { t, val, cin, checks, worst };
}
function saveTrade() {
  const res = preTrade(); if (!res) { toast('Fill in the price and size first'); return; } const { t, cin, checks } = res;
  if (!t.why) { toast('Write your reason first'); return; }
  if (t.type === 'stock' || t.type === 'intraday') { if (!/^[A-Z0-9&-]{1,20}$/.test(t.sym)) { toast('Check the NSE symbol'); return; } if (!(t.qty >= 1)) { toast('Shares must be 1 or more'); return; } }
  if (t.type === 'option' && !(t.strike > 0)) { toast('Add the strike price'); return; }
  if (!checks[4][0]) { toast(tf.book === 'paper' ? 'Not enough practice money left' : 'More than your Experiment box holds'); return; }
  if (!checks[1][0]) { toast('Your rulebook says: set a stop loss'); return; }
  const rec = Object.assign({}, t, { id: uid(), day: todayKey(), at: new Date().toISOString(), status: 'open', chIn: cin.total, niftyIn: nifty(), broke: checks.filter(c => !c[0]).map(c => c[1]) });
  for (const k of ['stop', 'target']) if (!(rec[k] > 0)) delete rec[k]; if (rec.type === 'option') rec.mark = rec.entry;
  S[tf.book].items.push(rec); saveFile(tf.book);
  if ((rec.type === 'stock' || rec.type === 'intraday') && !P().watch.includes(rec.sym)) { P().watch.push(rec.sym); saveProfile(); }
  if (rec.type === 'fund' && !P().funds.includes(String(rec.code))) { P().funds.push(String(rec.code)); saveProfile(); }
  tf = null; closeSheet(); toast(rec.broke.length ? 'Saved. Broke a rule: ' + rec.broke[0] : 'Trade saved');
}
function openTradeView(id) {
  const t = (S[book].items || []).find(x => x.id === id); if (!t) return; const lp = t.status === 'closed' ? t.exit : livePrice(t), p = tradePnl(t);
  let h = `<span class="tag">${book === 'paper' ? 'Practice' : 'Real'} · ${esc(C.TYPES[t.type].n)}</span><h2>${esc(tradeName(t))}</h2>
    <div class="li"><span>Bought</span><b>${t.type === 'option' ? (t.lots || 1) + ' lot' : t.type === 'fund' ? r2(t.qty) + ' units' : t.qty + ' shares'} @ ${inr(t.entry)} · ${fmtDM(t.day)}</b></div>
    ${t.stop ? `<div class="li"><span>Stop</span><b>${inr(t.stop)}</b></div>` : ''}${t.target ? `<div class="li"><span>Target</span><b>${inr(t.target)}</b></div>` : ''}
    <div class="li"><span>${t.status === 'closed' ? 'Sold' : 'Now'}</span><b>${lp != null ? inr(lp) : '—'}${t.status === 'closed' ? ' · ' + fmtDM(t.exitDay) : ''}</b></div><div class="li"><span>Result after charges</span><b class="num ${sgn(p)}">${p == null ? '—' : inr(p)}</b></div>
    <p class="small"><b>Why:</b> ${esc(t.why)}</p>${t.broke && t.broke.length ? `<p class="warn">Rules broken at entry: ${esc(t.broke.join(', '))}</p>` : ''}
    ${t.status === 'closed' ? `<p class="small"><b>Exit:</b> ${esc(t.why2 || '')} ${t.followed != null ? (t.followed ? '· followed my rules' : '· did not follow my rules') : ''}</p>${t.review ? `<p class="small"><b>Lesson:</b> ${esc(t.review)}</p>` : ''}` : ''}`;
  if (t.status === 'open') h += `<h3>Close it</h3>${t.type === 'option' ? `<label>Premium now (₹)<input id="x-mark" inputmode="decimal" value="${t.mark || ''}"></label><button class="btn sm ghost" data-act="tmark" data-id="${t.id}">Update price only</button>` : ''}
      <label>Sell price (₹)<input id="x-px" inputmode="decimal" value="${lp != null ? lp : ''}"></label><label>Why are you selling?<select id="x-why"><option>Target hit</option><option>Stop hit</option><option>My reason changed</option><option>Need the money</option><option>Other</option></select></label>
      <label class="chk"><input type="checkbox" id="x-fol" checked> I followed my rules on this trade</label><label>What did you learn? (optional)<input id="x-rev" maxlength="200"></label><div class="row"><button class="btn" data-act="tclose" data-id="${t.id}">Close trade</button></div>`;
  h += `<div class="row"><button class="btn ghost" data-act="tcopy" data-id="${t.id}">Copy for Claude</button><button class="btn ghost danger" data-act="tdel" data-id="${t.id}">Delete</button><button class="btn ghost" data-act="close">Back</button></div>`;
  sheet(h, 'tall');
}
function closeTrade(id) { const t = (S[book].items || []).find(x => x.id === id); if (!t) return; const ex = num($('#x-px').value); if (!(ex >= 0)) { toast('Type the sell price'); return; }
  const ref = livePrice(t) || t.entry, btn = document.querySelector('[data-act="tclose"]');
  if (t.type !== 'option' && ref > 0 && Math.abs(ex / ref - 1) > 0.4 && btn && !btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = 'Sure? Tap again'; toast(inr(ex) + ' is far from the price now (' + inr(ref) + '). Check for a typo.'); return; }
  Object.assign(t, { status: 'closed', exit: ex, exitDay: todayKey(), exitAt: new Date().toISOString(), why2: $('#x-why').value, followed: $('#x-fol').checked, review: ($('#x-rev').value || '').trim(), chOut: charges(t.type, 'sell', ex * units(t)).total, niftyExit: nifty() });
  saveFile(book); closeSheet(); toast('Closed: ' + inr(tradePnl(t))); }
function copyForClaude(id) { const t = (S[book].items || []).find(x => x.id === id); if (!t) return; const p = tradePnl(t);
  const s = `Kosh ${book === 'paper' ? 'practice' : 'real'} trade: ${C.TYPES[t.type].n}, ${tradeName(t)}, ${t.type === 'option' ? (t.lots || 1) + ' lot' : t.qty + (t.type === 'fund' ? ' units' : ' shares')} at ₹${t.entry}${t.stop ? ', stop ₹' + t.stop : ''}${t.target ? ', target ₹' + t.target : ''}. Reason: ${t.why}. ${t.status === 'closed' ? 'Closed at ₹' + t.exit + ', result ' + inr(p) + '.' : 'Open; now ' + (livePrice(t) != null ? '₹' + livePrice(t) : 'unknown') + '.'} My max loss per trade is ₹${P().rules.maxLoss}. Give me the numbers and the case against.`;
  (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => toast('Copied. Paste it in Claude.'), () => sheet(`<h2>Copy this</h2><textarea rows="6">${esc(s)}</textarea><button class="btn" data-act="close">Done</button>`)); }
function openRules() { const r = P().rules; sheet(`<h2>Your rulebook</h2><p class="mute small">Rules you set now, while calm. Kosh checks every trade against them.</p>
  <label>Most I'll lose on one trade (₹)<input id="r-ml" inputmode="decimal" value="${r.maxLoss}"></label><label>Most intraday trades in a day<input id="r-mt" inputmode="numeric" value="${r.maxTrades}"></label>
  <label class="chk"><input type="checkbox" id="r-st" ${r.alwaysStop ? 'checked' : ''}> Every trade needs a stop loss</label><label class="chk"><input type="checkbox" id="r-nt" ${r.noTips ? 'checked' : ''}> No trades from tips, Telegram or YouTube calls</label>
  <label>Any other rule<input id="r-no" value="${esc(r.notes)}" maxlength="120"></label><div class="row"><button class="btn" data-act="rsave">Save</button><button class="btn ghost" data-act="close">Cancel</button></div>`); }
function openAlert(sym) { const a = P().alerts.find(x => x.sym === sym) || {}, q = quote(sym);
  sheet(`<h2>Alert for ${esc(sym)}</h2><p class="mute small">${q ? 'Now ' + inr(q.p) + '. ' : ''}Kosh notifies you once when the price crosses a level. Checked every 15 minutes in market hours.</p>
    <div class="grid2"><label>Rises to ₹<input id="a-up" inputmode="decimal" value="${a.above || ''}"></label><label>Falls to ₹<input id="a-dn" inputmode="decimal" value="${a.below || ''}"></label></div>
    <div class="row"><button class="btn" data-act="asave" data-sym="${esc(sym)}">Save</button>${a.id ? `<button class="btn ghost danger" data-act="adel" data-sym="${esc(sym)}">Remove alert</button>` : ''}<button class="btn ghost" data-act="close">Cancel</button></div>`); }
function openWatchAdd() { sheet(`<h2>Add to watchlist</h2><label>NSE symbol<input id="ws-sym" autocapitalize="characters" placeholder="e.g. RELIANCE, TCS, INFY" autofocus></label><p id="ws-msg" class="msg"></p><div class="row"><button class="btn" data-act="wadd">Add</button><button class="btn ghost" data-act="close">Cancel</button></div>`); }
function openFundAdd() { const list = (S.feeds.funds && S.feeds.funds.index) || [];
  sheet(`<h2>Add a fund</h2>${list.length ? `<input id="f-q" placeholder="Search, e.g. nifty 50" autofocus><div id="f-list" class="flist"></div>` : '<p class="mute small">The fund list arrives with the nightly update.</p>'}<label>Scheme code<input id="f-code" inputmode="numeric"></label><div class="row"><button class="btn" data-act="fadd">Add</button><button class="btn ghost" data-act="close">Cancel</button></div>`); fundList(''); }
function fundList(q) { const el = $('#f-list'); if (!el) return; const list = (S.feeds.funds && S.feeds.funds.index) || [], w = q.toLowerCase().split(/\s+/).filter(Boolean);
  el.innerHTML = list.filter(x => w.every(z => x.n.toLowerCase().includes(z))).slice(0, 25).map(x => `<button class="opt" data-act="fpick" data-c="${esc(x.c)}">${esc(shortFund(x.n))}</button>`).join('') || '<p class="mute small">No match.</p>'; }
function openGloss(k) { const g = C.GLOSSARY[k]; if (!g) return; const s = $('#pop'); s.innerHTML = `<b>${esc(g[0])}</b><p>${esc(g[1])}</p><button class="btn sm ghost" data-act="popclose">Got it</button>`; s.hidden = false; }

/* ---------- setup and settings ---------- */
function openSetup() {
  sheet(`<h2>Welcome to Kosh</h2><p>Your money, in six boxes, with one number for today.</p>
    <h3>1. Your money</h3><div class="grid2"><label>Comes in each month (₹)<input id="u-m" inputmode="decimal" value="${P().monthly}"></label><label>On which date<input id="u-d" inputmode="numeric" value="${P().payday}"></label></div>
    <h3>2. Sync to your private repo</h3><p class="mute small">Paste your Kosh GitHub token (access to kosh-data only). It stays on this phone.</p>
    <label>GitHub token<input id="u-tk" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…"></label>
    <p id="u-msg" class="msg"></p><div class="row"><button class="btn" data-act="usave">Start</button><button class="btn ghost" data-act="uskip">Skip sync for now</button></div>`, 'tall');
}
async function saveSetup(skipSync) {
  const m = num($('#u-m').value), d = Math.round(num($('#u-d').value)), tk = ($('#u-tk').value || '').trim(), msg = $('#u-msg');
  if (!(m > 0)) { msg.textContent = 'Type how much comes in each month.'; return; }
  if (!(d >= 1 && d <= 28)) { msg.textContent = 'Pick a date from 1 to 28.'; return; }
  if (!skipSync) { if (!tk && !G.token) { msg.textContent = 'Paste the token, or tap "Skip sync for now".'; return; } msg.textContent = 'Checking…'; const err = tk ? await connect(tk) : null; if (err) { msg.textContent = err; return; }
    msg.textContent = 'Loading your data…'; while (syncing) await new Promise(r => setTimeout(r, 200)); await sync();
    if (M.shas[PATH.profile] && S.profile.setupDone) { closeSheet(); toast('Welcome back. Your data is loaded.'); return; } }
  else { G.skip = true; saveCfg(); }
  P().monthly = m; P().payday = d; P().start = todayKey(); P().setupDone = true; saveProfile(); closeSheet(); toast('Kosh is ready.');
}
function openSettings() {
  const n = P().notif, p = P(), perm = 'Notification' in window ? Notification.permission : 'unsupported', standalone = matchMedia('(display-mode: standalone)').matches, on = !!localStorage.getItem('kosh.push');
  const NF = [['bills', 'Bills due'], ['plans', 'Plans on the day'], ['wish', 'Wishlist: time to decide'], ['bigday', 'Big spending day (next morning)'], ['pace', 'Mid-week spending pace'], ['log', '10 pm reminder if nothing logged'],
    ['payday', 'Payday split'], ['check', 'Sunday check'], ['owe', 'Money friends owe you (weekly)'], ['price', 'Price alerts you set'], ['trade', 'Stop or target hit'], ['market', 'Big Nifty moves (2%+)'], ['news', 'Important RBI and SEBI news'], ['dates', 'Day before key dates']];
  sheet(`<h2>Settings</h2>
    <div class="box"><h3>Sync</h3><p class="small">${esc(statusText() || 'Not connected')}</p><p class="mute small">Data repo: ${esc(G.owner + '/' + G.repo)}${G.exp ? ' · token expires ' + esc(fmtLong(G.exp)) : ''}</p>
      <label>New token (only to change it)<input id="st-tk" type="password" autocomplete="off" placeholder="github_pat_…"></label>
      <div class="row"><button class="btn sm" data-act="synow" ${G.token ? '' : 'disabled'}>Sync now</button><button class="btn sm ghost" data-act="tksave">Save token</button>${installEvt ? '<button class="btn sm ghost" data-act="install">Install app</button>' : ''}</div>
      ${standalone || installEvt ? '' : '<p class="mute small">To install: Chrome menu ⋮ → Install app. Then long-press the icon for "Add spending".</p>'}<p id="st-msg" class="msg"></p></div>
    <div class="box"><h3>Alerts</h3><p class="small">${perm === 'granted' && on ? 'On for this phone.' : perm === 'denied' ? 'Blocked for this site: Chrome ⋮ → Settings → Site settings → Notifications → allow kosh-shivansh.github.io, then tap Turn on alerts.' : perm === 'unsupported' ? 'This browser cannot show alerts.' : 'Off.'}</p>
      <div class="row"><button class="btn sm" data-act="pushon" ${G.token ? '' : 'disabled'}>${on ? 'Re-connect alerts' : 'Turn on alerts'}</button><button class="btn sm ghost" data-act="pushtest" ${on ? '' : 'disabled'}>Send a test</button></div>
      ${NF.map(([k, l]) => `<label class="chk"><input type="checkbox" data-nf="${k}" ${n[k] ? 'checked' : ''}> ${l}</label>`).join('')}
      <div class="grid2"><label>Quiet from (hour)<input id="nq1" inputmode="numeric" value="${n.quiet[0]}"></label><label>until<input id="nq2" inputmode="numeric" value="${n.quiet[1]}"></label></div>
      <label>Most alerts a day<input id="nmax" inputmode="numeric" value="${n.max}"></label></div>
    <div class="box"><h3>Money</h3><div class="grid2"><label>Usual monthly money (₹)<input id="sm-m" inputmode="decimal" value="${p.monthly}"></label><label>Payday date (1–28)<input id="sm-d" inputmode="numeric" value="${p.payday}"></label></div>
      <div class="grid2"><label>Extra money to saving (%)<input id="sm-r" inputmode="numeric" value="${p.raise}"></label><label>Big-day alert at (× normal)<input id="sm-b" inputmode="decimal" value="${p.bigDay}"></label></div>
      <div class="grid2"><label>Safety first aim (months)<input id="sm-s1" inputmode="numeric" value="${p.safety.first}"></label><label>Safety full (months)<input id="sm-s6" inputmode="numeric" value="${p.safety.full}"></label></div>
      <div class="lbl">Wishlist waits (days)</div><div class="grid3"><label>under ${inr(p.wish.mid)}<input id="sm-w0" inputmode="numeric" value="${p.wish.waits[0]}"></label><label>under ${inr(p.wish.big)}<input id="sm-w1" inputmode="numeric" value="${p.wish.waits[1]}"></label><label>above<input id="sm-w2" inputmode="numeric" value="${p.wish.waits[2]}"></label></div></div>
    <div class="box"><h3>Trades</h3><label class="chk"><input type="checkbox" id="sx-pf" ${p.practiceFirst ? 'checked' : ''}> Practice-first: real trades of a type open after practice trades</label>
      <label class="chk"><input type="checkbox" id="sx-ns" ${p.expNeedsSafety ? 'checked' : ''}> Experiment box opens only once Safety holds one month</label>
      <div class="grid2"><label>Experiment cap (% of monthly)<input id="sx-cap" inputmode="numeric" value="${p.expCap}"></label><label>Practice money (₹)<input id="sx-pc" inputmode="decimal" value="${p.paperCash}"></label></div></div>
    <div class="row"><button class="btn" data-act="setsave">Save settings</button><button class="btn ghost" data-act="close">Close</button></div>
    <div class="box"><h3>Help</h3><button class="btn sm ghost" data-act="guide">How Kosh works</button></div>
    <div class="box"><h3>Ideas and problems</h3><p class="mute small">Tell Claude what to add or fix. Fixes go live on their own; new features wait for your yes.</p><textarea id="fb" rows="2" maxlength="500"></textarea><button class="btn sm ghost" data-act="fbsave">Send</button></div>
    <div class="box"><h3>What's new</h3>${C.CHANGES.slice().reverse().slice(0, 4).map(c => `<p class="small"><b>${esc(c.v)}</b> · ${esc(c.date)} · ${esc(c.text)}</p>`).join('')}</div>`, 'tall');
}
function saveSettings() {
  const p = P(), n = p.notif, iv = id => Math.round(num($(id).value)); $$('[data-nf]').forEach(i => n[i.dataset.nf] = i.checked);
  const q1 = iv('#nq1'), q2 = iv('#nq2'), mx = iv('#nmax'); if (q1 >= 0 && q1 < 24 && q2 >= 0 && q2 < 24) n.quiet = [q1, q2]; if (mx >= 1 && mx <= 20) n.max = mx;
  const m = num($('#sm-m').value), pd = iv('#sm-d'); if (m > 0) p.monthly = m; if (pd >= 1 && pd <= 28) p.payday = pd; p.weekBudget = null;
  const r = iv('#sm-r'), b = num($('#sm-b').value), s1 = iv('#sm-s1'), s6 = iv('#sm-s6'); if (r >= 0 && r <= 100) p.raise = r; if (b >= 1.2 && b <= 10) p.bigDay = b;
  if (s1 >= 1 && s1 <= 24) p.safety.first = s1; if (s6 >= p.safety.first && s6 <= 36) p.safety.full = s6;
  const w0 = iv('#sm-w0'), w1 = iv('#sm-w1'), w2 = iv('#sm-w2'); if (w0 >= 0 && w1 >= 0 && w2 >= 0) p.wish.waits = [w0, w1, w2];
  p.practiceFirst = $('#sx-pf').checked; p.expNeedsSafety = $('#sx-ns').checked; const cap = iv('#sx-cap'), pc = num($('#sx-pc').value); if (cap >= 0 && cap <= 50) p.expCap = cap; if (pc >= 1000) p.paperCash = pc;
  saveProfile(); closeSheet(); toast('Saved');
}
async function pushOn() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) { toast('This browser cannot show alerts'); return; }
    const perm = await Notification.requestPermission(); if (perm !== 'granted') { toast('Alerts not allowed. Allow notifications for this site in Chrome settings.'); openSettings(); return; }
    const reg = await navigator.serviceWorker.ready; let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID) });
    put('push/subscription.json', { sub: sub.toJSON(), at: new Date().toISOString(), ua: navigator.userAgent.slice(0, 120) });
    localStorage.setItem('kosh.push', '1'); toast('Alerts on. A welcome alert arrives in a minute or two.'); openSettings();
  } catch (e) { logError('push: ' + e.message); toast("Couldn't turn on alerts: " + e.message); }
}
function b64u(s) { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); }

/* ---------- events ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, d = el.dataset;
  if (el.tagName === 'A' && a === 'go') e.preventDefault();
  if (a === 'gloss') { e.stopPropagation(); openGloss(d.k); return; }
  if (el.closest('.ti, .acts, .focus .row') && a !== 'person') e.stopPropagation();
  switch (a) {
    case 'go': go(d.v); break;
    case 'close': closeSheet(); break;
    case 'popclose': $('#pop').hidden = true; break;
    case 'undo': if (undoFn) { const f = undoFn; undoFn = null; $('#toast').hidden = true; f(); } break;
    case 'log': openLog(); break;
    case 'login': openLog({ type: 'in' }); break;
    case 'none': { const t = todayKey(), before = snap(['tx:' + monthOf(t)]); addTx({ id: uid(), type: 'none', amt: 0, day: t, at: new Date().toISOString() }); render(); toast('Noted: nothing spent today', () => { restore(before); render(); }); break; }
    case 'ltype': readLog(); L.type = d.v; drawLog(); break;
    case 'lcat': L.cat = d.c; $$('.cat').forEach(b => b.classList.toggle('on', b.dataset.c === d.c)); if (d.c === 'fixed' && !L.boxSet) { readLog(); L.box = 'fixed'; drawLog(); } break;
    case 'lallcats': readLog(); L.allCats = !L.allCats; drawLog(); break;
    case 'lbox': readLog(); L.box = d.v; L.boxSet = true; drawLog(); break;
    case 'lhow': L.how = d.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); break;
    case 'lmode': readLog(); L.mode = d.v; L.people = d.v === 'theypaid' ? L.people.slice(0, 1) : L.people; drawLog(); break;
    case 'lpers': { readLog(); const n = d.n; if (L.mode === 'theypaid') L.people = L.people.includes(n) ? [] : [n]; else L.people = L.people.includes(n) ? L.people.filter(x => x !== n) : L.people.concat(n); drawLog(); break; }
    case 'laddp': { readLog(); const n = ($('#l-newp').value || '').trim(); if (n) { if (L.mode === 'theypaid') L.people = [n]; else if (!L.people.includes(n)) L.people.push(n); } drawLog(); break; }
    case 'lsug': { readLog(); const s = L.sug[+d.i]; if (!s) break; if (!(num(L.amt) > 0) && s.amt) L.amt = String(s.amt); L.cat = s.cat; if (!L.note.trim()) L.note = s.note; if (!L.boxSet) L.box = s.box || 'free';
      if ($('#l-amt')) $('#l-amt').value = L.amt; if ($('#l-note')) $('#l-note').value = L.note; saveLog(); break; }
    case 'lsave': saveLog(); break;
    case 'ldel': if (confirmTap(el, 'Tap again to delete')) { const f = findTx(L.id), before = snap(['tx:' + f.m, 'owe']); removeTx(L.id); if (f.t.group) { S.owe.items = S.owe.items.filter(o => o.group !== f.t.group || o.settled); saveFile('owe'); } closeSheet(); toast('Deleted', () => { restore(before); render(); }); } break;
    case 'tx': { const f = findTx(d.id); if (!f) break; const t = f.t; if (t.type === 'move') { if (confirmTap(el, 'Tap again to undo this move')) { const before = snap(['tx:' + f.m]); removeTx(t.id); render(); toast('Move removed', () => { restore(before); render(); }); } }
      else if (t.type === 'in' && !K.isPayIn(t) && !t.alloc) openAssign(t.id); else openLog(Object.assign({}, t, { amt: String(t.amt), box: K.txBox(t), boxSet: true })); break; }
    case 'payday': openPayday(); break;
    case 'pdsave': savePayday(); break;
    case 'assign': openAssign(); break;
    case 'assave': { const f = findTx(d.id); if (!f || Math.abs(asLeft(f.t.amt)) >= 0.5) break; const before = snap(['tx:' + f.m]), al = {}; $$('[data-as]').forEach(i => { const v = r2(num(i.value) || 0); if (v) al[i.dataset.as] = v; }); f.t.alloc = al; saveTx(f.m); closeSheet(); toast('Every rupee has a job', () => { restore(before); render(); }); break; }
    case 'move': openMove({ to: d.to }); break;
    case 'mvsave': saveMove(); break;
    case 'boxinfo': { const b = BOX[d.b], bal = K.balance(S, d.b); sheet(`<h2>${b.e} ${esc(b.n)}</h2><p class="num med">${inr(bal)}</p><p class="small">${esc(b.d)}</p><div class="row"><button class="btn ghost" data-act="move" data-to="${d.b}">Move money in</button><button class="btn ghost" data-act="close">Close</button></div>`); break; }
    case 'week': openWeek(); break;
    case 'goal': openGoal(d.id); break;
    case 'gsave': saveGoal(d.id); break;
    case 'gdel': if (confirmTap(el, 'Tap again to delete')) { S.goals.items = S.goals.items.filter(x => x.id !== d.id); if (!K.focusGoal(S) && S.goals.items.find(x => !x.done)) S.goals.items.find(x => !x.done).focus = true; saveFile('goals'); closeSheet(); } break;
    case 'goalfocus': S.goals.items.forEach(x => x.focus = x.id === d.id); saveFile('goals'); render(); toast('Focus changed. The Goal box now works for this one.'); break;
    case 'goaluse': { const g = S.goals.items.find(x => x.id === d.id), bal = K.balance(S, 'goal'); openLog({ cat: 'parts', note: g.name, amt: String(Math.min(g.target, Math.max(0, bal)) || g.target), box: 'goal', goalId: g.id, goalDone: true }); break; }
    case 'bill': openBill(d.id); break;
    case 'bcyc': $$('[data-act="bcyc"]').forEach(b => b.classList.toggle('on', b === el)); $('#b-dayswrap').hidden = d.v !== 'days'; $('[data-act="bsave"]').dataset.cyc = d.v; break;
    case 'bsave': saveBill(el); break;
    case 'bdel': if (confirmTap(el, 'Tap again to delete')) { S.fixed.items = S.fixed.items.filter(x => x.id !== d.id); saveFile('fixed'); closeSheet(); } break;
    case 'billfrom': { const r = K.repeats(S)[+d.i]; if (r) openBill(null, { name: r.name, amt: r.amt, next: K.addMonths(r.last, 1) }); break; }
    case 'billpaid': billPaid(d.id); break;
    case 'billskip': billSkip(d.id); break;
    case 'billlog': { const b = S.fixed.items.find(x => x.id === d.id); if (b) openLog({ cat: b.cat || 'fixed', note: b.name, amt: String(b.amt), box: 'fixed', fixedId: b.id, fromBill: true }); break; }
    case 'plan': openPlan(d.id); break;
    case 'plsave': savePlan(d.id); break;
    case 'plandone': planDone(d.id); break;
    case 'planlog': { const p = S.plans.items.find(x => x.id === d.id); if (p) openLog({ cat: 'fun', note: p.name, amt: String(p.amt), box: 'plans', planId: p.id, fromPlan: true }); break; }
    case 'planskip': planSkip(d.id); break;
    case 'wish': openWish(); break;
    case 'wsave2': saveWish(); break;
    case 'wishbuy': { const w = S.wish.items.find(x => x.id === d.id); if (w) openLog({ cat: 'parts', note: w.name, amt: String(w.amt), wishId: w.id }); break; }
    case 'wishgoal': wishSet(d.id, 'goal'); break;
    case 'wishdrop': wishSet(d.id, 'dropped'); break;
    case 'owe': openOwe(); break;
    case 'odir': el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); break;
    case 'osave': { const who = $('#o-who').value.trim(), amt = num($('#o-amt').value), dir = $('.seg .on[data-act="odir"]').dataset.v; if (!who || !(amt > 0)) { $('#o-msg').textContent = 'Add a name and an amount.'; break; }
      S.owe.items.push({ id: uid(), who, amt: r2(amt), dir, note: $('#o-note').value.trim(), day: todayKey(), settled: null }); saveFile('owe'); closeSheet(); break; }
    case 'person': openPerson(d.who); break;
    case 'settle': { const o = S.owe.items.find(x => x.id === d.id); if (o) { const before = snap(['owe']); o.settled = todayKey(); saveFile('owe'); openPerson(o.who); toast('Settled', () => { restore(before); render(); }); } break; }
    case 'settleall': { const before = snap(['owe']), k = d.who.toLowerCase(); S.owe.items.forEach(o => { if (!o.settled && o.who.trim().toLowerCase() === k) o.settled = todayKey(); }); saveFile('owe'); closeSheet(); toast('All settled with ' + d.who, () => { restore(before); render(); }); break; }
    case 'check': openCheck(); break;
    case 'croll': el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); break;
    case 'csave': saveCheck(el); break;
    case 'guide': openGuide(); break;
    case 'guidedone': P().guideDone = true; saveProfile(); closeSheet(); break;
    case 'year': openYear(d.y); break;
    case 'hf': histF = d.v; $$('[data-act="hf"]').forEach(b => b.classList.toggle('on', b === el)); drawHistList(); break;
    case 'csv': exportCsv(); break;
    case 'export': download('kosh-data-' + todayKey() + '.json', JSON.stringify(S, null, 1), 'application/json'); break;
    case 'news': newsTab = d.v; render(); break;
    case 'watchadd': openWatchAdd(); break;
    case 'wadd': { const s = $('#ws-sym').value.trim().toUpperCase(); if (!/^[A-Z0-9&-]{1,20}$/.test(s)) { $('#ws-msg').textContent = 'Use the NSE symbol, like RELIANCE.'; break; } if (!P().watch.includes(s)) { P().watch.push(s); saveProfile(); } closeSheet(); toast(s + ' added. Its price arrives with the next update.'); break; }
    case 'unwatch': P().watch = P().watch.filter(x => x !== d.sym); P().alerts = P().alerts.filter(x => x.sym !== d.sym); saveProfile(); render(); break;
    case 'alert': openAlert(d.sym); break;
    case 'asave': { const up = num($('#a-up').value), dn = num($('#a-dn').value); P().alerts = P().alerts.filter(x => x.sym !== d.sym); if (up > 0 || dn > 0) P().alerts.push({ id: uid(), sym: d.sym, above: up > 0 ? up : null, below: dn > 0 ? dn : null, on: true, at: new Date().toISOString() }); saveProfile(); closeSheet(); if (!localStorage.getItem('kosh.push')) toast('Saved. Turn on alerts in Settings to get notified.'); break; }
    case 'adel': P().alerts = P().alerts.filter(x => x.sym !== d.sym); saveProfile(); closeSheet(); break;
    case 'fundadd': openFundAdd(); break;
    case 'fpick': $('#f-code').value = d.c; $$('#f-list .opt').forEach(b => b.classList.toggle('right', b === el)); break;
    case 'fadd': { const c = ($('#f-code').value || '').trim(); if (!/^\d{3,7}$/.test(c)) { toast('Pick a fund or type its scheme code'); break; } if (!P().funds.includes(c)) { P().funds.push(c); saveProfile(); } closeSheet(); break; }
    case 'unfund': P().funds = P().funds.filter(x => x !== d.c); saveProfile(); render(); break;
    case 'book': book = d.v; render(); break;
    case 'lockedtype': toast('Do ' + (C.REAL_NEEDS[d.t] - paperCount(d.t)) + ' more practice trades of this type first (practice-first rule)'); break;
    case 'trade': openTrade(d.t); break;
    case 'topt': tf.opt = d.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); preTrade(); break;
    case 'tsave': saveTrade(); break;
    case 'tradeopen': openTradeView(d.id); break;
    case 'tclose': closeTrade(d.id); break;
    case 'tmark': { const t = S[book].items.find(x => x.id === d.id), v = num($('#x-mark').value); if (t && v >= 0) { t.mark = v; t.markAt = new Date().toISOString(); saveFile(book); openTradeView(t.id); } break; }
    case 'tcopy': copyForClaude(d.id); break;
    case 'tdel': if (confirmTap(el, 'Tap again to delete')) { S[book].items = S[book].items.filter(x => x.id !== d.id); saveFile(book); closeSheet(); } break;
    case 'rules': openRules(); break;
    case 'rsave': P().rules = { maxLoss: num($('#r-ml').value) || 0, maxTrades: Math.round(num($('#r-mt').value) || 0), alwaysStop: $('#r-st').checked, noTips: $('#r-nt').checked, notes: $('#r-no').value.trim() }; saveProfile(); closeSheet(); break;
    case 'settings': openSettings(); break;
    case 'setsave': saveSettings(); break;
    case 'synow': sync(); toast('Syncing'); break;
    case 'tksave': { const tk = $('#st-tk').value.trim(); if (!tk) { $('#st-msg').textContent = 'Paste a token first.'; break; } $('#st-msg').textContent = 'Checking…'; const err = await connect(tk); $('#st-msg').textContent = err || 'Connected.'; if (!err) sync(); break; }
    case 'install': if (installEvt) { installEvt.prompt(); installEvt = null; } break;
    case 'pushon': pushOn(); break;
    case 'pushtest': put('push/test.json', { at: new Date().toISOString() }); toast('Test requested. It arrives in a minute or two.'); break;
    case 'fbsave': { const t = $('#fb').value.trim(); if (t) { S.feedback.items.push({ at: new Date().toISOString(), text: t, v: C.VERSION }); saveFile('feedback'); $('#fb').value = ''; toast('Sent. Claude reads it on Sunday.'); } break; }
    case 'usave': saveSetup(false); break;
    case 'uskip': saveSetup(true); break;
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#sheet').classList.contains('open')) closeSheet();
  if (e.key === 'Enter' && e.target.id === 'l-amt') { e.preventDefault(); saveLog(); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.target.click(); }
});
let sugT = null;
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'l-amt' && $('#l-sug')) { clearTimeout(sugT); sugT = setTimeout(() => { if ($('#l-sug')) $('#l-sug').innerHTML = sugHtml(); splitMsg(); }, 120); }
  if (id === 'l-share') splitMsg();
  if (e.target.matches('[data-pd]') || id === 'p-amt') pdCalc();
  if (e.target.matches('[data-as]')) asLeft();
  if (id === 'w-amt') { const v = num(e.target.value); $('#w-wait').textContent = v > 0 ? 'Kosh will ask again in ' + K.waitDays(P(), v) + ' day' + (K.waitDays(P(), v) === 1 ? '' : 's') + '.' : ''; }
  if (id === 'hq') { histQ = e.target.value; drawHistList(); }
  if (tf && /^t-/.test(id)) { if (id === 't-px') e.target.dataset.touched = '1'; if (id === 't-sym') fillPrice(); preTrade(); }
  if (id === 'f-q') fundList(e.target.value);
});
document.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'hm') { histMonth = e.target.value; render(); }
  if (id === 't-fund') { fillPrice(); preTrade(); }
  if (id === 'l-split') { readLog(); $('#l-splitbox').hidden = !L.split; splitMsg(); }
});
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
addEventListener('hashchange', () => { let v = location.hash.slice(1); v = LEGACY[v] || v; if (VIEWS.includes(v) && v !== view) { view = v; render(); } });

/* ---------- start ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => logError('sw: ' + e.message));
render();
if (G.token) sync();
const qs = new URLSearchParams(location.search);
if (P().setupDone && [...qs.keys()].length) { history.replaceState(null, '', location.pathname + '#' + view);
  if (qs.get('add')) openLog(); else if (qs.get('payday')) openPayday(); else if (qs.get('check')) openCheck(); else if (qs.get('wish')) openWish();
  else if (qs.get('none') && !K.loggedOn(S, todayKey())) { addTx({ id: uid(), type: 'none', amt: 0, day: todayKey(), at: new Date().toISOString() }); render(); toast('Noted: nothing spent today'); } }
try { const seen = localStorage.getItem('kosh.ver'); if (seen && seen !== C.VERSION) { const ch = C.CHANGES.find(c => c.v === C.VERSION); if (ch) setTimeout(() => toast('New in Kosh: ' + ch.text), 800); } localStorage.setItem('kosh.ver', C.VERSION); } catch (e) {}
window.__kosh = { S, P, K, render, go, G, M, charges, score, openLog, openPayday };
})();
