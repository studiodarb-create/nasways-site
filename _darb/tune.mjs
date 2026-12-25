// «التطوير الذاتي» لألعاب خلطبيصة: ضبط الصعوبة الأسبوعي.
// يقرا نتائج الأسئلة من Firestore (مجموعة answers) وقرارات المشرف (decisions)، ويحدّث:
//   sard/difficulty.json, seen/difficulty.json, ahsimha/difficulty.json, games/ops/changes.json, _darb/stats.json
// ويطبع ملخص JSON للتقرير الأسبوعي. ما يلمس أي ملف ثاني.
// التشغيل من جذر المستودع:  node _darb/tune.mjs            (يكتب الملفات)
//                          node _darb/tune.mjs --dry      (يحسب ويطبع بس)
// المجلد _darb ما ينشر على الموقع (Jekyll يتجاهل المجلدات اللي تبدأ بـ _).
import fs from 'fs';
import vm from 'vm';

const DRY = process.argv.includes('--dry');
const KEY = 'AIzaSyCr5iyh5TNqadKCOui_or3-1d7lNh6A2oA';
const PROJECT = 'sard-adfc1';
const DAY = 864e5;
const NOW = Date.now();
const TODAY = new Date(NOW + 3 * 3600e3).toISOString().slice(0, 10); // تاريخ الكويت
const CAP = 0.15; // أقصى نسبة أسئلة تتغير بلعبة وحدة بالأسبوع
const PIN_DAYS = 28; // اللي ينرجع بطلب المشرف ما يتعدل تلقائياً هالمدة

const rd = (p, d) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
const wr = (p, o) => { if (!DRY) fs.writeFileSync(p, JSON.stringify(o, null, 1) + '\n'); };
const hid = s => { let h = 0x811c9dc5; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const pct = x => '\u2066' + Math.round(x * 100) + '%\u2069'; // عزل الرقم عشان يطلع 92% مو %92

// ---------- الأسئلة الحالية (للأسماء والحدود) ----------
function questions() {
  const sard = [...rd('sard/data/countries.json', []), ...rd('sard/data/extra.json', [])]
    .map(x => ({ id: x.id, name: x.n, k: x.k, nc: x.c.length, clues: x.c, hidden: !!x.h }));
  const w1 = {}; vm.runInNewContext(fs.readFileSync('seen/data.js', 'utf8'), { window: w1 });
  const seen = w1.QS.map(r => ({ id: r[5] || hid(r[2] + '|' + r[3]), k: r[0], v: r[1], name: r[2], a: r[3] }));
  const html = fs.readFileSync('ahsimha/index.html', 'utf8');
  const blk = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(b => b.includes('window.QS'));
  const w2 = {}; vm.runInNewContext(blk, { window: w2 });
  const ahsimha = w2.QS.map(q => ({ id: q.k || hid(q.c + '|' + q.q + '|' + q.a[0][0]), seq: !!q.seq, k: q.c, name: q.q + ' (' + q.a[0][0] + '…)', a: q.a.map(x => x[0]) }));
  return { sard, seen, ahsimha };
}

// ---------- Firestore (دخول ضيف، نفس قواعد اللاعبين) ----------
async function token() {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json', referer: 'https://nasways.com/' }, body: '{"returnSecureToken":true}' });
  const j = await r.json(); if (!j.idToken) throw new Error('signUp ' + JSON.stringify(j)); return j.idToken;
}
const val = v => v == null ? null : 'integerValue' in v ? +v.integerValue : 'doubleValue' in v ? v.doubleValue : 'stringValue' in v ? v.stringValue
  : 'booleanValue' in v ? v.booleanValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(val)
  : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, val(x)])) : null;
