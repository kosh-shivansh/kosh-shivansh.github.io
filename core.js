/* Kosh core: the money maths, shared by the app (browser) and the alert job (Node, loaded with vm).
   Pure functions over one state object S. No DOM, no network, no clock except the dates passed in.

   S = { profile, tx: { 'YYYY-MM': { items } }, paydays: { items }, owe: { items }, checks: { items },
         goals: { items }, fixed: { items }, plans: { items }, wish: { items }, paper: { items }, real: { items } }

   Boxes (every rupee gets one on payday):
     safety  emergency money          goal   the one focus goal
     fixed   bills, incl. non-monthly plans  decided spends with a date
     free    everyday money, shown as a weekly allowance and "safe today"
     exp     Experiment (trading) money */
(function (root) {
'use strict';

/* ---------- dates (local calendar days as 'YYYY-MM-DD') ---------- */
const pad = n => String(n).padStart(2, '0');
const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = k => { const a = String(k).split('-').map(Number); return new Date(a[0], a[1] - 1, a[2] || 1); };
const add = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return key(d); };
const addMonths = (k, n) => { const d = parse(k), day = d.getDate(); const x = new Date(d.getFullYear(), d.getMonth() + n, 1);
  x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return key(x); };
const monday = k => add(k, -((parse(k).getDay() + 6) % 7));
const monthOf = k => String(k).slice(0, 7);
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const r2 = n => Math.round(n * 100) / 100;
const r10 = n => Math.round(n / 10) * 10;
const sum = (a, f) => a.reduce((s, x) => s + (f ? f(x) : x), 0);

const BOXES = ['safety', 'goal', 'fixed', 'plans', 'free', 'exp'];
const OLD_JAR = { spend: 'free', buffer: 'safety', goal: 'goal', fixed: 'fixed', exp: 'exp' };

/* ---------- profile defaults and migration from version 1 ---------- */
function defaults(today) {
  return { v: 2, start: today || '2026-01-01', monthly: 5000, payday: 1,
    boxes: { safety: 500, goal: 500, fixed: 300, plans: 500, free: 3200, exp: 0 },
    weekBudget: null, weekBudgetFrom: null,
    safety: { first: 1, full: 6 }, expCap: 5, expNeedsSafety: true, raise: 50,
    wish: { mid: 1000, big: 3000, waits: [1, 7, 30] },
    bigDay: 2, practiceFirst: true, paperCash: 10000,
    notif: { quiet: [23, 7], max: 5, pace: true, log: true, payday: true, check: true, price: true, trade: true, market: true, news: true, dates: true,
      bigday: true, bills: true, plans: true, wish: true, owe: true },
    watch: [], funds: [], alerts: [],
    rules: { maxLoss: 200, maxTrades: 3, alwaysStop: true, noTips: true, notes: '' },
    guideDone: false, setupDone: false };
}
function normSplit(s) {
  const o = { safety: 0, goal: 0, fixed: 0, plans: 0, free: 0, exp: 0 };
  if (!s) return o;
  for (const k in s) { const b = BOXES.includes(k) ? k : OLD_JAR[k]; if (b && isFinite(+s[k])) o[b] += +s[k]; }
  return o;
}
function normProfile(p, today) {
  const d = defaults(today), x = Object.assign({}, d, p || {});
  x.notif = Object.assign({}, d.notif, (p && p.notif) || {});
  x.rules = Object.assign({}, d.rules, (p && p.rules) || {});
  x.safety = Object.assign({}, d.safety, (p && p.safety) || {});
  x.wish = Object.assign({}, d.wish, (p && p.wish) || {});
  x.boxes = p && p.boxes ? normSplit(p.boxes) : p && p.jars ? normSplit(p.jars) : d.boxes;
  if (p && p.practiceFirst == null && p.learnFirst != null) x.practiceFirst = !!p.learnFirst;
  delete x.jars; delete x.learnFirst; delete x.goal;
  x.v = 2;
  return x;
}
/* version-1 profiles kept a single goal inside the profile */
function migrateGoals(p, goals) {
  const items = (goals && goals.items) || [];
  if (items.length || !p || !p.goal || !(p.goal.name || p.goal.target)) return null;
  return { items: [{ id: 'g1', name: p.goal.name || 'My goal', target: +p.goal.target || 0, focus: true, order: 0, done: null, at: null }] };
}

/* ---------- transactions ---------- */
function txList(S) { const out = []; for (const m in (S.tx || {})) for (const t of ((S.tx[m] && S.tx[m].items) || [])) out.push(t); return out; }
function txBox(t) { if (t.box) return t.box; if (t.jar) return OLD_JAR[t.jar] || 'free'; if (t.cat === 'fixed') return 'fixed'; return 'free'; }
const isPayIn = t => t.type === 'in' && (t.payday || t.note === 'Monthly money');
function splits(S) { return ((S.paydays && S.paydays.items) || []).map(x => Object.assign({}, x, { split: normSplit(x.split) })).sort((a, b) => a.day < b.day ? -1 : 1); }
function splitFor(S, m) { return splits(S).find(x => x.month === m) || null; }
function activeSplit(S, k) { const a = splits(S).filter(x => x.day <= k); return a.length ? a[a.length - 1] : null; }

/* every movement of money into or out of a box: [day, box, +/-amt, kind] */
function flows(S) {
  const f = [];
  for (const p of splits(S)) for (const b of BOXES) if (p.split[b]) f.push({ day: p.day, box: b, amt: p.split[b], kind: 'payday' });
  for (const t of txList(S)) {
    if (t.type === 'in' && t.alloc) for (const b in t.alloc) if (BOXES.includes(b) && t.alloc[b]) f.push({ day: t.day, box: b, amt: +t.alloc[b], kind: 'extra' });
    if (t.type === 'move' && t.amt > 0) { f.push({ day: t.day, box: t.from, amt: -t.amt, kind: 'move' }); f.push({ day: t.day, box: t.to, amt: +t.amt, kind: 'move' }); }
    if (t.type === 'spend') f.push({ day: t.day, box: txBox(t), amt: -t.amt, kind: 'spend' });
  }
  return f;
}
function balance(S, box, upto) { let s = 0; for (const x of flows(S)) if (x.box === box && (!upto || x.day <= upto)) s += x.amt; return r2(s); }
function balances(S, upto) { const o = {}; for (const b of BOXES) o[b] = 0; for (const x of flows(S)) if (o[x.box] != null && (!upto || x.day <= upto)) o[x.box] += x.amt; for (const b of BOXES) o[b] = r2(o[b]); return o; }
function monthBoxes(S, m) {
  const o = {}; for (const b of BOXES) o[b] = { put: 0, spent: 0 };
  for (const x of flows(S)) if (monthOf(x.day) === m && o[x.box]) { if (x.kind === 'spend') o[x.box].spent -= x.amt; else o[x.box].put += x.amt; }
  const bal = balances(S, m + '-31');
  for (const b of BOXES) { o[b].put = r2(o[b].put); o[b].spent = r2(o[b].spent); o[b].left = bal[b]; }
  return o;
}
/* income that came in outside payday and has not been given a job yet */
function unassigned(S) { return r2(sum(txList(S).filter(t => t.type === 'in' && !isPayIn(t) && !t.alloc && !t.noJob), t => t.amt)); }

function spentOn(S, k, box) { return r2(sum(txList(S).filter(t => t.type === 'spend' && t.day === k && (!box || txBox(t) === box)), t => t.amt)); }
function spentBetween(S, a, b, box) { return r2(sum(txList(S).filter(t => t.type === 'spend' && t.day >= a && t.day <= b && (!box || txBox(t) === box)), t => t.amt)); }
function loggedOn(S, k) { return txList(S).some(t => t.day === k); }

/* ---------- the daily number (Free box) ----------
   Safe to spend today = Free money available this morning ÷ days left until next payday − what you already spent today.
   Underspending raises every later day a little; overspending lowers them; moves and extra money spread the same way.
   The week plan is that daily rate (as of the week's first day) × the days of the week. */
function startDay(S) { const sp = splits(S); return (sp[0] && sp[0].day) || null; }
function cycleEnd(S, k) {
  const s = activeSplit(S, k); if (!s) return null;
  const p = S.profile || {}, pd = Math.min(Math.max(1, p.payday || 1), 28), d0 = parse(s.month + '-01');
  let end = key(new Date(d0.getFullYear(), d0.getMonth() + 1, pd));
  if (end <= k) end = add(k, 7);           /* payday passed and no new split yet: spread over the next 7 days */
  return end;                              /* exclusive */
}
function daysToPayday(S, k, month) { const p = S.profile || {}, pd = Math.min(Math.max(1, p.payday || 1), 28), d0 = parse((month || monthOf(k)) + '-01');
  let end = key(new Date(d0.getFullYear(), d0.getMonth() + 1, pd)); if (end <= k) end = add(k, 7); return { end, days: Math.max(1, daysBetween(k, end)) }; }
function freeAvail(S, k) { let s = 0; for (const x of flows(S)) if (x.box === 'free' && (x.day < k || (x.day === k && x.kind !== 'spend'))) s += x.amt; return s; }
function rateOn(S, k) { const end = cycleEnd(S, k); if (!end) return null; const days = Math.max(1, daysBetween(k, end)); return { rate: freeAvail(S, k) / days, end, days }; }
function weekBudgetAt(S, k) { const r = rateOn(S, k); return r ? Math.round(r.rate * 7) : null; }
function weekInfo(S, k) {
  const first = startDay(S); if (!first || k < first) return null;
  const r = rateOn(S, k); if (!r) return null;
  const m0 = monday(k), ws = m0 < first ? first : m0, r0 = rateOn(S, ws) || r, dW = daysBetween(ws, add(m0, 7));
  const plan = Math.max(0, r0.rate * dW), spent = spentBetween(S, ws, add(m0, 6), 'free'), today = spentOn(S, k, 'free');
  const day = daysBetween(ws, k) + 1, expected = plan * day / dW, safeToday = r2(r.rate - today);
  const left0 = freeAvail(S, k) - today, tomorrow = r.days > 1 ? Math.max(0, Math.floor(left0 / (r.days - 1))) : 0;
  let on = 0, done = 0;
  for (let w = monday(first); w < m0; w = add(w, 7)) { const s0 = w < first ? first : w, rr = rateOn(S, s0); if (!rr) continue;
    const pl = Math.max(0, rr.rate * daysBetween(s0, add(w, 7))), sp = spentBetween(S, s0, add(w, 6), 'free'); done++; if (sp <= pl + 0.01) on++; }
  const st = safeToday < 0 && spent > plan ? 'over' : spent > expected + 0.01 || safeToday < 0 ? 'ahead' : 'on';
  return { W: Math.round(plan), eff: Math.round(plan), carry: 0, spent: r2(spent), today, day, daysLeft: daysBetween(k, add(m0, 7)), expected, left: r2(plan - spent),
    perDay: Math.max(0, Math.floor(r.rate)), rate: r2(r.rate), safeToday, tomorrow, st, m0, weeksOnPlan: on, weeksDone: done,
    payday: r.end, daysToPayday: r.days, freeLeft: r2(left0), projected: spent / day * dW };
}
/* average Free spending per day over the last n days before k (only days since tracking started) */
function dailyAvg(S, k, n = 28) {
  const from = startDay(S); if (!from) return { avg: 0, days: 0 };
  const a = [from, add(k, -n)].sort().pop(), b = add(k, -1), days = daysBetween(a, b) + 1;
  if (days < 1) return { avg: 0, days: 0 };
  return { avg: spentBetween(S, a, b, 'free') / days, days };
}
function bigDay(S, k) {
  const p = S.profile || {}, f = p.bigDay || 2, d = dailyAvg(S, k), s = spentOn(S, k, 'free');
  if (d.days < 7 || !(d.avg > 0)) return null;
  return s > d.avg * f ? { spent: s, avg: r2(d.avg), times: r2(s / d.avg) } : null;
}

/* ---------- bills (Fixed box) ---------- */
const billMonthly = b => b.cycle === 'days' ? r2(b.amt * 30.44 / Math.max(1, b.days || 30)) : b.amt;
function nextDue(b, from) { return b.cycle === 'days' ? add(from, Math.max(1, b.days || 30)) : addMonths(from, 1); }
function billsOn(S) { return ((S.fixed && S.fixed.items) || []).filter(b => b.on !== false); }
function billsDue(S, k) { return billsOn(S).filter(b => b.next && b.next <= k).sort((a, b) => a.next < b.next ? -1 : 1); }
function billsSoon(S, k, n = 30) { return billsOn(S).filter(b => b.next && b.next <= add(k, n)).sort((a, b) => a.next < b.next ? -1 : 1); }
function fixedSuggestion(S) { return Math.ceil(sum(billsOn(S), billMonthly)); }
/* is each upcoming bill covered by what is in the Fixed box, earliest first? */
function billCover(S, k) { let left = balance(S, 'fixed'); return billsSoon(S, k, 45).map(b => { left -= b.amt; return { b, covered: left >= -0.01 }; }); }

/* ---------- plans ---------- */
function plansOpen(S) { return ((S.plans && S.plans.items) || []).filter(p => p.status === 'open').sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1); }
function plansDue(S, k) { return plansOpen(S).filter(p => p.date && p.date <= k); }
function plansFree(S) { return r2(balance(S, 'plans') - sum(plansOpen(S), p => p.amt)); }

