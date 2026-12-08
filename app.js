/* Kosh: Shivansh's money app. Local first, synced to the private kosh-data repo. */
(() => {
'use strict';
const C = window.KOSH_CONTENT;
const VAPID = 'BH51w1nNyotJ1483v5NAzLbosin9HmidfuJ35A5GR8ltQvSByOl9p3KZzr_o3LLuvgH1Xow5EKFJWawm16xB3Ak';

/* ---------- small helpers ---------- */
const $ = s => document.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = k => { const a = k.split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]); };
const add = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return key(d); };
const todayKey = () => key(new Date());
const monday = k => add(k, -((parse(k).getDay() + 6) % 7));
const monthOf = k => k.slice(0, 7);
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDM = k => { const d = parse(k); return d.getDate() + ' ' + MN[d.getMonth()]; };
const fmtLong = k => { const d = parse(k); return DN[d.getDay()] + ' ' + d.getDate() + ' ' + MN[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };
const clone = o => JSON.parse(JSON.stringify(o == null ? {} : o));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const r2 = n => Math.round(n * 100) / 100;
const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[,₹\s]/g, '')); return isFinite(n) ? n : NaN; };
const inr = (n, dp) => { if (n == null || !isFinite(n)) return '—'; const s = n < 0 ? '−' : ''; const a = Math.abs(n);
  return s + '₹' + a.toLocaleString('en-IN', { minimumFractionDigits: dp == null ? (a % 1 && a < 1000 ? 2 : 0) : dp, maximumFractionDigits: dp == null ? (a < 1000 ? 2 : 0) : dp }); };
const pct = (n, dp = 2) => (n == null || !isFinite(n)) ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(dp) + '%';
const sgn = n => n > 0 ? 'up' : n < 0 ? 'dn' : '';
const hhmm = iso => { if (!iso) return ''; const d = new Date(iso); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
function ago(iso) { if (!iso) return 'never'; const m = Math.round((Date.now() - new Date(iso)) / 6e4); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : fmtDM(key(new Date(iso))); }
const CAT = Object.fromEntries(C.CATS.map(c => [c.id, c]));
const LES = Object.fromEntries(C.LESSONS.map(l => [l.id, l]));

/* ---------- state ---------- */
const DEFP = () => ({ v: 1, start: todayKey(), monthly: 5000, payday: 1,
  jars: { spend: 3600, fixed: 300, goal: 600, buffer: 500, exp: 0 },
  weekBudget: null, weekBudgetFrom: null,
  goal: { name: '', target: 0, extra: 0 },
  learnFirst: true, paperCash: 10000,
  notif: { quiet: [23, 7], max: 5, pace: true, log: true, payday: true, check: true, price: true, trade: true, market: true, news: true, dates: true },
  watch: [], funds: [], alerts: [],
  rules: { maxLoss: 200, maxTrades: 3, alwaysStop: true, noTips: true, notes: '' },
  setupDone: false });
const S = { profile: null, tx: {}, paydays: { items: [] }, owe: { items: [] }, checks: { items: [] }, learn: { done: {} },
  paper: { items: [] }, real: { items: [] }, feedback: { items: [] }, errors: { items: [] },
  feeds: { market: null, news: null, funds: null }, brief: null };
const LS = 'kosh.v1';
try { const c = JSON.parse(localStorage.getItem(LS) || 'null'); if (c) for (const k in S) if (c[k]) S[k] = c[k]; } catch (e) {}
if (!S.profile) S.profile = DEFP();
S.profile = Object.assign(DEFP(), S.profile, { notif: Object.assign(DEFP().notif, S.profile.notif || {}), rules: Object.assign(DEFP().rules, S.profile.rules || {}), jars: Object.assign(DEFP().jars, S.profile.jars || {}), goal: Object.assign(DEFP().goal, S.profile.goal || {}) });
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
const FILES = { 'meta/profile.json': 'profile', 'meta/paydays.json': 'paydays', 'meta/owe.json': 'owe', 'meta/checks.json': 'checks', 'meta/learn.json': 'learn',
  'trades/paper.json': 'paper', 'trades/real.json': 'real', 'meta/feedback.json': 'feedback', 'meta/errors.json': 'errors' };
function applyFile(p, o) { let m;
  if (FILES[p]) { S[FILES[p]] = FILES[p] === 'profile' ? Object.assign(DEFP(), o, { notif: Object.assign(DEFP().notif, o.notif || {}), rules: Object.assign(DEFP().rules, o.rules || {}), jars: Object.assign(DEFP().jars, o.jars || {}), goal: Object.assign(DEFP().goal, o.goal || {}) }) : o; return true; }
  if ((m = p.match(/^tx\/(\d{4}-\d\d)\.json$/))) { S.tx[m[1]] = o; return true; }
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
    try { const b = await gh('GET', '/git/blobs/' + x.sha); const o = JSON.parse(dec(b.content)); if (o && typeof o === 'object' && applyFile(x.path, o)) M.shas[x.path] = x.sha; } catch (e) { if (e.status) throw e; } } };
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
  finally { syncing = false; status(); render(); }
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
function status() { const n = $('#sync'); if (n) { n.textContent = statusText(); } }
async function connect(tk, owner, repo, exp) {
  const old = { ...G };
  if (tk) G.token = tk; G.owner = owner || G.owner; G.repo = repo || G.repo; G.exp = exp || G.exp || '';
  try { const r = await gh('GET', '', null, true); const x = r.headers.get('github-authentication-token-expiration'); if (x && !exp) G.exp = x.slice(0, 10);
    G.skip = false; saveCfg(); if (old.owner !== G.owner || old.repo !== G.repo) { M.shas = {}; saveMeta(); }
    return null; }
  catch (e) { Object.assign(G, old); return e.status === 401 ? 'GitHub rejected that token. Copy it again, the whole thing.' : (e.status === 404 || e.status === 403) ? "That token can't see " + (owner || G.owner) + '/' + (repo || G.repo) + '. Give it access to that repo with Contents: Read and write.' : "Couldn't reach GitHub. Check your internet and try again."; }
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
addEventListener('online', () => sync());
document.addEventListener('visibilitychange', () => { if (!document.hidden && G.token) schedule(300); if (!document.hidden) render(); });
setInterval(() => { if (!document.hidden && G.token) sync(); }, 300000);

/* error log, so bugs can be fixed on Sunday */
function logError(msg) { try { const it = S.errors.items || (S.errors.items = []); if (it.some(x => x.m === msg)) return; it.push({ at: new Date().toISOString(), m: String(msg).slice(0, 400), v: C.VERSION }); while (it.length > 30) it.shift(); put('meta/errors.json', S.errors); } catch (e) {} }
addEventListener('error', e => logError((e.message || 'error') + ' @' + (e.lineno || '') + ':' + (e.colno || '')));
addEventListener('unhandledrejection', e => logError('promise: ' + (e.reason && e.reason.message || e.reason)));

/* ---------- money maths ---------- */
const saveProfile = () => put('meta/profile.json', S.profile);
function txMonth(m) { return (S.tx[m] && S.tx[m].items) || []; }
function allTx() { const out = []; for (const m in S.tx) for (const t of txMonth(m)) out.push(t); return out; }
function saveTx(m) { put('tx/' + m + '.json', S.tx[m] || { items: [] }); }
function txJar(t) { if (t.jar) return t.jar; const c = CAT[t.cat]; return c ? c.jar : 'spend'; }
function spentBetween(a, b, jar = 'spend') { let s = 0; for (const t of allTx()) if (t.type === 'spend' && t.day >= a && t.day <= b && txJar(t) === jar) s += t.amt; return s; }
function loggedOn(k) { return allTx().some(t => t.day === k); }
function splitFor(m) { return (S.paydays.items || []).find(x => x.month === m) || null; }
function jarsFor(m) { const s = splitFor(m); return s ? s.split : P().jars; }
function weekBudget() { if (P().weekBudget) return P().weekBudget; return Math.round(jarsFor(monthOf(todayKey())).spend * 12 / 52 / 10) * 10; }
function learning() { return !P().weekBudget && daysBetween(P().start, todayKey()) < 14; }
function weekInfo(k = todayKey()) {
  const W = weekBudget(), m0 = monday(k), from = P().weekBudgetFrom ? monday(P().weekBudgetFrom) : m0;
  let carry = 0;
  if (P().weekBudget) for (let w = from; w < m0; w = add(w, 7)) { const eff = W + carry, sp = spentBetween(w, add(w, 6)); carry = Math.max(-W / 2, Math.min(W / 2, eff - sp)); }
  const eff = Math.max(0, W + carry), spent = spentBetween(m0, add(m0, 6)), day = daysBetween(m0, k) + 1;
  const expected = eff * day / 7, left = eff - spent, daysLeft = 8 - day;
  const st = spent <= expected + 0.01 ? 'on' : spent <= eff ? 'ahead' : 'over';
  return { W, carry: Math.round(carry), eff: Math.round(eff), spent, day, expected, left, perDay: daysLeft > 0 ? Math.max(0, left / daysLeft) : 0, st, m0 };
}
function learnStats() { const s0 = P().start, d = Math.max(1, daysBetween(s0, todayKey()) + 1), tot = spentBetween(s0, todayKey());
  const week = tot / d * 7; return { days: d, tot, week, suggest: Math.max(100, Math.round(week * 0.9 / 50) * 50) }; }
function streak() { let n = 0, k = todayKey(); if (!loggedOn(k)) k = add(k, -1); while (loggedOn(k) && n < 999) { n++; k = add(k, -1); } return n; }
function goalSaved() { let s = (P().goal.extra || 0); for (const x of S.paydays.items || []) s += x.split.goal || 0; return s - spentBetween('0000-00-00', '9999-99-99', 'goal'); }
function bufferLeft() { let s = 0; for (const x of S.paydays.items || []) s += x.split.buffer || 0; return s - spentBetween('0000-00-00', '9999-99-99', 'buffer'); }
function fixedLeft(m) { const j = jarsFor(m); return (j.fixed || 0) - spentBetween(m + '-01', m + '-31', 'fixed'); }
function paydayDue() { const t = todayKey(), m = monthOf(t), d = parse(t).getDate(); return !splitFor(m) && d >= P().payday; }
function nextPayday() { const t = parse(todayKey()); let d = new Date(t.getFullYear(), t.getMonth(), Math.min(P().payday, 28)); if (key(d) < todayKey() || splitFor(monthOf(key(d)))) d = new Date(t.getFullYear(), t.getMonth() + 1, Math.min(P().payday, 28)); return key(d); }
function repeats() {
  const g = {};
  for (const t of allTx()) { if (t.type !== 'spend') continue; const nm = (t.note || '').trim().toLowerCase(); if (!nm && t.cat !== 'fixed') continue;
    const k = t.cat + '|' + (nm || CAT[t.cat].n); (g[k] = g[k] || []).push(t); }
  const out = [];
  for (const k in g) { const a = g[k], months = new Set(a.map(t => monthOf(t.day))); const avg = a.reduce((s, t) => s + t.amt, 0) / a.length;
    const steady = a.every(t => Math.abs(t.amt - avg) <= avg * 0.15);
    if ((months.size >= 2 && steady) || a[0].cat === 'fixed') out.push({ name: a[0].note || CAT[a[0].cat].n, cat: a[0].cat, avg, n: a.length, months: months.size, last: a.map(t => t.day).sort().pop() }); }
  return out.sort((x, y) => y.avg - x.avg);
}
function checkGap() {
  const it = (S.checks.items || []).slice().sort((a, b) => a.day < b.day ? -1 : 1);
  if (it.length < 2) return null;
  const a = it[it.length - 2], b = it[it.length - 1];
  let inc = 0, out = 0; for (const t of allTx()) if (t.day > a.day && t.day <= b.day) { if (t.type === 'in') inc += t.amt; else if (t.type === 'spend') out += t.amt; }
  const expected = a.bank + a.cash + inc - out, actual = b.bank + b.cash;
  return { from: a.day, to: b.day, expected, actual, gap: expected - actual };
}

/* ---------- learning and unlocks ---------- */
const lessonDone = id => !!(S.learn.done && S.learn.done[id]);
function typeUnlocked(type) { return lessonDone(C.TYPES[type].lesson); }
function paperCount(type) { return (S.paper.items || []).filter(t => t.type === type && (type === 'stock' || type === 'fund' ? true : t.status === 'closed')).length; }
function realUnlocked(type) { if (!typeUnlocked(type)) return false; if (!P().learnFirst) return true; return paperCount(type) >= C.REAL_NEEDS[type]; }
function nextLesson() { return C.LESSONS.find(l => !lessonDone(l.id)) || null; }

/* ---------- market data ---------- */
const mk = () => S.feeds.market || { indices: {}, quotes: {} };
function quote(sym) { const m = mk(); return (m.quotes && m.quotes[sym]) || (m.indices && m.indices[sym]) || null; }
function nifty() { const q = quote('NIFTY'); return q && q.p || null; }
function navOf(code) { const f = S.feeds.funds; return f && f.schemes && f.schemes[code] || null; }
const shortFund = n => String(n).replace(/\s*-\s*(direct( plan)?|growth( option| plan)?|plan)\b/gi, '').replace(/\s{2,}/g, ' ').trim();
function fundName(code) { const n = navOf(code); if (n) return shortFund(n.n); const f = S.feeds.funds; const x = f && (f.index || []).find(z => String(z.c) === String(code)); return x ? shortFund(x.n) : 'Fund ' + code; }
function liveFeed(m) { return !!(m && m.open && marketOpen() && Date.now() - new Date(m.fetchedAt || m.at) < 40 * 60e3); }
function marketOpen() { const d = new Date(), wd = d.getDay(), m = d.getHours() * 60 + d.getMinutes(); return wd > 0 && wd < 6 && m >= 555 && m <= 930; }

/* ---------- charges (reference broker rates, see content.js) ---------- */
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
function units(t) { return t.type === 'option' ? (t.lots || 1) * C.LOT : t.qty; }
function livePrice(t) {
  if (t.type === 'fund') { const n = navOf(t.code); return n ? n.nav : null; }
  if (t.type === 'option') return t.mark || null;
  const q = quote(t.sym); return q ? q.p : null;
}
function tradePnl(t, exitPrice) {
  const u = units(t), ex = exitPrice != null ? exitPrice : (t.status === 'closed' ? t.exit : livePrice(t));
  if (ex == null) return null;
  const cin = t.chIn != null ? t.chIn : charges(t.type, 'buy', t.entry * u).total;
  const cout = t.status === 'closed' && exitPrice == null ? t.chOut : charges(t.type, 'sell', ex * u).total;
  return r2((ex - t.entry) * u - cin - cout);
}
function cashOf(book) { const base = book === 'paper' ? P().paperCash : expPot(); let c = base;
  for (const t of (S[book].items || [])) { const u = units(t); c -= t.entry * u + (t.chIn || 0); if (t.status === 'closed') c += t.exit * u - (t.chOut || 0); }
  return r2(c); }
function expPot() { let s = 0; for (const x of S.paydays.items || []) s += x.split.exp || 0; return s; }
function score(book) {
  const items = S[book].items || []; let pnl = 0, cost = 0, idx = 0, wins = 0, losses = 0, closed = 0, sumW = 0, sumL = 0, unknown = 0;
  const nNow = nifty();
  for (const t of items) { const p = tradePnl(t); if (p == null) { unknown++; continue; } pnl += p; const c = t.entry * units(t); cost += c;
    const nEnd = t.status === 'closed' ? (t.niftyExit || nNow) : nNow;
    if (t.niftyIn && nEnd) idx += c * (nEnd / t.niftyIn - 1);
    if (t.status === 'closed') { closed++; if (p > 0) { wins++; sumW += p; } else { losses++; sumL += p; } } }
  return { pnl: r2(pnl), cost, idx: r2(idx), wins, losses, closed, avgW: wins ? sumW / wins : 0, avgL: losses ? sumL / losses : 0, unknown, n: items.length };
}
function autoSquareOff() {
  let ch = false; const t0 = todayKey(), late = new Date().getHours() * 60 + new Date().getMinutes() >= 920;
  for (const book of ['paper', 'real']) for (const t of S[book].items || []) {
    if (t.type !== 'intraday' || t.status !== 'open') continue;
    const q = quote(t.sym); if (!q) continue;
    const qDay = q.t ? key(new Date(q.t)) : null;
    let ex = null;
    if (t.day < t0) ex = qDay && qDay > t.day ? (q.pc || q.p) : q.p;
    else if (late) ex = q.p;
    if (ex == null) continue;
    Object.assign(t, { status: 'closed', exit: ex, exitDay: t.day, exitAt: new Date().toISOString(), why: 'Auto-sold before close (intraday)', chOut: charges('intraday', 'sell', ex * t.qty).total, niftyExit: nifty() });
    ch = true; if (book === 'paper') put('trades/paper.json', S.paper); else put('trades/real.json', S.real);
  }
  return ch;
}

/* ---------- UI shell ---------- */
let view = (location.hash || '#home').slice(1) || 'home';
const VIEWS = ['home', 'money', 'markets', 'learn', 'exp'];
if (!VIEWS.includes(view)) view = 'home';
let book = 'paper', newsTab = 'you', moneyMonth = monthOf(todayKey());
const glossBtn = (k, label) => `<button class="gl" data-act="gloss" data-k="${k}" aria-label="What is ${esc(C.GLOSSARY[k] ? C.GLOSSARY[k][0] : k)}?">${label ? esc(label) : '?'}</button>`;
const PROPER = /^(NSE|NAV|SIP|STT|DP|CPI|RBI|SEBI|F&O|P&L|Nifty|Sensex|India|Call|Put)\b/;
function richText(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[\[(\w+)\]\]/g, (m, k, off, all) => { if (!C.GLOSSARY[k]) return esc(k);
  let w = C.GLOSSARY[k][0]; const before = all.slice(0, off).replace(/<[^>]*>/g, '').trim(); if (!PROPER.test(w) && before && !/[.!?:]$/.test(before)) w = w.charAt(0).toLowerCase() + w.slice(1);
  return `<button class="term" data-act="gloss" data-k="${k}">${esc(w)}</button>`; }); }