async function since(tok, coll, after) {
  const out = []; let last = after;
  for (let page = 0; page < 200; page++) {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: coll }],
        where: { fieldFilter: { field: { fieldPath: 'at' }, op: 'GREATER_THAN', value: { integerValue: String(last) } } },
        orderBy: [{ field: { fieldPath: 'at' }, direction: 'ASCENDING' }], limit: 500 } }) });
    if (!r.ok) throw new Error(coll + ' ' + r.status + ' ' + (await r.text()).slice(0, 300));
    const docs = (await r.json()).filter(x => x.document).map(x => ({ id: x.document.name.split('/').pop(), ...val({ mapValue: x.document }) }));
    out.push(...docs); if (docs.length < 500) break; last = docs[docs.length - 1].at;
  }
  return out;
}

// ---------- التجميع ----------
function addAnswers(stats, docs) {
  let n = 0;
  for (const d of docs) {
    if (!['sard', 'seen', 'ahsimha'].includes(d.g) || !Array.isArray(d.r)) continue;
    const G = stats.games[d.g] ||= {};
    for (const x of d.r) {
      if (!x || typeof x.q !== 'string') continue;
      const s = G[x.q] ||= { n: 0, ok: 0, rep: 0 };
      if (x.rep) { s.rep++; s.newRep = (s.newRep || 0) + 1; continue; }
      n++; s.n++;
      if (d.g === 'ahsimha') {
        s.f ||= []; for (const i of (x.f || [])) if (i >= 0 && i < 40) s.f[i] = (s.f[i] || 0) + 1;
        if ((x.f || []).length) s.ok++;
      } else if (x.ok) s.ok++;
      if (d.g === 'sard' && Array.isArray(x.cl)) {
        // المعلومة بالخانة الأولى أو الثانية (500 و400): كم مرة طلعت، وكم مرة انعرفت الدولة عندها على طول
        s.e ||= {};
        x.cl.slice(0, 2).forEach((ci, j) => { if (ci < 0) return; const e = s.e[ci] ||= [0, 0]; e[0]++; if (x.ok && x.s === j + 1) e[1]++; });
      }
      if (d.g === 'seen') s.v = x.v;
    }
  }
  return n;
}
const fresh = s => ({ n: 0, ok: 0, rep: s.rep || 0 });