/* ---------- goals and safety ---------- */
function goalsAll(S) { return ((S.goals && S.goals.items) || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0)); }
function focusGoal(S) { const g = goalsAll(S).filter(x => !x.done); return g.find(x => x.focus) || g[0] || null; }
function monthlySpend(S, k) {
  const ms = []; for (let i = 1; i <= 3; i++) { const m = monthOf(addMonths(monthOf(k) + '-01', -i)); const s = spentBetween(S, m + '-01', m + '-31'); if (s > 0) ms.push(s); }
  if (ms.length) return r2(sum(ms) / ms.length);
  const s = activeSplit(S, k); if (s) return r2(s.split.fixed + s.split.plans + s.split.free);
  const p = S.profile || {}; return r2((p.monthly || 0) * 0.8);
}
function safetyInfo(S, k) {
  const p = S.profile || {}, m = monthlySpend(S, k), bal = balance(S, 'safety'), first = (p.safety && p.safety.first) || 1, full = (p.safety && p.safety.full) || 6;
  const t1 = r10(m * first), t6 = r10(m * full);
  return { bal, monthly: m, first: t1, full: t6, months: m > 0 ? r2(bal / m) : 0, stage: bal >= t6 ? 'full' : bal >= t1 ? 'growing' : 'starting' };
}