function render() {
  try {
    if (autoSquareOff()) {}
    document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === view));
    const v = { home: vHome, money: vMoney, markets: vMarkets, learn: vLearn, exp: vExp }[view] || vHome;
    $('#main').innerHTML = v();
    $('#ttl').textContent = { home: 'Kosh', money: 'Money', markets: 'Markets', learn: 'Learn', exp: 'Experiment' }[view];
    status();
    if (!P().setupDone && !$('#sheet').classList.contains('open')) openSetup();
  } catch (e) { logError('render: ' + e.message); $('#main').innerHTML = `<div class="card"><p>Something went wrong showing this page.</p><p class="mute small">${esc(e.message)}</p></div>`; }
}
function go(v) { view = v; history.replaceState(null, '', '#' + v); window.scrollTo(0, 0); render(); }

/* ---------- Home ---------- */
function paceCard() {
  if (learning()) {
    const ls = learnStats(), wi = weekInfo();
    return `<div class="card pace learn"><div class="row sb"><h2>This week</h2>${glossBtn('pace')}</div>
      <div class="big num">${inr(wi.spent)}<span class="unit"> spent</span></div>
      <p class="mute">Learning your spending: day ${Math.min(14, ls.days)} of 14. Just log everything; your weekly number comes after two weeks.</p>
      <div class="bar"><i style="width:${Math.min(100, ls.days / 14 * 100)}%"></i></div></div>`;
  }
  if (!P().weekBudget) {
    const ls = learnStats();
    return `<div class="card pace ready"><h2>Your weekly number is ready</h2>
      <p>You spent about <b>${inr(Math.round(ls.week))}</b> a week over ${ls.days} days. A budget a little below what you really spend works best, even if you sometimes miss it.</p>
      <div class="big num">${inr(ls.suggest)}<span class="unit"> a week</span></div>
      <div class="row"><button class="btn" data-act="setweek" data-v="${ls.suggest}">Use ${inr(ls.suggest)}</button><button class="btn ghost" data-act="weekedit">Choose another</button></div></div>`;
  }
  const w = weekInfo(), lab = { on: 'On track', ahead: 'Ahead of pace', over: 'Over budget' }[w.st];
  return `<div class="card pace ${w.st}" data-act="paceinfo" role="button" tabindex="0"><div class="row sb"><h2>This week</h2><span class="tag ${w.st}">${lab}</span></div>
    <div class="big num">${inr(w.spent)}<span class="unit"> of ${inr(w.eff)}</span></div>
    <div class="bar pacebar"><i style="width:${Math.min(100, w.spent / Math.max(1, w.eff) * 100)}%"></i><b style="left:${Math.min(100, w.expected / Math.max(1, w.eff) * 100)}%"></b></div>
    <p class="mute small">${w.st === 'over' ? 'Over by ' + inr(-w.left) + '. Next week starts a little lower.' : 'Tap for what is left. The line shows where an even week would be today.'} ${w.carry ? '· ' + (w.carry > 0 ? '+' : '') + inr(w.carry) + ' rolled over ' + glossBtn('rollover') : ''}</p></div>`;
}
function marketStrip() {
  const m = S.feeds.market; if (!m) return `<div class="card strip mute small">Market prices appear after the first update (needs sync).</div>`;
  const row = (s, n) => { const q = m.indices && m.indices[s]; return q ? `<div class="mi"><span>${n}</span><b class="num">${q.p.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</b><i class="${sgn(q.cp)}">${pct(q.cp)}</i></div>` : ''; };
  return `<a class="card strip" href="#markets" data-act="go" data-v="markets">${row('NIFTY', 'Nifty 50')}${row('SENSEX', 'Sensex')}<small class="mute">${liveFeed(m) ? 'Live · ' : ''}as of ${hhmm(m.at)}</small></a>`;
}
function vHome() {
  const g = P().goal, gs = goalSaved(), ln = nextLesson(), sc = score('paper'), brief = S.brief && daysBetween(S.brief.date || todayKey(), todayKey()) <= 7 ? S.brief : null;
  const st = streak(), dates = upcoming().slice(0, 1)[0];
  let h = '';
  if (paydayDue()) h += `<div class="card cta"><h2>Payday</h2><p>Split your ${inr(P().monthly)} into jars before you spend any of it.</p><button class="btn" data-act="split">Split it now</button></div>`;
  h += paceCard();
  h += `<button class="logbtn" data-act="log"><span>＋</span> Log spending</button>`;
  h += `<p class="mute small center">${st ? '🔥 ' + st + '-day logging streak' : 'Log today to start a streak'} ${loggedOn(todayKey()) ? '' : '· <button class="lnk" data-act="none">Nothing spent today</button>'}</p>`;
  if (brief) h += `<div class="card brief"><h2>${esc(brief.title || 'Sunday brief')}</h2>${(brief.lines || []).map(l => `<p>${esc(l)}</p>`).join('')}<p class="mute small">From Claude · ${esc(fmtDM(brief.date || todayKey()))}</p></div>`;
  h += marketStrip();
  h += `<div class="grid2">
    <div class="card mini" data-act="go" data-v="money"><h3>Goal${g.name ? ': ' + esc(g.name) : ''}</h3>${g.target ? `<div class="num med">${inr(gs)} <span class="mute">/ ${inr(g.target)}</span></div><div class="bar"><i style="width:${Math.min(100, gs / g.target * 100)}%"></i></div>` : `<p class="mute small">${inr(gs)} saved. <button class="lnk" data-act="goal">Set a goal</button></p>`}</div>
    <div class="card mini" data-act="go" data-v="exp"><h3>Experiment</h3>${sc.n ? `<div class="num med ${sgn(sc.pnl)}">${inr(sc.pnl)}</div><p class="mute small">paper · Nifty same money: ${inr(sc.idx)}</p>` : `<p class="mute small">${typeUnlocked('fund') ? 'Make your first paper trade.' : 'Unlocks with lesson 3.'}</p>`}</div></div>`;
  if (ln) h += `<div class="card learnc" data-act="lesson" data-id="${ln.id}" role="button" tabindex="0"><span class="tag">Lesson ${ln.n} · ${ln.min} min</span><h2>${esc(ln.t)}</h2><p class="mute small">${esc(ln.unlockText)}</p></div>`;
  if (dates) h += `<div class="card mini"><h3>Coming up</h3><p><b>${fmtLong(dates.date)}</b> · ${esc(dates.t)}</p></div>`;
  return h;
}
function upcoming() {
  const t = todayKey(), out = C.CALENDAR.filter(x => x.date >= t).map(x => Object.assign({}, x));
  out.push({ date: nextPayday(), t: 'Payday: split your money into jars' });
  let s = t; while (parse(s).getDay() !== 0) s = add(s, 1); out.push({ date: s, t: 'Sunday balance check and brief' });
  return out.sort((a, b) => a.date < b.date ? -1 : 1);
}