// ---------- القواعد ----------
function rules(game, Q, stats, tune, changes, flags) {
  const S = stats.games[game] || {}, T = tune.q, cand = [];
  const byId = Object.fromEntries(Q.map(q => [q.id, q]));
  const pinned = id => T[id] && T[id].pin && T[id].pin > TODAY;
  for (const [id, s] of Object.entries(S)) {
    const q = byId[id]; if (!q) continue;
    const t = T[id] || {}, rate = s.n ? s.ok / s.n : 0;
    if (s.newRep) {
      if (t.tr && !t.off) cand.push({ pr: 1e9, id, next: { ...t, off: 1 }, what: `انسحب سؤال تجريبي: ${q.name}`, why: `جاه بلاغ (${s.newRep})`, flag: true });
      else flags.push(`${game}: بلاغ جديد على «${q.name}» (${s.newRep}). أراجعه بقاعدة البلاغات.`);
    }
    if (t.off || pinned(id)) continue;
    if (s.n >= 30 && s.ok === 0) { cand.push({ pr: s.n, id, next: { ...t, off: 1 }, what: `انسحب مؤقتاً: ${q.name}`, why: `محد عرفه من ${s.n} مرة، ممكن فيه غلط`, flag: true }); continue; }
    if (t.tr && s.n >= 10 && !s.rep && s.ok > 0) { const nx = { ...t }; delete nx.tr; cand.push({ pr: s.n, id, next: nx, what: `صار أساسي: ${q.name}`, why: `انلعب ${s.n} مرة بدون بلاغ، انعرف ${pct(rate)}`, keep: true }); continue; }
    if (game === 'seen' && s.n >= 20) {
      const v = t.v || q.v;
      if (rate > 0.8 && v > 200) cand.push({ pr: s.n, id, next: { ...t, v: v - 200 }, what: `نزل من ${v} إلى ${v - 200}: ${q.name}`, why: `انعرف ${pct(rate)} من ${s.n} مرة` });
      else if (rate < 0.2 && v < 600) cand.push({ pr: s.n, id, next: { ...t, v: v + 200 }, what: `طلع من ${v} إلى ${v + 200}: ${q.name}`, why: `انعرف ${pct(rate)} بس من ${s.n} مرة` });
    }
    if (game === 'sard' && s.e) {
      const ord = Array.isArray(t.o) && t.o.length === q.nc ? t.o.slice() : [...Array(q.nc).keys()];
      const easy = Object.entries(s.e).filter(([, e]) => e[0] >= 8 && e[1] / e[0] >= 0.6).map(([ci]) => +ci).filter(ci => ci < q.nc);
      if (easy.length) {
        const o = [...ord.filter(i => !easy.includes(i)), ...easy]; // المعلومة اللي تفضح الدولة بدري تروح لآخر الترتيب (الأسهل)
        if (o.join() !== ord.join()) cand.push({ pr: s.n, id, next: { ...t, o }, what: `${q.name}: معلومة كانت تكشفها بدري صارت متأخرة`, why: easy.map(ci => `«${q.clues[ci]}» انعرفت عندها ${pct(s.e[ci][1] / s.e[ci][0])}`).join('، '), sard: true });
      }
    }
    if (game === 'ahsimha' && !q.seq && s.n >= 15 && s.f) { // أسئلة «أول/آخر» ترتيبها بالتسلسل، ما يتغير (قرار Nasser)
      const na = q.a.length, cur = Array.isArray(t.o) && t.o.length === na ? t.o : [...Array(na).keys()];
      const rate = i => (s.f[i] || 0) / s.n;
      const want = cur.slice().sort((a, b) => rate(b) - rate(a) || cur.indexOf(a) - cur.indexOf(b)); // الأكثر انعرافاً = 100
      const moved = want.filter((a, pos) => Math.abs(cur.indexOf(a) - pos) >= 2);
      if (moved.length) cand.push({ pr: s.n, id, next: { ...t, o: want }, what: `${q.name}: انعاد ترتيب نقاط الإجابات`, why: moved.slice(0, 3).map(a => `«${q.a[a]}» ${(cur.indexOf(a) + 1) * 100} ← ${(want.indexOf(a) + 1) * 100}`).join('، ') });
    }
  }
  // الحد الأسبوعي: الأكثر لعباً أول، والسحب بسبب بلاغ دايماً يمشي
  const cap = Math.max(1, Math.floor(Q.filter(q => !q.hidden).length * CAP));
  cand.sort((a, b) => b.pr - a.pr);
  let used = 0;
  for (const c of cand) {
    if (c.pr < 1e9 && used >= cap) { flags.push(`${game}: وصلنا الحد الأسبوعي (${cap})، تأجل: ${c.what}`); continue; }
    if (c.pr < 1e9) used++;
    const prev = T[c.id] ? { ...T[c.id] } : null;
    T[c.id] = c.next; if (!Object.keys(T[c.id]).length) delete T[c.id];
    if (!c.keep) S[c.id] = fresh(S[c.id]); // نبدأ العد من جديد بعد أي تعديل
    changes.push({ id: `${TODAY}-${game}-${c.id}`, game, q: c.id, what: c.what, why: c.why, prev, next: T[c.id] || null });
    if (c.flag) flags.push(`${game}: ${c.what} (${c.why})`);
  }
}