/* ---------- wishlist (waiting rule) ---------- */
function waitDays(p, amt) { const w = (p && p.wish) || defaults().wish; return amt >= w.big ? w.waits[2] : amt >= w.mid ? w.waits[1] : w.waits[0]; }
function wishReady(S, nowIso) { return ((S.wish && S.wish.items) || []).filter(x => x.status === 'waiting' && x.readyAt && x.readyAt <= nowIso); }

/* ---------- owe list and bill splitting ---------- */
function oweOut(S, dir, k) { return r2(sum(((S.owe && S.owe.items) || []).filter(o => o.dir === dir && o.day <= k && (!o.settled || o.settled > k)), o => o.amt)); }
function owePeople(S) {
  const m = {};
  for (const o of ((S.owe && S.owe.items) || [])) { if (o.settled) continue; const w = o.who.trim(), k = w.toLowerCase(); m[k] = m[k] || { who: w, net: 0, oldest: o.day, items: [] }; m[k].net += o.dir === 'me' ? o.amt : -o.amt; m[k].items.push(o); if (o.day < m[k].oldest) m[k].oldest = o.day; }
  return Object.values(m).map(x => Object.assign(x, { net: r2(x.net) })).filter(x => Math.abs(x.net) > 0.009).sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
}
function friends(S) { const s = new Map(); for (const o of ((S.owe && S.owe.items) || [])) { const k = o.who.trim().toLowerCase(); if (!s.has(k)) s.set(k, o.who.trim()); } return [...s.values()]; }