/* ---------- Money ---------- */
function vMoney() {
  const m = moneyMonth, jars = jarsFor(m), sp = splitFor(m), items = txMonth(m).slice().sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : (b.at || '') < (a.at || '') ? -1 : 1);
  const spendTot = spentBetween(m + '-01', m + '-31'), byCat = {};
  for (const t of items) if (t.type === 'spend') byCat[t.cat] = (byCat[t.cat] || 0) + t.amt;
  const maxC = Math.max(1, ...Object.values(byCat));
  const ms = [...new Set([monthOf(todayKey()), ...Object.keys(S.tx)])].sort().reverse();
  let h = `<div class="row sb mb"><select id="mm" aria-label="Month">${ms.map(x => `<option value="${x}" ${x === m ? 'selected' : ''}>${MN[+x.slice(5) - 1]} ${x.slice(0, 4)}</option>`).join('')}</select>
    <button class="btn sm" data-act="log">＋ Log</button></div>`;
  if (m === monthOf(todayKey()) && paydayDue()) h += `<div class="card cta"><h2>Payday</h2><p>Split your ${inr(P().monthly)} into jars.</p><button class="btn" data-act="split">Split it now</button></div>`;
  h += `<div class="card"><div class="row sb"><h2>Jars ${glossBtn('jar')}</h2>${sp ? `<button class="lnk" data-act="split">Edit split</button>` : ''}</div>
    <p class="mute small">${sp ? 'Split on ' + fmtDM(sp.day || m + '-01') + ' from ' + inr(sp.amt) : 'Plan (split on payday to lock it in)'}</p>
    <div class="jars">
     ${jarRow('Spending', jars.spend, spendTot, 'spend')}
     ${jarRow('Fixed costs', jars.fixed, (jars.fixed || 0) - fixedLeft(m), 'fixed')}
     <div class="jar"><span>Goal ${P().goal.name ? '· ' + esc(P().goal.name) : ''}</span><b class="num">${inr(goalSaved())}</b><small>saved in total${P().goal.target ? ' of ' + inr(P().goal.target) : ''} · <button class="lnk" data-act="goal">${P().goal.target ? 'edit' : 'set goal'}</button></small></div>
     <div class="jar"><span>Buffer ${glossBtn('buffer')}</span><b class="num">${inr(bufferLeft())}</b><small>left for surprises</small></div>
     <div class="jar"><span>Experiment</span><b class="num">${inr(expPot())}</b><small>put aside in total</small></div>
    </div></div>`;
  h += `<div class="card"><h2>Where it went</h2>${Object.keys(byCat).length ? Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div class="catrow"><span>${CAT[c] ? CAT[c].e + ' ' + esc(CAT[c].n) : esc(c)}</span><b class="num">${inr(v)}</b><div class="bar thin"><i style="width:${v / maxC * 100}%"></i></div></div>`).join('') : '<p class="mute small">Nothing logged this month yet.</p>'}</div>`;
  h += `<div class="card"><h2>Log</h2>${items.length ? items.map(t => txRow(t)).join('') : '<p class="mute small">No entries.</p>'}</div>`;
  const rp = repeats();
  h += `<div class="card"><h2>Repeats and subscriptions</h2>${rp.length ? rp.map(r => `<div class="li"><span>${CAT[r.cat].e} ${esc(r.name)}</span><span class="num">${inr(Math.round(r.avg))}<small class="mute"> × ${r.n}</small></span></div>`).join('') + '<p class="mute small">Check: do you still use each of these?</p>' : '<p class="mute small">Payments that repeat every month will show up here. Use the same note each time (like "Jio recharge") so Kosh can spot them.</p>'}</div>`;
  const ow = (S.owe.items || []).filter(o => !o.settled), owesMe = ow.filter(o => o.dir === 'me').reduce((s, o) => s + o.amt, 0), iOwe = ow.filter(o => o.dir === 'i').reduce((s, o) => s + o.amt, 0);
  h += `<div class="card"><div class="row sb"><h2>Owe list</h2><button class="btn sm ghost" data-act="owe">＋ Add</button></div>
    <p class="small"><span class="up">Owed to you ${inr(owesMe)}</span> · <span class="dn">You owe ${inr(iOwe)}</span></p>
    ${ow.map(o => `<div class="li"><span>${o.dir === 'me' ? esc(o.who) + ' owes you' : 'You owe ' + esc(o.who)}${o.note ? ' <small class="mute">· ' + esc(o.note) + '</small>' : ''}</span><span><b class="num">${inr(o.amt)}</b> <button class="btn sm ghost" data-act="settle" data-id="${o.id}">Settled</button></span></div>`).join('')}</div>`;
  const gp = checkGap(), lastC = (S.checks.items || []).slice(-1)[0];
  h += `<div class="card"><div class="row sb"><h2>Balance check ${glossBtn('gap')}</h2><button class="btn sm ${parse(todayKey()).getDay() === 0 ? '' : 'ghost'}" data-act="check">Check now</button></div>
    ${gp ? `<p>From ${fmtDM(gp.from)} to ${fmtDM(gp.to)}: expected ${inr(gp.expected)}, real ${inr(gp.actual)}.</p><p class="${gp.gap > 50 ? 'dn' : 'up'}"><b>${gp.gap > 50 ? inr(gp.gap) + ' went unlogged.' : gp.gap < -50 ? inr(-gp.gap) + ' more than expected: maybe money came in that you did not log.' : 'Everything adds up. Nice logging.'}</b></p>` : `<p class="mute small">${lastC ? 'First check saved on ' + fmtDM(lastC.day) + '. The next one shows anything you forgot to log.' : 'Every Sunday, type in your bank and cash balance. Kosh compares it with your log.'}</p>`}</div>`;
  return h;
}
function jarRow(n, plan, used, id) { const left = (plan || 0) - used; return `<div class="jar"><span>${n}</span><b class="num ${left < 0 ? 'dn' : ''}">${inr(left)}</b><small>left of ${inr(plan || 0)}</small><div class="bar thin"><i style="width:${Math.min(100, used / Math.max(1, plan || 1) * 100)}%"></i></div></div>`; }
function txRow(t) {
  if (t.type === 'none') return `<div class="li tx" data-act="tx" data-id="${t.id}" data-m="${monthOf(t.day)}"><span class="mute">${fmtDM(t.day)} · nothing spent</span><span></span></div>`;
  const c = CAT[t.cat] || { e: '💰', n: t.type === 'in' ? 'Money in' : t.cat };
  return `<div class="li tx" data-act="tx" data-id="${t.id}" data-m="${monthOf(t.day)}"><span>${c.e} ${esc(t.note || c.n)} <small class="mute">· ${fmtDM(t.day)}${t.how === 'cash' ? ' · cash' : ''}${txJar(t) !== 'spend' && t.type === 'spend' ? ' · from ' + txJar(t) : ''}</small></span><b class="num ${t.type === 'in' ? 'up' : ''}">${t.type === 'in' ? '+' : ''}${inr(t.amt)}</b></div>`;
}

/* ---------- Markets ---------- */
function qRow(sym, name, q, extra = '') {
  return `<div class="li q"><span><b>${esc(name)}</b>${extra}</span>${q ? `<span class="qv"><b class="num">${q.p.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</b><i class="${sgn(q.cp)}">${pct(q.cp)}</i></span>` : '<span class="mute small">waiting for update</span>'}</div>`;
}
function spark(arr, cls) { if (!arr || arr.length < 3) return ''; const mn = Math.min(...arr), mx = Math.max(...arr), w = 120, h = 32; const pts = arr.map((v, i) => (i / (arr.length - 1) * w).toFixed(1) + ',' + (h - (v - mn) / ((mx - mn) || 1) * h).toFixed(1)).join(' ');
  return `<svg class="spark ${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}"/></svg>`; }
function vMarkets() {
  const m = S.feeds.market, n = S.feeds.news;
  let h = `<div class="card"><div class="row sb"><h2>India today</h2><small class="mute">${m ? (liveFeed(m) ? 'Market open · ' : 'Market closed · ') + 'as of ' + hhmm(m.at) + ' ' + fmtDM(key(new Date(m.at))) : 'no data yet'}</small></div>`;
  const IX = [['NIFTY', 'Nifty 50', 'nifty'], ['SENSEX', 'Sensex', 'sensex'], ['BANKNIFTY', 'Nifty Bank', 'banknifty'], ['INDIAVIX', 'India VIX', 'vix']];
  for (const [s, nm, gk] of IX) { const q = m && m.indices && m.indices[s]; h += `<div class="ix">${qRow(s, nm, q, ' ' + glossBtn(gk))}${q ? spark(q.spark, sgn(q.cp)) : ''}</div>`; }
  h += `<p class="mute small">Prices: ${esc(m && m.source || 'Yahoo / Google Finance')}, can lag a few minutes. For information, not for trading.</p></div>`;
  if (typeUnlocked('stock') || lessonDone('l2')) {
    h += `<div class="card"><div class="row sb"><h2>Watchlist</h2><button class="btn sm ghost" data-act="watchadd">＋ Add</button></div>
      ${P().watch.length ? P().watch.map(s => { const q = quote(s), al = P().alerts.filter(a => a.sym === s && a.on); return `<div class="wrow">${qRow(s, s, q, al.length ? ' <small class="mute">🔔 ' + al.map(a => (a.above ? '≥' + a.above : '') + (a.below ? ' ≤' + a.below : '')).join(' ') + '</small>' : '')}<div class="row"><button class="lnk" data-act="alert" data-sym="${esc(s)}">Alert</button><button class="lnk" data-act="unwatch" data-sym="${esc(s)}">Remove</button></div></div>`; }).join('') : '<p class="mute small">Add NSE symbols like RELIANCE, TCS or INFY. Prices update every 15 minutes while the market is open.</p>'}</div>`;
  } else h += `<div class="card locked"><h2>Watchlist 🔒</h2><p class="mute small">Finish lesson 2 to track any company.</p><button class="btn sm ghost" data-act="lesson" data-id="l2">Open lesson 2</button></div>`;
  if (lessonDone('l3')) {
    const f = S.feeds.funds;
    h += `<div class="card"><div class="row sb"><h2>Funds ${glossBtn('nav', 'NAV?')}</h2><button class="btn sm ghost" data-act="fundadd">＋ Add</button></div>
      ${P().funds.length ? P().funds.map(c => { const v = navOf(c); return `<div class="li q"><span><b>${esc(fundName(c))}</b></span><span class="qv">${v ? `<b class="num">₹${v.nav}</b><small class="mute">${esc(v.d)}</small>` : '<span class="mute small">waiting</span>'}<button class="lnk" data-act="unfund" data-c="${esc(c)}">✕</button></span></div>`; }).join('') : `<p class="mute small">${f ? 'Add an index fund to follow its NAV.' : 'Fund prices arrive with the nightly update.'}</p>`}</div>`;
  }
  const items = (n && n.items) || [], shown = newsTab === 'you' ? items.filter(x => x.imp) : items;
  h += `<div class="card"><div class="row sb"><h2>News</h2><div class="seg"><button class="${newsTab === 'you' ? 'on' : ''}" data-act="news" data-v="you">For you</button><button class="${newsTab === 'all' ? 'on' : ''}" data-act="news" data-v="all">All</button></div></div>
    ${shown.length ? shown.slice(0, 30).map(x => `<a class="news" href="${esc(x.link)}" target="_blank" rel="noopener"><span class="src ${esc(x.src.toLowerCase())}">${esc(x.src)}</span><span>${esc(x.title)}</span><small class="mute">${x.date ? esc(fmtDM(x.date)) : ''}</small></a>`).join('') : `<p class="mute small">${n ? (newsTab === 'you' ? 'Nothing important for you right now. "All" shows everything.' : 'No news yet.') : 'News arrives with the next update (needs sync).'}</p>`}
    <p class="mute small">For you = RBI and SEBI items about rates, payments, investors and trading rules.</p></div>`;
  h += `<div class="card"><h2>Calendar</h2>${upcoming().slice(0, 6).map(d => `<div class="li"><span>${esc(d.t)} ${d.g ? glossBtn(d.g) : ''}</span><b class="small">${fmtLong(d.date)}</b></div>`).join('')}</div>`;
  return h;
}

/* ---------- Learn ---------- */
function vLearn() {
  const done = C.LESSONS.filter(l => lessonDone(l.id)).length;
  let h = `<div class="card"><h2>Finance from zero</h2><p class="mute small">5 to 9 minutes each, simple words, 3 questions at the end. Pass 2 of 3 to finish a lesson. Each one unlocks part of Kosh.</p>
    <div class="bar"><i style="width:${done / C.LESSONS.length * 100}%"></i></div><p class="small">${done} of ${C.LESSONS.length} done</p></div>`;
  const nx = nextLesson();
  for (const l of C.LESSONS) { const d = S.learn.done && S.learn.done[l.id];
    h += `<div class="card lesson ${d ? 'done' : nx && nx.id === l.id ? 'next' : ''}" data-act="lesson" data-id="${l.id}" role="button" tabindex="0"><div class="row sb"><span class="tag">${d ? '✓ Done ' + d.score + '/3' : 'Lesson ' + l.n} · ${l.min} min</span>${nx && nx.id === l.id ? '<span class="tag on">Next</span>' : ''}</div><h3>${esc(l.t)}</h3><p class="mute small">${esc(l.unlockText)}</p></div>`; }
  h += `<div class="card"><h2>Word list</h2><p class="mute small">Every money word in Kosh, in one line each.</p><div class="words">${Object.entries(C.GLOSSARY).sort((a, b) => a[1][0].localeCompare(b[1][0])).map(([k, v]) => `<button class="chip" data-act="gloss" data-k="${k}">${esc(v[0])}</button>`).join('')}</div></div>`;
  h += `<div class="card"><h2>One book, when you want more</h2><p><b>A Random Walk Down Wall Street</b> by Burton Malkiel: how markets, trading and index investing actually work, with the evidence for each.</p></div>`;
  return h;
}

/* ---------- Experiment ---------- */
function vExp() {
  const anyType = Object.keys(C.TYPES).some(typeUnlocked);
  let h = `<div class="row sb mb"><div class="seg wide grow"><button class="${book === 'paper' ? 'on' : ''}" data-act="book" data-v="paper">Practice (paper)</button><button class="${book === 'real' ? 'on' : ''}" data-act="book" data-v="real">Real</button></div>${glossBtn('paper')}</div>`;
  if (!anyType) return h + `<div class="card"><h2>Learn first, then practise</h2><p>Experiments unlock as you finish lessons. Lesson 3 unlocks funds, lesson 4 shares, lesson 5 intraday and lesson 6 Nifty options.</p><button class="btn" data-act="lesson" data-id="${(nextLesson() || C.LESSONS[0]).id}">Next lesson</button></div>` + rulebookCard();
  const items = (S[book].items || []).slice().sort((a, b) => (b.at || '') < (a.at || '') ? -1 : 1), open = items.filter(t => t.status === 'open'), closed = items.filter(t => t.status === 'closed');
  const sc = score(book), cash = cashOf(book);
  if (book === 'real') {
    h += `<div class="card"><h2>Real trades</h2><p class="mute small">Log trades you placed in your broker app. Kosh never connects to your broker. Your Experiment jar so far: <b>${inr(expPot())}</b>, cash left in it: <b>${inr(cash)}</b>.</p>
      ${P().learnFirst ? `<p class="small">Learn-first is on ${glossBtn('learnfirst')}: real trades of a type unlock after its lesson and enough practice trades.</p>` : ''}
      ${Object.keys(C.TYPES).map(tp => { const need = C.REAL_NEEDS[tp], have = paperCount(tp); return `<div class="li"><span>${esc(C.TYPES[tp].n)}</span><span class="small">${realUnlocked(tp) ? '<b class="up">Unlocked</b>' : !typeUnlocked(tp) ? '🔒 lesson ' + LES[C.TYPES[tp].lesson].n : '🔒 ' + have + '/' + need + ' practice trades'}</span></div>`; }).join('')}</div>`;
  } else {
    h += `<div class="card"><div class="row sb"><h2>Practice money</h2><span class="num med">${inr(cash)}</span></div><p class="mute small">Started with ${inr(P().paperCash)} of fake money. Prices are real.</p></div>`;
  }
  h += `<div class="card score"><h2>Scoreboard</h2>${sc.n ? `<div class="grid2"><div><small class="mute">Your result ${glossBtn('pnl')}</small><div class="num med ${sgn(sc.pnl)}">${inr(sc.pnl)}</div><small class="mute">after charges</small></div><div><small class="mute">Same money in the Nifty</small><div class="num med ${sgn(sc.idx)}">${inr(sc.idx)}</div><small class="mute">${sc.pnl >= sc.idx ? 'You are ahead of the Nifty' : 'The Nifty is ahead of you'}</small></div></div>
    <p class="small">${sc.closed} closed · ${sc.wins} wins, ${sc.losses} losses ${glossBtn('winrate')}${sc.wins ? ' · avg win ' + inr(sc.avgW) : ''}${sc.losses ? ' · avg loss ' + inr(sc.avgL) : ''}${sc.unknown ? ' · ' + sc.unknown + ' without a price yet' : ''}</p>` : '<p class="mute small">No trades yet. Your results will be compared with simply buying the Nifty at the same times.</p>'}</div>`;
  h += `<div class="card"><h2>New ${book === 'paper' ? 'practice' : 'real'} trade</h2><div class="types">${Object.keys(C.TYPES).map(tp => { const ok = book === 'paper' ? typeUnlocked(tp) : realUnlocked(tp); return `<button class="btn ${ok ? '' : 'ghost'}" data-act="${ok ? 'trade' : 'lockedtype'}" data-t="${tp}" ${ok ? '' : 'aria-disabled="true"'}>${ok ? '' : '🔒 '}${esc(C.TYPES[tp].n)}</button>`; }).join('')}</div></div>`;
  h += `<div class="card"><h2>Open (${open.length})</h2>${open.length ? open.map(t => tradeRow(t)).join('') : '<p class="mute small">Nothing open.</p>'}</div>`;
  if (closed.length) h += `<div class="card"><h2>Closed (${closed.length})</h2>${closed.slice(0, 40).map(t => tradeRow(t)).join('')}</div>`;
  h += rulebookCard();
  return h;
}
function tradeName(t) { return t.type === 'fund' ? fundName(t.code) : t.type === 'option' ? 'NIFTY ' + t.strike + ' ' + t.opt + (t.expiry ? ' · ' + fmtDM(t.expiry) : '') : t.sym; }
function tradeRow(t) {
  const p = tradePnl(t), lp = t.status === 'closed' ? t.exit : livePrice(t);
  const hit = t.status === 'open' && lp != null ? (t.stop && lp <= t.stop ? 'Stop hit' : t.target && lp >= t.target ? 'Target hit' : '') : '';
  return `<div class="trade" data-act="tradeopen" data-id="${t.id}" role="button" tabindex="0"><div class="row sb"><b>${esc(tradeName(t))}</b><b class="num ${sgn(p)}">${p == null ? '—' : inr(p)}</b></div>
    <small class="mute">${esc(C.TYPES[t.type].n)} · ${t.type === 'fund' ? r2(t.qty) + ' units' : t.type === 'option' ? (t.lots || 1) + ' lot' : t.qty + ' sh'} @ ${inr(t.entry)}${lp != null ? ' → ' + inr(lp) : ''} · ${fmtDM(t.day)}${t.status === 'closed' ? ' to ' + fmtDM(t.exitDay) : ''}${hit ? ' · <b class="dn">' + hit + '</b>' : ''}</small></div>`;
}
function rulebookCard() { const r = P().rules;
  return `<div class="card"><div class="row sb"><h2>Your rulebook ${glossBtn('rulebook')}</h2><button class="btn sm ghost" data-act="rules">Edit</button></div>
    <ul class="rules"><li>Most I'll lose on one trade: <b>${inr(r.maxLoss)}</b></li><li>Most intraday trades a day: <b>${r.maxTrades}</b></li><li>${r.alwaysStop ? 'Every trade has a stop loss' : 'Stop loss optional'}</li><li>${r.noTips ? 'No trades from tips or Telegram calls' : 'Tips allowed'}</li>${r.notes ? `<li>${esc(r.notes)}</li>` : ''}</ul>
    <p class="mute small">Want a second opinion? Open a trade and tap "Copy for Claude", then paste it in chat. You get the numbers and the case against, not a buy or sell call.</p></div>`;
}

/* ---------- sheets (bottom panels) ---------- */
function sheet(html, cls = '') { const s = $('#sheet'); s.className = 'open ' + cls; $('#sheetbody').innerHTML = html; $('#sheetbody').scrollTop = 0; document.body.classList.add('noscroll'); const f = $('#sheetbody [autofocus]'); if (f) setTimeout(() => f.focus(), 50); }
function closeSheet() { $('#sheet').className = ''; $('#sheetbody').innerHTML = ''; document.body.classList.remove('noscroll'); render(); }
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2600); }

let logState = null;
function openLog(edit) {
  logState = edit ? Object.assign({}, edit) : { id: null, type: 'spend', amt: '', cat: '', note: '', how: 'gpay', day: todayKey(), jar: '' };
  drawLog();
}
function drawLog() {
  const t = logState, edit = !!t.id;
  const cats = C.CATS.map(c => `<button class="cat ${t.cat === c.id ? 'on' : ''}" data-act="lcat" data-c="${c.id}"><span>${c.e}</span>${esc(c.n)}</button>`).join('');
  sheet(`<h2>${edit ? 'Edit entry' : 'Log'}</h2>
    <div class="seg wide"><button class="${t.type === 'spend' ? 'on' : ''}" data-act="ltype" data-v="spend">Spent</button><button class="${t.type === 'in' ? 'on' : ''}" data-act="ltype" data-v="in">Got money</button></div>
    <label class="amt"><span>₹</span><input id="l-amt" inputmode="decimal" placeholder="0" value="${t.amt === '' ? '' : t.amt}" autofocus></label>
    <div class="cats" ${t.type === 'in' ? 'hidden' : ''}>${cats}</div>
    <label>Note (optional)<input id="l-note" value="${esc(t.note)}" placeholder="${t.type === 'in' ? 'From whom, or why' : 'e.g. Maggi, auto to station, Jio recharge'}" maxlength="60"></label>
    <div class="row wrap gap">
      <div class="seg" ${t.type === 'in' ? 'hidden' : ''}><button class="${t.how === 'gpay' ? 'on' : ''}" data-act="lhow" data-v="gpay">GPay</button><button class="${t.how === 'cash' ? 'on' : ''}" data-act="lhow" data-v="cash">Cash</button></div>
      <input id="l-day" type="date" value="${t.day}" max="${todayKey()}" style="width:auto">
    </div>
    <div class="seg small" ${t.type === 'in' ? 'hidden' : ''} aria-label="From which jar"><button class="${!t.jar || t.jar === 'spend' || t.jar === 'fixed' ? 'on' : ''}" data-act="ljar" data-v="">From spending</button><button class="${t.jar === 'buffer' ? 'on' : ''}" data-act="ljar" data-v="buffer">From buffer</button><button class="${t.jar === 'goal' ? 'on' : ''}" data-act="ljar" data-v="goal">From goal</button></div>
    <p id="l-msg" class="msg" role="status"></p>
    <div class="row"><button class="btn" data-act="lsave">Save</button>${edit ? '<button class="btn ghost danger" data-act="ldel">Delete</button>' : '<button class="btn ghost" data-act="close">Cancel</button>'}</div>`);
}
function readLog() { logState.amt = $('#l-amt').value; logState.note = $('#l-note').value; logState.day = $('#l-day').value || todayKey(); }
function saveLog() {
  readLog(); const t = logState, a = num(t.amt), msg = $('#l-msg');
  if (!(a > 0)) { msg.textContent = 'Type the amount first.'; return; }
  if (t.type === 'spend' && !t.cat) { msg.textContent = 'Pick a category.'; return; }
  if (a > 100000) { msg.textContent = 'That looks too big. Check the amount.'; return; }
  if (t.day > todayKey()) t.day = todayKey();
  const rec = { id: t.id || uid(), type: t.type, amt: r2(a), cat: t.type === 'in' ? 'income' : t.cat, note: t.note.trim().slice(0, 60), how: t.how, day: t.day, at: t.at || new Date().toISOString() };
  if (t.type === 'spend' && t.jar && t.cat !== 'fixed') rec.jar = t.jar;
  if (t.id && t.m && t.m !== monthOf(t.day)) { S.tx[t.m].items = txMonth(t.m).filter(x => x.id !== t.id); saveTx(t.m); }
  const m = monthOf(rec.day); S.tx[m] = S.tx[m] || { items: [] };
  S.tx[m].items = txMonth(m).filter(x => x.id !== rec.id && !(x.type === 'none' && x.day === rec.day)); S.tx[m].items.push(rec); saveTx(m);
  closeSheet(); toast(t.id ? 'Updated' : 'Logged ' + inr(rec.amt));
  if (P().weekBudget && rec.type === 'spend' && txJar(rec) === 'spend') { const w = weekInfo(); if (w.st === 'over') toast('Logged. This week is now over budget by ' + inr(-w.left)); else if (w.st === 'ahead') toast('Logged. ' + inr(w.left) + ' left this week'); }
}

function openSplit() {
  const m = monthOf(todayKey()), sp = splitFor(m), base = sp ? sp.split : (S.paydays.items || []).slice(-1)[0] ? S.paydays.items.slice(-1)[0].split : P().jars, amt = sp ? sp.amt : P().monthly;
  sheet(`<h2>Split your money</h2><p class="mute small">Give every rupee a job before you spend any. The Experiment jar is money you are fine losing while you learn; it can be ₹0.</p>
    <label>Money that came in<input id="s-amt" inputmode="decimal" value="${amt}"></label>
    ${C.JARS.map(j => `<label class="jarin"><span><b>${esc(j.n)}</b><small class="mute">${esc(j.d)}</small></span><input data-jar="${j.id}" inputmode="decimal" value="${base[j.id] || 0}"></label>`).join('')}
    <p id="s-left" class="msg"></p>
    <div class="row"><button class="btn" data-act="ssave">Save split</button><button class="btn ghost" data-act="close">Cancel</button></div>`);
  splitLeft();
}
function splitLeft() { const a = num($('#s-amt').value) || 0; let s = 0; document.querySelectorAll('[data-jar]').forEach(i => s += num(i.value) || 0); const l = a - s, el = $('#s-left');
  el.textContent = Math.abs(l) < 0.5 ? 'Every rupee has a job.' : l > 0 ? inr(l) + ' still without a job.' : inr(-l) + ' more than came in.'; el.className = 'msg ' + (Math.abs(l) < 0.5 ? 'up' : 'dn'); return l; }
function saveSplit() {
  if (Math.abs(splitLeft()) >= 0.5) return;
  const m = monthOf(todayKey()), a = num($('#s-amt').value), split = {};
  document.querySelectorAll('[data-jar]').forEach(i => split[i.dataset.jar] = r2(num(i.value) || 0));
  const items = (S.paydays.items || []).filter(x => x.month !== m), old = splitFor(m);
  items.push({ month: m, amt: a, split, day: old ? old.day : todayKey(), at: new Date().toISOString() });
  S.paydays = { items }; put('meta/paydays.json', S.paydays);
  P().jars = split; P().monthly = a; saveProfile();
  if (!old) { S.tx[m] = S.tx[m] || { items: [] }; S.tx[m].items.push({ id: uid(), type: 'in', amt: a, cat: 'income', note: 'Monthly money', how: 'gpay', day: todayKey(), at: new Date().toISOString() }); saveTx(m); }
  closeSheet(); toast('Split saved');
}
function openGoal() { const g = P().goal;
  sheet(`<h2>Your goal</h2><p class="mute small">One goal at a time works best: people save more for one clear thing than for several.</p>
    <label>What for?<input id="g-name" value="${esc(g.name)}" placeholder="e.g. drone parts, new earphones" maxlength="40"></label>
    <label>Target (₹)<input id="g-t" inputmode="decimal" value="${g.target || ''}"></label>
    <label>Already saved before Kosh (₹)<input id="g-x" inputmode="decimal" value="${g.extra || 0}"></label>
    <div class="row"><button class="btn" data-act="gsave">Save</button><button class="btn ghost" data-act="close">Cancel</button></div>`); }
function openOwe() { sheet(`<h2>Owe list</h2><div class="seg wide"><button class="on" data-act="odir" data-v="me">They owe me</button><button data-act="odir" data-v="i">I owe them</button></div>
  <label>Who<input id="o-who" maxlength="30" autofocus></label><label>Amount (₹)<input id="o-amt" inputmode="decimal"></label><label>For what (optional)<input id="o-note" maxlength="40"></label>
  <p id="o-msg" class="msg"></p><div class="row"><button class="btn" data-act="osave">Save</button><button class="btn ghost" data-act="close">Cancel</button></div>`); }
function openCheck() { const last = (S.checks.items || []).slice(-1)[0];
  sheet(`<h2>Balance check</h2><p class="mute small">Open your bank or GPay balance and count your cash. Type them here; Kosh compares with what you logged. Nothing is read from your bank.</p>
    <label>Bank / GPay balance (₹)<input id="c-bank" inputmode="decimal" autofocus value="${last ? '' : ''}"></label><label>Cash in hand (₹)<input id="c-cash" inputmode="decimal" value="0"></label>
    <p id="c-msg" class="msg"></p><div class="row"><button class="btn" data-act="csave">Save</button><button class="btn ghost" data-act="close">Cancel</button></div>`); }
function openWeekEdit() { const ls = learnStats();
  sheet(`<h2>Weekly spending number</h2><p class="mute small">You have spent about ${inr(Math.round(ls.week))} a week. Pick a number slightly below that.</p>
    <label>Weekly budget (₹)<input id="w-v" inputmode="decimal" value="${P().weekBudget || ls.suggest}"></label><div class="row"><button class="btn" data-act="wsave">Save</button><button class="btn ghost" data-act="close">Cancel</button></div>`); }
function openGloss(k) { const g = C.GLOSSARY[k]; if (!g) return; const s = $('#pop'); s.innerHTML = `<b>${esc(g[0])}</b><p>${esc(g[1])}</p><button class="btn sm ghost" data-act="popclose">Got it</button>`; s.hidden = false; }

/* lessons */
let lq = null;
function openLesson(id) {
  const l = LES[id]; if (!l) return; lq = { id, i: -1, right: 0, picked: null };
  const body = l.body.map(([k, t]) => k === 'h' ? `<h3>${esc(t)}</h3>` : k === 'tip' ? `<p class="tip">💡 ${richText(t)}</p>` : k === 'ex' ? `<p class="ex">✏️ ${richText(t)}</p>` : `<p>${richText(t)}</p>`).join('');
  sheet(`<span class="tag">Lesson ${l.n} · ${l.min} min</span><h2>${esc(l.t)}</h2><div class="lbody">${body}</div>
    <div class="recap"><h3>Remember</h3><ul>${l.recap.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>
    <div id="quiz"><button class="btn wide" data-act="qstart">Answer 3 questions</button></div>`, 'tall');
}
function quizStep() {
  const l = LES[lq.id], z = $('#quiz');
  if (lq.i >= l.quiz.length) {
    const pass = lq.right >= 2, prev = S.learn.done && S.learn.done[l.id];
    if (pass && (!prev || prev.score < lq.right)) { S.learn.done = S.learn.done || {}; S.learn.done[l.id] = { at: new Date().toISOString(), score: lq.right }; put('meta/learn.json', S.learn); }
    z.innerHTML = `<div class="qres ${pass ? 'up' : 'dn'}"><h3>${lq.right} of 3 ${pass ? '· lesson done' : ''}</h3><p>${pass ? esc(l.unlockText) : 'Read the "Remember" box once more and try again. You need 2 of 3.'}</p>
      <div class="row">${pass ? '<button class="btn" data-act="close">Done</button>' : '<button class="btn" data-act="qstart">Try again</button>'}</div></div>`;
    return;
  }
  const q = l.quiz[lq.i];
  z.innerHTML = `<div class="q"><small class="mute">Question ${lq.i + 1} of 3</small><h3>${esc(q.q)}</h3>${q.o.map((o, j) => `<button class="opt" data-act="qpick" data-j="${j}">${esc(o)}</button>`).join('')}<div id="qwhy"></div></div>`;
}
function quizPick(j) {
  const q = LES[lq.id].quiz[lq.i]; if (lq.picked != null) return; lq.picked = j; const ok = j === q.a; if (ok) lq.right++;
  document.querySelectorAll('.opt').forEach((b, k) => { b.disabled = true; if (k === q.a) b.classList.add('right'); else if (k === j) b.classList.add('wrong'); });
  $('#qwhy').innerHTML = `<p class="${ok ? 'up' : 'dn'}"><b>${ok ? 'Right.' : 'Not quite.'}</b> ${esc(q.why)}</p><button class="btn" data-act="qnext">${lq.i < 2 ? 'Next' : 'See result'}</button>`;
}

/* trades */
let tf = null;
function openTrade(type, editId) {
  const isReal = book === 'real';
  tf = { type, book, id: null };
  const r = P().rules, wl = P().watch;
  let f = '';
  if (type === 'stock' || type === 'intraday') {
    f = `<label>NSE symbol<input id="t-sym" list="wl" autocapitalize="characters" placeholder="e.g. RELIANCE" autofocus><datalist id="wl">${wl.map(s => `<option value="${esc(s)}">`).join('')}</datalist></label>
      <div class="grid2"><label>Shares<input id="t-qty" inputmode="numeric" value="1"></label><label>Price (₹)<input id="t-px" inputmode="decimal"></label></div>
      <p id="t-pxnote" class="mute small"></p>
      <div class="grid2"><label>Stop loss ${glossBtn('stop')}<input id="t-stop" inputmode="decimal"></label><label>Target ${glossBtn('target')}<input id="t-tgt" inputmode="decimal"></label></div>`;
  } else if (type === 'fund') {
    const list = ((S.feeds.funds && S.feeds.funds.index) || []);
    f = `<label>Fund<select id="t-fund">${P().funds.map(c => `<option value="${esc(c)}">${esc(fundName(c))}</option>`).join('')}${list.filter(x => !P().funds.includes(String(x.c))).slice(0, 60).map(x => `<option value="${esc(x.c)}">${esc(shortFund(x.n))}</option>`).join('')}</select></label>
      ${list.length || P().funds.length ? '' : '<p class="mute small">Fund prices arrive with the nightly update. Until then, type the NAV yourself.</p>'}
      <div class="grid2"><label>Amount (₹)<input id="t-amt" inputmode="decimal" value="500" autofocus></label><label>NAV (₹) ${glossBtn('nav')}<input id="t-px" inputmode="decimal"></label></div><p id="t-pxnote" class="mute small"></p>`;
  } else {
    const n = nifty();
    f = `<p class="small">Nifty now: <b>${n ? n.toLocaleString('en-IN') : 'unknown'}</b> · 1 lot = ${C.LOT} units ${glossBtn('lot')}</p>
      <div class="seg wide"><button class="on" data-act="topt" data-v="CE">Call (CE)</button><button data-act="topt" data-v="PE">Put (PE)</button></div>
      <p class="small mute">What is a ${glossBtn('call', 'call')} or a ${glossBtn('put', 'put')}?</p>
      <div class="grid2"><label>Strike ${glossBtn('strike')}<input id="t-strike" inputmode="numeric" value="${n ? Math.round(n / 50) * 50 : ''}"></label><label>Expiry ${glossBtn('expiry')}<input id="t-exp" type="date" min="${todayKey()}"></label></div>
      <div class="grid2"><label>Premium (₹) ${glossBtn('premium')}<input id="t-px" inputmode="decimal" autofocus placeholder="from your broker app"></label><label>Lots<input id="t-qty" inputmode="numeric" value="1"></label></div>
      <div class="grid2"><label>Stop (premium)<input id="t-stop" inputmode="decimal"></label><label>Target (premium)<input id="t-tgt" inputmode="decimal"></label></div>`;
  }
  tf.opt = 'CE';
  sheet(`<span class="tag">${isReal ? 'Real' : 'Practice'} · ${esc(C.TYPES[type].n)}</span><h2>New trade</h2>${f}
    <label>Why this trade? (required)<textarea id="t-why" rows="2" maxlength="300" placeholder="Your reason in one or two lines"></textarea></label>
    <div id="pre" class="pre"></div>
    <div class="row"><button class="btn" data-act="tsave">${isReal ? 'Log real trade' : 'Place practice trade'}</button><button class="btn ghost" data-act="close">Cancel</button></div>`, 'tall');
  fillPrice(); preTrade();
}
function fillPrice() {
  if (!tf) return; const n = $('#t-pxnote');
  if (tf.type === 'fund') { const c = $('#t-fund') && $('#t-fund').value, v = c && navOf(c); if (v && $('#t-px')) { $('#t-px').value = v.nav; if (n) n.textContent = 'NAV of ' + v.d; } else if (n) n.textContent = 'No NAV yet: type it yourself.'; return; }
  if (tf.type === 'option') return;
  const s = ($('#t-sym').value || '').trim().toUpperCase(), q = s && quote(s);
  if (q && $('#t-px') && !$('#t-px').dataset.touched) { $('#t-px').value = q.p; n.textContent = 'Price as of ' + hhmm(q.t || mk().at); }
  else if (s && !q) n.textContent = 'No price for ' + s + ' yet. Type the price you see; Kosh adds it to your watchlist.';
}
function readTrade() {
  const g = id => $(id) ? num($(id).value) : NaN, t = { type: tf.type };
  if (tf.type === 'fund') { t.code = $('#t-fund').value; t.entry = g('#t-px'); const amt = g('#t-amt'); t.qty = t.entry > 0 ? r2(amt / t.entry * 1000) / 1000 : NaN; t.amt = amt; }
  else if (tf.type === 'option') { t.opt = tf.opt; t.strike = g('#t-strike'); t.expiry = $('#t-exp').value; t.entry = g('#t-px'); t.lots = Math.max(1, Math.round(g('#t-qty') || 1)); t.qty = t.lots * C.LOT; t.stop = g('#t-stop'); t.target = g('#t-tgt'); }
  else { t.sym = ($('#t-sym').value || '').trim().toUpperCase(); t.qty = Math.round(g('#t-qty')); t.entry = g('#t-px'); t.stop = g('#t-stop'); t.target = g('#t-tgt'); }
  t.why = ($('#t-why').value || '').trim(); return t;
}
function preTrade() {
  if (!tf || !$('#pre')) return; const t = readTrade(), r = P().rules, u = t.type === 'option' ? t.qty : t.qty;
  if (!(t.entry > 0) || !(u > 0)) { $('#pre').innerHTML = '<p class="mute small">Fill in the price and size to see the costs.</p>'; return; }
  const val = t.entry * u, cin = charges(t.type, 'buy', val), stopV = t.stop > 0 ? t.stop * u : null, cout = charges(t.type, 'sell', (stopV || val)), coutT = t.target > 0 ? charges(t.type, 'sell', t.target * u) : null;
  const worst = stopV != null ? r2(val - stopV + cin.total + cout.total) : (t.type === 'option' ? r2(val + cin.total) : null);
  const be = r2(t.entry + (cin.total + charges(t.type, 'sell', val).total) / u);
  const cash = cashOf(tf.book), todayIntra = (S[tf.book].items || []).filter(x => x.type === 'intraday' && x.day === todayKey()).length;
  const tgtP = t.target > 0 ? r2((t.target - t.entry) * u - cin.total - coutT.total) : null;
  const checks = [
    [!!t.why, 'Reason written'],
    [!r.alwaysStop || t.stop > 0 || t.type === 'fund', 'Stop loss set'],
    [worst == null || worst <= r.maxLoss, 'Worst case ≤ ' + inr(r.maxLoss) + ' (your max loss)'],
    [t.type !== 'intraday' || todayIntra < r.maxTrades, 'Under ' + r.maxTrades + ' intraday trades today'],
    [val + cin.total <= cash + 0.01, 'Fits in ' + (tf.book === 'paper' ? 'practice money' : 'Experiment jar') + ' (' + inr(cash) + ')']
  ];
  const chPct = (cin.total + charges(t.type, 'sell', val).total) / val * 100;
  $('#pre').innerHTML = `<h3>Before you trade</h3>
    <div class="li"><span>Cost</span><b class="num">${inr(val)}</b></div>
    <div class="li"><span>Charges in + out ${glossBtn('charges')}</span><b class="num">${inr(cin.total)} + ${inr(charges(t.type, 'sell', val).total)}</b></div>
    <div class="li"><span>Breakeven price ${glossBtn('breakeven')}</span><b class="num">${inr(be)}</b></div>
    ${worst != null ? `<div class="li"><span>Worst case ${t.type === 'option' && !(t.stop > 0) ? '(premium goes to 0)' : '(stop hit)'}</span><b class="num dn">−${inr(worst)}</b></div>` : ''}
    ${tgtP != null ? `<div class="li"><span>If target hit</span><b class="num up">${inr(tgtP)}</b></div>` : ''}
    ${chPct > 2 ? `<p class="warn">Charges eat ${chPct.toFixed(1)}% of this trade${t.type === 'stock' ? ', mostly the fixed DP charge ' + glossBtn('dp') + '. Bigger, fewer sales cost less.' : '.'}</p>` : ''}
    <div class="checks">${checks.map(([ok, s]) => `<span class="${ok ? 'up' : 'dn'}">${ok ? '✓' : '✗'} ${esc(s)}</span>`).join('')}</div>
    <p class="mute small">Charges at ${esc(C.RATES.asOf)} reference broker rates (Zerodha). Your broker may differ slightly.</p>`;
  return { t, val, cin, checks, worst };
}
function saveTrade() {
  const res = preTrade(); if (!res) { toast('Fill in the price and size first'); return; }
  const { t, cin, checks } = res;
  if (!t.why) { toast('Write your reason first'); return; }
  if (t.type === 'stock' || t.type === 'intraday') { if (!/^[A-Z0-9&-]{1,20}$/.test(t.sym)) { toast('Check the NSE symbol'); return; } if (!(t.qty >= 1)) { toast('Shares must be 1 or more'); return; } }
  if (t.type === 'option' && !(t.strike > 0)) { toast('Add the strike price'); return; }
  if (!checks[4][0]) { toast(tf.book === 'paper' ? 'Not enough practice money left' : 'More than your Experiment jar: that would be a top-up'); return; }
  if (!checks[1][0]) { toast('Your rulebook says: set a stop loss'); return; }
  const rec = Object.assign({}, t, { id: uid(), day: todayKey(), at: new Date().toISOString(), status: 'open', chIn: cin.total, niftyIn: nifty(), broke: checks.filter(c => !c[0]).map(c => c[1]) });
  for (const k of ['stop', 'target']) if (!(rec[k] > 0)) delete rec[k];
  if (rec.type === 'option') rec.mark = rec.entry;
  S[tf.book].items = S[tf.book].items || []; S[tf.book].items.push(rec); put('trades/' + tf.book + '.json', S[tf.book]);
  if ((rec.type === 'stock' || rec.type === 'intraday') && !P().watch.includes(rec.sym)) { P().watch.push(rec.sym); saveProfile(); }
  if (rec.type === 'fund' && !P().funds.includes(String(rec.code))) { P().funds.push(String(rec.code)); saveProfile(); }
  tf = null; closeSheet(); toast(rec.broke.length ? 'Saved. Broke a rule: ' + rec.broke[0] : 'Trade saved');
}
function openTradeView(id) {
  const t = (S[book].items || []).find(x => x.id === id); if (!t) return;
  const lp = t.status === 'closed' ? t.exit : livePrice(t), p = tradePnl(t);
  let h = `<span class="tag">${book === 'paper' ? 'Practice' : 'Real'} · ${esc(C.TYPES[t.type].n)}</span><h2>${esc(tradeName(t))}</h2>
    <div class="li"><span>Bought</span><b>${t.type === 'option' ? (t.lots || 1) + ' lot' : t.type === 'fund' ? r2(t.qty) + ' units' : t.qty + ' shares'} @ ${inr(t.entry)} · ${fmtDM(t.day)}</b></div>
    ${t.stop ? `<div class="li"><span>Stop</span><b>${inr(t.stop)}</b></div>` : ''}${t.target ? `<div class="li"><span>Target</span><b>${inr(t.target)}</b></div>` : ''}
    <div class="li"><span>${t.status === 'closed' ? 'Sold' : 'Now'}</span><b>${lp != null ? inr(lp) : '—'}${t.status === 'closed' ? ' · ' + fmtDM(t.exitDay) : ''}</b></div>
    <div class="li"><span>Result after charges</span><b class="num ${sgn(p)}">${p == null ? '—' : inr(p)}</b></div>
    <p class="small"><b>Why:</b> ${esc(t.why)}</p>${t.broke && t.broke.length ? `<p class="warn">Rules broken at entry: ${esc(t.broke.join(', '))}</p>` : ''}
    ${t.status === 'closed' ? `<p class="small"><b>Exit:</b> ${esc(t.why2 || t.why_exit || '')} ${t.followed != null ? (t.followed ? '· followed my rules' : '· did not follow my rules') : ''}</p>${t.review ? `<p class="small"><b>Lesson:</b> ${esc(t.review)}</p>` : ''}` : ''}`;
  if (t.status === 'open') {
    h += `<h3>Close it</h3>${t.type === 'option' ? `<label>Premium now (₹)<input id="x-mark" inputmode="decimal" value="${t.mark || ''}"></label><button class="btn sm ghost" data-act="tmark" data-id="${t.id}">Update price only</button>` : ''}
      <label>Sell price (₹)<input id="x-px" inputmode="decimal" value="${lp != null ? lp : ''}"></label>
      <label>Why are you selling?<select id="x-why"><option>Target hit</option><option>Stop hit</option><option>My reason changed</option><option>Need the money</option><option>Other</option></select></label>
      <label class="chk"><input type="checkbox" id="x-fol" checked> I followed my rules on this trade</label>
      <label>What did you learn? (optional)<input id="x-rev" maxlength="200"></label>
      <div class="row"><button class="btn" data-act="tclose" data-id="${t.id}">Close trade</button></div>`;
  }
  h += `<div class="row"><button class="btn ghost" data-act="tcopy" data-id="${t.id}">Copy for Claude</button><button class="btn ghost danger" data-act="tdel" data-id="${t.id}">Delete</button><button class="btn ghost" data-act="close">Back</button></div>`;
  sheet(h, 'tall');
}
function closeTrade(id) {
  const t = (S[book].items || []).find(x => x.id === id); if (!t) return; const ex = num($('#x-px').value);
  if (!(ex >= 0)) { toast('Type the sell price'); return; }
  const ref = livePrice(t) || t.entry, btn = document.querySelector('[data-act="tclose"]');
  if (t.type !== 'option' && ref > 0 && Math.abs(ex / ref - 1) > 0.4 && btn && !btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = 'Sure? Tap again'; toast(inr(ex) + ' is far from the price now (' + inr(ref) + '). Check for a typo.'); return; }
  Object.assign(t, { status: 'closed', exit: ex, exitDay: todayKey(), exitAt: new Date().toISOString(), why2: $('#x-why').value, followed: $('#x-fol').checked, review: ($('#x-rev').value || '').trim(), chOut: charges(t.type, 'sell', ex * units(t)).total, niftyExit: nifty() });
  put('trades/' + book + '.json', S[book]); closeSheet(); const p = tradePnl(t); toast('Closed: ' + inr(p));
}
function copyForClaude(id) {
  const t = (S[book].items || []).find(x => x.id === id); if (!t) return; const p = tradePnl(t);
  const s = `Kosh ${book === 'paper' ? 'practice' : 'real'} trade: ${C.TYPES[t.type].n}, ${tradeName(t)}, ${t.type === 'option' ? (t.lots || 1) + ' lot' : t.qty + (t.type === 'fund' ? ' units' : ' shares')} at ₹${t.entry}${t.stop ? ', stop ₹' + t.stop : ''}${t.target ? ', target ₹' + t.target : ''}. Reason: ${t.why}. ${t.status === 'closed' ? 'Closed at ₹' + t.exit + ', result ' + inr(p) + '.' : 'Open; now ' + (livePrice(t) != null ? '₹' + livePrice(t) : 'unknown') + '.'} My max loss per trade is ₹${P().rules.maxLoss}. Give me the numbers and the case against.`;
  (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => toast('Copied. Paste it in Claude.'), () => { sheet(`<h2>Copy this</h2><textarea rows="6">${esc(s)}</textarea><button class="btn" data-act="close">Done</button>`); });
}
function openRules() { const r = P().rules;
  sheet(`<h2>Your rulebook</h2><p class="mute small">Rules you set now, while calm. Kosh checks every trade against them.</p>
    <label>Most I'll lose on one trade (₹)<input id="r-ml" inputmode="decimal" value="${r.maxLoss}"></label>
    <label>Most intraday trades in a day<input id="r-mt" inputmode="numeric" value="${r.maxTrades}"></label>
    <label class="chk"><input type="checkbox" id="r-st" ${r.alwaysStop ? 'checked' : ''}> Every trade needs a stop loss</label>
    <label class="chk"><input type="checkbox" id="r-nt" ${r.noTips ? 'checked' : ''}> No trades from tips, Telegram or YouTube calls</label>
    <label>Any other rule<input id="r-no" value="${esc(r.notes)}" maxlength="120"></label>
    <div class="row"><button class="btn" data-act="rsave">Save</button><button class="btn ghost" data-act="close">Cancel</button></div>`); }
function openAlert(sym) { const a = P().alerts.find(x => x.sym === sym) || {}; const q = quote(sym);
  sheet(`<h2>Alert for ${esc(sym)}</h2><p class="mute small">${q ? 'Now ' + inr(q.p) + '. ' : ''}Kosh notifies you once when the price crosses a level. Checked every 15 minutes in market hours.</p>
    <div class="grid2"><label>Rises to ₹<input id="a-up" inputmode="decimal" value="${a.above || ''}"></label><label>Falls to ₹<input id="a-dn" inputmode="decimal" value="${a.below || ''}"></label></div>
    <div class="row"><button class="btn" data-act="asave" data-sym="${esc(sym)}">Save</button>${a.id ? `<button class="btn ghost danger" data-act="adel" data-sym="${esc(sym)}">Remove alert</button>` : ''}<button class="btn ghost" data-act="close">Cancel</button></div>`); }
function openWatchAdd() { sheet(`<h2>Add to watchlist</h2><label>NSE symbol<input id="w-sym" autocapitalize="characters" placeholder="e.g. RELIANCE, TCS, INFY, HDFCBANK" autofocus></label><p class="mute small">Use the NSE symbol, the short code shown in broker apps.</p><p id="w-msg" class="msg"></p><div class="row"><button class="btn" data-act="wadd">Add</button><button class="btn ghost" data-act="close">Cancel</button></div>`); }
function openFundAdd() { const list = (S.feeds.funds && S.feeds.funds.index) || [];
  sheet(`<h2>Add a fund</h2>${list.length ? `<input id="f-q" placeholder="Search, e.g. nifty 50" autofocus><div id="f-list" class="flist"></div>` : '<p class="mute small">The fund list arrives with the nightly update. You can also type a scheme code from AMFI.</p>'}<label>Scheme code<input id="f-code" inputmode="numeric"></label><div class="row"><button class="btn" data-act="fadd">Add</button><button class="btn ghost" data-act="close">Cancel</button></div>`);
  fundList(''); }
function fundList(q) { const el = $('#f-list'); if (!el) return; const list = (S.feeds.funds && S.feeds.funds.index) || [], w = q.toLowerCase().split(/\s+/).filter(Boolean);
  el.innerHTML = list.filter(x => w.every(z => x.n.toLowerCase().includes(z))).slice(0, 25).map(x => `<button class="opt" data-act="fpick" data-c="${esc(x.c)}">${esc(shortFund(x.n))}</button>`).join('') || '<p class="mute small">No match.</p>'; }

/* setup and settings */
function openSetup() {
  sheet(`<h2>Welcome to Kosh</h2><p>Your money, your markets, and finance from zero. Three quick things.</p>
    <h3>1. Your money</h3><div class="grid2"><label>Comes in each month (₹)<input id="u-m" inputmode="decimal" value="${P().monthly}"></label><label>On which date<input id="u-d" inputmode="numeric" value="${P().payday}"></label></div>
    <h3>2. Sync to your private repo</h3><p class="mute small">Paste your Kosh GitHub token (access to kosh-data only). It stays on this phone.</p>
    <label>GitHub token<input id="u-tk" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…" value=""></label>
    <h3>3. Alerts</h3><p class="mute small">You can turn them on in Settings after connecting.</p>
    <p id="u-msg" class="msg"></p>
    <div class="row"><button class="btn" data-act="usave">Start</button><button class="btn ghost" data-act="uskip">Skip sync for now</button></div>`, 'tall');
}
async function saveSetup(skipSync) {
  const m = num($('#u-m').value), d = Math.round(num($('#u-d').value)), tk = ($('#u-tk') && $('#u-tk').value || '').trim(), msg = $('#u-msg');
  if (!(m > 0)) { msg.textContent = 'Type how much comes in each month.'; return; }
  if (!(d >= 1 && d <= 28)) { msg.textContent = 'Pick a date from 1 to 28.'; return; }
  if (!skipSync) { if (!tk && !G.token) { msg.textContent = 'Paste the token, or tap "Skip sync for now".'; return; } msg.textContent = 'Checking…'; const err = tk ? await connect(tk) : null; if (err) { msg.textContent = err; return; }
    msg.textContent = 'Loading your data…'; while (syncing) await new Promise(r => setTimeout(r, 200)); await sync();
    if (M.shas['meta/profile.json'] && S.profile.setupDone) { closeSheet(); toast('Welcome back. Your data is loaded.'); return; } }
  else { G.skip = true; saveCfg(); }
  P().monthly = m; P().payday = d; P().start = todayKey(); P().setupDone = true; saveProfile(); closeSheet(); toast('Kosh is ready. Log your first spend.');
}
function openSettings() {
  const n = P().notif, perm = 'Notification' in window ? Notification.permission : 'unsupported', standalone = matchMedia('(display-mode: standalone)').matches;
  sheet(`<h2>Settings</h2>
    <div class="box"><h3>Sync</h3><p class="small">${esc(statusText() || 'Not connected')}</p><p class="mute small">Data repo: ${esc(G.owner + '/' + G.repo)}${G.exp ? ' · token expires ' + esc(fmtLong(G.exp)) : ''}</p>
      <label>New token (only to change it)<input id="st-tk" type="password" autocomplete="off" placeholder="github_pat_…"></label>
      <div class="row"><button class="btn sm" data-act="synow" ${G.token ? '' : 'disabled'}>Sync now</button><button class="btn sm ghost" data-act="tksave">Save token</button>${installEvt ? '<button class="btn sm ghost" data-act="install">Install app</button>' : ''}</div>
      ${standalone || installEvt ? '' : '<p class="mute small">To install: Chrome menu ⋮ → Install app. Then long-press the icon for "Add expense".</p>'}<p id="st-msg" class="msg"></p></div>
    <div class="box"><h3>Alerts</h3><p class="small">${perm === 'granted' && localStorage.getItem('kosh.push') ? 'On for this phone.' : perm === 'denied' ? 'Blocked in Chrome settings for this site.' : perm === 'unsupported' ? 'This browser cannot show alerts.' : 'Off.'}</p>
      <div class="row"><button class="btn sm" data-act="pushon" ${G.token ? '' : 'disabled'}>${localStorage.getItem('kosh.push') ? 'Re-connect alerts' : 'Turn on alerts'}</button><button class="btn sm ghost" data-act="pushtest" ${localStorage.getItem('kosh.push') ? '' : 'disabled'}>Send a test</button></div>
      ${[['pace', 'Mid-week spending pace'], ['log', '10 pm reminder if nothing logged'], ['payday', 'Payday split'], ['check', 'Sunday balance check'], ['price', 'Price alerts you set'], ['trade', 'Stop or target hit'], ['market', 'Big Nifty moves (2%+)'], ['news', 'Important RBI and SEBI news'], ['dates', 'Day before key dates']].map(([k, l]) => `<label class="chk"><input type="checkbox" data-nf="${k}" ${n[k] ? 'checked' : ''}> ${l}</label>`).join('')}
      <div class="grid2"><label>Quiet from<input id="nq1" inputmode="numeric" value="${n.quiet[0]}"></label><label>until<input id="nq2" inputmode="numeric" value="${n.quiet[1]}"></label></div>
      <label>Most alerts a day<input id="nmax" inputmode="numeric" value="${n.max}"></label></div>
    <div class="box"><h3>Money</h3><div class="grid2"><label>Monthly amount (₹)<input id="sm-m" inputmode="decimal" value="${P().monthly}"></label><label>Payday date<input id="sm-d" inputmode="numeric" value="${P().payday}"></label></div>
      <label>Weekly budget (₹, empty = automatic)<input id="sm-w" inputmode="decimal" value="${P().weekBudget || ''}"></label></div>
    <div class="box"><h3>Experiment</h3><label class="chk"><input type="checkbox" id="sx-lf" ${P().learnFirst ? 'checked' : ''}> Learn-first: real trades unlock after lessons and practice</label>
      <label>Practice money (₹)<input id="sx-pc" inputmode="decimal" value="${P().paperCash}"></label></div>
    <div class="row"><button class="btn" data-act="setsave">Save settings</button><button class="btn ghost" data-act="close">Close</button></div>
    <div class="box"><h3>Ideas and problems</h3><p class="mute small">Tell Claude what to add or fix. Fixes go live on their own; new features wait for your yes.</p><textarea id="fb" rows="2" maxlength="500"></textarea><button class="btn sm ghost" data-act="fbsave">Send</button></div>
    <div class="box"><h3>What's new</h3>${C.CHANGES.slice().reverse().slice(0, 5).map(c => `<p class="small"><b>${esc(c.v)}</b> · ${esc(c.date)} · ${esc(c.text)}</p>`).join('')}<button class="lnk" data-act="export">Download all my data</button></div>`, 'tall');
}
async function pushOn() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) { toast('This browser cannot show alerts'); return; }
    const perm = await Notification.requestPermission(); if (perm !== 'granted') { toast('Alerts not allowed'); return; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID) });
    put('push/subscription.json', { sub: sub.toJSON(), at: new Date().toISOString(), ua: navigator.userAgent.slice(0, 120) });
    localStorage.setItem('kosh.push', '1'); toast('Alerts on. A welcome alert arrives in a minute or two.'); openSettings();
  } catch (e) { logError('push: ' + e.message); toast("Couldn't turn on alerts: " + e.message); }
}
function b64u(s) { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); }
function exportData() { const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'kosh-data-' + todayKey() + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

/* ---------- events ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, d = el.dataset;
  if (el.tagName === 'A' && a === 'go') e.preventDefault();
  if (a === 'gloss') { e.stopPropagation(); openGloss(d.k); return; }
  switch (a) {
    case 'go': go(d.v); break;
    case 'close': closeSheet(); break;
    case 'popclose': $('#pop').hidden = true; break;
    case 'log': openLog(); break;
    case 'none': { const m = monthOf(todayKey()); S.tx[m] = S.tx[m] || { items: [] }; S.tx[m].items.push({ id: uid(), type: 'none', amt: 0, day: todayKey(), at: new Date().toISOString() }); saveTx(m); render(); toast('Noted: nothing spent today'); break; }
    case 'ltype': readLog(); logState.type = d.v; drawLog(); break;
    case 'lcat': logState.cat = d.c; document.querySelectorAll('.cat').forEach(b => b.classList.toggle('on', b.dataset.c === d.c)); break;
    case 'lhow': logState.how = d.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); break;
    case 'ljar': logState.jar = d.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); break;
    case 'lsave': saveLog(); break;
    case 'ldel': { const t = logState, m = t.m || monthOf(t.day); S.tx[m].items = txMonth(m).filter(x => x.id !== t.id); saveTx(m); closeSheet(); toast('Deleted'); break; }
    case 'tx': { const m = d.m, t = txMonth(m).find(x => x.id === d.id); if (t && t.type !== 'none') openLog(Object.assign({}, t, { m })); else if (t) { S.tx[m].items = txMonth(m).filter(x => x.id !== t.id); saveTx(m); render(); } break; }
    case 'split': openSplit(); break;
    case 'ssave': saveSplit(); break;
    case 'goal': e.stopPropagation(); openGoal(); break;
    case 'gsave': P().goal = { name: $('#g-name').value.trim(), target: num($('#g-t').value) || 0, extra: num($('#g-x').value) || 0 }; saveProfile(); closeSheet(); break;
    case 'owe': openOwe(); break;
    case 'odir': el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); break;
    case 'osave': { const who = $('#o-who').value.trim(), amt = num($('#o-amt').value), dir = $('.seg .on[data-act="odir"]').dataset.v; if (!who || !(amt > 0)) { $('#o-msg').textContent = 'Add a name and an amount.'; break; }
      S.owe.items = S.owe.items || []; S.owe.items.push({ id: uid(), who, amt: r2(amt), dir, note: $('#o-note').value.trim(), day: todayKey(), settled: null }); put('meta/owe.json', S.owe); closeSheet(); break; }
    case 'settle': { const o = S.owe.items.find(x => x.id === d.id); if (o) { o.settled = todayKey(); put('meta/owe.json', S.owe); render(); toast('Marked settled'); } break; }
    case 'check': openCheck(); break;
    case 'csave': { const b = num($('#c-bank').value), c = num($('#c-cash').value) || 0; if (!(b >= 0)) { $('#c-msg').textContent = 'Type your bank balance.'; break; }
      S.checks.items = (S.checks.items || []).filter(x => x.day !== todayKey()); S.checks.items.push({ id: uid(), day: todayKey(), bank: r2(b), cash: r2(c), at: new Date().toISOString() }); put('meta/checks.json', S.checks); closeSheet(); go('money'); break; }
    case 'paceinfo': { const w = weekInfo(); sheet(`<h2>This week</h2><div class="li"><span>Budget ${w.carry ? '(incl. ' + inr(w.carry) + ' roll-over)' : ''}</span><b>${inr(w.eff)}</b></div><div class="li"><span>Spent</span><b>${inr(w.spent)}</b></div><div class="li"><span>Left</span><b class="${w.left < 0 ? 'dn' : 'up'}">${inr(w.left)}</b></div>${w.left > 0 ? `<p>${inr(Math.floor(w.perDay))} a day keeps you on track for the rest of the week.</p>` : '<p>Over for this week. The overspend comes off next week a little, so it evens out.</p>'}<div class="row"><button class="btn ghost" data-act="weekedit">Change weekly number</button><button class="btn ghost" data-act="close">Close</button></div>`); break; }
    case 'setweek': P().weekBudget = num(d.v); P().weekBudgetFrom = todayKey(); saveProfile(); render(); toast('Weekly number set'); break;
    case 'weekedit': openWeekEdit(); break;
    case 'wsave': { const v = num($('#w-v').value); if (v > 0) { if (!P().weekBudget) P().weekBudgetFrom = todayKey(); P().weekBudget = Math.round(v); saveProfile(); } closeSheet(); break; }
    case 'lesson': openLesson(d.id); break;
    case 'qstart': lq.i = 0; lq.right = 0; lq.picked = null; quizStep(); break;
    case 'qpick': quizPick(+d.j); break;
    case 'qnext': lq.i++; lq.picked = null; quizStep(); break;
    case 'news': newsTab = d.v; render(); break;
    case 'watchadd': openWatchAdd(); break;
    case 'wadd': { const s = $('#w-sym').value.trim().toUpperCase(); if (!/^[A-Z0-9&-]{1,20}$/.test(s)) { $('#w-msg').textContent = 'Use the NSE symbol, letters only, like RELIANCE.'; break; } if (!P().watch.includes(s)) { P().watch.push(s); saveProfile(); } closeSheet(); toast(s + ' added. Its price arrives with the next update.'); break; }
    case 'unwatch': P().watch = P().watch.filter(x => x !== d.sym); P().alerts = P().alerts.filter(x => x.sym !== d.sym); saveProfile(); render(); break;
    case 'alert': openAlert(d.sym); break;
    case 'asave': { const up = num($('#a-up').value), dn = num($('#a-dn').value); P().alerts = P().alerts.filter(x => x.sym !== d.sym); if (up > 0 || dn > 0) P().alerts.push({ id: uid(), sym: d.sym, above: up > 0 ? up : null, below: dn > 0 ? dn : null, on: true, at: new Date().toISOString() }); saveProfile(); closeSheet(); if (!localStorage.getItem('kosh.push')) toast('Saved. Turn on alerts in Settings to get notified.'); break; }
    case 'adel': P().alerts = P().alerts.filter(x => x.sym !== d.sym); saveProfile(); closeSheet(); break;
    case 'fundadd': openFundAdd(); break;
    case 'fpick': $('#f-code').value = d.c; document.querySelectorAll('#f-list .opt').forEach(b => b.classList.toggle('right', b === el)); break;
    case 'fadd': { const c = ($('#f-code').value || '').trim(); if (!/^\d{3,7}$/.test(c)) { toast('Pick a fund or type its scheme code'); break; } if (!P().funds.includes(c)) { P().funds.push(c); saveProfile(); } closeSheet(); break; }
    case 'unfund': P().funds = P().funds.filter(x => x !== d.c); saveProfile(); render(); break;
    case 'book': book = d.v; render(); break;
    case 'lockedtype': { const tp = d.t, l = LES[C.TYPES[tp].lesson]; if (!typeUnlocked(tp)) toast('Finish lesson ' + l.n + ' first'); else toast('Do ' + (C.REAL_NEEDS[tp] - paperCount(tp)) + ' more practice trades first (learn-first rule)'); break; }
    case 'trade': openTrade(d.t); break;
    case 'topt': tf.opt = d.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); preTrade(); break;
    case 'tsave': saveTrade(); break;
    case 'tradeopen': openTradeView(d.id); break;
    case 'tclose': closeTrade(d.id); break;
    case 'tmark': { const t = S[book].items.find(x => x.id === d.id), v = num($('#x-mark').value); if (t && v >= 0) { t.mark = v; t.markAt = new Date().toISOString(); put('trades/' + book + '.json', S[book]); openTradeView(t.id); } break; }
    case 'tcopy': copyForClaude(d.id); break;
    case 'tdel': if (confirmDel(el)) { S[book].items = S[book].items.filter(x => x.id !== d.id); put('trades/' + book + '.json', S[book]); closeSheet(); } break;
    case 'rules': openRules(); break;
    case 'rsave': P().rules = { maxLoss: num($('#r-ml').value) || 0, maxTrades: Math.round(num($('#r-mt').value) || 0), alwaysStop: $('#r-st').checked, noTips: $('#r-nt').checked, notes: $('#r-no').value.trim() }; saveProfile(); closeSheet(); break;
    case 'settings': openSettings(); break;
    case 'synow': sync(); toast('Syncing'); break;
    case 'tksave': { const tk = $('#st-tk').value.trim(); if (!tk) { $('#st-msg').textContent = 'Paste a token first.'; break; } $('#st-msg').textContent = 'Checking…'; const err = await connect(tk); $('#st-msg').textContent = err || 'Connected.'; if (!err) sync(); break; }
    case 'install': if (installEvt) { installEvt.prompt(); installEvt = null; } break;
    case 'pushon': pushOn(); break;
    case 'pushtest': put('push/test.json', { at: new Date().toISOString() }); toast('Test requested. It arrives in a minute or two.'); break;
    case 'setsave': { const n = P().notif; document.querySelectorAll('[data-nf]').forEach(i => n[i.dataset.nf] = i.checked);
      const q1 = Math.round(num($('#nq1').value)), q2 = Math.round(num($('#nq2').value)), mx = Math.round(num($('#nmax').value)); if (q1 >= 0 && q1 < 24 && q2 >= 0 && q2 < 24) n.quiet = [q1, q2]; if (mx >= 1 && mx <= 20) n.max = mx;
      const m = num($('#sm-m').value), pd = Math.round(num($('#sm-d').value)), w = num($('#sm-w').value); if (m > 0) P().monthly = m; if (pd >= 1 && pd <= 28) P().payday = pd;
      if (w > 0) { if (!P().weekBudget) P().weekBudgetFrom = todayKey(); P().weekBudget = Math.round(w); } else if ($('#sm-w').value.trim() === '') { P().weekBudget = null; }
      P().learnFirst = $('#sx-lf').checked; const pc = num($('#sx-pc').value); if (pc >= 1000) P().paperCash = pc; saveProfile(); closeSheet(); toast('Saved'); break; }
    case 'fbsave': { const t = $('#fb').value.trim(); if (t) { S.feedback.items = S.feedback.items || []; S.feedback.items.push({ at: new Date().toISOString(), text: t, v: C.VERSION }); put('meta/feedback.json', S.feedback); $('#fb').value = ''; toast('Sent. Claude reads it on Sunday.'); } break; }
    case 'export': exportData(); break;
    case 'usave': saveSetup(false); break;
    case 'uskip': saveSetup(true); break;
  }
});
function confirmDel(el) { if (el.dataset.sure) return true; el.dataset.sure = '1'; el.textContent = 'Tap again to delete'; setTimeout(() => { if (el.isConnected) { delete el.dataset.sure; el.textContent = 'Delete'; } }, 3000); return false; }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#sheet').classList.contains('open')) closeSheet(); if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('input', e => {
  const id = e.target.id;
  if (e.target.matches('[data-jar]') || id === 's-amt') splitLeft();
  if (tf && /^t-/.test(id)) { if (id === 't-px') e.target.dataset.touched = '1'; if (id === 't-sym') fillPrice(); preTrade(); }
  if (id === 'f-q') fundList(e.target.value);
});
document.addEventListener('change', e => { if (e.target.id === 'mm') { moneyMonth = e.target.value; render(); } if (e.target.id === 't-fund') { fillPrice(); preTrade(); } });
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (VIEWS.includes(v) && v !== view) { view = v; render(); } });

/* ---------- start ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => logError('sw: ' + e.message));
render();
if (G.token) sync();
const qs = new URLSearchParams(location.search);
if (qs.get('add') && P().setupDone) { history.replaceState(null, '', location.pathname + '#' + view); openLog(); }
try { const seen = localStorage.getItem('kosh.ver'); if (seen && seen !== C.VERSION) { const ch = C.CHANGES.find(c => c.v === C.VERSION); if (ch) setTimeout(() => toast('New in Kosh: ' + ch.text), 800); } localStorage.setItem('kosh.ver', C.VERSION); } catch (e) {}
window.__kosh = { S, P, weekInfo, charges, score, learnStats, checkGap, repeats, render, go, G, M };
})();