// ---------- التشغيل ----------
const Q = questions();
const stats = rd('_darb/stats.json', { lastAt: 0, lastDecAt: 0, games: {} });
const tunes = Object.fromEntries(['sard', 'seen', 'ahsimha'].map(g => [g, rd(`${g}/difficulty.json`, { v: 1, q: {} })]));
const log = rd('games/ops/changes.json', { updated: '', runs: [], queue: [] });
// DARB_FAKE=ملف.json للتجربة بدون Firestore: {"answers":[...],"decisions":[...]}
const FAKE = process.env.DARB_FAKE ? rd(process.env.DARB_FAKE, null) : null;
const tok = FAKE ? null : await token();
const ans = FAKE ? FAKE.answers.filter(d => d.at > (stats.lastAt || 0)) : await since(tok, 'answers', stats.lastAt || 0);
const decs = FAKE ? FAKE.decisions.filter(d => d.at > (stats.lastDecAt || 0)) : await since(tok, 'decisions', stats.lastDecAt || 0);
Object.values(stats.games).forEach(G => Object.values(G).forEach(s => delete s.newRep));
const played = addAnswers(stats, ans);
if (ans.length) stats.lastAt = Math.max(...ans.map(d => d.at || 0));
if (decs.length) stats.lastDecAt = Math.max(...decs.map(d => d.at || 0));

const changes = [], flags = [], approved = [], rejected = [];
// قرارات المشرف أول: «ارجع» يرجّع التعديل ويثبته 4 أسابيع، «وافق/ارفض» لطابور المراجعة
for (const d of decs) {
  if (d.act === 'revert') {
    const c = log.runs.flatMap(r => r.changes || []).find(x => x.id === d.ref);
    if (!c || c.reverted) continue;
    const T = tunes[c.game].q, pin = new Date(NOW + PIN_DAYS * DAY).toISOString().slice(0, 10);
    T[c.q] = { ...(c.prev || {}), pin }; c.reverted = TODAY;
    changes.push({ id: `${TODAY}-undo-${c.id}`, game: c.game, q: c.q, what: `رجّعت بطلبك: ${c.what}`, why: 'ما يتعدل تلقائياً لين ' + pin, prev: c.next, next: T[c.q], undo: false });
  } else {
    const p = (log.queue || []).find(x => x.id === d.ref);
    if (p && !p.done) (d.act === 'approve' ? approved : rejected).push(p.id);
  }
}
// أي سؤال جديد (ما كان موجود بالتشغيل اللي قبل) يدخل «تجريبي» تلقائياً
const added = {};
stats.known ||= {};
for (const g of ['sard', 'seen', 'ahsimha']) {
  const ids = Q[g].filter(q => !q.hidden).map(q => q.id);
  if (!stats.known[g]) { stats.known[g] = ids; continue; } // أول تشغيل: كل الموجود أساسي
  const known = new Set(stats.known[g]);
  added[g] = Q[g].filter(q => !q.hidden && !known.has(q.id)).map(q => q.name);
  for (const q of Q[g]) if (!q.hidden && !known.has(q.id)) tunes[g].q[q.id] = { ...(tunes[g].q[q.id] || {}), tr: 1 };
  stats.known[g] = ids;
}
for (const g of ['sard', 'seen', 'ahsimha']) rules(g, Q[g], stats, tunes[g], changes, flags);

const per = Object.fromEntries(['sard', 'seen', 'ahsimha'].map(g => [g, ans.filter(d => d.g === g).reduce((n, d) => n + (d.r || []).filter(x => !x.rep).length, 0)]));
const summary = { date: TODAY, answersDocs: ans.length, questionsPlayed: played, perGame: per, decisions: decs.length, newTrial: added, changes, flags, approved, rejected };
if (!DRY) {
  for (const g of Object.keys(tunes)) { tunes[g].v = 1; tunes[g].at = TODAY; wr(`${g}/difficulty.json`, tunes[g]); }
  log.updated = TODAY;
  if (log.runs[0] && log.runs[0].id === TODAY) { const r = log.runs[0]; r.flags = [...(r.flags || []), ...flags]; r.changes = [...(r.changes || []), ...changes]; }
  else log.runs.unshift({ id: TODAY, date: TODAY, points: [], flags, changes });
  log.runs = log.runs.slice(0, 26);
  wr('games/ops/changes.json', log);
  wr('_darb/stats.json', stats);
}
console.log(JSON.stringify(summary, null, 1));