/* ---------- Sunday balance check ----------
   Expected = last balance + money in - money spent - money lent out + money borrowed (both still outstanding). */
function checkGap(S) {
  const it = ((S.checks && S.checks.items) || []).slice().sort((a, b) => a.day < b.day ? -1 : 1);
  if (it.length < 2) return null;
  const a = it[it.length - 2], b = it[it.length - 1];
  let inc = 0, out = 0; for (const t of txList(S)) if (t.day > a.day && t.day <= b.day) { if (t.type === 'in') inc += t.amt; else if (t.type === 'spend') out += t.amt; }
  const lent = oweOut(S, 'me', b.day) - oweOut(S, 'me', a.day), borrowed = oweOut(S, 'i', b.day) - oweOut(S, 'i', a.day);
  const expected = r2(a.bank + a.cash + inc - out - lent + borrowed), actual = r2(b.bank + b.cash);
  return { from: a.day, to: b.day, expected, actual, gap: r2(expected - actual) };
}

/* ---------- payday ---------- */
function paydayDue(S, k) { const p = S.profile || {}; const m = monthOf(k), d = parse(k).getDate(); return !!p.setupDone && !splitFor(S, m) && d >= (p.payday || 1); }
function nextPayday(S, k) { const p = S.profile || {}, t = parse(k); let d = new Date(t.getFullYear(), t.getMonth(), Math.min(p.payday || 1, 28)); if (key(d) < k || splitFor(S, monthOf(key(d)))) d = new Date(t.getFullYear(), t.getMonth() + 1, Math.min(p.payday || 1, 28)); return key(d); }
/* the split Kosh suggests: last month's numbers, bills from the bill list, safety first until one month is saved */
function suggestSplit(S, k, amt) {
  const p = S.profile || {}, last = splits(S).filter(x => x.month !== monthOf(k)).pop(), base = last ? Object.assign({}, last.split) : Object.assign({}, p.boxes);
  const bills = fixedSuggestion(S); if (bills > 0) base.fixed = bills;
  const sf = safetyInfo(S, k);
  if (sf.stage === 'full' && base.safety > 0) { base.goal += base.safety; base.safety = 0; }
  else if (sf.stage !== 'full') base.safety = Math.max(base.safety || 0, Math.min(r10(amt * 0.1), Math.max(0, sf.full - sf.bal)));
  const cap = Math.floor(amt * (p.expCap || 0) / 100);
  if (p.expNeedsSafety && sf.bal < sf.first) base.exp = 0; else base.exp = Math.min(base.exp || 0, cap);
  const others = base.safety + base.goal + base.fixed + base.plans + base.exp;
  base.free = r2(amt - others);
  if (base.free < 0) { base.plans = Math.max(0, base.plans + base.free); base.free = r2(amt - (base.safety + base.goal + base.fixed + base.plans + base.exp)); }
  if (base.free < 0) { base.goal = Math.max(0, base.goal + base.free); base.free = r2(amt - (base.safety + base.goal + base.fixed + base.plans + base.exp)); }
  return normSplit(base);
}

/* ---------- smart suggestions for the log sheet ---------- */
function suggestions(S, hour, amt, n = 6) {
  const items = txList(S).filter(t => t.type === 'spend' && !t.fixedId && !t.planId && !t.goalId && t.cat !== 'fixed').sort((a, b) => (b.at || b.day) < (a.at || a.day) ? -1 : 1).slice(0, 300);
  const g = new Map();
  items.forEach((t, i) => {
    const note = (t.note || '').trim(), k = t.cat + '|' + note.toLowerCase();
    const h = t.at ? new Date(t.at).getHours() : 12, near = Math.abs(h - hour) <= 2 ? 1.6 : 1;
    const x = g.get(k) || { cat: t.cat, note, box: txBox(t), score: 0, amts: new Map() };
    x.score += near * (1 / (1 + i / 40)); x.amts.set(t.amt, (x.amts.get(t.amt) || 0) + 1); g.set(k, x);
  });
  const out = [...g.values()].map(x => { const top = [...x.amts.entries()].sort((a, b) => b[1] - a[1])[0]; const match = amt > 0 && x.amts.has(amt) ? 3 : 1;
    return { cat: x.cat, note: x.note, box: x.box === 'free' ? 'free' : x.box, amt: top ? top[0] : null, score: x.score * match }; });
  return out.sort((a, b) => b.score - a.score).slice(0, n);
}

/* ---------- payments that repeat (to offer them as bills) ---------- */
function repeats(S) {
  const g = {};
  for (const t of txList(S)) { if (t.type !== 'spend' || t.fixedId) continue; const nm = (t.note || '').trim().toLowerCase(); if (!nm) continue; const k = t.cat + '|' + nm; (g[k] = g[k] || []).push(t); }
  const have = new Set(billsOn(S).map(b => b.name.trim().toLowerCase()));
  const out = [];
  for (const k in g) { const a = g[k], months = new Set(a.map(t => monthOf(t.day))), avg = sum(a, t => t.amt) / a.length;
    const steady = a.every(t => Math.abs(t.amt - avg) <= avg * 0.15);
    if (((months.size >= 2 && steady) || a[0].cat === 'fixed') && !have.has(a[0].note.trim().toLowerCase())) out.push({ name: a[0].note.trim(), cat: a[0].cat, amt: r2(avg), last: a.map(t => t.day).sort().pop() }); }
  return out.sort((x, y) => y.amt - x.amt);
}

const api = { pad, key, parse, add, addMonths, monday, monthOf, daysBetween, r2, r10, BOXES, OLD_JAR, defaults, normSplit, normProfile, migrateGoals,
  txList, txBox, isPayIn, splits, splitFor, activeSplit, flows, balance, balances, monthBoxes, unassigned, spentOn, spentBetween, loggedOn,
  weekBudgetAt, weekInfo, cycleEnd, daysToPayday, freeAvail, rateOn, dailyAvg, bigDay, billMonthly, nextDue, billsOn, billsDue, billsSoon, fixedSuggestion, billCover,
  plansOpen, plansDue, plansFree, goalsAll, focusGoal, monthlySpend, safetyInfo, waitDays, wishReady, oweOut, owePeople, friends,
  checkGap, paydayDue, nextPayday, suggestSplit, suggestions, repeats };
root.KOSH_CORE = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
