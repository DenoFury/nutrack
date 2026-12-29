const KEY = 'fittrack-v2', $ = s => document.querySelector(s);
const DN = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], CATS = ['Breakfast','Lunch','Dinner','Snacks'];
const MUS = ['Chest','Back','Shoulders','Biceps','Triceps','Forearms','Abs','Quads','Hamstrings','Glutes','Calves'];
const GUESS = [[/leg curl|hamstring|romanian|rdl|stiff/i,'Hamstrings'],[/hip thrust|glute|bridge/i,'Glutes'],[/calf/i,'Calves'],[/squat|leg press|lunge|leg ext/i,'Quads'],
  [/tricep|pushdown|skull|dip|close.?grip/i,'Triceps'],[/curl/i,'Biceps'],[/wrist|forearm|farmer/i,'Forearms'],[/crunch|plank|sit.?up|abs|leg raise/i,'Abs'],
  [/shoulder|overhead|lateral|raise|face pull|military|shrug|arnold/i,'Shoulders'],[/bench|chest|fly|push.?up|pec|press|incline/i,'Chest'],[/row|pulldown|pull.?up|chin|lat |deadlift|back/i,'Back']];
// Names the list above gets wrong, such as Chest for "Chest supported row" or Biceps for "Wrist curl"
const GUESS1 = [[/calf|calves/i,'Calves'],[/rear.?delt|rear.*(fly|raise)|reverse.*(fly|flye|pec|deck)|bent.?over.*(raise|fly)|upright.*row/i,'Shoulders'],[/wrist|forearm|farmer/i,'Forearms'],
  [/knee raise|leg raise|curl.?up/i,'Abs'],[/^(?!.*tricep).*(\brows?\b|pull.?down)/i,'Back']];
const guess0 = n => (GUESS.find(([r]) => r.test(n)) || [0, ''])[1], guess = n => (GUESS1.find(([r]) => r.test(n)) || [0, ''])[1] || guess0(n);
// If the saved muscle is only that old wrong guess, your stats use the better one. Nothing you saved is changed.
const musOf = (n, m) => m && m === guess0(n) && guess(n) !== m ? guess(n) : m;
const uid = () => Math.random().toString(36).slice(2, 9);
const mk = (name, list) => ({id:uid(), name, ex:list.map(([n, sets, reps, kg]) => ({id:uid(), name:n, m:guess(n), s:[...Array(sets)].map((_, i) => ({kg:Array.isArray(kg) ? kg[i] : kg, reps}))}))});
const fresh = () => ({ goals:{kcal:2200, water:2500, protein:140, carbs:250, fat:70, rest:90, sets:10, bar:20, deload:10, rate:0}, bw:{}, days:{}, done:{}, log:{}, sel:{}, sched:{}, last:'', saved:[], hdone:{},
  rpe:{}, ses:{}, dl:'', dko:{}, meas:{}, tgt:[], recs:[], dty:{}, dg:{on:false, set:false, kcal:0, protein:0, carbs:0, fat:0, x:{}},
  habits:[{id:uid(), name:'Take creatine'}, {id:uid(), name:'Sleep 7+ hours'}, {id:uid(), name:'10,000 steps'}],
  routines:[mk('Push day', [['Bench press',4,8,[50,60,60,65]],['Overhead press',3,10,35],['Incline dumbbell press',3,10,22],['Triceps pushdown',3,12,25]]),
            mk('Pull day', [['Deadlift',3,5,90],['Lat pulldown',4,10,50],['Seated cable row',3,10,45],['Barbell curl',3,12,25]])] });
const MAXB = 1.5e6, MAXS = 24, MAXA = 6, DATE = /^\d{4}-\d{2}-\d{2}$/, IDK = k => /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(k);
const sidk = s => String(s == null ? '' : s).replace(/[^A-Za-z0-9_-]/g, '').replace(/^_+/, '').slice(0, 40), sid = s => sidk(s) || uid();
const str = (s, n = 80) => String(s == null ? '' : s).slice(0, n), nn = (v, d = 0) => Number.isFinite(+v) ? +v : d, pos = v => Math.max(0, nn(v));
const arr = a => Array.isArray(a) ? a : [], obj = o => (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
const dict = (o, keep, f) => Object.fromEntries(Object.entries(obj(o)).filter(([k]) => keep(k)).map(([k, v]) => [k, f(v)]));
const rpeV = v => { v = Math.round(nn(v) * 2) / 2; return v >= 5 && v <= 10 ? v : 0; };   // RPE 5 to 10, 0 means not rated
const item = i => { i = obj(i); return {n:str(i.n), kcal:pos(i.kcal), p:pos(i.p), cb:pos(i.cb), f:pos(i.f)}; };
const MEAS = {waist:'Waist', chest:'Chest', arms:'Upper arm', shoulders:'Shoulders', hips:'Hips', thighs:'Thigh', calves:'Calf', neck:'Neck'};
const ritem = i => { i = obj(i); const o = item(i), p = i.per; if (!p || typeof p !== 'object') return o; return {...o, q:Math.min(pos(i.q), 1e5), u:i.u === 'ml' ? 'ml' : 'g', per:{kcal:pos(p.kcal), p:pos(p.p), cb:pos(p.cb), f:pos(p.f)}}; };
const cleanRc = r => { r = obj(r); const g = obj(r.log); return {id:sidk(r.id), n:str(r.n, 60), por:Math.min(100, Math.max(0, nn(r.por))), items:arr(r.items).slice(0, 40).map(ritem), ...(r.sv ? {sv:1} : {}), ...(DATE.test(String(g.d)) ? {log:{d:g.d, id:sid(g.id)}} : {})}; };
// The products inside a logged meal, kept small: [name, amount, g or ml, then kcal, protein, carbs, fat per 100], or [name, kcal, protein, carbs, fat] when the weight is not known.
const cleanIng = a => arr(a).slice(0, 40).map(x => { x = arr(x); return x.length > 5 ? [str(x[0]), Math.min(pos(x[1]), 1e5), x[2] === 'ml' ? 'ml' : 'g', ...[3, 4, 5, 6].map(i => pos(x[i]))] : [str(x[0]), ...[1, 2, 3, 4].map(i => pos(x[i]))]; }).filter(x => x[0]);
// Rebuilds the whole data object from known fields only, so imported or cloud data can never inject markup or odd keys.
function sanitize(raw){
  const o = obj(raw), F = fresh(), g = obj(o.goals);
  const legacy = e => { e = obj(e); if (!Array.isArray(e.s)) e.s = [...Array(Math.min(10, nn(e.sets, 3)))].map(() => ({kg:e.kg, reps:e.reps || 10})); return e; };
  // A set marked dp is a drop set: it follows the set before it with no rest. The first set can never be a drop.
  const sets = L => { const s = L.slice(0, MAXS).map((s, i) => ({kg:pos(obj(s).kg), reps:Math.max(1, nn(obj(s).reps, 1)), dp:i > 0 && !!obj(s).dp})); return s.length ? s : [{kg:0, reps:10, dp:false}]; };
  const variant = e => { e = legacy(e); const nm = str(e.name, 60); return {name:nm, m:e.m === undefined ? guess(nm) : (MUS.includes(e.m) ? e.m : ''), s:sets(e.s)}; };
  return {
    goals: Object.fromEntries(Object.entries(F.goals).map(([k, d]) => { const v = g[k] === undefined ? d : nn(g[k], d), c = (lo, hi) => Math.min(hi, Math.max(lo, v));
      return [k, k === 'rest' ? Math.round(c(0, 600)) : k === 'rate' ? Math.round(c(-1.5, 1.5) * 100) / 100 : k === 'sets' ? Math.round(c(0, 40)) : k === 'bar' || k === 'deload' ? c(0, 50) : Math.max(0, v)]; })),
    bw: Object.fromEntries(Object.entries(dict(o.bw, k => DATE.test(k), v => Math.round(Math.min(pos(v), 700) * 10) / 10)).filter(([, v]) => v > 0)),
    routines: (o.routines === undefined ? F.routines : arr(o.routines)).slice(0, 50).map(r => { r = obj(r);
      return {id:sid(r.id), name:str(r.name, 60), ex:arr(r.ex).slice(0, 60).map(e => ({id:sid(obj(e).id), ...variant(e), alts:arr(obj(e).alts).slice(0, MAXA).map(variant).filter(a => a.name), ss:!!obj(e).ss}))}; }),
    habits: (o.habits === undefined ? F.habits : arr(o.habits)).slice(0, 50).map(h => ({id:sid(obj(h).id), name:str(obj(h).name, 60)})),
    saved: arr(o.saved).slice(0, 300).map(x => ({id:sid(obj(x).id), n:str(obj(x).n, 60), items:arr(obj(x).items).slice(0, 40).map(item)})),
    days: dict(o.days, k => DATE.test(k), v => ({meals:arr(obj(v).meals).slice(0, 300).map(m => { const g = cleanIng(obj(m).ing); return {id:sid(obj(m).id), c:CATS.includes(obj(m).c) ? m.c : 'Snacks', ...item(m), ...(g.length ? {ing:g} : {})}; }), water:arr(obj(v).water).slice(0, 200).map(pos)})),
    done: dict(o.done, k => DATE.test(k), v => dict(v, IDK, a => arr(a).slice(0, MAXS).map(Boolean))),
    log: dict(o.log, k => DATE.test(k), v => dict(v, IDK, x => { x = obj(x); return {n:str(x.n, 60), m:MUS.includes(x.m) ? x.m : '', r:str(x.r, 60), s:arr(x.s).slice(0, MAXS).map((s, i) => ({kg:pos(obj(s).kg), reps:pos(obj(s).reps), d:!!obj(s).d, dp:i > 0 && !!obj(s).dp, rpe:rpeV(obj(s).rpe)}))}; })),
    sel: dict(o.sel, k => DATE.test(k), sidk), sched: dict(o.sched, k => /^[0-6]$/.test(k), sidk), last: sidk(o.last),
    hdone: dict(o.hdone, k => DATE.test(k), a => arr(a).slice(0, 60).map(sidk)),
    rpe: dict(o.rpe, k => DATE.test(k), v => dict(v, IDK, a => arr(a).slice(0, MAXS).map(rpeV))),
    ses: dict(o.ses, k => DATE.test(k), v => { v = obj(v); const t0 = pos(v.t0), t1 = pos(v.t1); return {t0, t1:t1 >= t0 && t1 - t0 < 6 * 3600e3 ? t1 : t0, note:str(v.note, 500)}; }),
    dl: DATE.test(String(o.dl)) ? o.dl : '', dko: dict(o.dko, k => DATE.test(k), v => dict(v, IDK, a => arr(a).slice(0, MAXS).map(x => x == null ? null : Math.min(pos(x), 1000)))),
    meas: Object.fromEntries(Object.entries(dict(o.meas, k => DATE.test(k), v => Object.fromEntries(Object.entries(dict(v, k => Object.prototype.hasOwnProperty.call(MEAS, k), x => Math.round(Math.min(pos(x), 300) * 10) / 10)).filter(([, x]) => x > 0)))).filter(([, v]) => Object.keys(v).length)),
    tgt: arr(o.tgt).slice(0, 50).map(g => { g = obj(g); return {id:sid(g.id), n:str(g.n, 60), kg:Math.min(pos(g.kg), 1000), reps:Math.min(30, Math.max(1, Math.round(nn(g.reps, 1)))), by:DATE.test(String(g.by)) ? g.by : ''}; }).filter(g => g.n && g.kg > 0),
    recs: arr(o.recs).slice(0, 200).map(x => { const c = cleanRc(x); return {id:sid(obj(x).id), n:c.n, por:c.por, items:c.items}; }).filter(x => x.n && x.por > 0 && x.items.length),
    dty: dict(o.dty, k => DATE.test(k) && ['t', 'r'].includes(o.dty[k]), v => v),
    dg: (d => ({on:!!d.on, set:!!d.set, kcal:pos(d.kcal), protein:pos(d.protein), carbs:pos(d.carbs), fat:pos(d.fat), x:dict(d.x, IDK, v => Math.min(500, Math.round(pos(v))))}))(obj(o.dg))
  };
}
let S;
try { const raw = localStorage.getItem(KEY); S = sanitize(raw && raw.length < MAXB ? JSON.parse(raw) : null); } catch(e) { S = sanitize(null); }
let lastSaved = JSON.stringify(S);
const store = () => { lastSaved = JSON.stringify(S); try { localStorage.setItem(KEY, lastSaved); } catch(e){} };
// Only a real change to your data counts as an edit. Switching tabs or days saves nothing and syncs nothing.
const save = () => { const j = JSON.stringify(S); if (j === lastSaved) return; try { localStorage.setItem(KEY, j); } catch(e){} lastSaved = j; markDirty(); };

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const iso = d => new Date(d.getTime() - d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
const dt = s => new Date(s + 'T12:00:00');
const add = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
const wd = s => (dt(s).getDay() + 6) % 7;
let fx = [], cur = iso(new Date()), view = 'dash', rng = 7, sq = '', results = [], status = '';

// ---------- Keep what you were doing (half-typed forms, tab, date, scroll, open popup) ----------
// Phones can unload a web app while it is in the background, and a redraw can also wipe typed text. Drafts are saved as you type.
const NAVK = 'fittrack-nav', DRAFTK = 'fittrack-draft', VIEWS = ['dash', 'food', 'train', 'prog', 'lg', 'set'], DRAFT_FORMS = ['mf', 'sf', 'ef', 'rf', 'hf', 'bf', 'lc', 'lj', 'mz', 'tg', 'rc'];
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k)); } catch(e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e) {} };
let draft = (() => { const d = lsGet(DRAFTK), f = {}; if (d && Date.now() - nn(d.t) < 2 * 3600e3) Object.entries(obj(d.f)).forEach(([k, v]) => { if (/^[a-z]{2}:[A-Za-z0-9_-]{1,20}$/.test(k) && typeof v === 'string') f[k] = v.slice(0, 200); }); return {t:Date.now(), f, sheet:d && Date.now() - nn(d.t) < 2 * 3600e3 ? d.sheet : null}; })();
const persistDraft = () => { draft.t = Date.now(); lsSet(DRAFTK, draft); };
const fieldKey = el => el && el.form && DRAFT_FORMS.includes(el.form.id) && !['password', 'file', 'submit', 'button'].includes(el.type) && (el.name || el.id) ? el.form.id + ':' + (el.name || el.id) : '';
const forgetDraft = id => { Object.keys(draft.f).forEach(k => { if (k.startsWith(id + ':')) delete draft.f[k]; }); persistDraft(); };
function applyDraft(){ document.querySelectorAll('#view form input, #view form select').forEach(el => { const k = fieldKey(el), v = draft.f[k];
  if (!k || typeof v !== 'string' || v === el.value) return; if (el.tagName === 'SELECT' && ![...el.options].some(o => o.value === v)) return; el.value = v; }); }
document.addEventListener('input', e => { const k = fieldKey(e.target); if (k) { draft.f[k] = String(e.target.value).slice(0, 200); persistDraft(); } }, true);
const saveNav = () => lsSet(NAVK, {v:view, d:cur, y:Math.round(scrollY), t:Date.now()});
let resumeY = 0;
{ const n = lsGet(NAVK); if (n && Date.now() - nn(n.t) < 30 * 60e3 && VIEWS.includes(n.v) && DATE.test(String(n.d))) { view = n.v; cur = n.d; resumeY = Math.max(0, nn(n.y)); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNav(); });
addEventListener('pagehide', saveNav);

const get = d => S.days[d] || {meals:[], water:[]};
const day = () => S.days[cur] || (S.days[cur] = {meals:[], water:[]});
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const tot = (d, k) => sum(get(d).meals, m => m[k] || 0), kc = d => tot(d, 'kcal'), wt = d => sum(get(d).water, x => x);
const rt = () => S.routines.find(r => r.id === (S.sel[cur] || S.sched[wd(cur)] || S.last)) || S.routines[0];
const plan = () => (rt() || {ex:[]}).ex, exOf = id => plan().find(x => x.id === id);
const dn = (d, e) => { const v = (S.done[d] || {})[e.id]; return Array.isArray(v) ? v.filter(Boolean).length : 0; };
const pct = (v, g) => g ? v / g : 0;
// Deload week: 7 days from the day you start it, every weight shows lighter (Settings sets by how much).
// Weights you change that week are kept for that day only, so your normal numbers are untouched.
const dlOn = (d = cur) => !!S.dl && d >= S.dl && d < add(S.dl, 7) && S.goals.deload > 0;
const r25 = kg => Math.round(kg / 2.5) * 2.5, r05 = kg => Math.round(kg * 2) / 2;
const kgOf = (e, i, d = cur) => { const s = e.s[i]; if (!s) return 0; if (!dlOn(d)) return s.kg; const o = ((S.dko[d] || {})[e.id] || [])[i];
  if (o != null) return o; const k = s.kg * (1 - S.goals.deload / 100); return s.kg >= 40 ? r25(k) : r05(k); };
const logEx = e => { const v = (S.done[cur] || {})[e.id] || [], R = (S.rpe[cur] || {})[e.id] || [], L = S.log[cur] || (S.log[cur] = {});
  if (!v.some(Boolean)) { delete L[e.id]; return; }
  L[e.id] = {n:e.name, m:e.m, r:(rt() || {}).name, s:e.s.map((s, i) => ({kg:kgOf(e, i), reps:s.reps, d:!!v[i], dp:!!s.dp, rpe:v[i] ? R[i] || 0 : 0}))}; };
// Workout duration: the time from your first to your last ticked set today.
const sesMark = () => { if (cur !== iso(new Date())) return; const n = Date.now(), s = S.ses[cur] || (S.ses[cur] = {t0:0, t1:0, note:''}); if (!s.t0 || n - s.t1 > 3 * 3600e3) s.t0 = n; s.t1 = n; };
const durMin = d => { const s = S.ses[d]; return s && s.t0 && s.t1 > s.t0 ? Math.round((s.t1 - s.t0) / 6e4) : 0; };
// Supersets: an exercise with ss is linked to the next one. A group is a run of linked exercises.
const group = e => { const P = plan(), i = P.indexOf(e); if (i < 0) return [e]; let a = i, b = i; while (a > 0 && P[a - 1].ss) a--; while (b < P.length - 1 && P[b].ss) b++; return P.slice(a, b + 1); };
const doneArr = e => (S.done[cur] || {})[e.id] || [];
// Rest only after a drop chain ends, and in a superset only once every exercise in it has done this round.
const restDue = (x, i) => { const nx = x.s[i + 1]; if (nx && nx.dp && !doneArr(x)[i + 1]) return false; return group(x).every(o => o === x || !o.s[i] || doneArr(o)[i]); };
const isDB = n => /dumbbell|\bdbs?\b|kettlebell/i.test(n);
const isBar = n => !isDB(n) && !/cable|machine|pushdown|pulldown|pull.?up|chin|dip|push.?up|plank|crunch|band|leg press|leg ext|leg curl|fly|raise|smith/i.test(n);
// Suggest the next step when every work set hit its reps last time (and none was a true max effort).
function nextHint(e, L){
  if (!L || dlOn() || dn(cur, e)) return null;
  const M = e.s.map((s, i) => [s, i]).filter(([s]) => !s.dp); if (!M.length || !(Math.max(...M.map(([s]) => s.kg)) > 0)) return null;
  const ok = M.every(([s, i]) => { const p = L.s[i]; return p && p.d && !p.dp && p.reps >= s.reps && p.kg >= s.kg && (p.rpe || 0) < 10; });
  return ok ? (isDB(e.name) ? 'rep' : 'kg') : null;
}
// Warm-up ramp for the first exercise of each muscle in the routine; guidance only, never counted.
function warmups(e){
  if (!prefs.warm || dlOn()) return ''; const P = plan(), i = P.indexOf(e); if (i < 0 || (e.m && P.slice(0, i).some(o => musOf(o.name, o.m) === musOf(e.name, e.m)))) return '';
  const top = Math.max(0, ...e.s.filter(s => !s.dp).map(s => s.kg)); if (top < 20) return '';
  const rr = isDB(e.name) ? k => Math.max(2, Math.round(k / 2) * 2) : k => Math.max(isBar(e.name) ? S.goals.bar : 0, r25(k));
  const L = [[.5, 10], [.7, 5], [.85, 3]].map(([p, r]) => [rr(top * p), r]).filter(([k], j, a) => k < top && (!j || k > a[j - 1][0]));
  return L.length ? `<p class="wu"><b>Warm-up</b> ${L.map(([k, r]) => k + ' × ' + r).join(' · ')}</p>` : '';
}
const PL = [25, 20, 15, 10, 5, 2.5, 1.25];
function plates(kg){
  const bar = S.goals.bar; if (!(bar > 0) || !(kg > 0)) return ''; if (kg < bar) return 'Less than the ' + bar + ' kg bar';
  let side = (kg - bar) / 2; const out = []; PL.forEach(p => { while (side >= p - 1e-9) { out.push(p); side -= p; } });
  return 'Per side on a ' + bar + ' kg bar: ' + (out.length ? out.join(' + ') : 'just the bar') + (side > .01 ? ' (' + Math.round(side * 200) / 100 + ' kg each side can\'t be made)' : '');
}
// "Last time" is found by exercise name, so swapping to an alternative shows that alternative's own history.
const lastOf = e => { const k = exKey(e.name), hit = x => x && exKey(x.n) === k && x.s.some(s => s.d);
  const d = Object.keys(S.log).filter(d => d < cur && Object.values(S.log[d]).some(hit)).sort().pop();
  return d ? (hit(S.log[d][e.id]) ? S.log[d][e.id] : Object.values(S.log[d]).find(hit)) : null; };
const dropKg = kg => Math.max(0, Math.round(kg * .75 / 2.5) * 2.5);
function muscles(days){ const v = {}, n = {};
  for (let i = 0; i < days; i++) Object.values(S.log[add(cur, -i)] || {}).forEach(x => { const m = musOf(x.n, x.m); x.s.forEach(s => { if (s.d && m) { v[m] = (v[m] || 0) + (s.kg * s.reps || s.reps); n[m] = (n[m] || 0) + 1; } }); });
  return {v, n}; }
const ring = (p, c, big, sub, cls = '') => `<svg viewBox="0 0 100 100" class="ring ${p >= 1 ? 'full ' : ''}${cls}" style="--c:${c}" role="img" aria-label="${big} ${sub}">
<circle cx="50" cy="50" r="42"/>${p >= 1 ? '<defs><filter id="gl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5"/></filter></defs><circle class="glow" cx="50" cy="50" r="42"/>' : ''}<circle class="v" cx="50" cy="50" r="42" transform="rotate(-90 50 50)" style="stroke:${c};stroke-dasharray:${Math.min(1,p)*263.9} 263.9"/>
<text x="50" y="52" text-anchor="middle">${big}</text><text class="s" x="50" y="65" text-anchor="middle">${sub}</text></svg>`;
function bars(fn, goal, color){
  const ds = [...Array(7)].map((_, i) => add(cur, i - 6)), vs = ds.map(d => fn(d)), G = ds.map(d => typeof goal === 'function' ? goal(d) : goal), same = G.every(x => x === G[0]), max = Math.max(...G, ...vs, 1);
  return `<div class="plot">${vs.map((v, i) => `<i class="${ds[i]===cur?'on':''}" style="height:${v/max*100}%;background:${color};--i:${i}" title="${v}"></i>`).join('')}${same ? `<hr style="bottom:${G[0]/max*100}%">` : G.map((x, i) => `<hr style="bottom:${x/max*100}%;width:calc((100% - 48px)/7);left:calc(${i}*((100% - 48px)/7 + 8px));right:auto">`).join('')}</div>
<div class="lbl">${ds.map(d => `<span>${DN[wd(d)][0]}</span>`).join('')}</div>`; }
const mbar = (l, v, g, c) => `<div class="mb"><span>${l} <b>${Math.round(v)}</b> / ${g} g</span><div class="bar"><i style="width:${Math.min(100, pct(v,g)*100)}%;background:${c}"></i></div></div>`;
const num = (n, ph, extra = '') => `<input name="${n}" type="number" min="0" step="any" placeholder="${ph}" ${extra}>`;

const V = {
  dash(){
    const g = dayGoals(), k = kc(cur), w = wt(cur), ex = plan(), t = sum(ex, e => e.s.length), d = sum(ex, e => dn(cur, e)), left = g.kcal - k, hd = S.hdone[cur] || [], hn = S.habits.filter(h => hd.includes(h.id)).length;
    return `<div class="grid">${weekSummary()}
<div class="card"><h3>Calories</h3>${ring(pct(k,g.kcal), left<0?'var(--bad)':'var(--kcal)', Math.abs(left), left<0?'kcal over':'kcal left')}
<p class="det">${k} eaten of ${g.kcal}<br>P ${Math.round(tot(cur,'p'))}/${g.protein}, C ${Math.round(tot(cur,'cb'))}/${g.carbs}, F ${Math.round(tot(cur,'f'))}/${g.fat} g</p>${dayTag()}</div>
<div class="card"><h3>Water</h3>${ring(pct(w,g.water), 'var(--water)', +(w/1000).toFixed(2), 'of ' + +(g.water/1000).toFixed(2) + ' L', 'wr')}
<div class="acts"><button data-act="water" data-ml="250">+250 ml</button><button data-act="water" data-ml="500">+500 ml</button><button class="ghost" data-act="undo">Undo</button></div></div>
<div class="card"><h3>Training${rt() ? ': ' + esc(rt().name) : ''}</h3>${ring(pct(d,t), 'var(--train)', t ? d + '/' + t : 'Rest', t ? 'sets done' : 'no plan')}
<p class="det">${ex.length ? ex.map(e => esc(e.name)).join(', ') : 'Create a routine in Training.'}</p>
<div class="acts" style="margin-top:10px"><button class="ghost" data-act="nav" data-v="train">Open workout</button></div></div>
<div class="card"><div class="sh"><h3>Daily checklist</h3><span>${hn}/${S.habits.length}</span></div>${S.habits.length ? S.habits.map(h => `<label class="chk"><input type="checkbox" data-act="hab" data-id="${h.id}" ${hd.includes(h.id)?'checked':''}>${esc(h.name)}</label>`).join('') : '<p class="empty">Add daily goals in Settings.</p>'}</div>
${streakCard()}${quickCard()}
<div class="card wide"><h3>Last 7 days</h3><div class="two">
<div><h4>Calories (dashed line is your goal)</h4>${bars(kc, d => dayGoals(d).kcal, 'var(--kcal)')}</div>
<div><h4>Water</h4>${bars(wt, g.water, 'var(--water)')}</div></div></div></div>`;
  },
  food(){
    const h = new Date().getHours(), def = h < 11 ? 0 : h < 16 ? 1 : h < 21 ? 2 : 3, m = get(cur).meals, g = dayGoals();
    return `<div class="card"><div class="sh"><h3>Today</h3><span>${kc(cur)} / ${g.kcal} kcal</span></div><div class="three">${mbar('Protein', tot(cur,'p'), g.protein, 'var(--kcal)')}${mbar('Carbs', tot(cur,'cb'), g.carbs, 'var(--water)')}${mbar('Fat', tot(cur,'f'), g.fat, 'var(--train)')}</div>${protKg()}${dayTag()}</div>${rcForm()}
<div class="card">${rcE ? '' : `<button class="scan-cta" data-act="scan"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M7 8v8M10 8v8M13.5 8v8M17 8v8"/></svg>Scan a barcode</button>
<button class="ghost mkm" data-act="rcnew">+ Create a meal</button>`}
<p class="or">${rcE ? 'Search a product for your meal' : 'or search any food'}</p><form id="sf" class="row"><input name="q" placeholder="Banana, eggs or a product" value="${esc(sq)}" style="flex:1 1 200px" required aria-label="Search foods"><button class="pri">Search</button></form>
<div id="sfB">${basicHits(foodQ())}</div><div id="sfP">${status ? `<p class="empty" style="margin-top:10px" role="status">${status}</p>` : ''}${results.length ? '<h4 class="fh">Packaged products</h4>' : ''}${results.map((r, i) => `<button class="li res" data-act="pickr" data-i="${i}"><span class="g">${esc(r.n)}<small>${r.brand ? esc(r.brand) + ' · ' : ''}per 100 ${r.liquid ? 'ml' : 'g'}: ${r.k} kcal, P ${r.p}, C ${r.cb}, F ${r.f}</small></span></button>`).join('')}</div></div>
${basicCard()}
<form id="mf" class="card row"><h3 style="flex:1 1 100%;margin:0">Add by hand</h3><select name="c" aria-label="Meal">${mealOpts(rcE ? REC : CATS[def])}</select>
<input name="n" placeholder="Food, e.g. Greek yoghurt" required>${num('k','kcal','required')}${num('p','Protein g')}${num('cb','Carbs g')}${num('f','Fat g')}<button class="pri">Add food</button></form>
${recentCard()}
${savedCard()}
${recCard()}` +
    CATS.map(c => { const l = m.filter(x => x.c === c);
      return `<div class="card"><div class="sh"><h3>${c}</h3><span>${Math.round(sum(l, x => x.kcal))} kcal ${l.length > 1 ? `<button class="ghost sm" data-act="savem" data-c="${c}">Save as meal</button>` : ''}</span></div>` +
      (l.length ? l.map(x => `<div class="li"><button class="g gb" data-act="edm" data-id="${x.id}" aria-label="Edit ${esc(x.n)}">${esc(x.n)}<small>P ${x.p||0}, C ${x.cb||0}, F ${x.f||0}</small>${ingOf(x) ? `<small class="igl">${esc(ingTxt(ingOf(x)))}</small>` : ''}</button><b>${x.kcal}</b><button class="x" data-act="edm" data-id="${x.id}" aria-label="Edit ${esc(x.n)}">✎</button><button class="x" data-act="savei" data-id="${x.id}" aria-label="Save ${esc(x.n)} to my foods">☆</button><button class="x" data-act="delm" data-id="${x.id}" aria-label="Delete ${esc(x.n)}">×</button></div>`).join('') : '<p class="empty">Nothing added yet.</p>') + '</div>'; }).join('');
  },
  train(){
    const ix = prIndex(), R = S.routines, r = rt(), ex = r ? r.ex : [], isDone = e => dn(cur, e) >= e.s.length, fin = ex.filter(isDone).length, dur = durMin(cur), ses = S.ses[cur] || {};
    return `<div class="rts">${R.map(x => `<button class="rt ${r && x.id === r.id ? 'on' : ''}" data-act="pick" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div>` +
    (dlOn() ? `<div class="card dl"><div class="sh"><h3>Deload week</h3><button class="ghost sm" data-act="dlend">End deload</button></div><p class="note" style="margin:6px 0 0">Weights are shown ${S.goals.deload}% lighter until ${esc(dt(add(S.dl, 6)).toLocaleDateString('en-GB', {weekday:'short', day:'numeric', month:'short'}))}. What you change this week stays in this week; your normal numbers come back after.</p></div>` : '') +
    (r ? `<div class="card"><div class="sh"><h3>${esc(r.name)}</h3><span>${fin} of ${ex.length} done${dur ? ' · ' + dur + ' min' : ''}</span></div>` +
      (ex.length ? ex.map(e => { const ok = isDone(e), dd = doneArr(e), RP = (S.rpe[cur] || {})[e.id] || [], L = lastOf(e), pri = prSetIdx(ix, e), alts = e.alts || [], G = group(e), hint = nextHint(e, L);
        const vs = alts.length ? [{n:e.name, j:-1}, ...alts.map((a, j) => ({n:a.name, j}))].sort((a, b) => a.n.localeCompare(b.n)) : [];
        const top = Math.max(0, ...e.s.filter(s => !s.dp).map(s => s.kg)), gi = G.indexOf(e), gl = G.length > 1 && gi === G.length - 1;
        let no = 0;
        return `<div class="ex ${ok ? 'fin' : ''}${G.length > 1 ? ' inss' + (gi === 0 ? ' ssf' : '') + (gl ? ' ssl' : '') : ''}">${G.length > 1 ? `<small class="sstag">Superset ${gi + 1} of ${G.length}${gl ? ' · rest after this one' : ' · go straight to ' + esc(G[gi + 1].name)}</small>` : ''}<div class="top"><strong>${esc(e.name)}</strong><button class="dn ${ok ? 'on' : ''}" data-act="done" data-id="${e.id}">${ok ? 'All done ✓' : 'Mark all done'}</button></div>
${vs.length ? `<div class="seg alt" role="group" aria-label="Choose which variation of this exercise you do today">${vs.map(v => `<button type="button" class="${v.j < 0 ? 'on' : ''}" aria-pressed="${v.j < 0}" data-act="swap" data-id="${e.id}" data-j="${v.j}">${esc(v.n)}</button>`).join('')}</div>` : ''}
${hint ? `<div class="hint"><span>You hit every rep last time. ${hint === 'kg' ? 'Try <b>' + (top + 2.5) + ' kg</b>' : 'Try <b>1 more rep</b> per set'}.</span><button class="ghost sm" data-act="prog" data-id="${e.id}" data-v="${hint}">Apply</button></div>` : ''}${tgLine(e, ix)}${warmups(e)}
${e.s.map((s, i) => { const p = L && L.s[i]; if (!s.dp) no++; return `<div class="sr${s.dp ? ' drop' : ''}"><button class="chip ${dd[i] ? 'on' : ''}" data-act="set" data-id="${e.id}" data-i="${i}" aria-label="${s.dp ? 'Drop set after set ' + no : 'Set ' + no} done">${s.dp ? '↓' : no}</button>
<label>${s.dp ? 'Drop kg' : 'kg'}<input type="number" min="0" step="0.5" value="${kgOf(e, i)}" data-f="kg" data-i="${i}" data-id="${e.id}"></label>
<label>Reps<input type="number" min="1" value="${s.reps}" data-f="reps" data-i="${i}" data-id="${e.id}"></label>${s.dp
  ? `<button class="x dx" data-act="deldrop" data-id="${e.id}" data-i="${i}" aria-label="Remove this drop set">×</button>`
  : `<button class="ghost dropb" data-act="adddrop" data-id="${e.id}" data-i="${i}" aria-label="Add a drop set after set ${no}">+ Drop</button>`}${pri === i || (p && p.d) ? `<small>${pri === i ? '<em class="pr">PR</em>' : ''}${p && p.d ? 'Last time: ' + p.kg + ' kg × ' + p.reps + (p.rpe ? ' @ RPE ' + p.rpe : '') : ''}</small>` : ''}${prefs.rpe && dd[i] ? `<div class="rpe" role="group" aria-label="How hard was this set? RPE, 10 means no reps left"><span>RPE</span>${[6, 7, 8, 9, 10].map(n => `<button type="button" class="${RP[i] === n ? 'on' : ''}" aria-pressed="${RP[i] === n}" data-act="rpe" data-id="${e.id}" data-i="${i}" data-v="${n}">${n}</button>`).join('')}</div>` : ''}</div>`; }).join('')}
<div class="acts" style="justify-content:flex-start;margin-top:10px"><button class="ghost" data-act="addset" data-id="${e.id}">+ Add set</button><button class="ghost" data-act="delset" data-id="${e.id}">− Remove set</button><button class="ghost" data-act="addalt" data-id="${e.id}">⇄ Add alternative</button></div></div>`; }).join('')
        : '<p class="empty">No exercises yet. Add some under Edit routines.</p>') +
      `<label class="f sesn">Session notes<textarea data-note rows="2" maxlength="500" placeholder="How did it go? e.g. shoulder felt tight on bench">${esc(ses.note || '')}</textarea></label>` +
      `<p class="note">Any kg or reps change is saved as your default for next time. "+ Drop" adds a lighter set straight after with no rest. "Add alternative" lets you swap an exercise without copying the routine. Tap a kg box to see which plates to load.${(S.goals.rest > 0 ? ' The rest timer starts when you tick a set; it waits for the last drop of a drop set and the last exercise of a superset.' : '')}</p></div>` : '<p class="empty">Create your first routine below.</p>') +
`<details class="card" ${r ? '' : 'open'}><summary>Edit routines and weekly schedule</summary>
<form id="rf" class="row"><input name="n" placeholder="New routine, e.g. Leg day" required><button class="pri">Create routine</button></form>
${progCard()}
<h3 style="margin-top:18px">Weekly schedule (opens the right routine automatically)</h3><div class="sched">${DN.map((n, i) => `<label class="f">${n}<select data-sch="${i}"><option value="">None</option>${R.map(x => `<option value="${x.id}" ${S.sched[i] === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>`).join('')}</div>` +
(r ? `<h3 style="margin-top:18px">${esc(r.name)}</h3><form id="ef" class="row"><input name="n" placeholder="New exercise" required><input name="s" type="number" min="1" max="10" placeholder="Sets" required><input name="r" type="number" min="1" placeholder="Reps" required><input name="w" type="number" min="0" step="0.5" placeholder="kg">
<select name="m" aria-label="Muscle"><option value="">Muscle: auto</option>${MUS.map(m => `<option>${m}</option>`).join('')}</select><button class="pri">Add</button></form>` +
  ex.map((e, k) => `<div class="li" data-ex="${e.id}"><button class="grip" data-grip="${e.id}" aria-label="Drag to reorder ${esc(e.name)}. Arrow keys also work."><svg viewBox="0 0 14 22" width="14" height="22" aria-hidden="true"><g fill="currentColor"><circle cx="3.5" cy="4" r="1.7"/><circle cx="10.5" cy="4" r="1.7"/><circle cx="3.5" cy="11" r="1.7"/><circle cx="10.5" cy="11" r="1.7"/><circle cx="3.5" cy="18" r="1.7"/><circle cx="10.5" cy="18" r="1.7"/></g></svg></button><div class="g">${esc(e.name)}<small><select class="ms" data-mu="${e.id}" aria-label="Muscle"><option value="">No muscle</option>${MUS.map(m => `<option ${musOf(e.name, e.m) === m ? 'selected' : ''}>${m}</option>`).join('')}</select></small>${(e.alts || []).length ? `<small class="alts">Alternatives: ${e.alts.map((a, j) => `<span>${esc(a.name)}<button class="x" data-act="delalt" data-id="${e.id}" data-j="${j}" aria-label="Remove the alternative ${esc(a.name)}">×</button></span>`).join('')}</small>` : ''}${e.ss && ex[k + 1] ? `<small class="sslink">Superset with ${esc(ex[k + 1].name)}</small>` : ''}</div>
${k < ex.length - 1 ? `<button class="x ssb ${e.ss ? 'on' : ''}" data-act="ssl" data-id="${e.id}" aria-pressed="${!!e.ss}" aria-label="Superset ${esc(e.name)} with ${esc(ex[k + 1].name)}" title="Superset with the next exercise">🔗</button>` : ''}<button class="x" data-act="addalt" data-id="${e.id}" aria-label="Add an alternative to ${esc(e.name)}">⇄</button><button class="x" data-act="ren" data-id="${e.id}" aria-label="Rename">✎</button><button class="x" data-act="dele" data-id="${e.id}" aria-label="Remove ${esc(e.name)}">×</button></div>`).join('') +
  `<p class="note">🔗 links an exercise to the next one as a superset. ⇄ adds an alternative.</p><div class="acts" style="justify-content:flex-start;margin-top:12px"><button class="ghost" data-act="renr">Rename routine</button><button class="ghost" data-act="clearday">Reset today's ticks</button>${dlOn() || !(S.goals.deload > 0) ? '' : `<button class="ghost" data-act="dlstart">Start a deload week (−${S.goals.deload}%)</button>`}<button class="ghost" data-act="delr" style="color:var(--bad)">Delete routine</button></div>` : '') + '</details>';
  },
  prog(){
    const ix = prIndex(), {v, n} = muscles(rng), max = Math.max(0, ...Object.values(v)), list = MUS.filter(m => v[m]).sort((a, b) => v[b] - v[a]);
    const dates = Object.keys(S.log).filter(d => Object.keys(S.log[d]).length).sort().reverse().slice(0, 30);
    return `<div class="rts"><button class="rt ${rng===7?'on':''}" data-act="rng" data-n="7">Last 7 days</button><button class="rt ${rng===30?'on':''}" data-act="rng" data-n="30">Last 30 days</button></div>
${mmCard(rng)}
${weekCard()}
<div class="card"><h3>Volume by muscle (kg × reps)</h3>${list.length ? list.map(m => `<div class="mrow"><span>${m}</span><div class="bar"><i style="width:${v[m]/max*100}%;background:var(--mm)"></i></div><b>${Math.round(v[m]).toLocaleString('en-GB')}</b><small>${n[m]} sets</small></div>`).join('') : '<p class="empty">Tick some sets in Training and the weight you lift per muscle shows up here.</p>'}</div>
${tgtCard(ix)}${recordsCard(ix)}${exerciseCard(ix)}${bwCard()}${measCard()}
<div class="card"><h3>Workout history</h3>${dates.length ? dates.map(d => { const es = Object.values(S.log[d]), vol = sum(es, x => sum(x.s.filter(s => s.d), s => s.kg * s.reps)), mins = durMin(d), note = (S.ses[d] || {}).note;
  return `<details class="hs"><summary><b>${dt(d).toLocaleDateString('en-GB', {weekday:'short', day:'numeric', month:'short'})}</b> ${esc(es[0].r || '')} <span>${mins ? mins + ' min · ' : ''}${Math.round(vol).toLocaleString('en-GB')} kg</span></summary>${es.map(x => `<p class="hl"><strong>${esc(x.n)}</strong> ${x.s.filter(s => s.d).map(s => (s.dp ? '↓ ' : '') + s.kg + '×' + s.reps + (s.rpe ? ' @' + s.rpe : '')).join(', ')}</p>`).join('')}${note ? `<p class="hl hn">“${esc(note)}”</p>` : ''}</details>`; }).join('') : '<p class="empty">No workouts logged yet.</p>'}</div>`;
  },
  set(){
    const safeCard = () => { const L = copies(); return L.length ? `<div class="card"><h3>Safety copies</h3><p class="note" style="margin:0 0 6px">Before sync replaces or combines anything, a copy of this device's data is kept here. Restoring adds the copy back and keeps your current data.</p>${L.map((c, i) => `<div class="li"><div class="g">${new Date(c.t).toLocaleString('en-GB', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'})}<small>${esc(String(c.why || '').slice(0, 60))}</small></div><button class="ghost" data-act="restore" data-i="${i}">Restore</button></div>`).join('')}</div>` : ''; };
    const g = S.goals;
    return `<h2>Settings</h2><form id="gf" class="card row"><label class="f">Daily calories<input name="k" type="number" min="0" value="${g.kcal}"></label>
<label class="f">Water (ml)<input name="w" type="number" min="0" value="${g.water}"></label><label class="f">Protein (g)<input name="p" type="number" min="0" value="${g.protein}"></label>
<label class="f">Carbs (g)<input name="c" type="number" min="0" value="${g.carbs}"></label><label class="f">Fat (g)<input name="f" type="number" min="0" value="${g.fat}"></label>
<label class="f">Rest timer (seconds, 0 = off)<input name="r" type="number" min="0" max="600" value="${g.rest}"></label>
<label class="f">Weight goal (kg per week, − to lose)<input name="rt" type="number" min="-1.5" max="1.5" step="0.05" value="${g.rate}"></label>
<label class="f">Weekly sets per muscle<input name="ws" type="number" min="0" max="40" value="${g.sets}"></label>
<label class="f">Barbell weight (kg)<input name="bar" type="number" min="0" max="50" step="0.5" value="${g.bar}"></label>
<label class="f">Deload: lighter by (%)<input name="dl" type="number" min="0" max="50" value="${g.deload}"></label>
<button class="pri" style="align-self:flex-end">Save goals</button></form>
${dgCard()}
<div class="card"><h3>Training options</h3><label class="chk"><input type="checkbox" data-act="awake" ${prefs.awake ? 'checked' : ''}>Keep the screen on while training</label>${'wakeLock' in navigator ? '' : '<p class="note" style="margin:0 0 8px">This browser can not keep the screen on.</p>'}
<label class="chk"><input type="checkbox" data-act="rpepref" ${prefs.rpe ? 'checked' : ''}>Rate how hard each set was (RPE)</label>
<label class="chk"><input type="checkbox" data-act="warm" ${prefs.warm ? 'checked' : ''}>Suggest warm-up sets</label>
<label class="chk"><input type="checkbox" data-act="sound" ${prefs.sound ? 'checked' : ''}>Beep when the rest is over</label><p class="note" style="margin:6px 0 0">The timer only beeps while the app is open. On iPhone the silent switch mutes it, and vibration is not available.</p></div>
<div class="card"><h3>Daily checklist goals</h3>${S.habits.map(h => `<div class="li"><div class="g">${esc(h.name)}</div><button class="x" data-act="delh" data-id="${h.id}" aria-label="Delete">×</button></div>`).join('')}
<form id="hf" class="row" style="margin-top:10px"><input name="n" placeholder="New goal, e.g. Stretch 10 minutes" style="flex:1 1 200px" required><button class="pri">Add</button></form></div>
${smartCard()}${acctCard()}${safeCard()}<div class="card"><h3>Help</h3><p class="note" style="margin:0 0 10px">What each page does, how to start, and how to put FitTrack on your phone.</p><button class="ghost" data-wel="open">How FitTrack works</button></div><div class="card"><h3>Your data lives only in this browser. Back it up regularly.</h3><div class="acts" style="justify-content:flex-start">
<button class="ghost" data-act="export">Export backup</button><label class="btn">Import backup<input type="file" id="imp" accept=".json" hidden></label>
<button class="ghost" data-act="reset" style="color:var(--bad)">Delete all data</button></div></div>`;
  }
};

const openD = {};
document.addEventListener('toggle', e => { const d = e.target; if (!d || d.tagName !== 'DETAILS') return; const i = [...document.querySelectorAll('#view details')].indexOf(d); if (i >= 0) openD[view + (d.dataset.k || i)] = d.open; }, true);
let drag = null;
function dragUpdate(){
  const d = drag, dy = (d.cy + scrollY) - d.py0;
  d.row.style.transform = `translateY(${dy}px)`;
  const c = d.tops[d.i] + d.h / 2 + dy; let to = d.i;
  d.tops.forEach((t, k) => { const m = t + d.hs[k] / 2; if (k < d.i && c < m) to = Math.min(to, k); if (k > d.i && c > m) to = Math.max(to, k); });
  d.to = to;
  d.rows.forEach((r, k) => { if (k !== d.i) r.style.transform = (d.i < to && k > d.i && k <= to) ? `translateY(${-d.h}px)` : (d.i > to && k < d.i && k >= to) ? `translateY(${d.h}px)` : ''; });
}
function dragLoop(){   // scrolls the page while you hold a row near the top or bottom edge
  if (!drag) return; const y = drag.cy;
  if (y < 90) scrollBy(0, -(90 - y) / 4); else if (y > innerHeight - 90) scrollBy(0, (y - (innerHeight - 90)) / 4);
  dragUpdate(); drag.raf = requestAnimationFrame(dragLoop);
}
function moveEx(id, to){ const L = rt().ex, i = L.findIndex(x => x.id === id); if (i < 0 || to < 0 || to >= L.length || i === to) return false; const [m] = L.splice(i, 1); L.splice(to, 0, m); save(); return true; }
function dragEnd(e, cancel){
  if (!drag || (e && e.pointerId !== drag.pid)) return;
  const d = drag; cancelAnimationFrame(d.raf); drag = null; d.row.classList.remove('drag');
  if (!cancel && d.to !== d.i) moveEx(d.id, rt().ex.findIndex(x => x.id === d.rows[d.to].dataset.ex));
  render();
}
document.addEventListener('pointerdown', e => {
  const g = e.target.closest && e.target.closest('.grip'); if (!g || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
  e.preventDefault();
  const row = g.closest('.li'), rows = [...row.parentElement.querySelectorAll(':scope > .li[data-ex]')], rects = rows.map(r => r.getBoundingClientRect()), i = rows.indexOf(row);
  drag = {row, rows, i, to:i, id:g.dataset.grip, pid:e.pointerId, cy:e.clientY, py0:e.clientY + scrollY, tops:rects.map(r => r.top + scrollY), hs:rects.map(r => r.height), h:rects[i].height};
  try { g.setPointerCapture(e.pointerId); } catch(x) {}
  row.classList.add('drag'); drag.raf = requestAnimationFrame(dragLoop);
});
document.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.pid) { drag.cy = e.clientY; dragUpdate(); } });
document.addEventListener('pointerup', e => dragEnd(e, false));
document.addEventListener('pointercancel', e => dragEnd(e, true));
document.addEventListener('keydown', e => {   // keyboard: focus the handle, then press Arrow Up or Down
  const g = e.target.closest && e.target.closest('.grip'); if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
  e.preventDefault(); const L = rt().ex, i = L.findIndex(x => x.id === g.dataset.grip);
  if (moveEx(g.dataset.grip, i + (e.key === 'ArrowUp' ? -1 : 1))) { render(); const n = document.querySelector(`.grip[data-grip="${g.dataset.grip}"]`); if (n) n.focus(); }
});
function render(){
  if (drag || (view === 'pw' && $('#np'))) return;   // never wipe a half-typed new password
  const l = dt(cur).toLocaleDateString('en-GB', {weekday:'short', day:'numeric', month:'short'});
  $('#date').textContent = cur === iso(new Date()) ? 'Today, ' + l : l;
  $('header').hidden = view === 'set' || view === 'lg' || view === 'wel' || view === 'pw';
  document.body.classList.toggle('welc', view === 'pw' || (view === 'wel' && welFirst));   // first visit: hide the tabs
  document.querySelectorAll('nav [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === view));
  const key = view + cur, ch = key !== render.k; render.k = key;
  $('#view').classList.toggle('in', ch);
  const act = document.activeElement, fk = act && act.form ? fieldKey(act) : '', car = fk && act.selectionStart != null ? [act.selectionStart, act.selectionEnd] : null;
  $('#view').innerHTML = V[view]();
  applyDraft();
  if (fk) { const el = [...document.querySelectorAll('#view form input')].find(x => fieldKey(x) === fk); if (el) { try { el.focus({preventScroll:true}); if (car) el.setSelectionRange(car[0], car[1]); } catch(x) {} } }
  saveNav();
  document.querySelectorAll('#view details').forEach((d, i) => { const k = view + (d.dataset.k || i); if (k in openD) d.open = openD[k]; });   // keep the sections you had open
  fx.forEach(([s, c]) => document.querySelectorAll(s).forEach(el => c === 'burst' ? burst(el) : el.classList.add(c)));
  fx = []; countUp(); setSync(syncSt); syncAwake(); leagueTick();
}
const calm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
function burst(el){
  if (calm()) return;
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, cols = ['#ff9500','#34c759','#007aff','#ff375f','#ffd60a','#bf5af2'];
  for (let i = 0; i < 14; i++) {
    const p = document.createElement('i'), a = Math.PI * 2 * i / 14 + Math.random() * .5, d = 38 + Math.random() * 52;
    p.className = 'cf'; p.style.cssText = `left:${cx}px;top:${cy}px;background:${cols[i % 6]};--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px`;
    document.body.appendChild(p); setTimeout(() => p.remove(), 800);
  }
}
function countUp(){
  const P = countUp.p || (countUp.p = {}), fresh = $('#view').classList.contains('in');
  document.querySelectorAll('#view .ring text:not(.s)').forEach((el, i) => {
    const to = +el.textContent, k = view + i; if (el.textContent.trim() === '' || isNaN(to)) return;
    const from = fresh ? 0 : (P[k] ?? to); P[k] = to; if (calm() || from === to) return;
    const t0 = performance.now(), dec = String(to).includes('.') ? 2 : 0;
    const step = n => { const p = Math.min(1, (n - t0) / 700), e = 1 - Math.pow(1 - p, 3); el.textContent = +(from + (to - from) * e).toFixed(dec); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
document.addEventListener('pointermove', e => { const c = e.target.closest && e.target.closest('.card'); if (c) { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px'); } });
let tt; const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2200); };

// ---------- Simple foods: fruit, vegetables and other things without a barcode ----------
// The list is in foods.js, so it works without internet. It shows up while you type, above the packaged products.
const plain = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
const oneOf = w => w.replace(/ies?$/, 'y').replace(/(o|s|x|ch|sh)es?$/, '$1').replace(/([^s])s$/, '$1');   // berries to berry, tomatoes to tomato, eggs to egg, also half typed
const words = t => plain(t).split(' ').filter(Boolean).flatMap(w => [w, oneOf(w)]), single = t => plain(t).split(' ').map(oneOf).join(' ');
const BASIC = Object.entries(typeof FOODS === 'object' && FOODS ? FOODS : {}).flatMap(([g, t]) => t.trim().split('\n').map(l => { const [n, k, p, cb, f, size, also] = l.split('|').map(x => x.trim());
  const m = /^([\d.]+) (ml )?([a-z]+)(?: x(\d+))?$/.exec(size || '') || [], piece = m[3] && m[3] !== 'g' ? m[3] : '';
  return {g, n, k:nn(k), p:nn(p), cb:nn(cb), f:nn(f), liquid:!!m[2], q:nn(m[1]) || 100, piece, x:nn(m[4]) || 1, w:words(n), first:words(n.split(' ')[0]), full:single(n.split(',')[0]), also:words(also || '')}; }));
// Best match first: the food itself, then foods starting with the word, then the rest, then other names for it.
const rankBasic = (W, eq, all) => { const has = (L, w) => L.some(x => eq(x, w));
  return BASIC.map((b, i) => [W.every(w => has(b.w, w)) ? (b.full === all ? 0 : has(b.first, W[0]) ? 1 : 2) : W.every(w => has(b.w, w) || has(b.also, w)) ? 3 : 9, i]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, i]) => i); };
const findBasic = q => { const W = plain(q).split(' ').filter(Boolean); return W.join('').length < 2 ? [] : rankBasic(W, (x, w) => x.startsWith(w) || x.startsWith(oneOf(w)), single(q)).slice(0, 8); };
// One wrong letter still finds it (two in longer words), such as "bannana" or "brocoli". The first letter has to be right, and short or longer words
// that are simply something else, such as "bull" or "milka", don't count.
const typo = (a, b) => { const m = a.length > 6 ? 2 : 1; if (a.length < 4 || a[0] !== b[0] || Math.abs(a.length - b.length) > m || (a.length === 4 && b.length === 4) || (a.startsWith(b) && !/^e?s?$/.test(a.slice(b.length)))) return false;
  let p = [...Array(b.length + 1).keys()], pp = []; for (let i = 1; i <= a.length; i++) { const c = [i];
    for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1); } pp = p; p = c; } return p[b.length] <= m; };
const guessBasic = q => { const W = plain(q).split(' ').filter(Boolean); return W.length ? rankBasic(W, (x, w) => x === w || typo(w, x), '').slice(0, 4) : []; };
const basicU = b => b.liquid ? 'ml' : 'g', basicP = b => ({n:b.n, brand:'', code:'', k:b.k, p:b.p, cb:b.cb, f:b.f, liquid:b.liquid, sv:b.piece ? {q:b.q, u:basicU(b), n:b.piece, x:b.x} : null, dq:b.q, basic:true, hasN:true, manual:false});
const basicRow = (i, q) => { const b = BASIC[i], w = plain(q).split(' ').find(w => !b.w.some(x => x.startsWith(w) || x.startsWith(oneOf(w)))), other = w && b.also.find(x => x.startsWith(w) || x.startsWith(oneOf(w))), a = b.piece ? b.q * b.x : b.q, m = a / 100, many = b.x > 1 && b.piece !== 'tbsp' ? 's' : '';
  return `<button type="button" class="li res" data-act="pickb" data-i="${i}"><span class="g">${esc(b.n)}${other ? ` <span class="muted">(${esc(other)})</span>` : ''}<small>${b.piece ? b.x + ' ' + b.piece + many + ' (' + fm(a) + ' ' + basicU(b) + ')' : fm(a) + ' g'} · ${Math.round(b.k * m)} kcal</small></span></button>`; };
const basicHits = q => { const L = findBasic(q), G = L.length ? L : guessBasic(q); return G.length ? `<h4 class="fh">${L.length ? 'Simple foods' : 'Did you mean?'}</h4>${G.map(i => basicRow(i, q)).join('')}` : ''; };
let bGrp = 'Fruit';
const basicPills = () => BASIC.map((b, i) => b.g === bGrp ? `<button type="button" data-act="pickb" data-i="${i}">${esc(b.n)}</button>` : '').join('');
const basicCard = () => BASIC.length ? `<details class="card" data-k="basic"><summary>Fruit, vegetables and simple foods</summary><div class="bgr" role="group" aria-label="Group">${[...new Set(BASIC.map(b => b.g))].map(g => `<button type="button" class="${g === bGrp ? 'on' : ''}" aria-pressed="${g === bGrp}" data-act="bgrp" data-g="${g}">${g}</button>`).join('')}</div><div class="bps">${basicPills()}</div>
<p class="note">Average values from the USDA food database. Carbs are without fibre, as on European labels.</p></details>` : '';
const foodQ = () => typeof draft.f['sf:q'] === 'string' ? draft.f['sf:q'] : sq;   // what is in the search box right now
const clearFind = () => { sq = ''; results = []; status = ''; forgetDraft('sf'); };

async function search(q){
  q = q.trim(); results = [];
  if (/^\d{8,14}$/.test(q)) {
    status = 'Looking up…'; render();
    try { const p = await lookupCode(q); status = ''; render(); openSheet(p && p.hasN ? p : manualFrom(p, q), 'search'); }
    catch(e) { status = 'Could not reach the food database. Check your connection and try again.'; render(); }
    return;
  }
  status = 'Searching…'; render();
  try {
    const r = await getJSON(OFF + '/cgi/search.pl?search_simple=1&action=process&json=1&page_size=10&fields=' + FIELDS + '&search_terms=' + encodeURIComponent(q));
    results = arr(r && r.products).map(p => toProduct(p, p.code)).filter(p => p.n && p.hasN).slice(0, 10);
    status = results.length ? '' : findBasic(q).length ? 'No packaged products found.' : 'Nothing found. Try another name, or add it by hand.';
  } catch(e) { status = findBasic(q).length ? 'Packaged products need an internet connection. The simple foods above work without.' : 'Search failed. Check your internet connection and try again.'; }
  render();
}

function putItems(items, c, k = 1){
  const L = items.map(i => ({n:i.n, kcal:Math.round(i.kcal * k), p:+(i.p * k).toFixed(1), cb:+(i.cb * k).toFixed(1), f:+(i.f * k).toFixed(1), ...(i.ing ? {ing:i.ing} : {})}));   // ing already holds the amounts you ate
  if (c === REC && rcE) return rcPut(L);   // into the meal being created
  L.forEach(i => day().meals.push({id:uid(), c:CATS.includes(c) ? c : CATS[defMeal()], ...i}));
}
const mealCat = () => ($('#mf select') || {}).value || CATS[0];

// ---------- Recent foods, edit a food, rest timer, screen on, records and charts ----------
const fm = x => String(+(+x).toFixed(2)), rd1 = x => Math.round(x * 10) / 10, sd = d => dt(d).toLocaleDateString('en-GB', {day:'numeric', month:'short'});
const PREFK = 'fittrack-prefs', RESTK = 'fittrack-rest';
const prefs = (() => { const p = obj(lsGet(PREFK)); return {awake:p.awake !== false, sound:p.sound !== false, rpe:p.rpe !== false, warm:p.warm !== false, nums:p.nums !== false}; })();
const setPref = (k, v) => { prefs[k] = v; lsSet(PREFK, prefs); };
const defMeal = () => { const h = new Date().getHours(); return h < 11 ? 0 : h < 16 ? 1 : h < 21 ? 2 : 3; };

// Recent foods: your last distinct foods, one tap to log again
let rcM = null;
const rcMeal = () => CATS.includes(rcM) ? rcM : rcE ? REC : CATS[defMeal()];
function recents(){
  const seen = new Set(), out = [];
  Object.keys(S.days).sort().reverse().slice(0, 60).forEach(d => get(d).meals.slice().reverse().forEach(m => {
    const k = m.n.trim().toLowerCase(); if (!k || seen.has(k) || out.length >= 8) return; seen.add(k); out.push(m); }));
  return out;
}
const recentCard = () => { const L = recents(), y = get(add(cur, -1)).meals.length; if (!L.length && !y) return '';
  return `<details class="card" data-k="recent"><summary>Recent foods (${L.length})</summary><label class="f" style="margin-bottom:6px">Add to<select data-rm>${mealOpts(rcMeal())}</select></label>` +
    L.map(m => `<div class="li"><div class="g">${esc(m.n)}<small>${m.kcal} kcal · P ${m.p || 0}, C ${m.cb || 0}, F ${m.f || 0}</small></div><button class="ghost" data-act="addrc" data-id="${m.id}" aria-label="Add ${esc(m.n)}">+ Add</button></div>`).join('') +
    (y ? `<div class="acts" style="justify-content:flex-start;margin-top:12px"><button class="ghost" data-act="copyy">Copy yesterday's food (${y})</button></div>` : '') + '</details>'; };

// ---------- Goals per day type: training days use the main goals, rest days can have their own, and a routine can add carbs ----------
const hasSched = () => S.routines.some(r => Object.values(S.sched).includes(r.id));
// Without your own choice: a day with ticked sets is a training day, then the weekly schedule decides. With no schedule, past days without a workout were rest days.
const dayAuto = d => trained(d) ? 't' : hasSched() ? (S.routines.some(r => r.id === S.sched[wd(d)]) ? 't' : 'r') : d < iso(new Date()) ? 'r' : 't';
const dayType = d => S.dty[d] || dayAuto(d);
const dayRoutine = d => { const x = Object.values(S.log[d] || {}).find(x => x.s.some(s => s.d)), k = S.sel[d] || S.sched[wd(d)] || S.last;
  return (x && S.routines.find(r => r.name === x.r)) || S.routines.find(r => r.id === k) || S.routines[0]; };
function dayGoals(d = cur){
  const g = S.goals, D = S.dg; if (!D.on) return g;
  if (dayType(d) === 'r') return {...g, kcal:D.kcal, protein:D.protein, carbs:D.carbs, fat:D.fat};
  const r = dayRoutine(d), xc = r ? D.x[r.id] || 0 : 0; return xc ? {...g, carbs:g.carbs + xc, kcal:g.kcal + xc * 4} : g;
}
const dayTag = () => { if (!S.dg.on) return ''; const t = dayType(cur) === 't', r = dayRoutine(cur), xc = t && r ? S.dg.x[r.id] || 0 : 0;
  return `<div class="dty"><span>${t ? 'Training day' : 'Rest day'}${xc ? ' · +' + xc + ' g carbs for ' + esc(r.name) : ''}</span><button class="ghost sm" data-act="dtype">Switch to ${t ? 'rest' : 'training'} day</button></div>`; };
const weekKcal = () => { const t = iso(new Date()), m0 = add(t, -wd(t)); return sum([...Array(7)].map((_, i) => dayGoals(add(m0, i)).kcal), x => x) / 7; };
const dgCard = () => { const D = S.dg, g = S.goals, v = k => D.set ? D[k] : g[k];
  return `<form id="dg" class="card"><h3>Different goals on rest days</h3><label class="chk" style="border:0;padding-top:0"><input type="checkbox" name="on" ${D.on ? 'checked' : ''}>Use separate goals on rest days</label>
<p class="note" style="margin:0 0 12px">Training days use the goals above. ${hasSched() ? 'Your weekly schedule decides which days are training days' : 'Set a weekly schedule in Training and the right goals show up by themselves'}. You can switch a single day in Nutrition or on the Overview.</p>
<h4>Rest day</h4><div class="row">${[['kcal', 'Calories'], ['protein', 'Protein (g)'], ['carbs', 'Carbs (g)'], ['fat', 'Fat (g)']].map(([k, l]) => `<label class="f">${l}<input name="${k}" type="number" min="0" value="${v(k)}"></label>`).join('')}</div>
${S.routines.length ? `<h4 style="margin-top:16px">Extra carbs on training days (g)</h4><div class="row">${S.routines.map(r => `<label class="f">${esc(r.name)}<input name="x_${r.id}" type="number" min="0" max="500" value="${D.x[r.id] || 0}"></label>`).join('')}</div><p class="note" style="margin:8px 0 0">For example 60 on leg day. Calories go up by 4 per gram.</p>` : ''}
<button class="pri" style="margin-top:14px">Save day goals</button></form>`; };

// ---------- Body measurements ----------
let pms = '';
const measCard = () => {
  const ds = Object.keys(S.meas).sort(), T = S.meas[cur] || {}, L = Object.keys(MEAS).filter(k => ds.some(d => S.meas[d][k])), sg = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(rd1(v));
  const pt = k => ds.filter(d => S.meas[d][k]).map(d => ({d, v:S.meas[d][k]})), k = L.includes(pms) ? pms : L[0], pts = k ? pt(k).slice(-90) : [];
  return `<div class="card"><h3>Body measurements</h3>` + (L.length ? L.map(m => { const p = pt(m), a = p[0], b = p[p.length - 1];
      return `<div class="li"><div class="g">${MEAS[m]}<small>${p.length > 1 ? sg(b.v - a.v) + ' cm since ' + esc(sd(a.d)) : 'Measured ' + esc(sd(b.d))}</small></div><b>${b.v} cm</b></div>`; }).join('') +
      `<select data-pms aria-label="Measurement to chart" style="width:100%;margin:12px 0 4px">${L.map(m => `<option value="${m}" ${m === k ? 'selected' : ''}>${MEAS[m]}</option>`).join('')}</select>` +
      (pts.length > 1 ? `<div style="margin-top:12px">${chartBox(pts, {unit:'cm', label:MEAS[k] + ' over time'})}</div>` : '<p class="empty" style="margin-top:12px">Measure on another day to see the trend.</p>') : '') +
    `<form id="mz" style="margin-top:14px"><h4>Measured on ${esc(sd(cur))} (cm)</h4><div class="row">${Object.keys(MEAS).map(m => `<label class="f">${MEAS[m]}<input name="${m}" type="number" inputmode="decimal" min="1" max="300" step="0.1" value="${T[m] || ''}"></label>`).join('')}</div><button class="pri" style="margin-top:12px">Save measurements</button></form>
<p class="note">Fill in only what you measured. Measure at the same time of day, for example before breakfast.</p>` +
    ds.slice(-5).reverse().map(d => `<div class="li"><div class="g">${esc(sd(d))}<small>${Object.keys(MEAS).filter(m => S.meas[d][m]).map(m => MEAS[m] + ' ' + S.meas[d][m]).join(' · ')}</small></div><button class="x" data-act="delmz" data-d="${d}" aria-label="Delete the measurements of ${esc(sd(d))}">×</button></div>`).join('') + '</div>';
};

// ---------- Strength goals, e.g. bench press 100 kg by June ----------
const tgFit = (g, s) => s.kg >= g.kg && s.reps >= g.reps;
const tgHit = (g, ix) => { const r = ix[exKey(g.n)]; return r ? Object.keys(r.days).sort().find(d => r.days[d].some(s => tgFit(g, s))) || '' : ''; };
const tgOpen = () => { const ix = prIndex(); return S.tgt.filter(g => !tgHit(g, ix)); };
// What your best recent set says you could lift for the goal's reps (last 90 days, or your best ever if you have not trained it since)
const tgNow = (g, ix) => { const r = ix[exKey(g.n)]; if (!r) return 0; const c = add(iso(new Date()), -90), ds = Object.keys(r.days), rec = ds.filter(d => d >= c);
  return Math.floor(Math.max(0, ...(rec.length ? rec : ds).flatMap(d => r.days[d].map(e1))) / (1 + Math.min(g.reps, 30) / 30) * 2) / 2; };
const tgName = g => g.kg + ' kg' + (g.reps > 1 ? ' × ' + g.reps : ''), sdy = d => dt(d).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:d.slice(0, 4) === iso(new Date()).slice(0, 4) ? undefined : 'numeric'});
function tgText(g, now){
  const left = g.kg - now, days = g.by ? Math.round((dt(g.by) - dt(iso(new Date()))) / 864e5) : 0;
  if (!now) return 'No sets with weight logged yet.' + (g.by ? ' Goal date: ' + sdy(g.by) + '.' : '');
  const a = left <= 0 ? 'Your recent sets say you can do this. Try it!' : `You could lift about ${now} kg${g.reps > 1 ? ' × ' + g.reps : ''} now, ${rd1(left)} kg to go.`;
  if (!g.by) return a; if (days < 0) return a + ' The date (' + sdy(g.by) + ') has passed.';
  const w = days / 7; return a + (left > 0 && w >= 1 ? ` ${Math.round(w)} ${Math.round(w) === 1 ? 'week' : 'weeks'} left, so about ${Math.max(.1, rd1(left / w))} kg a week.` : ' ' + (days ? days + (days === 1 ? ' day' : ' days') + ' left.' : 'The date is today.'));
}
const exNames = ix => { const m = new Map(); S.routines.forEach(r => r.ex.forEach(e => [e, ...(e.alts || [])].forEach(o => { const k = exKey(o.name); if (k && !m.has(k)) m.set(k, o.name); })));
  Object.keys(ix).forEach(k => { if (!m.has(k)) m.set(k, ix[k].n); }); return [...m.values()].sort((a, b) => a.localeCompare(b)); };
const tgtCard = ix => {
  const N = exNames(ix);
  return `<div class="card"><h3>Strength goals</h3>` + S.tgt.map(g => { const hit = tgHit(g, ix), now = tgNow(g, ix), p = hit ? 1 : Math.min(.99, now / g.kg);
    return `<div class="li tg"><div class="g"><b>${esc(g.n)}: ${tgName(g)}</b>${g.by && !hit ? `<span class="muted"> by ${esc(sdy(g.by))}</span>` : ''}<div class="bar" role="img" aria-label="${Math.floor(p * 100)}% of the goal"><i style="width:${p * 100}%;background:${hit ? 'var(--train)' : 'var(--acc)'}"></i></div><small>${hit ? '🎉 Reached on ' + esc(sdy(hit)) : esc(tgText(g, now))}</small></div><button class="x" data-act="deltg" data-id="${g.id}" aria-label="Delete the goal for ${esc(g.n)}">×</button></div>`; }).join('') +
    (N.length ? `<form id="tg" class="row" style="margin-top:12px"><label class="f" style="flex:1 1 100%">Exercise<select name="n" required><option value="">Choose an exercise</option>${N.map(n => `<option>${esc(n)}</option>`).join('')}</select></label><label class="f">Goal (kg)<input name="kg" type="number" inputmode="decimal" min="0.5" max="1000" step="0.5" required></label><label class="f">Reps<input name="r" type="number" inputmode="numeric" min="1" max="30" value="1" required></label><label class="f">By (optional)<input name="by" type="date"></label><button class="pri" style="align-self:flex-end">Add goal</button></form>`
      : '<p class="empty">Add an exercise in Training first.</p>') + '</div>';
};
const tgLine = (e, ix) => S.tgt.filter(g => exKey(g.n) === exKey(e.name) && !tgHit(g, ix)).slice(0, 1).map(g => `<p class="wu"><b>Goal</b> ${tgName(g)}${g.by ? ' by ' + esc(sdy(g.by)) : ''}</p>`).join('');

// ---------- Ready-made routines. Weights start at 0, or at what you already use for the same exercise. ----------
const PROG = [
  {n:'Push / Pull / Legs', d:'3 days a week', days:{0:0, 2:1, 4:2}, r:[
    ['Push', [['Bench press', 4, 8], ['Overhead press', 3, 8], ['Incline dumbbell press', 3, 10], ['Lateral raise', 3, 15], ['Triceps pushdown', 3, 12]]],
    ['Pull', [['Barbell row', 4, 8], ['Lat pulldown', 3, 10], ['Seated cable row', 3, 10], ['Face pull', 3, 15], ['Barbell curl', 3, 10], ['Hammer curl', 2, 12]]],
    ['Legs', [['Squat', 4, 8], ['Romanian deadlift', 3, 10], ['Leg press', 3, 12], ['Leg curl', 3, 12], ['Standing calf raise', 4, 12], ['Cable crunch', 3, 15]]]]},
  {n:'Upper / Lower', d:'4 days a week', days:{0:0, 1:1, 3:2, 4:3}, r:[
    ['Upper A', [['Bench press', 4, 6], ['Barbell row', 4, 6], ['Overhead press', 3, 8], ['Lat pulldown', 3, 10], ['Barbell curl', 3, 10], ['Triceps pushdown', 3, 10]]],
    ['Lower A', [['Squat', 4, 6], ['Romanian deadlift', 3, 8], ['Leg press', 3, 10], ['Leg curl', 3, 12], ['Standing calf raise', 4, 10]]],
    ['Upper B', [['Incline dumbbell press', 4, 10], ['Seated cable row', 4, 10], ['Lateral raise', 3, 15], ['Face pull', 3, 15], ['Hammer curl', 3, 12], ['Overhead triceps extension', 3, 12]]],
    ['Lower B', [['Deadlift', 3, 5], ['Bulgarian split squat', 3, 10], ['Leg extension', 3, 12], ['Hip thrust', 3, 10], ['Seated calf raise', 4, 15], ['Cable crunch', 3, 15]]]]},
  {n:'Full body', d:'3 days a week, A and B in turns', days:{0:0, 2:1, 4:0}, r:[
    ['Full body A', [['Squat', 3, 8], ['Bench press', 3, 8], ['Barbell row', 3, 8], ['Lateral raise', 2, 15], ['Cable crunch', 3, 15]]],
    ['Full body B', [['Deadlift', 3, 5], ['Overhead press', 3, 8], ['Lat pulldown', 3, 10], ['Leg press', 3, 12], ['Barbell curl', 2, 12], ['Triceps pushdown', 2, 12]]]]}
];
const progCard = () => `<h3 style="margin-top:18px">Ready-made routines</h3>${PROG.map((p, i) => `<div class="li"><div class="g">${p.n}<small>${p.d} · ${p.r.map(r => r[0]).join(', ')}</small></div><button type="button" class="ghost" data-act="addprog" data-i="${i}" aria-label="Add ${p.n}">Add</button></div>`).join('')}`;
function addProgram(p){
  if (S.routines.length + p.r.length > 50) { toast('You have too many routines. Delete some first.'); return false; }
  if (p.r.some(([n]) => S.routines.some(r => exKey(r.name) === exKey(n))) && !confirm('You already have a routine with one of these names. Add ' + p.n + ' anyway?')) return false;
  const known = n => { for (const r of S.routines) for (const e of r.ex) for (const o of [e, ...(e.alts || [])]) if (exKey(o.name) === exKey(n)) return (o.s.find(s => !s.dp) || {}).kg || 0; return 0; };
  const L = p.r.map(([n, ex]) => mk(n, ex.map(([e, s, r]) => [e, s, r, known(e)]))); S.routines.push(...L.map(r => ({...r, ex:r.ex.map(e => ({...e, alts:[], ss:false}))})));
  const busy = trained(cur), plan = Object.entries(p.days).map(([d, i]) => DN[d] + ': ' + p.r[i][0]).join('\n');
  if (confirm('Put them in your weekly schedule too?\n\n' + plan + '\n\n' + (hasSched() ? 'This replaces your current schedule. ' : '') + 'Cancel adds the routines and leaves the schedule alone.')) {
    S.sched = Object.fromEntries(Object.entries(p.days).map(([d, i]) => [d, L[i].id])); if (!busy) delete S.sel[cur];
  } else if (!busy) S.sel[cur] = L[0].id;
  if (!busy) S.last = L[0].id;
  toast(p.n + ' added. Fill in your weights.'); return true;
}

// ---------- Create a meal: scan or search each product, enter the grams, and it adds up. Can be split into portions. ----------
// The meal you are building stays on this device until you save it. While it is open, foods you scan, search or tap can go into it.
const RECK = 'fittrack-recipe', REC = 'recipe';
let rcE = (() => { const r = lsGet(RECK); return r ? cleanRc(r) : null; })();
const rcSave = () => { if (rcE) lsSet(RECK, rcE); else try { localStorage.removeItem(RECK); } catch(e) {} };
// Turns a food such as "Oats (80 g)" into an ingredient whose grams can be changed. Foods without a known weight keep their fixed numbers.
function toRi(i){
  if (i.per) return i; const P = parseName(i.n), q = P.mode === 'serv' ? P.q * P.size : P.mode === 'unit' ? P.q * (P.u === 'kg' || P.u === 'L' ? 1000 : 1) : 0; if (!(q > 0)) return i;
  const h = v => v / q * 100; return {...i, n:P.base, q, u:[P.su, P.u].some(u => u === 'ml' || u === 'L') ? 'ml' : 'g', per:{kcal:h(i.kcal), p:h(i.p), cb:h(i.cb), f:h(i.f)}};
}
const riCalc = i => { const m = i.q / 100; i.kcal = Math.round(i.per.kcal * m); i.p = rd1(i.per.p * m); i.cb = rd1(i.per.cb * m); i.f = rd1(i.per.f * m); return i; };
const ingPack = (L, k = 1) => L.map(i => i.per ? [i.n, rd1(i.q * k), i.u, ...['kcal', 'p', 'cb', 'f'].map(x => Math.round(i.per[x] * 100) / 100)] : [i.n, Math.round(i.kcal * k), rd1(i.p * k), rd1(i.cb * k), rd1(i.f * k)]);
const ingOpen = a => a.map(x => x.length > 5 ? riCalc({n:x[0], q:x[1], u:x[2], per:{kcal:x[3], p:x[4], cb:x[5], f:x[6]}}) : {n:x[0], kcal:x[1], p:x[2], cb:x[3], f:x[4]});
const ingTxt = a => a.map(x => x.length > 5 ? x[0] + ' ' + fm(x[1]) + ' ' + x[2] : x[0]).join(', ');
const recOf = n => S.recs.find(r => exKey(r.n) === exKey(n));
// Meals logged before products were kept: use the created meal with the same name, as long as the calories still match.
function ingOf(m){
  if (m.ing) return m.ing; const P = parseName(m.n), r = P.mode === 'mult' ? recOf(P.base) : null; if (!r) return null;
  const k = P.q / (r.por || 1), t = rcSum(r).kcal * k; return Math.abs(t - m.kcal) <= Math.max(2, t * .01) ? ingPack(r.items.map(i => toRi({...i})), k) : null;
}
const riBack = i => ({n:str(i.n + (i.per ? ' (' + fm(i.q) + ' ' + i.u + ')' : '')), kcal:i.kcal, p:i.p, cb:i.cb, f:i.f});   // as a separate food, e.g. "Oats (80 g)"
const igRow = i => `<p class="igr"><span>${esc(i.n)}</span>${i.per ? `<b>${fm(i.q)} ${i.u}</b>` : ''}<small>${i.kcal} kcal · P ${i.p}, C ${i.cb}, F ${i.f}</small></p>`;
const mealSfx = q => q === 1 ? '' : ' (×' + fm(q) + ')';
function rcPut(L){ L = L.flatMap(i => i.ing ? ingOpen(i.ing) : [toRi(i)]); if (rcE.items.length + L.length > 40) { toast('A meal can have up to 40 products'); return false; } rcE.items = rcE.items.concat(L); rcSave(); return true; }
function rcOpen(r){ rcE = r; if (r) r.items = r.items.map(i => toRi({...i})); rcM = null; delete draft.f['mf:c']; forgetDraft('rc'); rcSave(); }
const rcSum = r => ['kcal', 'p', 'cb', 'f'].reduce((o, k) => (o[k] = sum(r.items, i => i[k] || 0), o), {});
const rcPer = r => { const t = rcSum(r), q = r.por || 1; return `${Math.round(t.kcal / q)} kcal · P ${rd1(t.p / q)}, C ${rd1(t.cb / q)}, F ${rd1(t.f / q)}`; };
const mealOpts = sel => (rcE ? `<option value="${REC}" ${sel === REC ? 'selected' : ''}>The meal I\'m creating</option>` : '') + CATS.map(c => `<option ${c === sel ? 'selected' : ''}>${c}</option>`).join('');
// One product with its amount box: used while creating a meal and in the popup of a logged one
const rilRow = (i, g, t, x) => `<div class="li ril"><div class="g">${esc(i.n)}</div><button type="button" class="x" ${x} aria-label="Remove ${esc(i.n)}">×</button>${i.per ? `<label><input type="number" inputmode="decimal" min="0" step="any" value="${fm(i.q)}" ${g} aria-label="Amount of ${esc(i.n)} in ${i.u}">${i.u}</label>` : ''}<small ${t}>${riTxt(i)}</small></div>`;
const riTxt = i => `<b>${i.kcal} kcal</b> · P ${i.p}, C ${i.cb}, F ${i.f}`;
const rcTotal = (R = rcE) => { const t = rcSum(R), q = R.por || 1, c = (v, l) => `<div class="stk"><b>${v}</b><small>${l}</small></div>`;
  return `<div class="stks rct">${c(Math.round(t.kcal / q), 'kcal')}${c(rd1(t.p / q), 'g protein')}${c(rd1(t.cb / q), 'g carbs')}${c(rd1(t.f / q), 'g fat')}</div>${q !== 1 ? `<p class="note" style="margin-top:8px">Per portion. The whole meal is ${Math.round(t.kcal)} kcal.</p>` : ''}`; };
const rcLogged = () => { const o = rcE && rcE.id && !rcE.sv && S.recs.find(r => r.id === rcE.id); return o ? get(cur).meals.filter(m => { const P = parseName(m.n); return P.mode === 'mult' && exKey(P.base) === exKey(o.n); }) : []; };
const rcForm = () => { if (!rcE) return ''; const R = rcE, own = !R.id && !R.log, day1 = !R.log && !R.sv, B = (v, t, c) => `<button class="${c}" value="${v}">${t}</button>`;
  return `<form id="rc" class="card rcf" novalidate><h3>${R.log ? 'Edit the meal you logged on ' + esc(sd(R.log.d)) : R.id ? 'Edit meal' : 'Create a meal'}</h3><label class="f">Name<input name="n" maxlength="60" placeholder="e.g. Chicken and rice" value="${esc(R.n)}"></label>
<div style="margin-top:14px">${R.items.map((i, j) => rilRow(i, `data-rg="${j}"`, `data-rt="${j}"`, `data-act="rcdel" data-i="${j}"`)).join('')}</div>
<div class="acts" style="justify-content:flex-start;margin-top:12px"><button type="button" class="ghost" data-act="scan">${R.items.length ? 'Scan another product' : 'Scan a product'}</button></div>
<p class="note" style="margin-top:10px">Or search below, or tap Add on one of your foods.${R.items.length ? '' : ' Then enter how many grams you use.'}</p>
<div id="rcT">${rcTotal()}</div>
${day1 ? `<div class="row" style="margin-top:14px"><label class="f">Portions it makes<input name="por" type="number" inputmode="decimal" min="0.5" max="100" step="0.5" value="${R.por || ''}"></label><label class="f">Add to<select name="c">${CATS.map((c, i) => `<option ${i === defMeal() ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>` : ''}
${rcLogged().length ? `<label class="chk" style="margin-top:12px"><input type="checkbox" name="also" ${R.also ? 'checked' : ''}>Also change it where I logged it on ${esc(sd(cur))}</label>` : ''}
<div class="acts" style="justify-content:flex-start;margin-top:14px">${own ? B('log', 'Save and add to day', 'pri') + B('save', 'Only save', 'ghost') : B('save', 'Save changes', 'pri') + (day1 ? B('log', 'Save and add to day', 'ghost') : '')}<button type="button" class="ghost" data-act="rcx">Cancel</button></div></form>`; };
const recCard = () => `<details class="card" data-k="recs"><summary>Created meals (${S.recs.length})</summary>${S.recs.length ? S.recs.map(r => `<div class="rcr"><details data-k="rc-${r.id}"><summary><span class="g">${esc(r.n)}<small>${r.por === 1 ? '' : fm(r.por) + ' portions · each '}${rcPer(r)}</small></span></summary>${r.items.map(igRow).join('')}${r.por === 1 ? '' : `<p class="note" style="margin:6px 0 0">Amounts for the whole meal, which makes ${fm(r.por)} portions.</p>`}<div class="acts" style="justify-content:flex-start;margin:12px 0 14px"><button class="ghost sm" data-act="rcrm" data-id="${r.id}" style="color:var(--bad);margin:0">Delete meal</button></div></details>
<div class="rcb"><input type="number" inputmode="decimal" min="0.25" max="50" step="0.25" value="1" data-rq="${r.id}" aria-label="Portions of ${esc(r.n)}"><button class="ghost" data-act="rcadd" data-id="${r.id}" aria-label="Add ${esc(r.n)}">Add</button><button class="ghost" data-act="rcedit" data-id="${r.id}" aria-label="Edit ${esc(r.n)}">Edit</button></div></div>`).join('') + '<p class="note">Tap a meal to see what is in it. Set how many portions you ate, then tap Add. It goes to the meal chosen in the form above.</p>' : '<p class="empty">Scan each product, enter the grams, and save it as one meal. Cooking for several days? Set how many portions it makes and log one at a time.</p>'}
<div class="acts" style="justify-content:flex-start;margin-top:12px"><button class="ghost" data-act="rcnew">+ Create a meal</button></div></details>`;
const savedCard = () => `<details class="card" data-k="saved"><summary>My foods and meals (${S.saved.length})</summary>${S.saved.length ? S.saved.map(x => { const k = Math.round(sum(x.items, i => i.kcal)), p = Math.round(sum(x.items, i => i.p || 0));
  return x.items.length > 1 ? `<div class="rcr"><details data-k="sv-${x.id}"><summary><span class="g">${esc(x.n)}<small>${x.items.length} products · ${k} kcal, P ${p}</small></span></summary>${x.items.map(i => igRow(toRi({...i}))).join('')}<div class="acts" style="justify-content:flex-start;margin:12px 0 14px"><button class="ghost sm" data-act="delsv" data-id="${x.id}" style="color:var(--bad);margin:0">Delete meal</button></div></details>
<div class="rcb"><button class="ghost" data-act="addsv" data-id="${x.id}" aria-label="Add ${esc(x.n)}">Add</button><button class="ghost" data-act="svedit" data-id="${x.id}" aria-label="Edit ${esc(x.n)}">Edit</button></div></div>`
    : `<div class="li"><div class="g">${esc(x.n)}<small>${k} kcal, P ${p}</small></div><button class="ghost" data-act="addsv" data-id="${x.id}" aria-label="Add ${esc(x.n)}">Add</button><button class="x" data-act="delsv" data-id="${x.id}" aria-label="Delete ${esc(x.n)}">×</button></div>`; }).join('') : '<p class="empty">Tap ☆ next to a food, or "Save as meal" on a meal, to keep it here. "Add" puts it in the meal chosen in the form above.</p>'}</details>`;
function logRecipe(r, q, c){ const k = q / (r.por || 1); putItems([{n:r.n + mealSfx(q), ...rcSum(r), ing:ingPack(r.items.map(i => toRi({...i})), k)}], c, k); }

// Edit a logged food: change the amount (numbers rescale), the numbers, the name or the meal
let ed = null;
const EDRE = /^(.*) \((?:(\d+(?:\.\d+)?) × (\d+(?:\.\d+)?) (g|ml)|(\d+(?:\.\d+)?) (g|kg|ml|L)|×(\d+(?:\.\d+)?))\)$/;
function parseName(n){ const m = EDRE.exec(n); if (!m) return {base:n, mode:'mult', q:1};
  let r = m[2] ? {base:m[1], mode:'serv', q:+m[2], size:+m[3], su:m[4]} : m[5] ? {base:m[1], mode:'unit', q:+m[5], u:m[6]} : {base:m[1], mode:'mult', q:+m[7]};
  if (!(r.q > 0) || (r.mode === 'serv' && !(r.size > 0))) r = {base:n, mode:'mult', q:1};
  return r; }
const cleanEd = s => { s = obj(s); const m = get(DATE.test(String(s.date)) ? s.date : '').meals.find(x => x.id === s.id); if (!m) return null;
  const c = v => Math.min(Math.max(nn(v), 0), 1e5), v0 = obj(s.v0);
  return {id:m.id, date:s.date, c:CATS.includes(s.c) ? s.c : m.c, n:str(s.n, 60), mode:['unit', 'serv', 'mult'].includes(s.mode) ? s.mode : 'mult', q:c(s.q), size:c(s.size), su:s.su === 'ml' ? 'ml' : 'g',
    u:['g', 'kg', 'ml', 'L'].includes(s.u) ? s.u : 'g', kcal:c(s.kcal), p:c(s.p), cb:c(s.cb), f:c(s.f), q0:c(s.q0), v0:{kcal:c(v0.kcal), p:c(v0.p), cb:c(v0.cb), f:c(v0.f)},
    ...(arr(s.ing).length ? {ing:arr(s.ing).slice(0, 40).map(ritem), ing0:arr(s.ing0).slice(0, 40).map(ritem), chg:!!s.chg, also:!!s.also} : {})}; };
const edPersist = () => { draft.sheet = {ed}; persistDraft(); };
function openEdit(id, date, st){
  date = date || cur; const m = get(date).meals.find(x => x.id === id); if (!m) return;
  if (sh || ed) closeSheet(true);
  opener = document.activeElement;
  const P = parseName(m.n), v = {kcal:m.kcal, p:m.p, cb:m.cb, f:m.f};
  ed = st ? cleanEd(st) : {id, date, c:m.c, n:str(P.base, 60), mode:P.mode, q:P.q, size:P.size || 0, su:P.su || 'g', u:P.u || 'g', ...v, q0:P.q, v0:v};
  if (!ed) return;
  if (!st) { const G = ingOf(m); if (G) { ed.ing = ingOpen(G); ed.ing0 = ed.ing.map(i => ({...i})); } }
  const own = ed.ing && recOf(P.base);
  const lbl = ed.mode === 'unit' ? 'Amount (' + ed.u + ')' : ed.mode === 'serv' ? 'Servings of ' + fm(ed.size) + ' ' + ed.su : 'Portions (×)';
  const el = document.createElement('div'); el.id = 'sheet'; el.className = 'sheet-wrap'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Edit food');
  el.innerHTML = `<div class="sheet-bg" data-e="close"></div><div class="sheet-card" tabindex="-1"><div class="grab" aria-hidden="true"></div><button class="x sh-x" data-e="close" aria-label="Close">×</button><h2 class="sh-title">Edit food</h2>
<input id="edN" class="sh-name" maxlength="60" value="${esc(ed.n)}" aria-label="Food name" style="margin-top:12px">
<label class="f">${esc(lbl)}<input id="edQ" type="number" inputmode="decimal" min="0" step="any" value="${fm(ed.q)}"></label>
<p class="muted sh-eq">Changing the amount rescales the numbers below.</p>
<div class="mgrid">${[['edK', 'kcal', 'kcal'], ['edP', 'Protein g', 'p'], ['edC', 'Carbs g', 'cb'], ['edF', 'Fat g', 'f']].map(([i, l, k]) => `<label class="f">${l}<input id="${i}" type="number" inputmode="decimal" min="0" step="any" value="${fm(ed[k])}"></label>`).join('')}</div>
<label class="f sh-meal">Meal<select id="edM">${CATS.map(c => `<option ${c === ed.c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
<div class="sh-acts"><button data-e="save">Save</button><button class="ghost" data-e="del" style="color:var(--bad)">Delete</button></div></div>`;
  if (ed.ing) el.querySelector('.sheet-card').innerHTML = `<div class="grab" aria-hidden="true"></div><button class="x sh-x" data-e="close" aria-label="Close">×</button><h2 class="sh-title">Edit meal</h2>
<input id="edN" class="sh-name" maxlength="60" value="${esc(ed.n)}" aria-label="Meal name" style="margin-top:12px">
<p class="muted sh-eq" style="text-align:left;margin-bottom:10px">Change the grams and the totals follow.</p><div id="edI">${edRows()}</div><button class="ghost" data-e="more" style="margin-top:6px">+ Add a product</button><div id="edT">${rcTotal({items:ed.ing, por:1})}</div>
<div class="row" style="margin-top:14px"><label class="f">Portions (×)<input id="edQ" type="number" inputmode="decimal" min="0" step="any" value="${fm(ed.q)}"></label><label class="f">Meal<select id="edM">${CATS.map(c => `<option ${c === ed.c ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>
${own ? `<label class="chk" style="margin-top:12px"><input type="checkbox" id="edA" ${ed.also ? 'checked' : ''}>Also change it under Created meals, for next time</label>` : ''}
<div class="sh-acts"><button data-e="save">Save</button><button class="ghost" data-e="del" style="color:var(--bad)">Delete</button></div>`;
  document.body.appendChild(el); lockPage();
  el.addEventListener('click', onEditClick);
  el.addEventListener('input', onEditInput);
  el.addEventListener('change', e => { if (ed && e.target.id === 'edA') { ed.also = e.target.checked; edPersist(); } if (ed && e.target.id === 'edM' && CATS.includes(e.target.value)) { ed.c = e.target.value; edPersist(); } });
  edPersist();
  if (matchMedia && matchMedia('(hover:hover)').matches) $('#edN').focus(); else el.querySelector('.sheet-card').focus();
}
const edRows = () => ed.ing.map((i, j) => rilRow(i, `data-eg="${j}"`, `data-et="${j}"`, `data-e="idel" data-i="${j}"`)).join('');
const edTot = () => { $('#edT').innerHTML = rcTotal({items:ed.ing, por:1}); };
const edKeep = () => { ed.chg = true; ed.q0 = ed.q; ed.ing0 = ed.ing.map(i => ({...i})); };   // the amounts that "Portions" scales from
function onEditInput(e){
  if (!ed) return; const id = e.target.id, K = {edK:'kcal', edP:'p', edC:'cb', edF:'f'}, v = parseFloat(String(e.target.value).replace(',', '.')), n = Number.isFinite(v) ? Math.min(Math.max(v, 0), 1e5) : 0;
  if (id === 'edN') ed.n = str(e.target.value, 60);
  else if (ed.ing) {
    const j = e.target.dataset.eg, i = j !== undefined && ed.ing[+j];
    if (i && i.per) { i.q = n; riCalc(i); edKeep(); $('#edI [data-et="' + j + '"]').innerHTML = riTxt(i); edTot(); }
    else if (id === 'edQ') { ed.q = n; if (n > 0 && ed.q0 > 0) { ed.chg = true; ed.ing = ingOpen(ingPack(ed.ing0, n / ed.q0)); $('#edI').innerHTML = edRows(); edTot(); } }
  }
  else if (id === 'edQ') { ed.q = n;
    if (n > 0 && ed.q0 > 0) { const r = n / ed.q0; ed.kcal = Math.round(ed.v0.kcal * r); ed.p = rd1(ed.v0.p * r); ed.cb = rd1(ed.v0.cb * r); ed.f = rd1(ed.v0.f * r);
      Object.keys(K).forEach(i => { $('#' + i).value = fm(ed[K[i]]); }); } }
  else if (K[id]) { ed[K[id]] = n; if (ed.q > 0) { ed.q0 = ed.q; ed.v0 = {kcal:ed.kcal, p:ed.p, cb:ed.cb, f:ed.f}; } }
  edPersist();
}
function onEditClick(e){
  const t = e.target.closest('[data-e]'); if (!t || !ed) return; const a = t.dataset.e;
  if (a === 'close') closeSheet();
  else if (a === 'del') { const d = S.days[ed.date]; if (d) d.meals = d.meals.filter(x => x.id !== ed.id); closeSheet(true); save(); render(); toast('Food deleted'); }
  else if (a === 'idel') { if (ed.ing.length < 2) { toast('That is the last product. Delete the meal instead.'); return; } ed.ing.splice(+t.dataset.i, 1); edKeep(); $('#edI').innerHTML = edRows(); edTot(); edPersist(); }
  else if (a === 'more') {   // the full screen, with scanner and search
    if (rcE && !confirm('You are still working on "' + (rcE.n || 'a new meal') + '". Discard those changes?')) return;
    const E = ed; closeSheet(true); rcOpen({id:'', log:{d:E.date, id:E.id}, n:E.n.trim() || 'Meal', por:1, items:E.ing}); view = 'food'; render(); $('#rc').scrollIntoView({block:'start'});
  }
  else if (a === 'save') {
    const m = get(ed.date).meals.find(x => x.id === ed.id); if (!m) { closeSheet(); return; }
    const base = ed.n.trim(); if (!base) { toast('Give it a name'); return; } if (!(ed.q > 0)) { toast('Enter an amount'); return; }
    if (ed.ing) { const z = ed.ing.find(i => i.per && !(i.q > 0)); if (z) { toast('Enter how many ' + z.u + ' of ' + z.n); return; } const T = rcSum({items:ed.ing}), own = ed.also && recOf(parseName(m.n).base);
      if (ed.chg) Object.assign(m, {kcal:Math.round(T.kcal), p:rd1(T.p), cb:rd1(T.cb), f:rd1(T.f)});
      Object.assign(m, {n:str(base + mealSfx(ed.q), 80), c:ed.c, ing:ingPack(ed.ing)});
      if (own) { own.n = base; own.items = ingOpen(ingPack(ed.ing, (own.por || 1) / ed.q)); }
      closeSheet(true); save(); render(); toast(own ? 'Changed here and under Created meals' : 'Meal updated'); return; }
    const suf = ed.mode === 'unit' ? ' (' + fm(ed.q) + ' ' + ed.u + ')' : ed.mode === 'serv' ? ' (' + fm(ed.q) + ' × ' + fm(ed.size) + ' ' + ed.su + ')' : ed.q !== 1 ? ' (×' + fm(ed.q) + ')' : '';
    Object.assign(m, {n:str(base + suf, 80), c:ed.c, kcal:Math.round(ed.kcal), p:rd1(ed.p), cb:rd1(ed.cb), f:rd1(ed.f)});
    closeSheet(true); save(); render(); toast('Food updated');
  }
}

// Rest timer: starts when you tick a set. Uses real clock times, so it survives the screen locking or a reload.
let rest = (() => { const r = obj(lsGet(RESTK)), n = Date.now(); return r.end > n - 20000 && r.end < n + 3600e3 && r.start < r.end && r.end - r.start <= 3600e3 ? {start:+r.start, end:+r.end, beeped:r.end <= n} : null; })();
const restSave = () => { try { rest ? localStorage.setItem(RESTK, JSON.stringify({start:rest.start, end:rest.end})) : localStorage.removeItem(RESTK); } catch(e) {} };
const restEl = document.createElement('div'); restEl.id = 'rest'; restEl.hidden = true; restEl.setAttribute('role', 'timer'); restEl.setAttribute('aria-label', 'Rest timer');
restEl.innerHTML = '<div class="rt-bar"><i></i></div><div class="rt-main"><div class="rt-t"><small id="rtL">Rest</small><b id="rtT">0:00</b></div><div class="rt-b"><button class="ghost" data-r="-15" aria-label="15 seconds less">−15</button><button class="ghost" data-r="15" aria-label="15 seconds more">+15</button><button data-r="stop" id="rtS">Skip</button></div></div>';
document.body.appendChild(restEl);
let AC = null;
const unlockAudio = () => { if (!prefs.sound) return; try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; AC = AC || new C(); if (AC.state === 'suspended') AC.resume(); } catch(e) {} };
function beep(){
  if (!prefs.sound || !AC) return;
  try { const t0 = AC.currentTime; [0, .28, .56].forEach((o, i) => { const os = AC.createOscillator(), g = AC.createGain(); os.type = 'sine'; os.frequency.value = i === 2 ? 1175 : 880;
    g.gain.setValueAtTime(.0001, t0 + o); g.gain.exponentialRampToValueAtTime(.35, t0 + o + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + o + .2);
    os.connect(g); g.connect(AC.destination); os.start(t0 + o); os.stop(t0 + o + .22); }); } catch(e) {}
}
function restStop(){ rest = null; restSave(); restTick(); syncAwake(); }
function restTick(){
  if (!rest) { restEl.hidden = true; document.body.classList.remove('rest-on'); return; }
  const now = Date.now(), left = Math.ceil((rest.end - now) / 1000);
  if (left <= 0) {
    if (!rest.beeped) { rest.beeped = true; if (now - rest.end < 3000) { beep(); navigator.vibrate && navigator.vibrate([200, 100, 200]); } toast('Rest over: next set'); }
    if (now - rest.end > 20000) { rest = null; restSave(); restTick(); syncAwake(); return; } }
  restEl.hidden = false; document.body.classList.add('rest-on'); restEl.classList.toggle('done', left <= 0);
  $('#rtT').textContent = left > 0 ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : 'Go!';
  $('#rtL').textContent = left > 0 ? 'Rest' : 'Rest over';
  $('#rtS').textContent = left > 0 ? 'Skip' : 'Dismiss';
  restEl.querySelector('.rt-bar i').style.width = (left > 0 ? Math.min(100, (now - rest.start) / (rest.end - rest.start) * 100) : 100) + '%';
}
function startRest(){
  const s = Math.min(600, S.goals.rest || 0); if (!(s > 0)) return;
  unlockAudio(); const n = Date.now(); rest = {start:n, end:n + s * 1000, beeped:false}; restSave(); restTick(); syncAwake();
}
restEl.addEventListener('click', e => {
  const b = e.target.closest('[data-r]'); if (!b || !rest) return; unlockAudio(); const r = b.dataset.r, n = Date.now();
  if (r === 'stop') { restStop(); return; }
  const d = +r * 1000; if (rest.end <= n) { if (d <= 0) { restStop(); return; } rest = {start:n, end:n + d, beeped:false}; }
  else { rest.end += d; if (rest.end <= n + 500) { restStop(); return; } if (d > 0) rest.beeped = false; }
  restSave(); restTick();
});
setInterval(restTick, 250);

// Keep the screen on while you are on the Training tab or the rest timer runs
let wl = null, wlBusy = false;
function syncAwake(){
  if (!navigator.wakeLock) return;
  const want = prefs.awake && !document.hidden && (view === 'train' || !!rest);
  if (want && !wl && !wlBusy) { wlBusy = true;
    navigator.wakeLock.request('screen').then(l => { wlBusy = false; wl = l; l.addEventListener('release', () => { if (wl === l) wl = null; }); syncAwake(); }).catch(() => { wlBusy = false; }); }
  else if (!want && wl) { const l = wl; wl = null; try { l.release().catch(() => {}); } catch(e) {} }
}
document.addEventListener('visibilitychange', () => { syncAwake(); restTick(); });

// Personal records (best estimated one-rep max, Epley) and exercise history
const exKey = n => String(n).trim().toLowerCase(), e1 = s => s.kg * (1 + Math.min(s.reps, 30) / 30);
function prIndex(){
  const m = {};
  Object.keys(S.log).sort().forEach(d => Object.values(S.log[d]).forEach(x => { const k = exKey(x.n); if (!k) return;
    const ss = x.s.filter(s => s.d && s.reps > 0 && !s.dp); if (!ss.length) return;
    const r = m[k] || (m[k] = {n:x.n, days:{}}); r.n = x.n; (r.days[d] = r.days[d] || []).push(...ss); }));
  return m;
}
const earlier = (ix, k, d) => ix[k] ? Math.max(0, ...Object.keys(ix[k].days).filter(x => x < d).flatMap(x => ix[k].days[x].map(e1))) : 0;
function prAt(x, i){   // did the set just ticked beat everything from earlier sessions and the rest of today?
  const s = {kg:kgOf(x, i), reps:x.s[i].reps}; if (!(s.kg > 0) || x.s[i].dp) return false;
  const ix = prIndex(), k = exKey(x.name), p = earlier(ix, k, cur), l = ((ix[k] || {days:{}}).days[cur] || []).slice(), j = l.findIndex(o => o.kg === s.kg && o.reps === s.reps);
  if (j >= 0) l.splice(j, 1);
  return p > 0 && e1(s) > p && e1(s) > Math.max(0, ...l.map(e1));
}
function prSetIdx(ix, e){
  const k = exKey(e.name), rec = ix[k], L = (S.log[cur] || {})[e.id]; if (!rec || !L) return -1;
  const prior = earlier(ix, k, cur), best = Math.max(0, ...(rec.days[cur] || []).map(e1)); if (!(prior > 0 && best > prior)) return -1;
  return L.s.findIndex(s => s.d && s.reps > 0 && !s.dp && e1(s) === best);
}
let pex = '', pmet = 'w';
const METS = {w:'Top weight', e:'Est. 1RM', v:'Volume'};
const lastD = r => Object.keys(r.days).sort().pop();
function seriesOf(r, met){
  return Object.keys(r.days).sort().map(d => { const l = r.days[d];
    return {d, v:met === 'w' ? Math.max(...l.map(s => s.kg)) : met === 'e' ? rd1(Math.max(...l.map(e1))) : Math.round(sum(l, s => s.kg * s.reps))}; }).filter(p => p.v > 0);
}
function lineChart(pts, o){
  if (pts.length < 2) return '';
  const W = 320, H = 180, L = 40, R = 12, T = 12, B = 26, av = o.avg || [];
  const all = pts.map(p => p.v).concat(av.map(p => p.v)); let lo = Math.min(...all), hi = Math.max(...all);
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * .1; lo -= pad; hi += pad;
  const raw = (hi - lo) / 3, pw = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / pw, step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * pw, ticks = [];
  for (let v = Math.floor(lo / step) * step; v <= hi + step * 1e-6; v += step) ticks.push(+v.toFixed(6));
  lo = ticks[0]; hi = ticks[ticks.length - 1];
  const d0 = dt(pts[0].d).getTime(), span = Math.max(1, dt(pts[pts.length - 1].d).getTime() - d0);
  const X = d => (L + (dt(d).getTime() - d0) / span * (W - L - R)).toFixed(1), Y = v => (T + (hi - v) / (hi - lo) * (H - T - B)).toFixed(1), line = a => a.map(p => X(p.d) + ',' + Y(p.v)).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" class="lc" role="img" aria-label="${esc(o.label)}">` +
    ticks.map(v => `<line class="gl" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="gt" x="${L - 6}" y="${+Y(v) + 3.5}" text-anchor="end">${+v.toFixed(1)}</text>`).join('') +
    `<text class="gt" x="${L}" y="${H - 6}">${sd(pts[0].d)}</text><text class="gt" x="${W - R}" y="${H - 6}" text-anchor="end">${sd(pts[pts.length - 1].d)}</text>` +
    (av.length > 1 ? `<polyline class="la" points="${line(av)}"/>` : `<polyline class="lm" points="${line(pts)}"/>`) +
    pts.map(p => `<circle class="pt ${av.length > 1 ? 'raw' : ''}" cx="${X(p.d)}" cy="${Y(p.v)}" r="4"/><circle class="hit" cx="${X(p.d)}" cy="${Y(p.v)}" r="14" tabindex="0" data-t="${esc(sd(p.d) + ': ' + +p.v.toFixed(1) + ' ' + o.unit)}"/>`).join('') + '</svg>';
}
const chartBox = (pts, o) => { const p = pts[pts.length - 1]; return `<div class="chart"><p class="cr" aria-live="off">${esc(sd(p.d) + ': ' + +p.v.toFixed(1) + ' ' + o.unit)}</p>${lineChart(pts, o)}</div>`; };
const tableOf = (pts, unit) => `<details class="hs"><summary>Show as a table</summary>${pts.slice().reverse().slice(0, 60).map(p => `<p class="hl"><strong>${esc(sd(p.d))}</strong> ${+p.v.toFixed(1)} ${unit}</p>`).join('')}</details>`;
const recordsCard = ix => {
  const keys = Object.keys(ix).filter(k => Object.values(ix[k].days).some(l => l.some(s => s.kg > 0))).sort((a, b) => lastD(ix[b]).localeCompare(lastD(ix[a])));
  return `<div class="card"><h3>Personal records</h3>` + (keys.length ? keys.slice(0, 12).map(k => { const r = ix[k]; let b = null, bd = '';
    Object.keys(r.days).sort().forEach(d => r.days[d].forEach(s => { if (!b || e1(s) > e1(b)) { b = s; bd = d; } }));
    return `<div class="li"><div class="g">${esc(r.n)}<small>${sd(bd)} · est. 1RM ${rd1(e1(b))} kg</small></div><b>${b.kg} kg × ${b.reps}</b></div>`; }).join('') +
    `<p class="note">Your best set is the one with the highest estimated one-rep max.${keys.length > 12 ? ' Showing your 12 most recent exercises.' : ''}</p>` : '<p class="empty">Tick some sets with weight in Training and your best lifts will show up here.</p>') + '</div>';
};
const exerciseCard = ix => {
  const keys = Object.keys(ix).filter(k => Object.values(ix[k].days).some(l => l.some(s => s.kg > 0))).sort((a, b) => lastD(ix[b]).localeCompare(lastD(ix[a])));
  if (!keys.length) return '';
  const k = keys.includes(pex) ? pex : keys[0], pts = seriesOf(ix[k], pmet), o = {unit:'kg', label:ix[k].n + ': ' + METS[pmet] + ' over time'};
  return `<div class="card"><h3>Exercise progress</h3><select data-pex aria-label="Exercise" style="width:100%">${keys.map(x => `<option value="${esc(x)}" ${x === k ? 'selected' : ''}>${esc(ix[x].n)}</option>`).join('')}</select>
<div class="seg" role="group" aria-label="Measure" style="margin-top:10px">${Object.keys(METS).map(m => `<button type="button" data-act="pmet" data-v="${m}" class="${m === pmet ? 'on' : ''}">${METS[m]}</button>`).join('')}</div>` +
    (pts.length >= 2 ? chartBox(pts, o) + `<p class="note">${pts.length} sessions. ${pmet === 'e' ? 'Estimated one-rep max from your best set each day.' : pmet === 'v' ? 'Total kg × reps each day.' : 'Heaviest set each day.'}</p>` + tableOf(pts, 'kg')
      : `<p class="empty" style="margin-top:14px">${pts.length ? 'One session so far (' + pts[0].v + ' kg). Log this exercise on another day to see a trend.' : 'Nothing to chart yet.'}</p>`) + '</div>';
};
const bwCard = () => {
  const ds = Object.keys(S.bw).sort(), last = ds[ds.length - 1], win = last ? ds.filter(d => d >= add(last, -30)) : [], chg = win.length > 1 ? S.bw[last] - S.bw[win[0]] : null;
  const pts = ds.slice(-90).map(d => ({d, v:S.bw[d]})), av = pts.length >= 3 ? pts.map(p => { const w = ds.filter(x => x <= p.d && x >= add(p.d, -6)); return {d:p.d, v:rd1(sum(w, x => S.bw[x]) / w.length)}; }) : [];
  return `<div class="card"><div class="sh"><h3>Body weight</h3><span>${last ? S.bw[last] + ' kg' : ''}</span></div>
<form id="bf" class="row" style="margin-top:12px"><input name="kg" type="number" inputmode="decimal" step="0.1" min="1" max="700" placeholder="Weight on ${esc(sd(cur))} (kg)" value="${S.bw[cur] || ''}" required style="flex:1 1 160px" aria-label="Body weight in kg"><button class="pri">${S.bw[cur] ? 'Update' : 'Log weight'}</button></form>` +
    (chg !== null ? `<p class="note" style="margin-top:10px">${chg > 0 ? '+' : chg < 0 ? '−' : ''}${Math.abs(rd1(chg))} kg over the last 30 days</p>` : '') +
    (pts.length >= 2 ? chartBox(pts, {unit:'kg', avg:av, label:'Body weight over time'}) + (av.length ? '<div class="lgd"><span><i class="d"></i>Weigh-ins</span><span><i class="l"></i>7-day average</span></div>' : '') : `<p class="empty" style="margin-top:12px">${pts.length ? 'Log your weight on another day to see the trend.' : 'Log your weight every few days to see the trend.'}</p>`) +
    ds.slice(-5).reverse().map(d => `<div class="li"><div class="g">${esc(sd(d))}</div><b>${S.bw[d]} kg</b><button class="x" data-act="delbw" data-d="${d}" aria-label="Delete the entry for ${esc(sd(d))}">×</button></div>`).join('') + '</div>';
};
// ---------- Muscle map ----------
// Every exercise lights up the muscles it really works, judged by its name. Main muscles count a full set, helper muscles half a set.
// [name, your muscle group, what trains it, 1 = a main muscle, which "Needs work" looks at]
const MM = {
  cu:['Upper chest', 'Chest', 'incline press, low-to-high cable fly', 1], cl:['Mid and lower chest', 'Chest', 'bench press, chest fly, dips', 1],
  df:['Front delts', 'Shoulders', 'overhead press, front raise', 1], ds:['Side delts', 'Shoulders', 'lateral raise, upright row', 1], dr:['Rear delts', 'Shoulders', 'face pull, reverse fly', 1],
  tr:['Upper traps', 'Back', 'shrug, farmer walk'], tm:['Mid and lower traps', 'Back', 'face pull, chest supported row'], ub:['Upper back', 'Back', 'seated cable row, barbell row', 1],
  la:['Lats', 'Back', 'lat pulldown, pull-up', 1], lb:['Lower back', 'Back', 'deadlift, back extension'],
  bi:['Biceps', 'Biceps', 'barbell curl, preacher curl', 1], br:['Brachialis', 'Biceps', 'hammer curl, reverse curl'],
  to:['Triceps, outer head', 'Triceps', 'triceps pushdown, close-grip bench press', 1], tl:['Triceps, long head', 'Triceps', 'overhead triceps extension, skull crusher', 1],
  fe:['Outer forearms', 'Forearms', 'reverse curl, hammer curl'], ff:['Inner forearms', 'Forearms', 'wrist curl, dead hang'],
  au:['Upper abs', 'Abs', 'cable crunch, sit-up', 1], al:['Lower abs', 'Abs', 'hanging leg raise, reverse crunch'], ob:['Obliques', 'Abs', 'side plank, woodchop'], sa:['Serratus', 'Abs', 'push-up, overhead press'],
  qv:['Inner and outer quads', 'Quads', 'squat, leg press, lunge', 1], qr:['Middle quads', 'Quads', 'leg extension, squat'], ad:['Inner thighs', 'Quads', 'hip adduction, sumo deadlift'],
  gx:['Glutes', 'Glutes', 'hip thrust, lunge', 1], gm:['Side glutes', 'Glutes', 'hip abduction, Bulgarian split squat'], hs:['Hamstrings', 'Hamstrings', 'leg curl, Romanian deadlift', 1],
  ga:['Calves', 'Calves', 'standing calf raise', 1], so:['Lower calves', 'Calves', 'seated calf raise']
};
// [exercise name, main muscles, helper muscles]. The first match wins, so the special cases come first.
const MMX = [
  [/(seated|bent).*(calf|calves)|soleus/i, 'so', 'ga'], [/calf|calves/i, 'ga', 'so'],
  [/leg curl|hamstring curl|nordic/i, 'hs', 'ga'], [/reverse.?wrist|wrist ext/i, 'fe', ''], [/wrist|gripper|dead hang/i, 'ff', ''], [/farmer|carry/i, 'ff tr', 'fe ob au'],
  [/hammer(?! str).*curl|cross.?body.*curl|rope curl/i, 'br bi', 'fe'], [/reverse.*\bcurl|zottman/i, 'br fe', 'bi'], [/\bcurls?\b(?!.?up)/i, 'bi', 'br ff'],
  [/face pull/i, 'dr tm', 'ub ds'], [/rear.?delt|rear.*(fly|raise)|reverse.*(fly|flye|pec|deck)|bent.?over.*(raise|fly)/i, 'dr', 'ub tm'],
  [/lunge|split squat|step.?up|bulgarian|pistol/i, 'qv qr gx', 'gm ad hs'],
  [/upright.*row/i, 'ds tr', 'df bi'], [/lat(eral)?s? raise|side raise|\blaterals?\b/i, 'ds', 'tr'], [/front raise/i, 'df', 'cu ds'], [/shrug/i, 'tr', 'ff'],
  [/hip thrust|bridge|glute.*(kick|ext|drive)|kick.?back.*glute|donkey|pull.?through/i, 'gx', 'hs gm'], [/abduct/i, 'gm', 'gx'], [/adduct|copenhagen/i, 'ad', ''],
  [/romanian|\brdl\b|stiff|good.?morning/i, 'hs gx', 'lb ff'], [/sumo/i, 'gx qv ad', 'hs lb tr'], [/dead.?lift/i, 'lb gx hs', 'qv tr la ff'], [/back ext|hyper.?ext|superman/i, 'lb', 'gx hs'],
  [/leg ext|sissy/i, 'qr qv', ''], [/squat|leg press|\bhack\b|wall sit/i, 'qv qr', 'gx ad lb'],
  [/leg raise|knee raise|reverse crunch|toes.?to|flutter|hollow/i, 'al', 'au ob'], [/oblique|side (bend|plank|crunch)|twist|wood.?chop|pallof|bicycle/i, 'ob', 'au al'],
  [/roll.?out|ab wheel|plank|dead bug/i, 'au al', 'ob sa'], [/crunch|sit.?up|curl.?up|\babs?\b/i, 'au', 'al ob'],
  [/tricep.*(down|pull)/i, 'to', 'tl'], [/pull.?over/i, 'la', 'cl tl sa'], [/straight.?arm|lat prayer/i, 'la', 'tl ub'], [/pull.?ups?\b|chin.?ups?\b|pull.?down|lat pull/i, 'la', 'bi br ub tm'], [/\brows?\b|rowing|t.?bar/i, 'ub la', 'tm dr bi br'],
  [/over.?head.*(tri|ext)|skull|french|lying.*tri/i, 'tl', 'to'], [/push.?down|press.?down|kick.?back|tri.*ext|rope ext/i, 'to', 'tl'], [/close.?grip.*(bench|press)|jm press/i, 'to tl', 'cl df'], [/\bdips?\b/i, 'to tl cl', 'df'],
  [/(shoulder|over.?head|military|arnold|strict|pike).*press|push press|\bohp\b|handstand/i, 'df ds', 'to tl cu tr sa'], [/landmine.*press/i, 'cu df', 'to tl'],
  [/incline|low.?to.?high/i, 'cu', 'df cl to tl'], [/decline|high.?to.?low/i, 'cl', 'to tl df'], [/\bfly|flye|flies|\bpec|cross.?over/i, 'cl cu', 'df'],
  [/push.?ups?\b|press.?ups?\b/i, 'cl cu', 'to tl df sa'], [/bench|chest|floor press/i, 'cl', 'cu df to tl']
];
const MMG = {Chest:'cl cu', Back:'la ub tm', Shoulders:'df ds', Biceps:'bi', Triceps:'to tl', Forearms:'ff fe', Abs:'au al', Quads:'qv qr', Hamstrings:'hs', Glutes:'gx', Calves:'ga'};   // when the name says nothing
// A muscle group you picked yourself always wins over what the name suggests. One the app filled in by itself does not.
const mmMemo = new Map();
function mmParts(n, m){
  const key = m + '|' + exKey(n); if (mmMemo.has(key)) return mmMemo.get(key);
  const W = {}, r = MMX.find(([re]) => re.test(n)), ids = s => s.split(' ').filter(Boolean);
  if (r) { ids(r[2]).forEach(k => { W[k] = .5; }); ids(r[1]).forEach(k => { W[k] = 1; }); }
  const mine = Object.keys(W).filter(k => MM[k][1] === m), auto = m === guess0(n) || m === guess(n);
  if (r && auto) { /* the name decides */ }
  else if (!mine.length) { Object.keys(W).forEach(k => delete W[k]); ids(MMG[m] || '').forEach(k => { W[k] = 1; }); }
  else if (!mine.some(k => W[k] === 1)) { Object.keys(W).forEach(k => { W[k] = .5; }); mine.forEach(k => { W[k] = 1; }); }
  mmMemo.set(key, W); return W;
}
// Sets per muscle over the last days up to the shown day. Drop sets belong to the set before them, so they don't add extra sets.
const mmGoal = () => S.goals.sets || 10;
function mmData(days){
  const M = {}; Object.keys(MM).forEach(k => { M[k] = {n:0, h:0, ex:{}}; });
  for (let i = 0; i < days; i++) Object.values(S.log[add(cur, -i)] || {}).forEach(x => { const c = x.m ? x.s.filter(s => s.d && !s.dp).length : 0; if (!c) return;
    Object.entries(mmParts(x.n, x.m)).forEach(([k, w]) => { const o = M[k], e = o.ex[exKey(x.n)] || (o.ex[exKey(x.n)] = {n:x.n, s:0, w}); e.s += c; o[w === 1 ? 'n' : 'h'] += c; }); });
  Object.values(M).forEach(o => { o.wk = (o.n + o.h / 2) * 7 / days; o.t = o.wk / mmGoal(); }); return M;
}
const mmLast = k => Object.keys(S.log).filter(d => d <= cur).sort().reverse().find(d => Object.values(S.log[d]).some(x => x.m && x.s.some(s => s.d) && k in mmParts(x.n, x.m))) || '';
const mmAgo = d => { const n = Math.round((dt(cur) - dt(d)) / 864e5); return n < 1 ? (cur === iso(new Date()) ? 'today' : 'that day') : n === 1 ? (cur === iso(new Date()) ? 'yesterday' : 'the day before') : n + ' days ' + (cur === iso(new Date()) ? 'ago' : 'before'); };

// Colours: grey when untrained, then from dark plum to bright gold, always brighter with more sets.
const MMC = [[91, 23, 71], [165, 26, 80], [238, 52, 63], [255, 131, 43], [255, 209, 92]];
const mmCol = t => { if (!(t > 0)) return '#363843'; const x = Math.min(.9999, t) * 4, i = Math.floor(x), f = x - i; return `rgb(${MMC[i].map((v, k) => Math.round(v + (MMC[i + 1][k] - v) * f))})`; };
// Trained muscles look like hot coals: brighter in the middle, darker at the edges, in 12 steps.
const mmMix = (a, b, f) => { const p = x => x[0] === '#' ? [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)) : x.match(/\d+/g).map(Number), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * f))})`; };
const mmHeat = [...Array(12)].map((_, i) => { const t = (i + 1) / 12; return `<radialGradient id="mmh${i}" cx=".46" cy=".4" r=".8"><stop offset="0" stop-color="${t > .84 ? mmMix(mmCol(1), '#fff6d8', (t - .84) * 2.6) : mmCol(t + .09)}"/><stop offset=".5" stop-color="${mmCol(t)}"/><stop offset="1" stop-color="${mmMix(mmCol(Math.max(.02, t - .22)), '#14060c', .1)}"/></radialGradient>`; }).join('');
const mmFill = t => t > 0 ? `url(#mmh${Math.min(11, Math.ceil(Math.min(1, t) * 12) - 1)}) ${mmCol(t)}` : '#363843';

// The drawing: only the right-hand half of the body, with its centre line at x = 0; the left half is a mirror image.
// The shapes are put on the page once and every map reuses them. '' marks a part that is drawn but not tracked.
const MMF = [
  ['', 'M12.4 62.6C13 68 13.6 72.4 14.8 76C12.6 82.6 8.6 87.6 3.4 90.8C2.4 91.2 1.8 90.6 2.2 89.4C5.4 80.6 9 71.6 12.4 62.6Z'],
  ['tr', 'M16.2 77.4C21 82.4 29 86.4 39.4 89C33 90.6 26.6 90.8 21.4 90.2C17.6 90 13.6 90.2 9.6 91C12.6 87.4 14.8 82.8 16.2 77.4Z'],
  ['cu', 'M1.5 95.6C9 92.6 22 91.6 34.6 92.2C40.6 92.6 44.6 96 47 101.2C48.8 105 50 109.4 50.6 114C42 108 22 105.6 1.5 109.6Z'],
  ['cl', 'M1.5 111.4C21 107.4 41 109.6 50.8 116C51.4 120.4 50.4 125 47 128.6C41 134.4 32 138.2 22.6 138.8C14 139.2 6.6 137 3.2 133.6C1.8 132 1.5 130 1.5 127.6Z'],
  ['df', 'M46.4 92.4C53.6 93 59.4 98.8 61 107.2C62.4 116.4 60.4 126.6 56.4 135.4C53.8 130.4 52.8 122 52.2 114.6C51.4 106.4 49.6 98.8 44.6 92.6Z'],
  ['ds', 'M51 92C63 94.2 70.4 104.4 71.6 118.6C72 127 70.8 135 68 142.4C64 139.4 60.4 135.8 58.2 132.4C62 124.4 63.6 115.4 62.4 106.4C61 99.6 57 94.4 51 92Z'],
  ['bi', 'M59.8 136C64.4 139.2 69 142.8 70.8 148.6C73.8 159.4 75 170 73.4 179.4C72 182.8 69.6 183 68 180.4C67.4 167.4 65 151 59.8 136Z', 'M58 138C63 151.4 66 166.4 66.4 180C65.8 183.6 63.8 184 62.6 180.8C60.6 170.6 57.4 159.6 55.2 149.6C54.4 145 55.6 141 58 138Z'],
  ['br', 'M72.4 145.4C77 154.6 80.8 165.6 82 177C82.2 182.4 80 186.4 77 186C75.2 185 74.6 182.6 74.8 179.6C76 169 75.2 156.6 72.4 145.4Z'],
  ['fe', 'M77.2 188.4C81.6 189 85.6 192 88 197C93 208.4 95.8 222.4 97 236.6C97.6 244 97.6 250.6 97.6 256.6L94.6 257.2C93.4 242.8 89.8 226.6 84 212.6C80.8 205 76.4 197.4 77.2 188.4Z'],
  ['ff', 'M66.6 186C70.2 184 74.4 186 75.4 190.4C76.4 199.4 81 207 83.4 214.2C88.4 228.6 91.8 243.6 92.8 257.6L89 258.4C86 244.6 80.6 231.4 74.8 217.6C70.6 208 66.4 197 66.6 186Z'],
  ['la', 'M51 139C50.8 149 47.6 160.6 43.6 172C41.4 177.6 39.2 182.4 37.6 186.6C37 183 37 179.6 37.6 177C40 174.4 42 171.4 43.4 168.2C46 161.4 47.8 154.6 48.8 147.6C49.6 144.6 50.4 141.8 51 139Z'],
  ['sa', 'M49 136.6C49.4 141 47.8 145.4 44.8 148.4C42.2 150.4 39 150.8 36.2 149.8C36.6 146.6 38 144.2 40.6 142.6C44 141 46.8 139.4 49 136.6Z', 'M46.8 149.4C46.4 153.6 44.8 157.6 42 160.4C39.6 162.4 36.6 162.6 33.8 161.4C34.2 158.2 35.4 155.8 37.8 154.4C41 153.2 44.2 152 46.8 149.4Z', 'M43.8 162C43.2 166.2 41.6 169.6 39 172.2C36.8 173.8 34.2 173.8 32 172.4C32.4 169.4 33.6 167.2 35.6 166C38.6 165.2 41.4 164.2 43.8 162Z'],
  ['ob', 'M26 143.4C29.6 143.2 33.4 142.4 37 141C35.4 143.6 34.6 146.8 34.6 150.4C33 153.6 32.2 157.4 32 161.6C30.8 165 30.4 168.6 30.4 172.6C32.4 175 34.4 177.2 36 179.6C35 186 34.6 192.4 34.8 198.6C35.4 206.4 37.6 214 40.2 222.4C33.8 219.8 27.4 216.4 23.4 211.8C23.2 199 23.8 186.6 25 175C25.8 166 26.6 154.6 26 143.4Z'],
  ['au', 'M1.4 143.4C1.4 141.6 2.4 141 4 141.2C10 141.8 16.6 141.6 21.4 140.2C23.4 139.8 24.2 140.8 24.4 142.8C24.8 146.6 24.8 150 24.4 153C24 155 22.8 155.6 21 155.8C15 156.6 9 156.8 3.8 156.6C2.2 156.4 1.4 155.6 1.4 154Z', 'M1.4 161C1.4 159.2 2.2 158.6 3.8 158.6C9.6 158.8 15.6 158.6 21.6 157.8C23.4 157.6 24.2 158.4 24.2 160.2C24 164.6 23.8 168.6 23.4 171.8C23 173.8 22 174.6 20.2 174.8C14.6 175.4 9 175.6 3.8 175.4C2.2 175.4 1.4 174.6 1.4 173Z'],
  ['al', 'M1.4 179.8C1.4 178 2.2 177.4 3.8 177.4C9.4 177.6 15 177.4 20.6 176.8C22.4 176.6 23.2 177.4 23 179.2C22.6 184 22.2 188.6 22 192.8C21.8 194.8 20.8 195.6 19 195.8C13.6 196.2 8.6 196.4 3.8 196.2C2.2 196 1.4 195.2 1.4 193.6Z', 'M1.4 200.4C1.4 198.6 2.2 198 3.8 198C9 198.2 14 198.2 19.4 197.8C21.2 197.6 21.8 198.4 21.8 200.2C22 210 19.4 221.6 13.4 232.4C9.8 238.6 6 243.4 1.4 247Z'],
  ['', 'M22.6 214.6C27.4 218.8 33.4 221.8 39 223.8C38 228.6 36.6 232.6 34 236.6C29.4 233.6 25 232.8 21.4 233.6C19 234.4 16 236.4 13.6 239C18 231.4 21 223 22.6 214.6Z'],
  ['gm', 'M41.6 225C45 235 48 246 49.2 257C45.2 251.4 41.6 243 39.2 234C39.2 230.6 40.2 227 41.6 225Z'],
  ['ad', 'M3.4 253C7 248 11.6 243.4 16.6 240.6C18.2 252 19 264 18 277C17.4 288 15.6 299 13.4 309C9.4 299 5.4 284 4 270C3.4 263.6 3.2 258.6 3.4 253Z'],
  ['qr', 'M30.4 239C36.6 244.4 39.8 257 40 271C40.2 289 36.8 307 31 322.6C29 327.6 25.4 327.6 23.6 322.6C19.8 309 18.6 293 19.8 277C20.8 262 23 249 30.4 239Z'],
  ['qv', 'M40.2 241.6C46.8 251.4 50.6 267 50.6 282C50.6 301 46 319 40 334C38 338.6 34 338.4 32.8 334.4C31.8 330.8 32.2 327 33.4 323.4C39.2 306.6 42 289 41.8 271.6C41.6 260.6 41.4 250.6 40.2 241.6Z', 'M18.4 287C18 300.6 19.4 313 22 324C23.4 330.6 23.2 336.4 20.4 339.6C16.6 342.6 12.8 339.4 11.8 332.6C10.8 324.6 12.6 315.6 14.8 306.6C16.2 300.4 17.6 293.6 18.4 287Z'],
  ['', 'M26.8 333.4C30 333 32.4 336 32.8 340C33 345.6 31.4 351 28.6 353C26.2 354.2 23.6 352.6 22.6 349C21.8 345.6 22.2 342 23.4 339.4C24.2 337 25 334.6 26.8 333.4Z'],
  ['', 'M28.6 357C33.2 361 35.6 373 35.6 387C35.6 404 32 421 28.8 437C27.8 441 26.2 441 25.6 437C23.2 420 23 400 24 382C24.6 372 26 362.6 28.6 357Z'],
  ['ga', 'M13.4 354.6C17.8 359.6 21 368.6 21.8 380C22.6 396 21.4 412 20.4 426C18 427 16.6 424.6 15.6 420C11.6 407.6 8.8 396 9.2 384C9.4 373 11 363 13.4 354.6Z', 'M38 361C41 370.6 42.6 382 41.8 393.8C41 406 36.6 420.6 32.4 433C34 419 36.8 404.6 37.2 388.4C37.4 378.4 37.4 369.4 38 361Z'],
  ['so', 'M16.6 428.6C18.6 430.4 20 430.4 21 429.6C21.6 434 22.2 438.6 22.8 443C21.4 447 19 447 18 443.4C17.6 438.4 17.2 433.4 16.6 428.6Z']
], MMB = [
  ['tr', 'M1.4 57C5 58 9.8 59.4 12.6 62.4C13 69.6 15 76.2 20.4 80.8C28 85.6 38.4 88.4 49.4 90.4C46 95 40.4 97.6 33.6 98.6C23 99.6 11 102.4 1.4 107.6Z'],
  ['tm', 'M1.4 110C10 105.2 20 102.4 28.8 101C24.4 108 22 117 19.4 127C16 141.4 10 157 3.8 172C3 174 1.4 174 1.4 172Z'],
  ['ub', 'M31.4 100.8C38 101.4 44 106 48.6 113.4C51.2 117.8 52.6 122.6 53 127.6C46 124.2 35 121.8 22.8 122.6C24 114.6 26.6 106.6 31.4 100.8Z', 'M22.2 124.8C34 123.8 45 126 53 130C52.6 134.6 50.6 139 47.4 141.4C39.4 138.2 29 134.6 20 133.8C21 130.8 21.8 127.8 22.2 124.8Z'],
  ['dr', 'M51 91.2C60 93.2 65.2 101 66.2 111.2C67 120.6 65.2 129.6 61.4 137.2C58.8 129.6 55 120.4 49 112C44.6 106 39.6 102 35 100.2C41.6 98.8 47.4 96 51 91.2Z'],
  ['ds', 'M53.4 91.6C64.6 94.2 71.2 104.6 71.8 119C72 127 70.8 135 68.2 142C66 140.6 64.2 138.8 63.2 136.8C66.8 129 68.6 120 67.8 110.4C67 102.4 62 95 53.4 91.6Z'],
  ['la', 'M19.4 135.8C29.2 136.8 39.6 140.4 48.4 144C49.8 143 50.6 141.8 51.2 140.4C50.4 152.6 46.6 164.4 42.2 175.8C38.6 185 34 192 28 198.4C25.2 201.4 22.4 201.6 21 197.6C17 186.6 12 175 7.8 167C12.4 157 16.6 146.4 19.4 135.8Z'],
  ['lb', 'M6.8 169.6C11 178 16 189 19.6 200C21 206 20 213.4 16.2 219.4C13 223.6 7.4 228 1.4 231L1.4 178C3.6 176 5.4 172.6 6.8 169.6Z'],
  ['ob', 'M38 188C36.2 194 35.6 200.6 36.2 207C37 213.4 39 219 40.6 224C34.2 220 27.2 217.4 21.2 216.4C22 211.4 22.2 206.4 22 202.8C28.2 202.2 34 195.4 38 188Z'],
  ['tl', 'M54.4 142C57.8 140 61.4 141.6 63 146C66.4 156.4 68.4 167.4 68.6 178.6C68.2 183.4 66.2 185 65 182C63 172 59.4 160.4 55.8 150C55 147.4 54.2 144.6 54.4 142Z'],
  ['to', 'M65 140.4C68.6 142.8 73.2 146.2 76 153.2C79.4 162.6 81.8 172.2 82.2 180.4C81.4 185 77.8 186 75.2 183C72.4 179 70.6 173 69.6 166C68.4 157 65.8 148.4 65 140.4Z'],
  ['', 'M70.2 173.6C71.4 178.6 73.4 183.2 75.8 186.2C75.2 189.6 71.6 190.6 69.4 188C69.4 183.6 70 178.6 70.2 173.6Z'],
  ['fe', 'M77.2 189C81.8 187.2 86 190.2 88.6 196.6C93.6 208.6 96.4 223 97.4 238C97.8 245 98 250.6 98 256.6L94.4 257.6C92.8 241.6 88.6 226 83 212C80 204.6 77 197 77.2 189Z'],
  ['ff', 'M67.6 190.4C70.6 192 74 192 75.6 190.6C76.2 199 79 206 81.6 213C87 227.4 91 243 92.6 258L89 258.6C86 244.6 80.4 231.4 74.8 218C71 209 68.2 200 67.6 190.4Z'],
  ['gm', 'M21 218.4C28.2 219.4 35.6 222.4 41.4 226.4C44.6 234.4 47.4 244 48.6 253C41.6 244.4 31.6 236.6 19.2 232.2C18.6 227.6 19.2 222.8 21 218.4Z'],
  ['gx', 'M1.4 233.6C6 230.2 12 231 18 234C30.4 238.6 41.4 247 48 257.4C49.2 265.4 47.2 273 41.4 278.2C33 284.2 20.2 286 9.8 283.2C5 281.6 1.4 277.6 1.4 272.6Z'],
  ['hs', 'M27.4 286.8C35.4 285.8 43 282.4 48 277.4C49.6 291 49.2 304 46.2 317C44.2 327 41 336.6 38.2 346.6C37 352 33 352.4 31.8 347.4C28.8 332.4 27 315.6 26.6 300.6C26.4 295.6 26.8 290.8 27.4 286.8Z', 'M9.6 285.8C14.8 287.8 20.2 288.2 25.6 287.2C24.8 296.8 24.6 306.8 25.4 316.8C26.2 327.8 27.8 338.8 29 348.6C28.4 354 23.2 356 18.6 353.4C15.8 351.4 14.6 346.4 13.6 340.4C10.6 324.4 8.6 304.6 9.6 285.8Z'],
  ['ad', 'M2.6 282C4.4 284 6.2 285 7.8 285.4C7.2 299 8.4 314 10.4 328C6.4 316 3.4 299 2.6 282Z'],
  ['ga', 'M27 358C29.6 353.4 34.2 351.4 37.2 353.8C41.2 361.8 43.4 374.8 42.6 387.6C41.6 399.6 38 409.6 33.4 413.2C29.4 413.2 27.4 407.6 26.8 399.6C26 385.6 26 371.6 27 358Z', 'M13.8 356.8C18 355.2 23 356.4 25.2 359.8C24.8 373.6 24.8 387.6 25 400.4C24.8 410.6 22 418 17.8 417.8C13 413.4 9.4 402.4 8.6 390.4C8.2 378.4 10.4 365.6 13.8 356.8Z'],
  ['so', 'M12.4 413.6C14.6 418.6 17.6 421 20.8 420C23.8 418 25.4 413.4 26 409.6C27.4 414.2 30.4 416.6 34 415.6C36.4 413.6 38 411.6 39 409.2C37 420.6 33.4 432.6 30.4 442.6C29.8 447.6 27.6 449.6 24.6 449.6C21 449.6 18.6 448 17.8 444.4C16.6 434 13.8 423.4 12.4 413.6Z']
];
const MMP = {
  sil:'M-.6 8C10 8 18.6 17 18.6 31C21 32 22 38 20.5 46C20 49 18.5 50 17.2 49C16.4 55 14.6 59 13 61.4C13.2 66 14 71 16.2 75C21 82 31 86.4 42 89C46 89 50 89.4 54.4 90.8C65.6 94 72.6 104.6 73.2 119C73.4 127.4 75 135 77.4 144.4C80.6 154.6 83 166 84 177C84.6 182.4 86.4 186.4 88.4 191.4C93.4 203.4 96.8 218.4 98.2 234C99 242.6 99.4 250 100.4 257C101.6 262 105 268 106.6 276C107.8 283 107.2 291 104.6 298C103.4 301.4 100.6 301.6 99.4 299.2C98 302.6 95.4 302.2 94.8 299.8C93.4 301.2 91.4 300.2 91.6 297.2C92 291 92.6 286 92 281C91 285 88.6 288.2 86.6 287.2C84.8 286.2 85.4 281 86.2 277C87 272 87.4 266 87.6 260.6C85 246.6 79 231.6 73 216.6C69 206.6 65.6 196 64 185C61.8 173 57.8 159 54.4 147C53.2 142.6 52.2 138.6 51.6 134.4C51.2 146 48 160 44 172C40.4 182 37.4 190 36.8 198C36.4 206 38.4 214 41 222C44 232 47.8 243 49.8 256C52 270 52.4 286 50.2 302C48 318 42.8 332 39 344C38 349 37.8 354 39 360C42.2 370 44 382 43.2 394C42.2 408 36.8 424 32.4 438C31 443 30.6 447 31.2 451C32.8 457 39 463 42 469C43.8 473 42 476 38 476.4C31 477 23 477 18.4 476C15.4 475 15 470 15.6 464C16.2 458 16.6 452 16.2 446C15.2 434 11 420 8.6 406C7 395 7.4 383 9.8 372C11.4 364 12 357 11.2 350C9.2 338 6 322 3.4 308C2 299 .4 292 -.6 286L-.6 250Z',
  head:'M-.4 8C10.6 8 18.6 17 18.6 31C18.6 41 17.2 50.4 13.6 57.4C10.4 63.6 5.4 67.6 -.4 67.6Z',
  limb:'M95.6 280C96.4 286 95.8 292 94.8 298M100 280C101.2 286 100.6 292 99.4 298M88 262C91.6 264.6 96.4 264.6 99.8 262.4M92.4 270C91.8 274 91.8 277 92 281M24 469C24.4 472 24.4 474 24 476M29 468C30 471 30.2 474 30 476M34 467C35.6 470 36 473 35.6 476M17.2 452C21 455 26.6 455 30.6 452.6',
  fibF:'M44 103C32 97.4 18 95.4 6 97.4M46.6 107C34 101.4 18 99.4 4 101.4M48.2 110.8C36 105.6 18 103.6 4 105.6M47.6 117.6C34 112.6 18 112 4 114.4M47.8 120.6C34 117 18 117 4 119.2M47 123.8C34 122.2 18 123 4 125M44.6 127.4C33 127.8 18 129.4 5 130M40.4 131.2C32 133.6 18 135.4 9 134.8M48.6 95C54.6 104 56.8 118 56 131M51.4 95C57.8 103.6 60 115.6 58 128.4M56 95.4C64.4 103.6 67.8 118 65.2 137M60 97.4C67.8 106 71 119 68.4 138.6M61.4 141C66.6 153 70 167 70.4 180M65.4 143C70.6 154 73 167 72.6 178.6M57.8 143C62 154.6 64.4 168 64.6 180.6M75.8 153C79 163 80.4 173.4 79.6 184M79.4 191C83.4 205 91.6 222 95.4 243M83 192.4C88.6 206.4 94 224 96.6 245M69.4 188.4C73 205 83.4 227.6 90.8 253M73 188.4C76.6 204.6 85.8 224.6 92 249M34 153C32 157 29.4 160.6 26.6 163.4M31.8 164C30 167.6 28 170.6 25.8 173M34.6 180C31.6 184.6 28.4 188.4 24.8 191.4M34.4 188.6C31.4 193.6 28.2 197.6 24.4 200.8M35 197.4C32 202 28.6 206 24.6 209M36.6 206C34 209.8 31 213 28.2 215.4M6.6 256C9.4 270 12 288 13.2 304M10.6 250C13.6 264 15.8 282 15.6 298M14 245.6C16.4 258 17.4 272 16.8 285M30 244C26.2 264 24 292 26 322M30.6 244C32.2 266 32.4 294 28.6 322M31.6 245C36.6 262 37.4 288 31.8 314M43 251C48 267 48.8 287 45 309C43 319.6 40 328.6 37 335M42.6 262C46 278 45.4 297 41 315C39.4 321.6 37 328 35 333M18.6 298C17 310 15.4 322 16 336M19.8 309C20 319 19.6 329 19 338M28.8 363C27 382 26.6 408 27.4 434M31.4 368C32.2 388 31 408 28.8 429M14.6 361C13 380 14.2 402 17.8 422M17.8 366C18.6 384 19 404 19.4 422',
  fibB:'M3.8 63C7 76 18 86 45 91.4M3.8 73C8 83 20 89.6 41 94.4M3.8 83C10 90.6 20 94.4 34 96.8M3.8 93C9 97 16 99.2 23 99.4M25.8 103.6C17 106.6 9 110.6 3.8 115M23.4 109C16 115 9 122.6 3.8 131M20.8 119C15 129 9 140.4 3.8 151M17.2 133.6C13.4 144 8.6 155 3.8 165M25.2 119.6C34 113 43 110.8 48.4 115.2M27.6 112C34 107.4 40 105.8 44.4 108.8M26 121C36 117.8 46 119.4 51.8 124.4M23 131C33 129.4 44 131 52 133.8M23.4 127.6C34 126.6 45 128.4 52.6 131.4M41 101.2C49 105 57 114.6 61.8 134M46.4 98.6C55 103 62.2 113.4 63.8 131M52 94C59.8 99.6 65.4 110 65.4 122.4M58 95C66 102 70.4 115 69 132M48.8 146.6C38 143 28 141.4 19.6 141.8M48.6 150.6C36 149 24 150.4 14.6 155M47.4 156.6C34 157.6 22 162 11.6 168M45.4 163.6C34 167 23.4 173 14.8 178M43 171C34 176.6 25.4 183 18.4 187.4M39.6 179.4C33 186 27.4 192 22.8 197M5 178C8 191 9 209 6 226M9.4 183.6C13 195 13.8 209 10.4 222M14 193.4C17 202 17 211 14 219M34.6 196C31 202 26.6 206.6 22.6 208.6M35 205C32 209.6 28 213 24 214.6M4 238C16 243 32 254 44.4 271M10.4 234.8C24.4 240.4 38.6 250.6 47 263M3.6 246C14 252 28 262 38.4 276.6M3.6 256C12 262 22.4 271 30.4 281M3.6 266C9 270 15 276 19.4 283M23 222.4C30 226.4 38.4 234.6 45.4 245M29.6 222C35.6 225.4 41.6 232 46.4 241M33.4 289.6C32 306 32.4 326 34.6 347M40.4 286.6C40 304 38.4 324 36.4 344.6M14.2 290.4C13.8 308 16 330 19.4 351M20.4 291C20 308 21.8 330 25 352M33.4 356.6C31.4 372 30.4 392 32 411M37.8 358.6C39.2 374 38 394 34.8 411M15.6 361C13.4 378 14 398 17.6 415M20.8 360.4C20.4 378 20.8 398 20.6 415M22 423.6C22.6 432 23.4 440 24.4 448M31.4 419C29.6 428 28 438 26.6 448M59 145.4C62.6 156 66 169 67 181M69.6 147C73.4 157 78 171 80 183M73.6 150.4C77.4 159.6 80.4 171 81.4 181M80.4 191.4C84.4 205 92 224 95.6 245M84.4 192.6C89.8 206.6 95 225 97 246M70 193.6C73.6 208 83 230 90.6 254M73.6 193.4C77 207 86 228 91.6 250'
};
{ const both = d => `<path d="${d}"/><path d="${d}" transform="scale(-1 1)"/>`, ln = (d, o, w) => `<g fill="none" stroke="#000" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round">${both(d)}</g>`;
  const side = (s, L, lines) => `<g id="mm${s}0"><g fill="url(#mmbody)">${both(MMP.sil)}</g><g fill="url(#mmhead)">${both(MMP.head)}</g>${ln(MMP.limb, .45, .7)}<g fill="#3a3c48" stroke="#101017" stroke-width=".7" style="opacity:var(--nu,1)">${L.filter(m => !m[0]).map(m => both(m[1])).join('')}</g></g>` +
    `<g id="mm${s}1"><g fill="url(#mmlight)">${L.map(m => m.slice(1).map(both).join('')).join('')}</g>${ln(lines, .3, .55)}</g>` + L.filter(m => m[0]).map(([k, ...p]) => `<g id="mm${s}${k}">${p.map(both).join('')}</g>`).join('');
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="mmbody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#33343f"/><stop offset="1" stop-color="#1c1c24"/></linearGradient><linearGradient id="mmhead" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b4d5b"/><stop offset="1" stop-color="#2b2c36"/></linearGradient>
<radialGradient id="mmlight" cx=".42" cy=".28" r=".88"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>${mmHeat}
${side('F', MMF, MMP.fibF)}${side('B', MMB, MMP.fibB)}</defs></svg>`); }

// Where the number of a muscle sits on the front (F) and back (B)
const MMN = {F:{ds:[66, 121], cu:[27, 104], cl:[27, 127], bi:[65, 163], ff:[86, 226], ob:[30, 199], au:[12.5, 153], al:[12.5, 190], qr:[30, 285], ad:[11, 274], ga:[15.5, 394]},
  B:{tr:[17, 93], tm:[10, 133], ub:[38, 117], dr:[55, 113], la:[31, 166], lb:[9, 207], to:[75.5, 168], fe:[91, 226], gx:[24, 262], gm:[35, 233], hs:[37, 314], ga:[35, 386], so:[25, 435]}};
// lv: how full each muscle is, 0 to 1. o.tap makes the muscles tappable, o.num writes numbers on them, o.mini is the still version for small cards.
function mmStage(lv, o){
  const on = k => lv[k] > 0, u = (id, x = '') => `<use href="#mm${id}"${x}/>`, L = {F:MMF, B:MMB}, keys = s => L[s].map(m => m[0]).filter(Boolean);
  const svg = (c, f) => `<svg class="${c}" viewBox="8 -4 464 490" aria-hidden="true"><g transform="translate(122 0)">${f('F')}</g><g transform="translate(358 0)">${f('B')}</g></svg>`;
  const hot = s => keys(s).filter(on).map(k => `<g fill="${mmCol(lv[k])}">${u(s + k)}</g>`).join('');
  return `<div class="mm ${o.mini ? 'mini' : ''} ${o.tap && mSel ? 'has' : ''}" ${o.tap ? 'data-act="mm"' : ''} role="group" aria-label="${esc(o.label)}"><div class="mmw">` + svg('l gl', hot) +
    svg('bd', s => u(s + '0') + keys(s).map((k, i) => `<g class="mu ${on(k) ? 'lit' : ''} ${o.tap && mSel === k ? 'sel' : ''}" ${o.tap ? `data-act="mu" data-m="${k}"` : ''} style="--i:${i}" fill="${mmFill(lv[k])}"><title>${esc(o.tip(k))}</title>${u(s + k)}</g>`).join('') + u(s + '1', ' class="top"')) +
    svg('l bl', hot) + (o.num ? svg('l nm', s => Object.entries(MMN[s]).filter(([k]) => on(k)).map(([k, [x, y]]) => `<text x="${x}" y="${y}" data-m="${k}" class="${mSel === k ? 'sel' : ''}">${o.num(k)}</text>`).join('')) : '') + '</div>' + (o.foot || '') + '</div>';
}

// The card in Progress
let mSel = '';
const mmN = v => String(rd1(v));
const mmCard = days => { const M = mmData(days), lv = Object.fromEntries(Object.keys(M).map(k => [k, M[k].t])), g = mmGoal();
  return `<div class="card mmc"><div class="sh"><h3>Muscle map</h3><button type="button" class="ghost sm" data-act="mmnum" aria-pressed="${prefs.nums}">${prefs.nums ? 'Hide' : 'Show'} numbers</button></div>` +
    mmStage(lv, {tap:1, label:'Muscle map, front and back. The list below has the same numbers.', num:prefs.nums ? k => String(Math.round(M[k].wk)) : null, tip:k => MM[k][0] + ': ' + mmN(M[k].wk) + ' sets a week',
      foot:`<div class="mmk"><span>0</span><i></i><span>${g}+ sets a week</span></div>`}) +
    `<div id="mmI" aria-live="polite">${mmInfo(M, days)}</div>
<details class="hs" data-k="mmlist"><summary>Show every muscle as a list</summary>${Object.keys(M).sort((a, b) => M[b].wk - M[a].wk).map(k => `<button type="button" class="mml" data-act="mu" data-m="${k}"><span>${MM[k][0]}</span><i class="bar"><i style="width:${Math.min(100, M[k].t * 100)}%"></i></i><b>${mmN(M[k].wk)}</b></button>`).join('')}
<p class="note">Sets a week against your goal of ${g}, which you can change in Settings. Muscles that help count half: a bench press also works your triceps.</p></details></div>`; };
function mmInfo(M, days){
  const g = mmGoal(), low = Object.keys(MM).filter(k => MM[k][3]).sort((a, b) => M[a].t - M[b].t).filter(k => M[k].t < .6).slice(0, 3);
  if (!mSel) return !Object.values(M).some(o => o.wk) ? '<p class="note">No sets in this period yet. Tick some in Training and your muscles light up.</p>'
    : `<p class="note">Tap a muscle to see its sets.</p>` + (low.length ? `<div class="mmlow"><span>Needs work</span>${low.map(k => `<button type="button" class="ghost sm" data-act="mu" data-m="${k}">${MM[k][0]} <b>${mmN(M[k].wk)}</b></button>`).join('')}</div>` : '<p class="note" style="margin-top:6px">All your main muscles are close to your goal or past it. 🔥</p>');
  const o = M[mSel], [n, grp, how] = MM[mSel], L = Object.values(o.ex).sort((a, b) => b.s * b.w - a.s * a.w), last = mmLast(mSel), left = g - o.wk;
  return `<div class="mmi"><div class="sh"><h3>${n}</h3><button type="button" class="x" data-act="mu" data-m="${mSel}" aria-label="Close">×</button></div><p class="mmq"><b>${mmN(o.wk)}</b> of ${g} sets a week</p><div class="bar"><i style="width:${Math.min(100, o.t * 100)}%;background:${mmCol(Math.max(.3, o.t))}"></i></div>
<p class="note" style="margin:10px 0 4px">${last ? 'Last trained ' + mmAgo(last) + '.' : 'Not trained yet.'}${left <= 0 ? ' Goal reached. 🔥' : ''}${days > 7 && o.n + o.h ? ' That is ' + mmN(o.n + o.h / 2) + ' sets in ' + days + ' days.' : ''}</p>` +
    L.map(e => `<div class="li"><div class="g">${esc(e.n)}${e.w < 1 ? '<small>Helper muscle, counts half</small>' : ''}</div><b>${e.s} ${e.s === 1 ? 'set' : 'sets'}</b></div>`).join('') +
    (left > 0 ? `<p class="note">Trains it well: ${how}.</p>` : '') + '</div>';
}
// Choosing a muscle only repaints the highlight and the text below, so the page doesn't jump or restart its animations.
function mmPick(k){
  mSel = MM[k] && k !== mSel ? k : ''; const box = $('.mmc .mm'); if (!box) return;
  box.classList.toggle('has', !!mSel); box.querySelectorAll('.mu,.nm text').forEach(e => e.classList.toggle('sel', e.dataset.m === mSel)); $('#mmI').innerHTML = mmInfo(mmData(rng), rng);
}
// Small muscles are hard to hit with a thumb: a tap just next to one still counts.
function mmNear(x, y){
  for (const r of [5, 9, 14]) for (let i = 0; i < 8; i++) { const e = document.elementFromPoint(x + r * Math.cos(i * Math.PI / 4), y + r * Math.sin(i * Math.PI / 4)), m = e && e.closest && e.closest('.mmc .mu'); if (m) return m.dataset.m; }
  return '';
}

// Weekly working sets per muscle (Mon to Sun of the shown day). Drop sets don't count as extra sets.
const weekCard = () => {
  const m0 = add(cur, -wd(cur)), n = {}, tg = S.goals.sets;
  for (let i = 0; i < 7; i++) Object.values(S.log[add(m0, i)] || {}).forEach(x => { const m = musOf(x.n, x.m); x.s.forEach(s => { if (s.d && !s.dp && m) n[m] = (n[m] || 0) + 1; }); });
  const inPlan = new Set(S.routines.flatMap(r => r.ex.map(e => musOf(e.name, e.m))).filter(Boolean)), L = MUS.filter(m => n[m] || inPlan.has(m));
  if (!L.length) return '';
  return `<div class="card"><div class="sh"><h3>Sets per muscle this week</h3><span>${esc(sd(m0))} to ${esc(sd(add(m0, 6)))}</span></div>` +
    L.map(m => { const v = n[m] || 0, ok = tg && v >= tg; return `<div class="mrow"><span>${m}</span><div class="bar"><i style="width:${tg ? Math.min(100, v / tg * 100) : v ? 100 : 0}%;background:${ok ? 'var(--train)' : 'var(--water)'}"></i></div><b>${v}${tg ? ' / ' + tg : ''}</b><small>${ok ? 'done ✓' : tg ? (tg - v) + ' to go' : ''}</small></div>`; }).join('') +
    `<p class="note">Counts ticked work sets. ${tg ? 'Your target is ' + tg + ' sets per muscle a week (10 to 20 is a common range); change it in Settings.' : 'Set a weekly target in Settings.'}</p></div>`;
};
// Streaks: days in a row with food logged, workouts this week, and weeks in a row with at least one workout
const trained = d => Object.values(S.log[d] || {}).some(x => x.s.some(s => s.d));
const streakCard = () => {
  let f = 0, d = get(cur).meals.length ? cur : add(cur, -1); while (get(d).meals.length && f < 3650) { f++; d = add(d, -1); }
  const m0 = add(cur, -wd(cur)), wk = s => [...Array(7)].filter((_, i) => trained(add(s, i))).length, tw = wk(m0);
  let w = 0, s = tw ? m0 : add(m0, -7); while (wk(s) && w < 520) { w++; s = add(s, -7); }
  const st = (v, l) => `<div class="stk"><b>${v}</b><small>${l}</small></div>`;
  return `<div class="card"><h3>Streaks</h3><div class="stks">${st(f, f === 1 ? 'day of food logged' : 'days of food logged in a row')}${st(tw, tw === 1 ? 'workout this week' : 'workouts this week')}${st(w, w === 1 ? 'week with a workout' : 'weeks in a row with a workout')}</div></div>`;
};
// Weekly summary: last Monday-to-Sunday at a glance, shown on the Overview until you tap "Got it".
const SUMK = 'fittrack-sum';
function weekSummary(){
  const today = iso(new Date()), ws = add(add(today, -wd(today)), -7), ds = [...Array(7)].map((_, i) => add(ws, i));
  if (lsGet(SUMK) === ws) return '';
  const tr = ds.filter(trained), food = ds.filter(d => kc(d) > 0);
  if (!tr.length && !food.length) return '';
  let sets = 0, vol = 0; const mu = {};
  ds.forEach(d => Object.values(S.log[d] || {}).forEach(x => { const m = musOf(x.n, x.m); x.s.forEach(s => { if (!s.d) return; vol += s.kg * s.reps; if (!s.dp) { sets++; if (m) mu[m] = (mu[m] || 0) + 1; } }); }));
  const ix = prIndex(), prs = [];
  Object.values(ix).forEach(r => { const days = Object.keys(r.days).sort(); days.filter(d => d >= ws && d <= ds[6]).forEach(d => {
    const before = days.filter(x => x < d).flatMap(x => r.days[x].map(e1)); if (before.length && Math.max(...r.days[d].map(e1)) > Math.max(...before) && !prs.includes(r.n)) prs.push(r.n); }); });
  const avg = L => L.length ? sum(L, x => x) / L.length : 0, bwIn = (a, b) => Object.keys(S.bw).filter(d => d >= a && d <= b).map(d => S.bw[d]);
  const w1 = bwIn(ws, ds[6]), w0 = bwIn(add(ws, -7), add(ws, -1)), dw = w1.length && w0.length ? rd1(avg(w1) - avg(w0)) : null;
  const topM = Object.keys(mu).sort((a, b) => mu[b] - mu[a])[0], kAvg = Math.round(avg(food.map(kc))), pAvg = Math.round(avg(food.map(d => tot(d, 'p'))));
  const st = (v, l) => `<div class="stk"><b>${v}</b><small>${l}</small></div>`;
  return `<div class="card wide sumc"><div class="sh"><h3>Your week · ${esc(sd(ws))} to ${esc(sd(ds[6]))}</h3><button class="ghost sm" data-act="sumx" data-w="${ws}">Got it</button></div>
<div class="stks">${st(tr.length, tr.length === 1 ? 'workout' : 'workouts')}${st(sets, 'work sets')}${st(Math.round(vol).toLocaleString('en-GB'), 'kg lifted')}</div>
<ul class="sum">${prs.length ? `<li>🏆 <b>${prs.length} ${prs.length === 1 ? 'PR' : 'PRs'}</b>: ${prs.slice(0, 3).map(esc).join(', ')}${prs.length > 3 ? ' and more' : ''}</li>` : ''}
${topM ? `<li>💪 Most trained: <b>${topM}</b> (${mu[topM]} sets)</li>` : ''}
${food.length ? `<li>🍽️ About <b>${kAvg.toLocaleString('en-GB')} kcal</b> and <b>${pAvg} g protein</b> a day on ${food.length} logged ${food.length === 1 ? 'day' : 'days'} (goal ${Math.round(avg(food.map(d => dayGoals(d).kcal))).toLocaleString('en-GB')} kcal, ${Math.round(avg(food.map(d => dayGoals(d).protein)))} g)</li>` : ''}
${dw !== null ? `<li>⚖️ Weight ${dw > 0 ? 'up' : dw < 0 ? 'down' : 'steady'}${dw ? ' <b>' + Math.abs(dw) + ' kg</b>' : ''} on the week before (average ${rd1(avg(w1))} kg)</li>` : ''}</ul></div>`;
}
// Quick add your saved foods and meals from the Overview, into the meal that fits the time of day
const quickCard = () => { if (!S.saved.length && !S.recs.length) return ''; const c = CATS[defMeal()];
  return `<div class="card"><div class="sh"><h3>Quick add</h3><span>to ${c}</span></div>` + S.recs.slice(-4).reverse().map(x => `<div class="li"><div class="g">${esc(x.n)}<small>1 portion · ${rcPer(x)}</small></div><button class="ghost" data-act="qrec" data-id="${x.id}" aria-label="Add one portion of ${esc(x.n)} to ${c}">+ Add</button></div>`).join('') + S.saved.slice(-6).reverse().map(x => `<div class="li"><div class="g">${esc(x.n)}<small>${Math.round(sum(x.items, i => i.kcal))} kcal, P ${Math.round(sum(x.items, i => i.p || 0))}</small></div><button class="ghost" data-act="qadd" data-id="${x.id}" aria-label="Add ${esc(x.n)} to ${c}">+ Add</button></div>`).join('') + '</div>'; };
// Body weight on or before a day, for protein per kg
const bwAt = d => { const k = Object.keys(S.bw).filter(x => x <= d).sort().pop() || Object.keys(S.bw).sort()[0]; return k ? S.bw[k] : 0; };
const protKg = () => { const w = bwAt(cur); if (!w) return '<p class="note" style="margin-top:10px">Log your body weight in Progress to see protein per kg.</p>';
  const p = tot(cur, 'p'); return `<p class="note" style="margin-top:10px">Protein: <b>${rd1(p / w)} g per kg</b> today, goal ${rd1(dayGoals().protein / w)} g/kg (at ${w} kg). 1.6 to 2.2 g/kg is the usual range for building muscle.</p>`; };
// Calorie goal from your weight trend: what you ate vs how your weight moved over the last 4 weeks gives your real maintenance.
function smartKcal(){
  const end = iso(new Date()), st = add(end, -28), days = [...Array(28)].map((_, i) => add(st, i)).filter(d => kc(d) > 0);
  const ws = Object.keys(S.bw).filter(d => d >= st && d <= end).sort(), span = ws.length ? (dt(ws[ws.length - 1]) - dt(ws[0])) / 864e5 : 0;
  if (days.length < 10 || ws.length < 4 || span < 10) return {need:true, days:days.length, wn:ws.length};
  const xs = ws.map(d => (dt(d) - dt(ws[0])) / 864e5), ys = ws.map(d => S.bw[d]), mx = sum(xs, x => x) / xs.length, my = sum(ys, y => y) / ys.length;
  const slope = sum(xs.map((x, i) => (x - mx) * (ys[i] - my)), v => v) / sum(xs, x => (x - mx) ** 2), intake = sum(days, kc) / days.length, tdee = intake - slope * 7700;
  return {intake:Math.round(intake), wk:rd1(slope * 7), tdee:Math.round(tdee / 10) * 10, target:Math.min(6000, Math.max(1200, Math.round((tdee + S.goals.rate / 7 * 7700) / 10) * 10)), days:days.length};
}
const smartCard = () => { const k = smartKcal(), r = S.goals.rate, now = S.dg.on ? Math.round(weekKcal()) : S.goals.kcal;
  return `<div class="card"><h3>Calorie goal from your weight trend</h3>` + (k.need
    ? `<p class="note" style="margin:0">Needs at least 10 days of food and 4 weigh-ins over 10+ days in the last 4 weeks. So far: ${k.days} days of food, ${k.wn} weigh-ins.</p>`
    : `<p class="note" style="margin:0 0 10px">In the last 4 weeks you ate about <b>${k.intake.toLocaleString('en-GB')} kcal</b> a day and your weight changed <b>${k.wk > 0 ? '+' : ''}${k.wk} kg a week</b>. That puts your maintenance near <b>${k.tdee.toLocaleString('en-GB')} kcal</b>. For your goal of ${r > 0 ? '+' : ''}${r} kg a week, aim for <b>${k.target.toLocaleString('en-GB')} kcal</b>.</p>
<div class="acts" style="justify-content:flex-start">${Math.abs(k.target - now) > (S.dg.on ? 5 : 0) ? `<button class="ghost" data-act="smartk" data-v="${k.target}">Use ${k.target.toLocaleString('en-GB')} kcal${S.dg.on ? ' on average' : ''}</button>` : '<span class="muted">That is already your goal.</span>'}</div>
<p class="note">Works best when you log every day fully. Set your weekly weight goal above.${S.dg.on ? ' Your training and rest day goals move by the same amount.' : ''}</p>`) + '</div>'; };
document.addEventListener('pointerover', e => { const h = e.target.closest && e.target.closest('.hit'); if (h) showPt(h); });
document.addEventListener('focusin', e => { const h = e.target.closest && e.target.closest('.hit'); if (h) showPt(h); });
function showPt(h){ const c = h.closest('.chart'); if (!c) return; c.querySelector('.cr').textContent = h.dataset.t; c.querySelectorAll('.pt.sel').forEach(p => p.classList.remove('sel')); if (h.previousElementSibling) h.previousElementSibling.classList.add('sel'); }


document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act, D = t.dataset, x = D.id ? exOf(D.id) : null, open0 = (a === 'set' || a === 'done') && S.tgt.length ? tgOpen() : [], posts0 = ['set', 'done', 'clearday', 'delset', 'deldrop', 'swap'].includes(a) ? lgPosts() : null;
  if (a === 'mu') { mmPick(D.m); return; }
  if (a === 'mm') { const k = mmNear(e.clientX, e.clientY); if (k || mSel) mmPick(k || mSel); return; }
  if (a === 'mmnum') { setPref('nums', !prefs.nums); render(); return; }
  if (a === 'nav') view = D.v;
  else if (a === 'd') cur = add(cur, +D.n);
  else if (a === 'today') cur = iso(new Date());
  else if (a === 'go') cur = D.d;
  else if (a === 'rng') rng = +D.n;
  else if (a === 'water') day().water.push(+D.ml);
  else if (a === 'undo') day().water.pop();
  else if (a === 'delm') day().meals = day().meals.filter(m => m.id !== D.id);
  else if (a === 'savei') { const m = day().meals.find(m => m.id === D.id), G = ingOf(m), nm = parseName(m.n).base;
    if (G) { if (recOf(nm)) return toast('Already under Created meals'); S.recs.push({id:uid(), n:str(nm, 60), por:1, items:ingOpen(G)}); toast('Saved under Created meals'); }
    else { S.saved.push({id:uid(), n:m.n, items:[{n:m.n, kcal:m.kcal, p:m.p, cb:m.cb, f:m.f}]}); toast('Saved to My foods'); } }
  else if (a === 'savem') { const l = get(cur).meals.filter(m => m.c === D.c), n = prompt('Name this meal', D.c); if (!n) return; S.saved.push({id:uid(), n:n.trim(), items:l.flatMap(m => ingOf(m) ? ingOpen(ingOf(m)).map(riBack) : [{n:m.n, kcal:m.kcal, p:m.p, cb:m.cb, f:m.f}]).slice(0, 40)}); toast('Meal saved'); }
  else if (a === 'addsv') { putItems(S.saved.find(s => s.id === D.id).items, mealCat()); toast('Added'); }
  else if (a === 'delsv') { const v = S.saved.find(s => s.id === D.id); if (!v || (v.items.length > 1 && !confirm('Delete the meal "' + v.n + '"? Food you already logged stays.'))) return; S.saved = S.saved.filter(s => s !== v); }
  else if (a === 'addrc') { const m = recents().find(m => m.id === D.id); if (!m) return; const c = rcMeal(); putItems([m], c); toast('Added to ' + (c === REC ? 'your meal' : c)); }
  else if (a === 'copyy') { const ys = get(add(cur, -1)).meals; if (!ys.length) return; if (get(cur).meals.length && !confirm('This day already has food. Add yesterday\'s ' + ys.length + ' items too?')) return; ys.forEach(m => day().meals.push({...m, id:uid()})); toast('Copied ' + ys.length + ' items'); }
  else if (a === 'edm') { openEdit(D.id); return; }
  else if (a === 'delbw') delete S.bw[D.d];
  else if (a === 'delmz') { if (!confirm('Delete the measurements of ' + sd(D.d) + '?')) return; delete S.meas[D.d]; }
  else if (a === 'deltg') { const g = S.tgt.find(g => g.id === D.id); if (!g || !confirm('Delete the goal ' + g.n + ' ' + tgName(g) + '?')) return; S.tgt = S.tgt.filter(o => o !== g); }
  else if (a === 'dtype') { const v = dayType(cur) === 't' ? 'r' : 't'; if (v === dayAuto(cur)) delete S.dty[cur]; else S.dty[cur] = v; }
  else if (a === 'addprog') { if (!PROG[+D.i] || !addProgram(PROG[+D.i])) return; }
  else if (a === 'rcnew' || a === 'rcedit' || a === 'svedit') {
    const v = a === 'svedit' && S.saved.find(x => x.id === D.id), r = v ? {...v, por:1, sv:1} : a === 'rcedit' && S.recs.find(r => r.id === D.id); if (a !== 'rcnew' && !r) return;
    if (rcE && !confirm('You are still working on "' + (rcE.n || 'a new meal') + '". Discard those changes?')) return;
    rcOpen(r ? cleanRc(r) : {id:'', n:'', por:1, items:[]}); render(); $('#rc').scrollIntoView({block:'start'}); return;
  }
  else if (a === 'rcx') { if (rcE && rcE.items.length && !confirm('Discard this meal? Changes you did not save are lost.')) return; rcOpen(null); }
  else if (a === 'rcdel') { if (!rcE) return; rcE.items.splice(+D.i, 1); rcSave(); }
  else if (a === 'rcrm') { const r = S.recs.find(r => r.id === D.id); if (!r || !confirm('Delete the meal "' + r.n + '"? Food you already logged stays.')) return; S.recs = S.recs.filter(o => o !== r); }
  else if (a === 'rcadd') { const r = S.recs.find(r => r.id === D.id), q = parseFloat((document.querySelector('[data-rq="' + D.id + '"]') || {}).value); if (!r) return; if (!(q > 0 && q <= 50)) return toast('Enter how many portions'); const c = mealCat(); logRecipe(r, q, c); toast('Added to ' + (c === REC ? 'your meal' : c)); }
  else if (a === 'qrec') { const r = S.recs.find(r => r.id === D.id); if (!r) return; logRecipe(r, 1, CATS[defMeal()]); toast('Added to ' + CATS[defMeal()]); }
  else if (a === 'pmet') pmet = METS[D.v] ? D.v : 'w';
  else if (a === 'awake') { setPref('awake', !prefs.awake); syncAwake(); }
  else if (a === 'sound') setPref('sound', !prefs.sound);
  else if (a === 'scan') { openScanner(); return; }
  else if (a === 'pickb') { if (BASIC[+D.i]) openSheet(basicP(BASIC[+D.i]), 'search'); return; }
  else if (a === 'bgrp') { bGrp = D.g; const c = t.closest('details'); c.querySelectorAll('.bgr button').forEach(b => { b.classList.toggle('on', b === t); b.setAttribute('aria-pressed', b === t); }); c.querySelector('.bps').innerHTML = basicPills(); return; }
  else if (a === 'pickr') { if (results[+D.i]) openSheet(results[+D.i], 'search'); return; }
  else if (a === 'hab') { const h = S.hdone[cur] || (S.hdone[cur] = []), i = h.indexOf(D.id); i < 0 ? h.push(D.id) : h.splice(i, 1); }
  else if (a === 'delh') S.habits = S.habits.filter(h => h.id !== D.id);
  else if (a === 'set') { const m = S.done[cur] || (S.done[cur] = {}), v = m[D.id] || (m[D.id] = []); v[+D.i] = !v[+D.i]; logEx(x);
    if (v[+D.i]) { sesMark(); if (restDue(x, +D.i)) startRest(); const q = x.s[+D.i]; if (prAt(x, +D.i)) { toast('New personal record! ' + x.name + ' ' + kgOf(x, +D.i) + ' kg × ' + q.reps); lgPr(x, +D.i); fx.push([`.chip[data-id="${D.id}"][data-i="${D.i}"]`, 'burst']); } } }
  else if (a === 'addset') { if (x.s.length >= MAXS) return toast('That is the most sets one exercise can have'); const b = x.s.filter(s => !s.dp).pop() || x.s[0]; x.s.push({kg:b.kg, reps:b.reps, dp:false}); logEx(x); }
  else if (a === 'delset') { if (x.s.length > 1) { x.s.pop(); const v = (S.done[cur] || {})[x.id]; if (v) v.length = Math.min(v.length, x.s.length); logEx(x); } }
  else if (a === 'adddrop') {   // goes after this set and any drops already chained to it, 25% lighter than the one before
    if (x.s.length >= MAXS) return toast('That is the most sets one exercise can have');
    let j = +D.i + 1; while (x.s[j] && x.s[j].dp) j++;
    const p = x.s[j - 1]; x.s.splice(j, 0, {kg:dropKg(p.kg), reps:p.reps, dp:true});
    [S.done, S.rpe, S.dko].forEach(M => { const v = (M[cur] || {})[x.id]; if (v && v.length > j) v.splice(j, 0, M === S.done ? false : M === S.rpe ? 0 : null); }); logEx(x);
  }
  else if (a === 'deldrop') { const i = +D.i; if (!(x.s[i] && x.s[i].dp)) return; x.s.splice(i, 1); [S.done, S.rpe, S.dko].forEach(M => { const v = (M[cur] || {})[x.id]; if (v) v.splice(i, 1); }); logEx(x); }
  else if (a === 'addalt') {
    if (!x) return; x.alts = x.alts || []; if (x.alts.length >= MAXA) return toast('An exercise can have up to ' + MAXA + ' alternatives');
    const n = (prompt('Alternative to "' + x.name + '", e.g. Incline dumbbell press') || '').trim().slice(0, 60); if (!n) return;
    if ([x.name, ...x.alts.map(o => o.name)].some(o => exKey(o) === exKey(n))) return toast('That one is already there');
    x.alts.push({name:n, m:guess(n) || x.m, s:x.s.map(s => ({...s}))}); toast('Alternative added. Tap it above the sets to switch.');
  }
  else if (a === 'delalt') { if (x && x.alts) x.alts.splice(+D.j, 1); }
  else if (a === 'swap') {   // the chosen variation takes over the slot and keeps its own kg and reps; the old one is kept as an alternative
    const j = +D.j, o = x && (x.alts || [])[j]; if (!o) return;
    const dd = (S.done[cur] || {})[x.id];
    if (dd && dd.some(Boolean)) { if (!confirm('You ticked sets of ' + x.name + ' today. Switch to ' + o.name + '? Those ticks are cleared.')) return; delete S.done[cur][x.id]; logEx(x); }
    [S.rpe, S.dko].forEach(M => { if (M[cur]) delete M[cur][x.id]; });
    x.alts[j] = {name:x.name, m:x.m, s:x.s}; x.name = o.name; x.m = o.m; x.s = o.s;
  }
  else if (a === 'pick') S.sel[cur] = S.last = D.id;
  else if (a === 'done') { const m = S.done[cur] || (S.done[cur] = {}); m[x.id] = x.s.map(() => dn(cur, x) < x.s.length); if (m[x.id][0]) sesMark(); logEx(x); }
  else if (a === 'dele') rt().ex = plan().filter(y => y.id !== D.id);
  else if (a === 'ren') { const v = prompt('Exercise name', x.name); if (v && v.trim()) x.name = v.trim(); }
  else if (a === 'renr') { const v = prompt('Routine name', rt().name); if (v && v.trim()) rt().name = v.trim(); }
  else if (a === 'clearday') { S.done[cur] = {}; delete S.log[cur]; delete S.rpe[cur]; if (S.ses[cur]) S.ses[cur].t0 = S.ses[cur].t1 = 0; }
  else if (a === 'rpe') { const m = S.rpe[cur] || (S.rpe[cur] = {}), r = m[x.id] || (m[x.id] = []); r[+D.i] = r[+D.i] === +D.v ? 0 : +D.v; logEx(x); }
  else if (a === 'rpepref') setPref('rpe', !prefs.rpe);
  else if (a === 'warm') setPref('warm', !prefs.warm);
  else if (a === 'prog') { x.s.forEach(s => { if (s.dp) return; if (D.v === 'kg') s.kg = rd1(s.kg + 2.5); else s.reps += 1; }); if (D.v === 'kg') x.s.forEach((s, i) => { if (s.dp) s.kg = dropKg(x.s[i - 1].kg); }); toast(D.v === 'kg' ? 'Weight went up 2.5 kg' : 'One more rep per set'); }
  else if (a === 'ssl') { x.ss = !x.ss; }
  else if (a === 'dlstart') { S.dl = cur; toast('Deload week started'); }
  else if (a === 'dlend') { S.dl = ''; toast('Deload ended. Back to your normal weights.'); }
  else if (a === 'qadd') { const sv = S.saved.find(s => s.id === D.id); if (!sv) return; putItems(sv.items, CATS[defMeal()]); toast('Added to ' + CATS[defMeal()]); }
  else if (a === 'sumx') { if (DATE.test(String(D.w))) lsSet(SUMK, D.w); render(); return; }
  else if (a === 'smartk') { const v = +D.v; if (v >= 1200 && v <= 6000) { if (S.dg.on) { const by = Math.round(v - weekKcal()); S.goals.kcal = Math.max(0, S.goals.kcal + by); S.dg.kcal = Math.max(0, S.dg.kcal + by); } else S.goals.kcal = v; toast('Calorie goal set to ' + v); } }
  else if (a === 'delr') { if (!confirm('Delete the routine "' + rt().name + '"?')) return; S.routines = S.routines.filter(y => y !== rt()); }
  else if (a === 'syncnow') { meta.dirty ? push() : pull(); return; }
  else if (a === 'restore') { const c = copies()[+D.i]; if (c) { snap('Before restoring a copy'); S = mergeData(S, c.data); store(); markDirty(); toast('Copy added back'); } }
  else if (a === 'authmode') { authEmail = str(($('#af [name=e]') || {}).value || '', 254); authStep = authStep === 'in' ? 'up' : 'in'; authMsg = ''; render(); return; }
  else if (a === 'forgot') { authEmail = str(($('#af [name=e]') || {}).value || '', 254); authStep = 'forgot'; authMsg = ''; render(); return; }
  else if (a === 'pwx') { toAccount('in', ''); return; }
  else if (a === 'signout') { sb.auth.signOut().then(() => { meta = {uid:'', at:'', dirty:false}; saveMeta(); }); return; }
  else if (a === 'export') {
    const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([JSON.stringify(S)], {type:'application/json'}));
    l.download = 'fittrack-backup-' + iso(new Date()) + '.json'; l.click(); return;
  }
  else if (a === 'reset') { if (!confirm('Delete all your data? This cannot be undone.')) return; S = fresh(); rcOpen(null); toast('All data deleted'); }
  if (posts0 && lgUndo(posts0)) toast('Undone. Your league post is removed too.');
  if (a === 'set' || a === 'done') lgWorkoutCheck();
  if (open0.length) { const ix = prIndex(), g = open0.find(g => tgHit(g, ix)); if (g) toast('🎉 Goal reached! ' + g.n + ' ' + tgName(g)); }
  if (a === 'set' || a === 'done' || a === 'water' || a === 'hab') {
    navigator.vibrate && navigator.vibrate(8);
    const q = `[data-id="${D.id}"]`, full = x && dn(cur, x) >= x.s.length;
    if (a === 'set' && ((S.done[cur] || {})[D.id] || [])[+D.i]) fx.push([`.chip${q}[data-i="${D.i}"]`, 'pop']);
    if ((a === 'set' || a === 'done') && full) fx.push([`.dn${q}`, 'burst']);
    if (a === 'done' && full) fx.push([`.chip${q}`, 'pop']);
    if (a === 'water') fx.push(['.ring.wr', 'pulse']);
    if (a === 'hab' && (S.hdone[cur] || []).includes(D.id)) fx.push([`.chk input${q}`, 'pop']);
  }
  save(); render();
});

document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'lc' || e.target.id === 'lj') return;   // league forms are handled by the Compete code below; a redraw here would get in its way
  const f = Object.fromEntries(new FormData(e.target)), id = e.target.id;
  if (id === 'rc') { if (!rcE) return; if (e.submitter && e.submitter.value === 'log') f.log = 1; rcE.n = str(f.n, 60).trim(); rcE.por = rcE.log || rcE.sv ? 1 : Math.min(100, Math.max(0, +f.por || 0)); if (!rcE.n) return toast('Give it a name'); if (!(rcE.por > 0)) return toast('Enter how many portions it makes'); if (!rcE.items.length) return toast('Scan or add a product first'); const z = rcE.items.find(i => i.per && !(i.q > 0)); if (z) return toast('Enter how many ' + z.u + ' of ' + z.n); if (!rcE.id && S.recs.length >= 200) return toast('You have too many created meals'); }
  if (DRAFT_FORMS.includes(id)) forgetDraft(id);
  if (id === 'sf') { sq = f.q; search(f.q); return; }
  if (id === 'af') { if (authStep === 'forgot') sendReset(f.e); else passAuth(f.e, f.pw); return; }
  if (id === 'np') { newPass(e.target); return; }
  if (id === 'mf') putItems([{n:f.n.trim(), kcal:+f.k, p:+f.p || 0, cb:+f.cb || 0, f:+f.f || 0}], f.c);
  if (id === 'ef') rt().ex.push({id:uid(), name:f.n.trim(), m:f.m || guess(f.n), s:[...Array(Math.min(10, +f.s))].map(() => ({kg:+f.w || 0, reps:+f.r, dp:false})), alts:[]});
  if (id === 'rf') { const r = mk(f.n.trim(), []); S.routines.push(r); S.sel[cur] = S.last = r.id; toast('Routine created'); }
  if (id === 'bf') { const v = Math.round(+f.kg * 10) / 10; if (v > 0 && v <= 700) { S.bw[cur] = v; toast('Weight logged'); } else toast('Enter a weight in kg'); }
  if (id === 'rc' && rcE.log) {   // a meal you already logged: only that day changes
    const m = get(rcE.log.d).meals.find(m => m.id === rcE.log.id), t = rcSum(rcE);
    if (m) Object.assign(m, {n:rcE.n, kcal:Math.round(t.kcal), p:rd1(t.p), cb:rd1(t.cb), f:rd1(t.f), ing:ingPack(rcE.items)}); toast(m ? 'Meal updated' : 'That meal is no longer in your day'); rcOpen(null);
  }
  else if (id === 'rc' && rcE.sv) { const v = S.saved.find(x => x.id === rcE.id); if (v) { v.n = rcE.n; v.items = rcE.items.map(riBack); } toast(v ? 'Meal saved' : 'That meal no longer exists'); rcOpen(null); }
  else if (id === 'rc') { const r = {id:rcE.id || uid(), n:rcE.n, por:rcE.por, items:rcE.items}, i = S.recs.findIndex(o => o.id === r.id), L = f.also ? rcLogged() : []; i < 0 ? S.recs.push(r) : S.recs[i] = r; const c = CATS.includes(f.c) ? f.c : CATS[defMeal()];
    L.forEach(m => { const q = parseName(m.n).q, k = q / r.por, t = rcSum(r); Object.assign(m, {n:str(r.n + mealSfx(q), 80), kcal:Math.round(t.kcal * k), p:rd1(t.p * k), cb:rd1(t.cb * k), f:rd1(t.f * k), ing:ingPack(r.items, k)}); }); rcOpen(null); if (f.log) { logRecipe(r, 1, c); toast('Saved, and ' + (r.por === 1 ? '' : '1 portion ') + 'added to ' + c); } else toast(L.length ? 'Saved, and changed where you logged it' : i < 0 ? 'Saved under Created meals' : 'Meal saved'); }
  if (id === 'mz') { const m = {}; Object.keys(MEAS).forEach(k => { const v = Math.round(+f[k] * 10) / 10; if (v > 0 && v <= 300) m[k] = v; });
    if (Object.keys(m).length) { S.meas[cur] = m; toast('Measurements saved'); } else if (S.meas[cur]) { delete S.meas[cur]; toast('Measurements removed'); } else toast('Fill in at least one'); }
  if (id === 'tg') { const g = {id:uid(), n:str(f.n, 60), kg:Math.min(1000, +f.kg || 0), reps:Math.min(30, Math.max(1, Math.round(+f.r) || 1)), by:DATE.test(f.by) ? f.by : ''};
    if (!g.n || !(g.kg > 0)) return; const hit = tgHit(g, prIndex());
    if (hit) toast('You already did that on ' + sdy(hit) + '. Aim higher!'); else if (S.tgt.length >= 50) toast('You have too many goals'); else { S.tgt = S.tgt.filter(o => !(exKey(o.n) === exKey(g.n) && o.kg === g.kg && o.reps === g.reps)); S.tgt.push(g); toast('Goal added'); } }
  if (id === 'dg') { const x = {}; S.routines.forEach(r => { const v = Math.min(500, Math.round(pos(f['x_' + r.id]))); if (v) x[r.id] = v; }); S.dg = {on:!!f.on, set:true, kcal:pos(f.kcal), protein:pos(f.protein), carbs:pos(f.carbs), fat:pos(f.fat), x}; toast('Day goals saved'); }
  if (id === 'hf') S.habits.push({id:uid(), name:f.n.trim()});
  if (id === 'gf') { S.goals = sanitize({goals:{kcal:+f.k || 0, water:+f.w || 0, protein:+f.p || 0, carbs:+f.c || 0, fat:+f.f || 0, rest:+f.r || 0, rate:+f.rt || 0, sets:+f.ws || 0, bar:+f.bar || 0, deload:+f.dl || 0}, routines:[], habits:[]}).goals; if (!(S.goals.rest > 0)) restStop(); toast('Goals saved'); }
  save(); render();
});

document.addEventListener('input', e => {
  const t = e.target, D = t.dataset; if (!D) return;
  if (t.name === 'q' && t.form && t.form.id === 'sf') {   // simple foods follow every letter; products of an earlier search no longer fit
    $('#sfB').innerHTML = basicHits(t.value); if (t.value.trim() !== sq.trim()) { results = []; status = ''; $('#sfP').innerHTML = ''; } return; }
  if (rcE && t.form && t.form.id === 'rc') { const i = D.rg !== undefined && rcE.items[+D.rg]; if (i && i.per) { i.q = Math.min(pos(String(t.value).replace(',', '.')), 1e5); riCalc(i); document.querySelector('[data-rt="' + D.rg + '"]').innerHTML = riTxt(i); } else if (t.name === 'also') rcE.also = t.checked; else if (t.name === 'n') rcE.n = str(t.value, 60); else if (t.name === 'por') rcE.por = Math.min(100, Math.max(0, +t.value || 0)); rcSave(); const p = $('#rcT'); if (p) p.innerHTML = rcTotal(); return; }
  if (D.note !== undefined) { const s = S.ses[cur] || (S.ses[cur] = {t0:0, t1:0, note:''}); s.note = str(t.value, 500); save(); return; }
  if (!D.f) return; const x = exOf(D.id); if (!x || !x.s[+D.i]) return;
  setF(x, +D.i, D.f, +t.value || 0); if (D.f === 'kg') platesFor(t);
});
// Enter (or Go on a phone) while creating a meal only closes the keyboard, so it can't save a half-finished meal.
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.form && e.target.form.id === 'rc') { e.preventDefault(); e.target.blur(); } });
// During a deload week a kg change is kept for that day only; otherwise it becomes your default.
function setF(x, i, f, v){
  if (f === 'kg' && dlOn()) { const m = S.dko[cur] || (S.dko[cur] = {}), a = m[x.id] || (m[x.id] = []); a[i] = Math.max(0, v); }
  else x.s[i][f] = Math.max(f === 'kg' ? 0 : 1, v);
  if ((S.log[cur] || {})[x.id]) logEx(x); save();
}
// Plate helper under the kg box you are editing
function platesFor(inp){
  const row = inp.closest('.sr'), x = exOf(inp.dataset.id); if (!row || !x) return;
  let p = row.querySelector('.plates'); const txt = isBar(x.name) ? plates(+inp.value || 0) : '';
  if (!txt) { if (p) p.remove(); return; }
  if (!p) { p = document.createElement('small'); p.className = 'plates'; row.appendChild(p); } p.textContent = txt;
}
let posts1 = null;   // what was postable before you started typing in a kg or reps box
document.addEventListener('focusin', e => { const t = e.target; if (t.dataset && t.dataset.f) posts1 = lgPosts(); if (t.dataset && t.dataset.f === 'kg') platesFor(t); });
document.addEventListener('focusout', e => { const t = e.target; if (t.dataset && t.dataset.f === 'kg') { const r = t.closest('.sr'), p = r && r.querySelector('.plates'); if (p) p.remove(); } });
document.addEventListener('change', e => {
  const t = e.target, D = t.dataset;
  if (D.f) { const x = exOf(D.id); if (!x || !x.s[+D.i]) return; setF(x, +D.i, D.f, +t.value || 0);
    if (posts1) { lgUndo(posts1); posts1 = lgPosts(); if (doneArr(x)[+D.i] && prAt(x, +D.i)) lgPr(x, +D.i); lgWorkoutCheck(); lgSoon(); }   // a corrected number replaces the old post
    toast(D.f === 'kg' && dlOn() ? 'Saved for this deload day' : 'Saved for next session'); return; }
  if (D.rm !== undefined) { rcM = t.value; return; }
  if (D.pms !== undefined) { pms = t.value; render(); return; }
  if (D.pex !== undefined) { pex = t.value; render(); return; }
  if (D.mu !== undefined) { exOf(D.mu).m = t.value; save(); render(); return; }
  if (D.sch !== undefined) { S.sched[D.sch] = t.value; save(); toast('Schedule saved'); render(); return; }
  if (t.id !== 'imp' || !t.files[0]) return;
  const r = new FileReader();
  r.onload = () => { try { if (r.result.length > MAXB) throw 0; S = sanitize(JSON.parse(r.result)); save(); render(); toast('Backup imported'); } catch(x) { toast('That file is not a valid backup'); } };
  r.readAsText(t.files[0]);
});

// ---------- Cloud sync (Supabase) ----------
// The anon key is public by design. Safety comes from row-level security in the database: each account can only touch its own row.
const SUPA_URL = 'https://xpeunnqqtwdtvwvxybor.supabase.co';
const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhwZXVubnFxdHdkdHZ3dnh5Ym9yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA5NDA1NjcsImV4cCI6MjEwNjUxNjU2N30.7bR16sp6uSIxawSXN9ZB1zZEgRvjABvVigR6hC2Y8-M';
// Password reset links come back as #access_token=…&type=recovery, or #error=… when they are too old. They are taken out of the
// address before the login code starts, because it would refuse them and forget who is signed in here. The token only ever
// changes a password through a separate throw-away client: it never signs this device in, so your data and sync stay out of it.
let recov = null;
{ const h = new URLSearchParams(location.hash.slice(1));
  if (h.has('access_token') || h.has('error') || h.has('error_code')) {
    recov = h.get('type') === 'recovery' && h.get('access_token') && h.get('refresh_token') ? {at:h.get('access_token'), rt:h.get('refresh_token')} : h.has('access_token') ? null : {bad:true};
    try { history.replaceState(null, '', location.pathname + location.search); } catch(e) { location.hash = ''; } } }
const tempClient = () => window.supabase.createClient(SUPA_URL, SUPA_KEY, {auth:{flowType:'implicit', persistSession:false, autoRefreshToken:false, detectSessionInUrl:false, storageKey:'fittrack-reset'}});
let sb = null;
try { if (window.supabase) sb = window.supabase.createClient(SUPA_URL, SUPA_KEY, {auth:{flowType:'pkce', persistSession:true, autoRefreshToken:true, detectSessionInUrl:true}}); } catch(e) {}
let user = null, authStep = 'in', authEmail = '', authMsg = '', lastSend = 0, syncSt = 'off', busy = false, again = false, ver = 0, timer;
let meta = {uid:'', at:'', dirty:false};
try { const m = JSON.parse(localStorage.getItem('fittrack-sync')); if (m) meta = {uid:String(m.uid || ''), at:String(m.at || ''), dirty:!!m.dirty}; } catch(e) {}
const saveMeta = () => { try { localStorage.setItem('fittrack-sync', JSON.stringify(meta)); } catch(e) {} };
const LBL = {saved:'Synced', saving:'Syncing…', offline:'Offline', error:'Sync error'};
function setSync(st){ syncSt = st; const b = $('#sync'); if (b) { b.hidden = !user; b.textContent = LBL[st] || ''; b.className = 'sync ' + st; } const t = $('#syncTxt'); if (t) t.textContent = LBL[st] || ''; }
function markDirty(){ if (!sb) return; ver++; meta.dirty = true; saveMeta(); if (user) { clearTimeout(timer); timer = setTimeout(push, 1500); setSync('saving'); } }
const PREV = 'fittrack-prev';
const copies = () => { try { const x = JSON.parse(localStorage.getItem(PREV)); return Array.isArray(x) ? x.slice(0, 3).filter(c => c && c.data && Number.isFinite(+c.t)) : []; } catch(e) { return []; } };
function snap(why){ try { const L = copies(); if (L[0] && JSON.stringify(L[0].data) === JSON.stringify(S)) return; L.unshift({t:Date.now(), why, data:S}); localStorage.setItem(PREV, JSON.stringify(L.slice(0, 3))); } catch(e) {} }
const noId = (k, v) => k === 'id' ? undefined : v;
const pristine = () => JSON.stringify(S, noId) === JSON.stringify(sanitize(null), noId);
// Combines two copies of the data. Nothing from either side is dropped; on a clash for the same item, `a` (this device) wins.
function mergeData(a, b){
  const A = sanitize(a), B = sanitize(b), rm = {}, mp = k => rm[k] || k;
  const dup = (L, r) => L.find(o => o.name.toLowerCase() === r.name.toLowerCase() && o.ex.length === r.ex.length && o.ex.every((e, i) => e.name === r.ex[i].name));
  B.routines.forEach(r => { const o = A.routines.find(x => x.id === r.id) || dup(A.routines, r);
    if (!o) { A.routines.push(r); return; }
    if (o.id === r.id) r.ex.forEach(e => { if (!o.ex.some(x => x.id === e.id)) o.ex.push(e); });
    else { rm[r.id] = o.id; r.ex.forEach((e, i) => { rm[e.id] = o.ex[i].id; }); } });
  B.habits.forEach(h => { const o = A.habits.find(x => x.id === h.id || x.name.toLowerCase() === h.name.toLowerCase()); if (!o) A.habits.push(h); else if (o.id !== h.id) rm[h.id] = o.id; });
  B.saved.forEach(s => { if (!A.saved.some(x => x.id === s.id || x.n.toLowerCase() === s.n.toLowerCase())) A.saved.push(s); });
  Object.entries(B.days).forEach(([d, v]) => { const o = A.days[d]; if (!o) { A.days[d] = v; return; }
    v.meals.forEach(m => { if (!o.meals.some(x => x.id === m.id)) o.meals.push(m); });
    if (sum(v.water, x => x) > sum(o.water, x => x)) o.water = v.water; });
  const nest = (x, y) => Object.entries(y).forEach(([d, m]) => { x[d] = x[d] || {}; Object.entries(m).forEach(([k, v]) => { if (!(mp(k) in x[d])) x[d][mp(k)] = v; }); });
  nest(A.done, B.done); nest(A.log, B.log); nest(A.rpe, B.rpe); nest(A.dko, B.dko);
  Object.entries(B.ses).forEach(([d, v]) => { const o = A.ses[d]; if (!o) A.ses[d] = v; else if (!o.note && v.note) o.note = v.note; });
  if (!A.dl) A.dl = B.dl;
  Object.entries(B.hdone).forEach(([d, h]) => { A.hdone[d] = [...new Set([...(A.hdone[d] || []), ...h.map(mp)])]; });
  Object.entries(B.bw).forEach(([d, v]) => { if (!(d in A.bw)) A.bw[d] = v; });
  Object.entries(B.sel).forEach(([d, v]) => { if (!(d in A.sel)) A.sel[d] = mp(v); });
  Object.entries(B.sched).forEach(([d, v]) => { if (!(d in A.sched)) A.sched[d] = mp(v); });
  if (!A.last) A.last = mp(B.last);
  Object.entries(B.meas).forEach(([d, v]) => { A.meas[d] = {...v, ...(A.meas[d] || {})}; });
  B.tgt.forEach(g => { if (!A.tgt.some(o => o.id === g.id || (exKey(o.n) === exKey(g.n) && o.kg === g.kg && o.reps === g.reps))) A.tgt.push(g); });
  B.recs.forEach(r => { if (!A.recs.some(o => o.id === r.id || o.n.toLowerCase() === r.n.toLowerCase())) A.recs.push(r); });
  Object.entries(B.dty).forEach(([d, v]) => { if (!(d in A.dty)) A.dty[d] = v; });
  if (!A.dg.set && B.dg.set) A.dg = {...B.dg, x:Object.fromEntries(Object.entries(B.dg.x).map(([k, v]) => [mp(k), v]))};
  return sanitize(A);
}
// A device still running an older version drops the parts it doesn't know when it saves. If the cloud copy has none of
// a newer part, keep the one on this device and send it back up instead of losing it.
const NEWK = ['meas', 'tgt', 'recs', 'dty', 'dg'];
function adoptKeep(row){
  const F = sanitize(null), keep = NEWK.filter(k => obj(row.data)[k] === undefined && JSON.stringify(S[k]) !== JSON.stringify(F[k])), old = S;
  adopt(row); if (!keep.length) return null;
  keep.forEach(k => { S[k] = old[k]; }); store(); meta.dirty = true; saveMeta(); render(); return push;
}
function adopt(row){
  const j = JSON.stringify(row.data); if (j.length > MAXB) throw new Error('size');
  snap('Before loading your cloud data');
  S = sanitize(JSON.parse(j)); store();
  meta = {uid:user.id, at:row.updated_at, dirty:false}; saveMeta(); render(); toast('Synced from the cloud');
}
async function pull(){
  if (!sb || !user) return; if (busy) { again = true; return; } busy = true; setSync('saving'); let next = null;
  try {
    const {data:row, error} = await sb.from('app_state').select('data,updated_at').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    const first = meta.uid !== user.id;
    if (!row) { meta = {uid:user.id, at:'', dirty:true}; saveMeta(); next = push; }
    else if (first || row.updated_at !== meta.at) {
      if (JSON.stringify(row.data).length > MAXB) throw new Error('size');
      if (first && pristine()) adopt(row);            // brand-new device: just load the account's data
      else if (first || meta.dirty) {                  // both sides have data: combine them, drop nothing
        snap('Before combining with your account'); S = mergeData(S, row.data); store();
        meta = {uid:user.id, at:row.updated_at, dirty:true}; saveMeta(); render(); toast('Your data was combined'); next = push;
      } else next = adoptKeep(row);                               // someone else changed it and you changed nothing: load it
    } else if (meta.dirty) next = push;
    if (!next) setSync('saved');
  } catch(e) { setSync(navigator.onLine ? 'error' : 'offline'); }
  busy = false; if (next) return next(); if (again) { again = false; clearTimeout(timer); timer = setTimeout(push, 500); }
}
async function push(){
  if (!sb || !user) return; if (busy) { again = true; return; } busy = true; setSync('saving'); const v0 = ver; let next = null;
  try {
    if (JSON.stringify(S).length > MAXB) throw new Error('size');
    let r;
    if (meta.at) { r = await sb.from('app_state').update({data:S}).eq('user_id', user.id).eq('updated_at', meta.at).select('updated_at'); if (!r.error && !(r.data || []).length) next = pull; }
    else { r = await sb.from('app_state').insert({user_id:user.id, data:S}).select('updated_at'); if (r.error && r.error.code === '23505') next = pull; }
    if (!next) { if (r.error) throw r.error; meta = {uid:user.id, at:r.data[0].updated_at, dirty:ver !== v0}; saveMeta(); setSync(ver === v0 ? 'saved' : 'saving'); if (ver !== v0) again = true; }
  } catch(e) { setSync(navigator.onLine ? 'error' : 'offline'); }
  busy = false; if (next) return next(); if (again) { again = false; clearTimeout(timer); timer = setTimeout(push, 800); }
}
async function passAuth(email, pw){
  authEmail = str(email, 254).trim(); pw = String(pw || '');
  if (pw.length < 8 || pw.length > 72) { authMsg = 'Use a password of 8 to 72 characters.'; return render(); }
  if (Date.now() - lastSend < 4000) { authMsg = 'Please wait a few seconds and try again.'; return render(); }
  lastSend = Date.now(); authMsg = 'Please wait…'; render();
  try {
    if (authStep === 'up') {
      const {data, error} = await sb.auth.signUp({email:authEmail, password:pw});
      if (error) authMsg = /weak|short|least/i.test(error.message) ? 'That password is too weak. Use a longer, unique one.' : 'Could not create the account. Check the details, or try signing in.';
      else if (!data.session) authMsg = 'Account created. If you do not get signed in, check your email to confirm it, then sign in.';
      else authMsg = '';
    } else {
      const {error} = await sb.auth.signInWithPassword({email:authEmail, password:pw});
      authMsg = error ? 'Email or password is incorrect.' : '';
    }
  } catch(e) { authMsg = navigator.onLine ? 'Something went wrong. Try again.' : 'You are offline.'; }
  pw = ''; render();
}
if (sb) {
  sb.auth.onAuthStateChange((ev, session) => {
    const before = user ? user.id : null; user = session ? session.user : null;
    if (ev === 'TOKEN_REFRESHED' || ev === 'USER_UPDATED') return;
    if (before === (user ? user.id : null) && ev !== 'INITIAL_SESSION') return;   // same account (e.g. you came back to the app): nothing to redraw
    setTimeout(() => { const left = !!user && welLeave(); if (user) pull(); else setSync('off'); render(); if (left) { scrollTo(0, 0); toast('You are signed in'); } }, 0);
  });
  addEventListener('online', () => { if (user && meta.dirty) push(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && user && !meta.dirty) pull(); });
}

// Account form, used in Settings and on the welcome page
const acctCard = () => !sb ? `<div class="card"><h3>Account and sync</h3><p class="empty">Cloud sync is not available in this preview. It works on your GitHub Pages site.</p></div>`
  : user ? `<div class="card"><h3>Account and sync</h3><p class="empty" style="color:var(--ink)">Signed in as <b>${esc(user.email || '')}</b><br><span class="muted">Status: <span id="syncTxt">${LBL[syncSt] || ''}</span></span></p>
<div class="acts" style="justify-content:flex-start;margin-top:12px"><button class="ghost" data-act="syncnow">Sync now</button><button class="ghost" data-act="signout">Sign out</button></div></div>`
  : authStep === 'forgot' ? `<div class="card"><h3>Reset your password</h3><p class="note" style="margin:0 0 10px">Enter the email of your account. We send you a link to choose a new password.</p>
<form id="af" class="row"><input name="e" type="email" autocomplete="email" maxlength="254" placeholder="you@email.com" aria-label="Email" required value="${esc(authEmail)}" style="flex:1 1 100%">
<button class="pri">Send reset link</button><button type="button" class="ghost" data-act="authmode">Back to sign in</button></form>
${authMsg ? `<p class="note" role="status">${authMsg}</p>` : ''}</div>`
  : `<div class="card"><h3>Account and sync</h3><p class="note" style="margin:0 0 10px">${authStep === 'up' ? 'Create an account to back up your data and use it on all your devices.' : 'Sign in to sync your data across your devices.'}</p>
<form id="af" class="row"><input name="e" type="email" autocomplete="email" maxlength="254" placeholder="you@email.com" aria-label="Email" required value="${esc(authEmail)}" style="flex:1 1 100%">
<input name="pw" type="password" autocomplete="${authStep === 'up' ? 'new-password' : 'current-password'}" minlength="8" maxlength="72" placeholder="Password (8+ characters)" aria-label="Password" required style="flex:1 1 100%">
<button class="pri">${authStep === 'up' ? 'Create account' : 'Sign in'}</button><button type="button" class="ghost" data-act="authmode">${authStep === 'up' ? 'I already have an account' : 'Create an account'}</button></form>
${authMsg ? `<p class="note" role="status">${authMsg}</p>` : ''}${authStep === 'in' ? '<p style="margin:14px 0 0"><button type="button" class="ghost sm" data-act="forgot" style="margin:0">Forgot password?</button></p>' : ''}</div>`;

// Asks Supabase to email a reset link. The answer is the same whether or not the account exists, so nobody can test addresses here.
async function sendReset(email){
  authEmail = str(email, 254).trim();
  if (Date.now() - lastSend < 4000) { authMsg = 'Please wait a few seconds and try again.'; return render(); }
  lastSend = Date.now(); authMsg = 'Please wait…'; render();
  try {
    const {error} = await tempClient().auth.resetPasswordForEmail(authEmail, {redirectTo:location.origin + location.pathname});
    const c = error ? String(error.code || '') + ' ' + error.message : '';
    authMsg = !error ? 'If that email has an account, a reset link is on its way. It can take a few minutes, so check your spam folder too.'
      : /not.authorized/i.test(c) ? 'Reset emails do not work for this address yet. Ask the person who runs FitTrack for help.'
      : /security purposes|only request this/i.test(c) ? 'A link was requested a moment ago. Wait a minute and try again.'
      : /rate.?limit/i.test(c) || error.status === 429 ? 'Too many reset emails were sent. Try again in an hour.'
      : navigator.onLine ? 'The reset email could not be sent. Try again later.' : 'You are offline.';
  } catch(e) { authMsg = navigator.onLine ? 'Something went wrong. Try again.' : 'You are offline.'; }
  render();
}
// The page a reset link opens. The link is only kept in memory, so it is gone after a reload.
V.pw = () => `<div class="pwp"><h2>Choose a new password</h2><div class="card"><form id="np" class="row">
<input name="a" type="password" autocomplete="new-password" minlength="8" maxlength="72" placeholder="New password (8+ characters)" aria-label="New password" required style="flex:1 1 100%">
<input name="b" type="password" autocomplete="new-password" minlength="8" maxlength="72" placeholder="Repeat the new password" aria-label="Repeat the new password" required style="flex:1 1 100%">
<button class="pri">Save new password</button><button type="button" class="ghost" data-act="pwx">Cancel</button></form><p class="note" id="npm" role="status" hidden></p></div></div>`;
// Back to the account form: on the welcome page for a first visit, otherwise in Settings.
function toAccount(step, msg){ recov = null; authStep = step; authMsg = msg; view = welFirst ? 'wel' : 'set'; render(); const f = $('#af') || $('[data-act=signout]'); if (f) f.scrollIntoView({block:'center'}); }
async function newPass(form){
  const f = Object.fromEntries(new FormData(form)), say = m => { const p = $('#npm'); if (p) { p.textContent = m; p.hidden = false; } }, btn = form.querySelector('.pri');
  if (!recov || btn.disabled) return; if (f.a !== f.b) return say('The two passwords are not the same.');
  btn.disabled = true; say('Please wait…');
  try {
    const c = tempClient(), s1 = await c.auth.setSession({access_token:recov.at, refresh_token:recov.rt});
    if (s1.error) { if (!navigator.onLine || s1.error.name === 'AuthRetryableFetchError') { say('Could not connect. Try again.'); btn.disabled = false; return; } return toAccount('forgot', LINKOLD); }
    const {error} = await c.auth.updateUser({password:f.a});
    if (error) { const m = String(error.code || '') + ' ' + error.message; btn.disabled = false;
      return say(/same_password|different from/i.test(m) ? 'That is already your password. Choose a different one, or go back and sign in with it.' : /weak|short|least/i.test(m) ? 'That password is too weak. Use a longer, unique one.' : 'The password could not be changed. Try again.'); }
    authEmail = str(obj(obj(s1.data).user).email, 254);
    if (user) { recov = null; view = 'set'; render(); toast('Password changed'); } else toAccount('in', 'Password changed. Sign in with your new password, here or in your home screen app.');
  } catch(e) { say(navigator.onLine ? 'Something went wrong. Try again.' : 'You are offline.'); btn.disabled = false; }
}
const LINKOLD = 'That reset link is too old or was already used. Send yourself a new one.';

// ---------- Compete: leagues with friends ----------
// Kept apart from your saved data on purpose. This only READS your workout log (S.log). It never writes to S,
// the app_state table or the sync code, and it keeps its own small settings under its own storage key.
// Parts marked "v2" need league-upgrade.sql in Supabase. Without it they stay hidden and the rest works as before.
const LGK = 'fittrack-league', UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, WIN = 3, EMO = ['💪', '🔥', '👏'];
const MODES = {vol:'Total kg', sets:'Most sets', days:'Most workouts', imp:'Most improved'};
const okMode = m => !!MODES[m] || (/^m:/.test(m) && MUS.includes(m.slice(2)));
const modeName = m => MODES[m] || (okMode(m) ? m.slice(2) + ' week' : MODES.vol);
const modeHow = m => m === 'sets' ? 'the most finished sets' : m === 'days' ? 'the most workouts (days with at least one finished set)' : m === 'imp' ? 'the biggest % jump in total kg compared with their own average of the 4 weeks before'
  : okMode(m) && m.startsWith('m:') ? 'the most kg × reps on ' + m.slice(2) : 'the most total weight lifted (kg × reps of every finished set)';
const hsh = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h); };
const evBody = (kind, b) => { b = obj(b); return kind === 'pr' ? {e:str(b.e, 40), kg:Math.min(pos(b.kg), 1000), reps:Math.min(pos(b.reps), 100)} : {r:str(b.r, 40), sets:Math.min(pos(b.sets), 500), vol:Math.min(pos(b.vol), 1e7)}; };
const cleanQ = e => { e = obj(e); const k = str(e.k, 80); return (e.kind === 'pr' || e.kind === 'workout') && k ? {kind:e.kind, body:evBody(e.kind, e.body), k, t:nn(e.t)} : null; };
const lgPref = (() => { const p = obj(lsGet(LGK)); return {sel:String(p.sel || '').slice(0, 40), nick:str(p.nick, 20), h:dict(p.h, k => k.length < 80, v => String(v).slice(0, 20)),
  pj:String(p.pj || '').toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, 12), vs:dict(p.vs, k => UUID.test(k), v => UUID.test(String(v)) ? String(v) : ''),
  q:arr(p.q).map(cleanQ).filter(Boolean).slice(-20), sent:arr(p.sent).map(x => str(x, 80)).slice(-60),
  del:arr(p.del).map(cleanQ).filter(Boolean).slice(-40)}; })();
const lgSave = () => { const ks = Object.keys(lgPref.h); if (ks.length > 60) ks.slice(0, ks.length - 60).forEach(k => delete lgPref.h[k]); lsSet(LGK, lgPref); };
const lgNew = () => ({uid:'', state:'idle', err:'', setup:false, v2:false, feedOk:false, list:[], mem:{}, wk:{}, feed:{}, rx:{}, week:0, busy:false, making:'', at:0, fail:0, msg:'', keep:null});
let LEA = lgNew(), lgTm = 0;
const weekOf = d => add(d, -wd(d)), vOf = s => s.kg * s.reps || s.reps, fmtCode = c => c.replace(/(.{4})(?=.)/g, '$1-');

// Invite link: ?join=CODE opens Compete with the code filled in. The code is taken out of the address straight away.
{ try { const P = new URLSearchParams(location.search);
  if (P.has('join')) { const c = String(P.get('join') || '').toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, 12); if (c.length === 12) { lgPref.pj = c; lgSave(); view = 'lg'; }
    P.delete('join'); const q = P.toString(); history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); } } catch(e) {} }

// Totals for one Monday-to-Sunday week, worked out from the log on this device (same maths as your Progress heat map).
function myWeek(ws){
  const m = {}; let vol = 0, sets = 0, days = 0;
  for (let i = 0; i < 7; i++) { let any = false; Object.values(S.log[add(ws, i)] || {}).forEach(x => { const g = musOf(x.n, x.m); x.s.forEach(s => {
    if (!s.d) return; any = true; const v = vOf(s); vol += v; sets++;
    if (MUS.includes(g)) { const o = m[g] || (m[g] = {v:0, n:0}); o.v += v; o.n++; } }); }); if (any) days++; }
  Object.values(m).forEach(o => { o.v = Math.min(Math.round(o.v), 1e8); });
  return {muscles:m, vol:Math.min(Math.round(vol), 1e8), sets:Math.min(sets, 5000), days};
}
const lgMissing = e => { e = obj(e); return /PGRST20[25]|42P01|42883/.test(String(e.code)) || /schema cache|does not exist|could not find/i.test(String(e.message)); };
const lgColMissing = e => { e = obj(e); return /42703|PGRST204/.test(String(e.code)) || /column .*(does not exist|not find)/i.test(String(e.message)); };
function lgMsg(e){
  const m = String(obj(e).message || ''), c = String(obj(e).code || '');
  if (lgMissing(e)) { LEA.setup = true; return 'Compete is not set up in your database yet.'; }
  if (/unknown code/i.test(m)) return 'No league has that code. Check it and try again.';
  if (c === '23505') return 'That nickname is already taken in this league. Pick another.';
  if (/league full/i.test(m)) return 'That league is full.';
  if (/too many leagues/i.test(m)) return 'You are already in the maximum number of leagues.';
  return navigator.onLine ? 'Something went wrong. Try again.' : 'You are offline.';
}
// Everything that comes back from the server is treated as untrusted: known fields only, numbers clamped.
const lgClean = r => { r = obj(r); const m = {}, mu = obj(r.muscles);
  MUS.forEach(k => { const o = obj(mu[k]); if (pos(o.v) > 0 || pos(o.n) > 0) m[k] = {v:Math.min(pos(o.v), 1e8), n:Math.min(pos(o.n), 5000)}; });
  return {u:String(r.user_id), w:String(r.week), vol:Math.min(pos(r.vol), 1e8), sets:Math.min(pos(r.sets), 5000), days:Math.min(pos(r.days), 7), m}; };
const evClean = r => { r = obj(r); const kind = r.kind === 'pr' ? 'pr' : r.kind === 'workout' ? 'workout' : ''; const at = Date.parse(r.created_at);
  return kind && UUID.test(String(r.id)) && UUID.test(String(r.user_id)) ? {id:String(r.id), u:String(r.user_id), kind, body:evBody(kind, r.body), at:Number.isFinite(at) ? at : 0} : null; };

// Only one load runs at a time. Asking while one runs gives you that same load to wait on, instead of nothing.
let lgP = null;
function leagueLoad(silent){
  if (!sb || !user) return Promise.resolve();
  if (!lgP) lgP = leagueLoad0(silent).finally(() => { lgP = null; });
  return lgP;
}
// Wait for any load already running (it may have started before your change), then load fresh.
const lgReload = async () => { if (lgP) await lgP; return leagueLoad(); };
async function leagueLoad0(silent){
  LEA.busy = true; LEA.uid = user.id; if (!silent) { LEA.state = 'loading'; if (view === 'lg') render(); }
  try {
    const mine = cols => sb.from('league_members').select('league_id,nick,joined_at,leagues(' + cols + ')').eq('user_id', user.id).order('joined_at');
    let q = await mine('id,name,code,mode,created_by'), v2 = true;
    if (q.error && lgColMissing(q.error)) { v2 = false; q = await mine('id,name,code'); }   // upgrade not run yet: work as before
    if (q.error) throw q.error;
    LEA.v2 = v2;
    LEA.list = arr(q.data).map(r => { r = obj(r); const l = obj(r.leagues), md = String(l.mode || 'vol');
      return {id:String(r.league_id), nick:str(r.nick, 20), name:str(l.name, 40), code:String(l.code || '').replace(/[^0-9A-F]/g, '').slice(0, 12), mode:v2 && okMode(md) ? md : 'vol', own:String(l.created_by || '') === user.id}; })
      .filter(l => UUID.test(l.id) && l.name);
    if (!LEA.list.some(l => l.id === lgPref.sel)) lgPref.sel = LEA.list.length ? LEA.list[0].id : '';
    const id = lgPref.sel;
    if (id) {
      const [m, w] = await Promise.all([
        sb.from('league_members').select('user_id,nick').eq('league_id', id),
        sb.from('league_weeks').select('user_id,week,muscles,vol,sets' + (v2 ? ',days' : '')).eq('league_id', id).gte('week', add(weekOf(iso(new Date())), -77)).limit(1000)]);
      if (m.error) throw m.error; if (w.error) throw w.error;
      LEA.mem[id] = Object.fromEntries(arr(m.data).filter(r => UUID.test(String(obj(r).user_id))).map(r => [r.user_id, str(r.nick, 20)]));
      LEA.wk[id] = arr(w.data).map(lgClean).filter(r => UUID.test(r.u) && DATE.test(r.w));
      LEA.feedOk = false;
      if (v2) {   // the feed never blocks the rest of Compete: if it fails, it is just hidden
        try {
          const [ev, rx] = await Promise.all([
            sb.from('league_events').select('id,user_id,kind,body,created_at').eq('league_id', id).order('created_at', {ascending:false}).limit(30),
            sb.from('league_reactions').select('event_id,user_id,emoji').eq('league_id', id).limit(3000)]);
          if (!ev.error && !rx.error) {
            LEA.feed[id] = arr(ev.data).map(evClean).filter(Boolean);
            const R = {}; arr(rx.data).forEach(r => { r = obj(r); if (!UUID.test(String(r.event_id)) || !UUID.test(String(r.user_id)) || !EMO.includes(r.emoji)) return;
              const o = R[r.event_id] || (R[r.event_id] = {}); (o[r.emoji] = o[r.emoji] || []).push(String(r.user_id)); });
            LEA.rx[id] = R; LEA.feedOk = true;
          }
        } catch(e) {}
      }
    }
    LEA.state = 'ready'; LEA.setup = false; LEA.err = ''; LEA.at = Date.now(); lgSave();
  } catch(e) { LEA.err = lgMsg(e); LEA.state = 'error'; LEA.at = Date.now(); }
  LEA.busy = false;
  if (view === 'lg') render();
  if (LEA.state === 'ready') lgSoon();
}

// Publishing: when this week's (or last week's) totals changed, send them to each league, a few seconds after the change.
const lgJobs = () => { const out = []; if (!user || LEA.state !== 'ready') return out; const w0 = weekOf(iso(new Date()));
  [w0, add(w0, -7)].forEach(ws => { const st = myWeek(ws), h = hsh(JSON.stringify(st) + (LEA.v2 ? '2' : ''));
    LEA.list.forEach(l => { const k = user.id.slice(0, 8) + l.id.slice(0, 8) + ws; if (lgPref.h[k] !== h && (st.sets > 0 || k in lgPref.h)) out.push({l, ws, st, h, k}); }); });
  return out; };
// Feed posts wait in a small queue until Compete is loaded, then go to every league you are in. Old ones expire.
const lgQueue = () => { const n = Date.now(); lgPref.q = lgPref.q.filter(e => n - e.t < 3 * 864e5); return LEA.state === 'ready' && LEA.v2 && LEA.feedOk && LEA.list.length ? lgPref.q : []; };
// Posts to take back, because you undid or corrected the set. Same rules as the queue above.
const lgDels = () => { const n = Date.now(); lgPref.del = lgPref.del.filter(e => n - e.t < 14 * 864e5); return LEA.state === 'ready' && LEA.v2 && LEA.list.length ? lgPref.del : []; };
let lgPub = false;
function lgSoon(){ if (lgTm || lgPub || Date.now() - LEA.fail < 60000 || (!lgJobs().length && !lgQueue().length && !lgDels().length)) return; lgTm = setTimeout(lgPublish, 2500); }
async function lgPublish(){
  lgTm = 0; if (!sb || !user || lgPub || LEA.state !== 'ready') return; lgPub = true;   // one at a time, so a post can't be sent after it was taken back
  try { await lgPublish0(); } finally { lgPub = false; }
  lgSoon();
}
async function lgPublish0(){
  let ok = false;
  for (const j of lgJobs()) {
    try { const row = {league_id:j.l.id, user_id:user.id, week:j.ws, muscles:j.st.muscles, vol:j.st.vol, sets:j.st.sets}; if (LEA.v2) row.days = j.st.days;
      const r = await sb.from('league_weeks').upsert(row, {onConflict:'league_id,user_id,week'});
      if (r.error) throw r.error; lgPref.h[j.k] = j.h; ok = true; } catch(e) { LEA.fail = Date.now(); break; } }
  for (const ev of lgDels().slice()) {   // before new posts, so a corrected one can use the same place
    try {
      for (const l of LEA.list) { const r = await sb.from('league_events').delete().eq('league_id', l.id).eq('user_id', user.id).eq('k', ev.k); if (r.error) throw r.error; }
      lgPref.del = lgPref.del.filter(x => x !== ev); ok = true;
    } catch(e) { LEA.fail = Date.now(); break; }
  }
  for (const ev of lgQueue().slice()) {
    if (!lgPref.q.includes(ev)) continue;   // undone while the others were being sent
    try {
      for (const l of LEA.list) { const r = await sb.from('league_events').upsert({league_id:l.id, user_id:user.id, kind:ev.kind, body:ev.body, k:ev.k}, {onConflict:'league_id,user_id,k', ignoreDuplicates:true}); if (r.error) throw r.error; }
      lgPref.q = lgPref.q.filter(x => x !== ev); ok = true;
    } catch(e) { LEA.fail = Date.now(); break; }
  }
  if (ok) { lgSave(); if (view === 'lg') leagueLoad(true); else LEA.at = 0; }   // not on Compete: refresh the moment you open it
}
// Called by Training when you set a PR or finish the whole routine. Only posts about today, and each thing only once.
function lgEvent(kind, body, k){
  try { if (!sb || !user || lgPref.sent.includes(k)) return; lgPref.sent = [...lgPref.sent, k].slice(-60); const b = JSON.stringify(evBody(kind, body));
    lgPref.del = lgPref.del.filter(e => e.k !== k || JSON.stringify(e.body) !== b);   // ticked again straight away: leave the post and its reactions alone
    lgPref.q = [...lgPref.q.filter(e => e.k !== k), {kind, body:evBody(kind, body), k, t:Date.now()}].slice(-20); lgSave(); lgSoon(); } catch(e) {}
}
const prKey = (d, n, kg, reps) => 'pr:' + d + ':' + exKey(n).slice(0, 30) + ':' + kg + 'x' + reps;
function lgPr(x, i){ if (cur !== iso(new Date())) return; const kg = kgOf(x, i), reps = x.s[i].reps; lgEvent('pr', {e:x.name, kg, reps}, prKey(cur, x.name, kg, reps)); }
const lgDone = () => { const r = rt(); return r && r.ex.length && r.ex.every(e => dn(cur, e) >= e.s.length) ? r : null; };
const lgWoBody = r => { const L = Object.values(S.log[cur] || {}); return {r:r.name, sets:sum(L, x => x.s.filter(s => s.d).length), vol:Math.round(sum(L, x => sum(x.s.filter(s => s.d), vOf)))}; };
// Everything the shown day could have posted, by post key. Compared before and after a change to find posts that are no longer true.
function lgPosts(){
  const P = {}; if (!user) return P;
  Object.values(S.log[cur] || {}).forEach(x => x.s.forEach(s => { if (s.d && !s.dp && s.kg > 0) P[prKey(cur, x.n, s.kg, s.reps)] = {kind:'pr', body:evBody('pr', {e:x.n, kg:s.kg, reps:s.reps})}; }));
  const r = lgDone(); if (r) P['wo:' + cur + ':' + r.id] = {kind:'workout', body:evBody('workout', lgWoBody(r))};
  return P;
}
// Takes back the posts that were true before and are not any more. Returns true if this device had posted one of them.
function lgUndo(before){
  try {
    const now = lgPosts(), today = cur === iso(new Date()); let had = false;
    Object.entries(before).forEach(([k, p]) => {
      if (now[k] && (p.kind === 'pr' || !today || JSON.stringify(now[k].body) === JSON.stringify(p.body))) return;
      if (lgPref.sent.includes(k)) had = true;
      lgPref.q = lgPref.q.filter(e => e.k !== k); lgPref.sent = lgPref.sent.filter(x => x !== k);
      if (!lgPref.del.some(e => e.k === k)) lgPref.del = [...lgPref.del, {...p, k, t:Date.now()}].slice(-40);
    });
    lgSave(); return had;
  } catch(e) { return false; }
}
function lgWorkoutCheck(){
  try { const r = lgDone(); if (cur !== iso(new Date()) || !r) return;
    lgEvent('workout', lgWoBody(r), 'wo:' + cur + ':' + r.id); } catch(e) {}
}
// Called at the end of every redraw. Cheap, and it can never break the app.
function leagueTick(){
  try {
    if (view !== 'lg') { LEA.msg = ''; LEA.keep = null; }
    if (!sb || !user) return;
    if (LEA.uid && LEA.uid !== user.id) LEA = lgNew();
    const n = Date.now(), on = view === 'lg';
    if (!LEA.busy && ((LEA.state === 'idle' && (on || lgPref.sel || lgPref.q.length)) || (on && LEA.state === 'ready' && n - LEA.at > 30000) || (on && LEA.state === 'error' && n - LEA.at > 60000))) leagueLoad(!(on && LEA.state === 'idle'));
    else if (LEA.state === 'ready') lgSoon();
  } catch(e) {}
}

// Server rows, but with your own recent weeks taken live from this device so your numbers are never behind.
function lgRows(l){
  const w0 = weekOf(iso(new Date())), rows = (LEA.wk[l.id] || []).slice();
  [w0, add(w0, -7)].forEach(ws => { const st = myWeek(ws); if (st.sets <= 0) return;
    const i = rows.findIndex(r => r.u === user.id && r.w === ws), row = {u:user.id, w:ws, vol:st.vol, sets:st.sets, days:st.days, m:st.muscles}; if (i < 0) rows.push(row); else rows[i] = row; });
  return rows;
}
// Score of one row under a league's scoring. Most improved compares with that person's own average of the 4 weeks before.
function lgScore(rows, r, mode){
  if (!r || !(r.sets > 0)) return null;
  if (mode === 'sets') return r.sets; if (mode === 'days') return r.days || 0;
  if (mode === 'imp') { const prev = rows.filter(x => x.u === r.u && x.w < r.w && x.w >= add(r.w, -28) && x.vol > 0); if (!prev.length) return null;
    const base = sum(prev, x => x.vol) / prev.length; return base > 0 ? Math.round((r.vol / base - 1) * 100) : null; }
  if (mode.startsWith('m:')) return (r.m[mode.slice(2)] || {v:0}).v;
  return r.vol;
}
const lgShow = (mode, v) => v === null ? 'new' : mode === 'sets' ? v + ' sets' : mode === 'days' ? v + (v === 1 ? ' workout' : ' workouts') : mode === 'imp' ? (v > 0 ? '+' : '') + v + '%' : lgFmt(v) + ' kg';
// The winner of a finished week gets WIN points (a tie shares them). A week only counts if at least two people trained.
function lgWinners(rows, w, mode){
  const L = rows.filter(r => r.w === w && r.sets > 0); if (L.length < 2) return [];
  const S2 = L.map(r => [r.u, lgScore(rows, r, mode)]).filter(([, s]) => s !== null && (mode === 'imp' || s > 0)); if (!S2.length) return [];
  const mx = Math.max(...S2.map(([, s]) => s)); return S2.filter(([, s]) => s === mx).map(([u]) => u);
}
function lgPoints(rows, mode){
  const w0 = weekOf(iso(new Date())), pts = {}; [...new Set(rows.map(r => r.w))].filter(w => w < w0).forEach(w => lgWinners(rows, w, mode).forEach(u => { pts[u] = (pts[u] || 0) + WIN; }));
  return pts;
}
// Ranking of one week, best first, people who did not train left out.
const lgRank = (rows, w, mode) => rows.filter(r => r.w === w && r.sets > 0).map(r => ({u:r.u, s:lgScore(rows, r, mode)})).sort((a, b) => (b.s ?? -1e9) - (a.s ?? -1e9)).map(x => x.u);
// Badges, worked out from the weekly totals everyone in the league can already see.
const BADGES = [['🏁', 'First workout'], ['🔥', '4 weeks in a row'], ['🏋️', '100,000 kg in 4 weeks'], ['👑', 'Won a week'], ['⚔️', 'Beat your rival (the person just above you the week before)']];
function lgBadges(rows, mode, ids){
  const w0 = weekOf(iso(new Date())), weeks = [...new Set(rows.map(r => r.w))].sort(), out = {};
  ids.forEach(u => { const my = Object.fromEntries(rows.filter(r => r.u === u && r.sets > 0).map(r => [r.w, r])), b = new Set();
    if (Object.keys(my).length) b.add(0);
    const span = w => [0, 7, 14, 21].map(d => my[add(w, -d)]);
    Object.keys(my).forEach(w => { const s = span(w); if (s.every(Boolean)) b.add(1); if (sum(s, r => r ? r.vol : 0) >= 1e5) b.add(2); });
    weeks.filter(w => w < w0).forEach(w => { if (lgWinners(rows, w, mode).includes(u)) b.add(3);
      const prev = lgRank(rows, add(w, -7), mode), i = prev.indexOf(u); if (i > 0 && my[w]) { const riv = rows.find(r => r.u === prev[i - 1] && r.w === w), a = lgScore(rows, my[w], mode), c = riv ? lgScore(rows, riv, mode) : null;
        if (a !== null && (c === null || a > c)) b.add(4); } });
    out[u] = [...b].sort().map(i => BADGES[i]); });
  return out;
}
// A body for one person. Each muscle group is coloured against the best in the league that week.
const lgLv = (m, mx) => Object.fromEntries(Object.keys(MM).map(k => [k, (m[MM[k][1]] || {v:0}).v / (mx[MM[k][1]] || 1)]));
function lgFigure(m, mx, nick){
  return mmStage(lgLv(m, mx), {mini:1, label:nick + ': muscles trained this week', tip:k => MM[k][1] + ': ' + Math.round((m[MM[k][1]] || {v:0}).v).toLocaleString('en-GB') + ' kg'});
}

const lgFmt = n => Math.round(n).toLocaleString('en-GB');
const lgCard = (t, body) => `<div class="card"><h3>${t}</h3>${body}</div>`;
const lgNick = () => esc(lgPref.nick || '');
const ago = t => { const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + (s < 172800 ? ' day ago' : ' days ago'); };
const lgForms = () => { const k = LEA.keep, v = (id, f) => k && k.id === id ? esc(str(obj(k.d)[f], 40)) : '';
  return `${LEA.msg ? `<p class="note" role="alert" style="margin:0 0 10px;color:var(--bad)">${esc(LEA.msg)}</p>` : ''}
${lgPref.pj ? `<div class="hint" style="margin:0 0 12px"><span>You were invited to a league. Pick a nickname and tap <b>Join</b>.</span><button class="ghost sm" data-lg="pjx">Not now</button></div>` : ''}
<h4 class="lgh">Create a league</h4><form id="lc" class="row"><input name="n" maxlength="40" placeholder="League name, e.g. Gym Bros" required style="flex:1 1 100%" value="${v('lc', 'n')}" aria-label="League name">
<input name="k" maxlength="20" placeholder="Your nickname" required style="flex:1 1 140px" value="${v('lc', 'k') || lgNick()}" aria-label="Your nickname"><button class="pri" ${LEA.making ? "disabled" : ""}>${LEA.making === "lc" ? "Creating…" : "Create"}</button></form>
<h4 class="lgh">Join with an invite code</h4><form id="lj" class="row"><input name="c" maxlength="20" placeholder="Invite code" required autocomplete="off" autocapitalize="characters" spellcheck="false" style="flex:1 1 100%" value="${v('lj', 'c') || (lgPref.pj ? fmtCode(lgPref.pj) : '')}" aria-label="Invite code">
<input name="k" maxlength="20" placeholder="Your nickname" required style="flex:1 1 140px" value="${v('lj', 'k') || lgNick()}" aria-label="Your nickname"><button class="pri" ${LEA.making ? "disabled" : ""}>${LEA.making === "lj" ? "Joining…" : "Join"}</button></form>`; };

// Feed: PRs and finished workouts, with reactions
function lgFeed(l, nameOf, rawName){
  if (!LEA.feedOk) return '';
  const F = LEA.feed[l.id] || [], R = LEA.rx[l.id] || {};
  return `<div class="card"><h3>Feed</h3>` + (F.length ? F.map(e => { const b = e.body, r = R[e.id] || {};
    const what = e.kind === 'pr' ? `set a PR on <b>${esc(b.e)}</b>: ${b.kg} kg × ${b.reps} 🎉` : `finished <b>${esc(b.r || 'a workout')}</b>: ${b.sets} sets, ${lgFmt(b.vol)} kg`;
    return `<div class="fd"><p><b>${nameOf(e.u)}</b> ${what}<small>${ago(e.at)}</small></p>${e.u === user.id ? `<button type="button" class="x fdx" data-lg="delev" data-ev="${e.id}" aria-label="Delete this post">×</button>` : ''}<div class="rx" role="group" aria-label="Reactions">${EMO.map(em => { const L = r[em] || [], on = L.includes(user.id);
      return `<button type="button" class="${on ? 'on' : ''}" aria-pressed="${on}" data-lg="rx" data-ev="${e.id}" data-em="${em}" aria-label="${em} ${L.length}" title="${esc(L.map(rawName).join(', '))}">${em}${L.length ? ' ' + L.length : ''}</button>`; }).join('')}</div></div>`; }).join('')
    : '<p class="empty">Nothing yet. Set a PR or finish a whole routine in Training and it shows up here for your league.</p>') +
    `<p class="note">Only PRs and finished workouts are posted, never your food or body weight.</p></div>`;
}
// Head-to-head: you against one friend, this week and over every week you both trained
function lgVs(l, rows, ws, mode, mem){
  const others = Object.keys(mem).filter(u => u !== user.id); if (!others.length) return lgCard('Head-to-head', '<p class="empty">Invite a friend to compare yourselves side by side.</p>');
  const o = others.includes(lgPref.vs[l.id]) ? lgPref.vs[l.id] : others[0], me = rows.find(r => r.u === user.id && r.w === ws) || {u:user.id, w:ws, vol:0, sets:0, days:0, m:{}}, th = rows.find(r => r.u === o && r.w === ws) || {u:o, w:ws, vol:0, sets:0, days:0, m:{}};
  let a = 0, b = 0; [...new Set(rows.map(r => r.w))].filter(w => w < weekOf(iso(new Date()))).forEach(w => { const x = rows.find(r => r.u === user.id && r.w === w), y = rows.find(r => r.u === o && r.w === w);
    if (!x || !y) return; const p = lgScore(rows, x, mode), q = lgScore(rows, y, mode); if (p === null || q === null || p === q) return; p > q ? a++ : b++; });
  const line = (lab, p, q, f) => { const P = p ?? -1e9, Q = q ?? -1e9; return `<div class="vsr"><b class="${P > Q ? 'up' : ''}">${f(p)}</b><span>${lab}</span><b class="${Q > P ? 'up' : ''}">${f(q)}</b></div>`; };
  const ms = MUS.filter(k => (me.m[k] || {}).v || (th.m[k] || {}).v), mx = Math.max(1, ...ms.flatMap(k => [(me.m[k] || {v:0}).v, (th.m[k] || {v:0}).v]));
  const sMe = lgScore(rows, me, mode), sTh = lgScore(rows, th, mode);
  return `<div class="card"><div class="sh"><h3>Head-to-head</h3><select class="ms" data-lgvs aria-label="Friend to compare with">${others.map(u => `<option value="${u}" ${u === o ? 'selected' : ''}>${esc(mem[u] || 'Friend')}</option>`).join('')}</select></div>
<div class="vsh"><b>${esc(l.nick)} (you)</b><span>${a} – ${b}</span><b>${esc(mem[o] || 'Friend')}</b></div><p class="note" style="text-align:center;margin:0 0 8px">Weeks won against each other</p>
${line(modeName(mode), sMe, sTh, v => v === null ? (mode === 'imp' ? 'new' : '–') : lgShow(mode, v))}${mode !== 'vol' ? line('Total kg', me.vol, th.vol, lgFmt) : ''}${mode !== 'sets' ? line('Sets', me.sets, th.sets, String) : ''}${LEA.v2 && mode !== 'days' ? line('Workouts', me.days || 0, th.days || 0, String) : ''}
${ms.length ? `<h4 class="lgh" style="margin-top:14px">Muscles (kg × reps)</h4>${ms.map(k => { const p = (me.m[k] || {v:0}).v, q = (th.m[k] || {v:0}).v;
  return `<div class="vsm"><i style="--w:${p / mx * 100}%" class="${p >= q ? 'up' : ''}" title="${lgFmt(p)} kg"></i><span>${k}</span><i style="--w:${q / mx * 100}%" class="${q >= p ? 'up' : ''}" title="${lgFmt(q)} kg"></i></div>`; }).join('')}` : '<p class="empty" style="margin-top:10px">Neither of you has trained this week yet.</p>'}</div>`;
}

V.lg = () => {
  const head = '<h2>Compete</h2>';
  if (!sb) return head + lgCard('Compete with friends', '<p class="empty">Competing needs the online version of the app. It works on your GitHub Pages site.</p>');
  if (!user) return head + lgCard('Compete with friends', `<p class="empty">${lgPref.pj ? 'You were invited to a league. Sign in first and the invite will be waiting for you here.' : 'Sign in to create or join a league. Only the friends in your league see your weekly training totals.'}</p><div class="acts" style="justify-content:flex-start;margin-top:12px"><button data-act="nav" data-v="set">Go to Settings</button></div>`);
  if (LEA.state === 'idle' || LEA.state === 'loading') return head + '<p class="empty" role="status">Loading…</p>';
  if (LEA.state === 'error') return head + (LEA.setup
    ? lgCard('One-time setup needed', '<p class="note" style="margin:0 0 10px">Compete uses a few new tables in your Supabase project. Open <b>league-setup.sql</b> from the project files, paste it into Supabase under <b>SQL Editor</b>, and press Run. It only adds new tables and does not change your existing data.</p><button data-lg="reload">I ran it, check again</button>')
    : lgCard('Could not load', `<p class="empty">${esc(LEA.err || 'Something went wrong.')}</p><div class="acts" style="justify-content:flex-start;margin-top:12px"><button data-lg="reload">Try again</button></div>`));
  const l = LEA.list.find(x => x.id === lgPref.sel);
  if (!l) return head + lgCard('Compete with friends', '<p class="note" style="margin:0 0 14px">Lift together, win the week. Every finished set adds to your weekly total, your friends see your muscles light up, and the week\'s winner earns points.</p>' + lgForms()) +
    '<p class="note">Friends in a league see your nickname, your weekly muscle totals and your PRs. Nothing else leaves your account.</p>';
  const mode = l.mode, w0 = weekOf(iso(new Date())), ws = LEA.week ? add(w0, -7) : w0, rows = lgRows(l), pts = lgPoints(rows, mode), mem = LEA.mem[l.id] || {};
  const ids = Object.keys(mem); if (!ids.includes(user.id)) ids.push(user.id);
  if (!mem[user.id]) mem[user.id] = l.nick;
  const bdg = lgBadges(rows, mode, ids);
  const board = ids.map(u => { const r = rows.find(x => x.u === u && x.w === ws) || {u, w:ws, vol:0, sets:0, days:0, m:{}}; return {u, nick:u === user.id ? l.nick : (mem[u] || 'Friend'), vol:r.vol, sets:r.sets, days:r.days || 0, m:r.m, s:lgScore(rows, r, mode), pts:pts[u] || 0}; })
    .sort((a, b) => (b.s ?? -1e9) - (a.s ?? -1e9) || b.vol - a.vol || b.pts - a.pts || a.nick.localeCompare(b.nick));
  const mx = {}; board.forEach(b => Object.keys(b.m).forEach(k => { mx[k] = Math.max(mx[k] || 0, b.m[k].v); }));
  const over = ws < w0, win = over ? lgWinners(rows, ws, mode) : [], lastWin = lgWinners(rows, add(w0, -7), mode), days = 7 - wd(iso(new Date()));
  const nameOf = u => esc(u === user.id ? l.nick : (mem[u] || 'Friend'));
  const top = board.some(b => b.sets > 0);
  const modeSel = !LEA.v2 ? (l.own ? '<p class="note" style="margin:10px 0 0">Want more ways to win, a workouts count and a feed? Run <b>league-upgrade.sql</b> in Supabase (SQL Editor, paste, Run). It only adds things.</p>' : '')
    : l.own ? `<label class="f" style="margin-top:12px">How to win the week<select data-lgmode aria-label="How to win the week">${[...Object.keys(MODES), ...MUS.map(m => 'm:' + m)].map(m => `<option value="${m}" ${m === mode ? 'selected' : ''}>${esc(modeName(m))}</option>`).join('')}</select></label>`
    : `<p class="note" style="margin:10px 0 0">Scoring: <b>${esc(modeName(mode))}</b> (the league creator picks this).</p>`;
  return head +
    (LEA.list.length > 1 ? `<div class="rts">${LEA.list.map(x => `<button class="rt ${x.id === l.id ? 'on' : ''}" data-lg="sel" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : '') +
    `<div class="card"><div class="sh"><h3>${esc(l.name)}</h3><span>${ids.length} ${ids.length === 1 ? 'person' : 'people'}</span></div>
<p class="note" style="margin:6px 0 10px">Invite friends: send them the link, or they open Compete, tap Join and enter the code.</p>
<div class="code"><b>${fmtCode(l.code)}</b><span class="acts" style="margin:0;flex-wrap:nowrap"><button class="ghost sm" data-lg="copy" style="margin:0">Copy code</button><button class="sm" data-lg="share" style="margin:0">Share link</button></span></div>${modeSel}</div>
<div class="rts"><button class="rt ${LEA.week ? '' : 'on'}" data-lg="wk" data-w="0">This week</button><button class="rt ${LEA.week ? 'on' : ''}" data-lg="wk" data-w="1">Last week</button></div>
<div class="card"><div class="sh"><h3>Leaderboard · ${esc(modeName(mode))}</h3><span>${esc(sd(ws))} to ${esc(sd(add(ws, 6)))}</span></div>
${!LEA.week && lastWin.length ? `<p class="note" style="margin:6px 0 0">Last week's winner: <b>${lastWin.map(nameOf).join(' and ')}</b> (+${WIN} points)</p>` : ''}
${board.map((b, i) => `<div class="li lgr ${b.u === user.id ? 'me' : ''}"><span class="lgk ${top && i === 0 && b.sets > 0 ? 'first' : ''}">${b.sets > 0 ? i + 1 : '–'}</span>
<div class="g">${esc(b.nick)}${b.u === user.id ? ' (you)' : ''}${win.includes(b.u) ? ' <em class="pr">Winner +' + WIN + '</em>' : ''}${(bdg[b.u] || []).length ? ` <span class="bdg">${bdg[b.u].map(([e, t]) => `<i title="${esc(t)}" aria-label="${esc(t)}">${e}</i>`).join('')}</span>` : ''}<small>${mode === 'sets' ? lgFmt(b.vol) + ' kg' : b.sets + (b.sets === 1 ? ' set' : ' sets')}${LEA.v2 && mode !== 'days' ? ' · ' + b.days + (b.days === 1 ? ' workout' : ' workouts') : ''} · ${b.pts} season ${b.pts === 1 ? 'point' : 'points'}</small></div><b>${b.sets > 0 ? lgShow(mode, b.s) : '–'}</b></div>`).join('')}
${top ? '' : '<p class="empty" style="margin-top:12px">Nobody has trained this week yet. Tick a set in Training to get on the board.</p>'}
<p class="note">The week goes to ${modeHow(mode)}, Monday to Sunday. ${over ? '' : `The week ends in ${days} ${days === 1 ? 'day' : 'days'}. `}The winner of a finished week gets ${WIN} points (ties share them), when at least two people trained.${mode === 'imp' ? ' "new" means there are no earlier weeks to compare with yet.' : ''}</p>
<details class="hs"><summary>What the badges mean</summary>${BADGES.map(([e, t]) => `<p class="hl">${e} ${esc(t)}</p>`).join('')}</details></div>
${lgVs(l, rows, ws, mode, mem)}
${lgFeed(l, nameOf, u => u === user.id ? l.nick : (mem[u] || 'Friend'))}
${top ? `<div class="card"><h3>Muscles</h3><div class="lgrid">${board.map(b => `<div class="lgc ${b.u === user.id ? 'me' : ''}"><h4>${esc(b.nick)}</h4><small>${lgFmt(b.vol)} kg</small>${lgFigure(b.m, mx, b.nick)}</div>`).join('')}</div>
<div class="lg"><span>Less</span><i></i><span>More</span></div><p class="note" style="text-align:center">The brighter, the more weight. Each muscle is coloured against the best in the league for that muscle.</p></div>` : ''}
<details class="card" ${lgPref.pj ? 'open' : ''}><summary>Join or create another league</summary><div style="margin-top:12px">${lgForms()}</div></details>
<div class="card"><h3>Your league settings</h3><p class="note" style="margin:0 0 10px">You appear as <b>${esc(l.nick)}</b>. Friends in this league see your nickname, weekly muscle totals and PRs. Nothing else leaves your account.</p>
<button class="ghost" data-lg="leave" style="color:var(--bad)">Leave this league</button></div>`;
};

// Creating or joining has its own flag, so a background refresh of the league list can never swallow the tap.
async function leagueMake(id, d){
  if (LEA.making || !sb || !user) return; const nick = str(d.k, 20).trim(); LEA.msg = ''; LEA.keep = {id, d};
  if (!nick) { LEA.msg = 'Pick a nickname.'; return render(); }
  const name = str(d.n, 40).trim(), code = String(d.c || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (id === 'lc' && !name) { LEA.msg = 'Give the league a name.'; return render(); }
  if (id === 'lj' && code.length !== 12) { LEA.msg = 'An invite code has 12 letters and digits.'; return render(); }
  LEA.making = id; render();   // shows "Creating…" / "Joining…" on the button
  try {
    const r = id === 'lc' ? await sb.rpc('create_league', {p_name:name, p_nick:nick}) : await sb.rpc('join_league', {p_code:code, p_nick:nick});
    if (r.error) throw r.error;
    if (typeof r.data === 'string' && UUID.test(r.data)) lgPref.sel = r.data;
    lgPref.nick = nick; if (id === 'lj') lgPref.pj = ''; lgSave(); LEA.keep = null; LEA.week = 0; forgetDraft(id);
    await lgReload();              // a refresh that started before the league existed would not include it, so wait for it, then load again
    LEA.making = ''; render(); toast(id === 'lc' ? 'League created' : 'You joined the league');
  } catch(e) { LEA.making = ''; LEA.msg = lgMsg(e); if (LEA.setup) LEA.state = 'error'; render(); }
}
document.addEventListener('submit', e => { const f = e.target; if (f && (f.id === 'lc' || f.id === 'lj')) leagueMake(f.id, Object.fromEntries(new FormData(f))); });
document.addEventListener('change', async e => {
  const t = e.target; if (!t || !t.dataset) return; const l = LEA.list.find(x => x.id === lgPref.sel); if (!l || !user) return;
  if (t.dataset.lgvs !== undefined) { if (UUID.test(t.value)) { lgPref.vs[l.id] = t.value; lgSave(); render(); } return; }
  if (t.dataset.lgmode !== undefined && l.own && LEA.v2 && okMode(t.value)) {
    const r = await sb.rpc('set_league_mode', {p_league:l.id, p_mode:t.value});
    if (r.error) { toast('Could not change the scoring. Try again.'); render(); return; }
    toast('Scoring changed to ' + modeName(t.value)); await lgReload();
  }
});
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-lg]'); if (!t) return; const a = t.dataset.lg;
  if (a === 'reload') { LEA.state = 'idle'; LEA.msg = ''; lgReload(); }
  else if (a === 'sel' && LEA.list.some(x => x.id === t.dataset.id)) { lgPref.sel = t.dataset.id; lgSave(); LEA.week = 0; await lgReload(); }
  else if (a === 'wk') { LEA.week = t.dataset.w === '1' ? 1 : 0; render(); }
  else if (a === 'pjx') { lgPref.pj = ''; lgSave(); render(); }
  else if (a === 'delev') {
    const id = t.dataset.ev, l = LEA.list.find(x => x.id === lgPref.sel); if (!l || !UUID.test(String(id)) || !confirm('Delete this post from the league? Your training log stays as it is.')) return;
    try { const r = await sb.from('league_events').delete().eq('id', id).eq('user_id', user.id); if (r.error) throw r.error;
      LEA.feed[l.id] = (LEA.feed[l.id] || []).filter(e => e.id !== id); render(); toast('Post deleted'); }
    catch(e) { toast(lgMsg(e)); }
    return;
  }
  else if (a === 'copy') { const l = LEA.list.find(x => x.id === lgPref.sel); if (!l) return; try { await navigator.clipboard.writeText(l.code); toast('Code copied'); } catch(x) { toast('Code: ' + fmtCode(l.code)); } }
  else if (a === 'share') {
    const l = LEA.list.find(x => x.id === lgPref.sel); if (!l) return; const url = location.origin + location.pathname + '?join=' + l.code;
    if (navigator.share) { try { await navigator.share({title:'Join my FitTrack league', text:'Join "' + l.name + '" on FitTrack and let\'s see who trains harder this week.', url}); } catch(x) {} return; }
    try { await navigator.clipboard.writeText(url); toast('Invite link copied'); } catch(x) { toast(url); }
  }
  else if (a === 'rx') {   // reactions: tap to add, tap again to take back
    const l = LEA.list.find(x => x.id === lgPref.sel), ev = t.dataset.ev, em = t.dataset.em; if (!l || !UUID.test(ev) || !EMO.includes(em) || !LEA.feedOk) return;
    const R = LEA.rx[l.id] || (LEA.rx[l.id] = {}), o = R[ev] || (R[ev] = {}), L = o[em] || (o[em] = []), on = L.includes(user.id);
    o[em] = on ? L.filter(u => u !== user.id) : [...L, user.id]; render();
    const r = on ? await sb.from('league_reactions').delete().eq('event_id', ev).eq('user_id', user.id).eq('emoji', em)
                 : await sb.from('league_reactions').insert({event_id:ev, league_id:l.id, user_id:user.id, emoji:em});
    if (r.error && r.error.code !== '23505') { o[em] = L; render(); toast('Could not save that reaction.'); }
  }
  else if (a === 'leave') {
    const l = LEA.list.find(x => x.id === lgPref.sel); if (!l || !confirm('Leave "' + l.name + '"? Your weekly totals, posts and reactions in this league will be removed.')) return;
    const r = await sb.from('league_members').delete().eq('league_id', l.id).eq('user_id', user.id);
    if (r.error) { toast('Could not leave. Try again.'); return; }
    Object.keys(lgPref.h).filter(k => k.includes(l.id.slice(0, 8))).forEach(k => delete lgPref.h[k]); lgPref.sel = ''; lgSave(); await lgReload(); toast('You left the league');
  }
});


// ---------- Welcome page ----------
// Shown on a first visit only: nothing saved on this device, never signed in here, and not dismissed before.
// It never changes your data (S). It only remembers, under its own key, that it was already shown.
const WELK = 'fittrack-welcome';
let welFirst = false;
const standalone = () => navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches);
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
// Leaves the first-visit page. Someone who came through an invite link goes on to Compete, everyone else to the Overview.
function welLeave(){ lsSet(WELK, 1); if (!welFirst) return false; welFirst = false; if (view === 'wel') view = lgPref.pj ? 'lg' : 'dash'; return true; }

const WELF = [
  ['dash', 'Overview', 'var(--acc)', 'Your day on one screen.', ['Calories, water and today\'s workout', 'A daily checklist, such as creatine or sleep', 'Streaks, and a summary of last week every Monday']],
  ['food', 'Nutrition', 'var(--kcal)', 'Log what you eat in seconds.', ['Scan a barcode, or search anything from a banana to a brand', 'Calories, protein, carbs and fat against your goals', 'Create a meal: scan each product and enter the grams']],
  ['train', 'Training', 'var(--train)', 'Your routines, set by set.', ['Ready-made routines, or build your own', 'Tick off sets, and a rest timer starts by itself', 'Drop sets, supersets and warm-up suggestions', 'Swap an exercise for an alternative without copying the routine']],
  ['prog', 'Progress', '#bf5af2', 'See what is changing.', ['Personal records and a chart for each exercise', 'Strength goals, body weight and measurements', 'A muscle map that lights up what you trained, and your workout history']],
  ['lg', 'Compete', '#ff375f', 'Train against your friends.', ['Create a league and share an invite link', 'A new winner every week, with points and badges', 'Head-to-head, and a feed of PRs with reactions']]
];
const WELM = {cu:.9, cl:1, df:.8, ds:.65, bi:.75, br:.5, ff:.35, fe:.3, la:.8, ub:.7, tm:.55, tr:.4, dr:.4, lb:.35, au:.6, al:.4, ob:.3, sa:.25, qr:1, qv:.9, ad:.4, gx:.7, gm:.35, hs:.55, ga:.5, so:.3, to:.85, tl:.7};
const navIcon = v => (document.querySelector(`nav [data-v="${v}"] svg`) || {outerHTML:''}).outerHTML;

V.wel = () => {
  const phone = isIOS
    ? '<ol class="steps"><li>Open this page in <b>Safari</b>.</li><li>Tap <b>Share</b>, then <b>Add to Home Screen</b>.</li><li>Open FitTrack from its new icon and sign in there. The icon keeps its own storage, so it starts empty until you sign in.</li></ol>'
    : '<ol class="steps"><li><b>iPhone:</b> open this page in Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>. Then sign in inside the new app, because it starts empty.</li><li><b>Android:</b> open the Chrome menu and tap <b>Add to Home screen</b> or <b>Install app</b>.</li></ol>';
  return `<div class="wel">${welFirst ? '' : '<button class="ghost" data-wel="back">‹ Back to Settings</button>'}
<section class="wh"><div><p class="wb"><img src="icon-192.png" alt="" width="44" height="44">FitTrack</p>
<h1>Your food, training and progress in one place</h1>
<p class="wl">Log your meals and workouts, watch your numbers move, and compete with your friends every week.</p>
${welFirst ? `${lgPref.pj ? '<p class="hint"><span><b>A friend invited you to a league.</b> Create an account or sign in below, and the invite code will be filled in for you.</span></p>' : ''}
<div class="acts"><button data-wel="up">Create an account</button><button class="ghost" data-wel="in">Sign in</button></div>` : ''}</div>
<figure>${mmStage(WELM, {label:'Example of the muscle map', tip:k => MM[k][0]})}<figcaption>Example: the muscles you trained this week</figcaption></figure></section>
<h2>What you can do</h2>
<div class="wg">${WELF.map(([v, n, c, lead, L]) => `<div class="card wf" style="--c:${c}"><div class="wt"><i>${navIcon(v)}</i><div><h3>${n}</h3><p>${lead}</p></div></div><ul>${L.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('')}</div>
<h2>How to start</h2>
<div class="card"><ol class="steps"><li><b>Create an account</b> with your email and a password. You are signed in straight away.</li><li><b>Set your goals</b> in Settings: calories, protein, water and rest time.</li><li><b>Open Training</b> and pick a ready-made routine, or change the starter one.</li><li><b>Log your first meal</b> in Nutrition by scanning its barcode.</li></ol></div>
<div id="welacc">${acctCard()}</div>
${welFirst ? `<div class="card"><div class="sh"><h3>Just want to look around?</h3></div><p class="note" style="margin:0 0 12px">Everything except Compete works without an account. Your data then stays only in this browser, and is lost if you clear it. You can create an account later in Settings and keep what you logged.</p><button class="ghost" data-wel="skip">Continue without an account</button></div>` : ''}
${standalone() ? '' : `<div class="card"><div class="sh"><h3>Put it on your phone</h3></div><p class="note" style="margin:0 0 10px">FitTrack can open full screen from an icon, like any other app.</p>${phone}</div>`}
<div class="card"><div class="sh"><h3>Who sees your data</h3></div><p class="note" style="margin:0">Other users can't see your food, body weight or workout log. If you join a league, its members see your nickname, weekly training totals, PRs and finished workouts.</p></div>
</div>`;
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-wel]'); if (!t) return; const a = t.dataset.wel;
  if (a === 'up' || a === 'in') {
    authStep = a; authMsg = ''; render(); const c = $('#welacc'), i = c && c.querySelector('input');
    if (c) c.scrollIntoView({behavior:calm() ? 'auto' : 'smooth', block:'center'}); if (i) i.focus({preventScroll:true}); return;
  }
  if (a === 'skip') welLeave();
  else if (a === 'open') view = 'wel';
  else if (a === 'back') view = 'set';
  render(); scrollTo(0, 0);
});
if (!lsGet(WELK) && !meta.uid && pristine()) { welFirst = true; view = 'wel'; resumeY = 0; authStep = standalone() ? 'in' : 'up'; }   // the home-screen app is usually opened by someone who already has an account
if (recov && sb) { resumeY = 0; if (recov.bad) { authStep = 'forgot'; authMsg = LINKOLD; if (!welFirst) view = 'set'; recov = null; setTimeout(() => { toast('That reset link no longer works'); const f = $('#af'); if (f) f.scrollIntoView({block:'center'}); }, 400); } else view = 'pw'; }   // opened from a password reset email


render();


// ---------- Add food: amount popup and barcode scanner ----------
const OFF = 'https://world.openfoodfacts.org', FIELDS = 'code,product_name,generic_name,brands,nutriments,serving_size,serving_quantity,quantity,product_quantity_unit';
const UNITS = ['g', 'kg', 'ml', 'L'], FAC = {g:1, kg:1000, ml:1, L:1000};
const CHIPS = {g:[50, 100, 150, 200], kg:[0.1, 0.25, 0.5, 1], ml:[100, 200, 250, 330, 500], L:[0.25, 0.5, 1, 1.5], serving:[0.5, 1, 1.5, 2]};
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100, fmtN = x => String(+(+x).toFixed(2));
let sh = null, scan = null, opener = null, lastMeal = null;
const lockPage = () => { document.body.style.overflow = 'hidden'; }, unlockPage = () => { if (!sh && !scan && !ed) document.body.style.overflow = ''; };

async function getJSON(url){
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000);
  try { const r = await fetch(url, {credentials:'omit', referrerPolicy:'no-referrer', signal:ac.signal}); if (r.status === 404) return null; if (!r.ok) throw new Error('http'); return await r.json(); }
  finally { clearTimeout(t); }
}
const hasNut = n => ['energy-kcal_100g', 'energy_100g', 'proteins_100g', 'carbohydrates_100g', 'fat_100g'].some(k => n[k] !== undefined && n[k] !== null && n[k] !== '' && Number.isFinite(+n[k]));
function toProduct(p, code){   // turns database data into a clean, size-limited product
  p = obj(p); const n = obj(p.nutriments), cl = x => Math.min(Math.max(nn(x), 0), 10000);
  let k = cl(n['energy-kcal_100g']); if (!k && n.energy_100g) k = cl(n.energy_100g) / 4.184;
  const sv = str(p.serving_size, 60), qs = str(p.quantity, 60) + ' ' + sv, isMl = /\d\s*(ml|cl|dl|l)\b/i, liquid = p.product_quantity_unit === 'ml' || isMl.test(qs);
  const sq = nn(p.serving_quantity), su = isMl.test(sv) ? 'ml' : /\d\s*g\b/i.test(sv) ? 'g' : liquid ? 'ml' : 'g';
  return {n:str(p.product_name || p.generic_name || '', 56).trim(), brand:str(String(p.brands || '').split(',')[0], 30).trim(), code:str(code || p.code, 14).replace(/\D/g, ''),
    k:Math.round(k), p:r1(cl(n.proteins_100g)), cb:r1(cl(n.carbohydrates_100g)), f:r1(cl(n.fat_100g)), liquid, sv:sq > 0 && sq <= 2000 ? {q:r2(sq), u:su} : null, hasN:hasNut(n)};
}
const manualFrom = (p, code) => ({n:p ? p.n : '', brand:'', code:code || '', k:0, p:0, cb:0, f:0, liquid:p ? p.liquid : false, sv:p ? p.sv : null, hasN:false, manual:true,
  note:p ? 'This product has no nutrition info in the database. Enter the values from the label.' : 'This barcode is not in the database. Enter the values from the label.'});
async function lookupCode(code){
  const tries = [code]; if (code.length === 12) tries.push('0' + code); if (code.length === 13 && code[0] === '0') tries.push(code.slice(1));
  for (const c of tries) { const j = await getJSON(OFF + '/api/v2/product/' + c + '.json?fields=' + FIELDS); if (j && j.status === 1 && j.product) return toProduct(j.product, code); }
  return null;
}
const eanOk = c => { if (!/^(\d{8}|\d{12,14})$/.test(c)) return false; const d = c.split('').map(Number), last = d.pop(); let s = 0; d.reverse().forEach((x, i) => { s += x * (i % 2 ? 1 : 3); }); return (10 - s % 10) % 10 === last; };

// remembers your usual amount per product, on this device only
const amtKey = P => 'k:' + String(P.code || P.n).toLowerCase().slice(0, 60);
const amtGet = P => { try { const a = (JSON.parse(localStorage.getItem('fittrack-amt')) || {})[amtKey(P)]; if (a && Number.isFinite(+a.q) && +a.q > 0 && +a.q <= 1e5 && (UNITS.includes(a.u) || (a.u === 'serving' && P.sv))) return {q:+a.q, u:a.u}; } catch(e) {} return null; };
const amtSet = () => { try { const m = JSON.parse(localStorage.getItem('fittrack-amt')) || {}; m[amtKey(sh.P)] = {q:sh.qty, u:sh.unit}; const ks = Object.keys(m); if (ks.length > 150) delete m[ks[0]]; localStorage.setItem('fittrack-amt', JSON.stringify(m)); } catch(e) {} };

const facOf = u => u === 'serving' ? (sh.P.sv ? sh.P.sv.q : 0) : FAC[u];
const calc = () => { const b = sh.qty * facOf(sh.unit), m = b / 100, P = sh.P; return {b, kcal:Math.round(P.k * m), p:r1(P.p * m), cb:r1(P.cb * m), f:r1(P.f * m)}; };
const baseUnit = () => sh.unit === 'serving' ? sh.P.sv.u : (sh.unit === 'ml' || sh.unit === 'L') ? 'ml' : 'g';
const amtLabel = () => sh.unit === 'serving' ? fmtN(sh.qty) + ' × ' + fmtN(sh.P.sv.q) + ' ' + sh.P.sv.u : fmtN(sh.qty) + ' ' + sh.unit;
const portionName = () => str(sh.P.n.trim() || 'Food', 52) + ' (' + amtLabel() + ')';

const cleanP = x => { x = obj(x); const c = v => Math.min(Math.max(nn(v), 0), 10000), sv = obj(x.sv), man = !!x.manual;
  const P = {n:str(x.n, 56), brand:str(x.brand, 30), code:str(x.code, 14).replace(/\D/g, ''), k:c(x.k), p:c(x.p), cb:c(x.cb), f:c(x.f), liquid:!!x.liquid,
    sv:nn(sv.q) > 0 && nn(sv.q) <= 2000 && (sv.u === 'g' || sv.u === 'ml') ? {q:nn(sv.q), u:sv.u, ...(sv.n ? {n:str(sv.n, 12), x:Math.max(1, nn(sv.x, 1))} : {})} : null, hasN:!man, manual:man, ...(x.basic ? {basic:true, dq:Math.min(pos(x.dq), 1000)} : {})}; if (man) P.note = str(x.note, 120); return P; };
function openSheet(P, from, st){
  if (sh || ed) closeSheet(true);
  opener = document.activeElement;
  const h = new Date().getHours(), def = h < 11 ? 'Breakfast' : h < 16 ? 'Lunch' : h < 21 ? 'Dinner' : 'Snacks', m = P.manual ? null : amtGet(P);
  sh = {P, from, meal:lastMeal && Date.now() - lastMeal.t < 20 * 60000 ? lastMeal.m : def, qty:m ? m.q : P.sv ? P.sv.x || 1 : P.dq || 100, unit:m ? m.u : P.sv ? 'serving' : P.liquid ? 'ml' : 'g'};
  if (rcE) { sh.meal = REC; sh.unit = P.liquid ? 'ml' : 'g'; sh.qty = P.sv ? r2(P.sv.q * (P.sv.x || 1)) : P.dq || 100; }
  if (st) { st = obj(st); if (UNITS.includes(st.unit) || (st.unit === 'serving' && P.sv)) sh.unit = st.unit; const q = nn(st.qty); if (q > 0 && q <= 1e5) sh.qty = q; if (CATS.includes(st.meal)) sh.meal = st.meal; }
  const el = document.createElement('div'); el.id = 'sheet'; el.className = 'sheet-wrap'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Add food');
  const per = P.liquid ? 'ml' : 'g';
  el.innerHTML = `<div class="sheet-bg" data-s="close"></div><div class="sheet-card" tabindex="-1"><div class="grab" aria-hidden="true"></div><button class="x sh-x" data-s="close" aria-label="Close">×</button>` +
  (P.manual ? `<p class="note" style="margin:0 40px 10px 0">${esc(P.note)}</p><input id="shN" class="sh-name" maxlength="56" placeholder="Food name" value="${esc(P.n)}" aria-label="Food name">
<div class="seg" role="group" aria-label="Values are per 100"><button type="button" data-s="per" data-v="g">per 100 g</button><button type="button" data-s="per" data-v="ml">per 100 ml</button></div>
<div class="mgrid">${[['shK1', 'kcal', 'k'], ['shP1', 'Protein g', 'p'], ['shC1', 'Carbs g', 'cb'], ['shF1', 'Fat g', 'f']].map(([id, l, k]) => `<label class="f">${l}<input id="${id}" type="number" inputmode="decimal" min="0" step="any" value="${P[k] || ''}"></label>`).join('')}</div>`
   : `<h2 class="sh-title">${esc(P.n || 'Unnamed product')}</h2><p class="muted sh-sub">${P.brand ? esc(P.brand) + ' · ' : ''}per 100 ${per}: ${P.k} kcal, P ${P.p}, C ${P.cb}, F ${P.f}</p>`) +
  `<div class="sh-res"><div class="sh-kcal"><b id="shK">0</b><span>kcal</span></div><div class="sh-mac"><div class="m1"><small>Protein</small><p><b id="shP">0</b> g</p></div><div class="m2"><small>Carbs</small><p><b id="shC">0</b> g</p></div><div class="m3"><small>Fat</small><p><b id="shF">0</b> g</p></div></div></div>
<div class="sh-amt"><input id="shQ" type="number" inputmode="decimal" min="0" step="any" aria-label="Amount" value="${fmtN(sh.qty)}"><div class="seg" role="group" aria-label="Unit">${(P.basic ? [...(P.sv ? ['serving'] : []), ...(P.liquid ? ['ml', 'L'] : ['g', 'kg'])] : [...UNITS, ...(P.sv ? ['serving'] : [])]).map(u => `<button type="button" data-s="unit" data-u="${u}">${u === 'serving' && P.sv.n ? esc(P.sv.n) : u}</button>`).join('')}</div></div>
<p class="muted sh-eq" id="shEq"></p><div class="chips2" id="shChips"></div>
<label class="f sh-meal">Add to<select id="shM">${mealOpts(sh.meal)}</select></label>
<div class="sh-acts"><button id="shAdd" data-s="add">Add</button>${from === 'scan' ? '<button class="ghost" data-s="next">Add and scan next</button>' : ''}</div>
<button class="ghost sh-save" data-s="save">☆ Save this portion to My foods</button></div>`;
  document.body.appendChild(el); lockPage();
  el.addEventListener('click', onSheetClick);
  el.addEventListener('input', onSheetInput);
  el.addEventListener('change', e => { if (e.target.id === 'shM' && (CATS.includes(e.target.value) || (rcE && e.target.value === REC))) { sh.meal = e.target.value; paint(); } });
  paint();
  if (matchMedia && matchMedia('(hover:hover)').matches) { const q = el.querySelector(P.manual ? '#shN' : '#shQ'); if (q) q.focus(); } else el.querySelector('.sheet-card').focus();
}
function paint(){
  if (!sh) return; const c = calc(), P = sh.P, el = $('#sheet');
  draft.sheet = {P, from:sh.from, meal:sh.meal, qty:sh.qty, unit:sh.unit}; persistDraft();
  $('#shK').textContent = c.kcal; $('#shP').textContent = c.p; $('#shC').textContent = c.cb; $('#shF').textContent = c.f;
  el.querySelectorAll('[data-u]').forEach(b => b.classList.toggle('on', b.dataset.u === sh.unit));
  el.querySelectorAll('[data-s="per"]').forEach(b => b.classList.toggle('on', (b.dataset.v === 'ml') === P.liquid));
  $('#shEq').textContent = c.b > 0 && (sh.unit === 'serving' || sh.unit === 'kg' || sh.unit === 'L') ? '= ' + fmtN(c.b) + ' ' + baseUnit() : '';
  $('#shChips').innerHTML = (sh.unit === 'serving' && P.basic ? P.sv.x >= 5 ? [5, 8, 10, 15] : P.sv.q < 60 ? [1, 2, 3, 4] : CHIPS.serving : CHIPS[sh.unit] || []).map(v => `<button type="button" class="${v === sh.qty ? 'on' : ''}" data-s="chip" data-v="${v}">${fmtN(v)}${sh.unit === 'serving' ? '×' : ' ' + sh.unit}</button>`).join('');
  const add = $('#shAdd'); add.textContent = sh.meal === REC ? 'Add to my meal' : 'Add to ' + sh.meal; add.disabled = !(c.b > 0) || (P.manual && !P.n.trim());
}
function setUnit(u){ if (!sh || u === sh.unit || (u === 'serving' && !sh.P.sv)) return; const b = sh.qty * facOf(sh.unit); sh.unit = u; sh.qty = r2(b / facOf(u)); $('#shQ').value = fmtN(sh.qty); paint(); }
function onSheetClick(e){
  const t = e.target.closest('[data-s]'); if (!t || !sh) return; const s = t.dataset.s;
  if (s === 'close') closeSheet();
  else if (s === 'unit') setUnit(t.dataset.u);
  else if (s === 'chip') { sh.qty = +t.dataset.v; $('#shQ').value = fmtN(sh.qty); paint(); }
  else if (s === 'per') { sh.P.liquid = t.dataset.v === 'ml'; if (sh.unit === 'g' && sh.P.liquid) setUnit('ml'); else if (sh.unit === 'ml' && !sh.P.liquid) setUnit('g'); paint(); }
  else if (s === 'add') addFromSheet(false);
  else if (s === 'next') addFromSheet(true);
  else if (s === 'save') savePortion();
}
function onSheetInput(e){
  if (!sh) return; const id = e.target.id, F = {shK1:'k', shP1:'p', shC1:'cb', shF1:'f'};
  if (id === 'shQ') { const v = parseFloat(String(e.target.value).replace(',', '.')); sh.qty = Number.isFinite(v) ? Math.min(Math.max(v, 0), 1e5) : 0; }
  else if (id === 'shN') sh.P.n = str(e.target.value, 56);
  else if (F[id]) { const v = parseFloat(String(e.target.value).replace(',', '.')); sh.P[F[id]] = Number.isFinite(v) ? Math.min(Math.max(v, 0), 10000) : 0; }
  paint();
}
function closeSheet(keep){
  const el = $('#sheet'); if (el) el.remove(); sh = null; ed = null; draft.sheet = null; persistDraft(); unlockPage();
  if (!keep && opener && opener.focus && document.contains(opener)) try { opener.focus(); } catch(x) {}
}
function addFromSheet(next){
  const c = calc(), P = sh.P; if (!(c.b > 0)) return toast('Enter an amount'); if (P.manual && !P.n.trim()) return toast('Enter a name');
  const meal = sh.meal, from = sh.from; if (P.basic) clearFind();   // ready for the next food
  if (meal === REC && rcE) { if (!rcPut([riCalc({n:str(P.n.trim() || 'Food', 60), q:r2(c.b), u:baseUnit(), per:{kcal:P.k, p:P.p, cb:P.cb, f:P.f}})])) return; }
  else putItems([{n:portionName(), kcal:c.kcal, p:c.p, cb:c.cb, f:c.f}], meal);
  if (!P.manual && meal !== REC) amtSet();
  if (meal !== REC) lastMeal = {m:meal, t:Date.now()}; closeSheet(true); save(); render();
  if (meal === REC && !next && $('#rc')) $('#rc').scrollIntoView({block:'start'});
  toast((meal === REC ? 'Added to your meal' : 'Added to ' + meal) + (meal === REC || cur === iso(new Date()) ? '' : ' on ' + dt(cur).toLocaleDateString('en-GB', {day:'numeric', month:'short'})));
  if (next && from === 'scan') openScanner();
}
function savePortion(){
  const c = calc(); if (!(c.b > 0)) return toast('Enter an amount'); if (sh.P.manual && !sh.P.n.trim()) return toast('Enter a name');
  const n = portionName(); if (S.saved.some(x => x.n === n)) return toast('Already in My foods'); if (S.saved.length >= 300) return toast('My foods is full');
  S.saved.push({id:uid(), n, items:[{n, kcal:c.kcal, p:c.p, cb:c.cb, f:c.f}]}); save(); render(); toast('Saved to My foods');
}

// ----- camera scanner -----
const loadZX = () => window.ZXing ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'zxing.min.js?v=' + (myV || '1'); s.onload = ok; s.onerror = () => no(new Error('zx')); document.head.appendChild(s); });
function scMsg(text, btns){ if (!scan) return; $('#scMsg').textContent = text; $('#scAct').innerHTML = (btns || []).map(([a, l]) => `<button type="button" class="${a === 'again' ? 'ghost' : ''}" data-s="${a}">${l}</button>`).join(''); }
function stopCamera(s){ clearTimeout(s.t); clearTimeout(s.hint); if (s.stream) s.stream.getTracks().forEach(t => t.stop()); s.stream = null; s.v.srcObject = null; }
function closeScanner(){ if (!scan) return; const s = scan; scan = null; stopCamera(s); s.el.remove(); unlockPage(); }
function openScanner(){
  if (scan) return; if (sh) closeSheet(true);
  const el = document.createElement('div'); el.id = 'scan'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Scan a barcode');
  el.innerHTML = `<video id="scV" playsinline muted autoplay></video><div class="sc-frame"><i></i></div>
<div class="sc-top"><button type="button" class="sc-btn" data-s="sclose" aria-label="Close scanner">✕</button><button type="button" class="sc-btn" id="scT" data-s="torch" hidden>Light</button></div>
<div class="sc-bot"><p id="scMsg" role="status">Starting the camera…</p><div class="acts" id="scAct"></div>
<form id="scF" class="row"><input inputmode="numeric" pattern="[0-9]{8,14}" maxlength="14" placeholder="Or type the barcode number" aria-label="Barcode number" required><button class="pri">Look up</button></form></div>`;
  opener = document.activeElement; document.body.appendChild(el); lockPage();
  scan = {el, v:el.querySelector('#scV'), stream:null, det:null, zr:null, cv:null, t:0, hint:0, busy:false, code:'', torch:false};
  el.addEventListener('click', onScanClick);
  el.querySelector('#scF').addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); const c = e.target.elements[0].value.replace(/\D/g, ''); if (c.length >= 8) found(c, true); });
  startCamera();
}
function onScanClick(e){
  const t = e.target.closest('[data-s]'); if (!t || !scan) return; const s = t.dataset.s;
  if (s === 'sclose') { closeScanner(); if (opener && opener.focus && document.contains(opener)) try { opener.focus(); } catch(x) {} }
  else if (s === 'torch') { const tr = scan.stream && scan.stream.getVideoTracks()[0]; if (tr) { scan.torch = !scan.torch; tr.applyConstraints({advanced:[{torch:scan.torch}]}).catch(() => {}); t.classList.toggle('on', scan.torch); } }
  else if (s === 'again') startCamera();
  else if (s === 'retry') found(scan.code, true);
  else if (s === 'manual') { const c = scan.code; closeScanner(); openSheet(manualFrom(null, c), 'scan'); }
}
async function startCamera(){
  const S2 = scan; if (!S2) return; S2.busy = false; S2.torch = false; S2.el.classList.remove('busy'); $('#scT').hidden = true; $('#scT').classList.remove('on'); scMsg('Starting the camera…', []);
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.isSecureContext) return scMsg('The camera is not available here. Type the barcode number below.', []);
  try { S2.stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}, width:{ideal:1280}, height:{ideal:720}}, audio:false}); }
  catch(e) { return scMsg(e && e.name === 'NotAllowedError' ? 'Camera access is blocked. Allow it in your browser or phone settings, or type the number below.' : 'The camera could not start. Type the number below.', []); }
  if (scan !== S2) { S2.stream.getTracks().forEach(t => t.stop()); return; }
  S2.v.muted = true; S2.v.srcObject = S2.stream; try { await S2.v.play(); } catch(e) {}
  const tr = S2.stream.getVideoTracks()[0];
  try { await tr.applyConstraints({advanced:[{focusMode:'continuous'}]}); } catch(e) {}
  try { if (tr.getCapabilities && tr.getCapabilities().torch) $('#scT').hidden = false; } catch(e) {}
  if (!S2.det && !S2.zr) {
    if ('BarcodeDetector' in window) { try { const f = await BarcodeDetector.getSupportedFormats(), want = ['ean_13', 'ean_8', 'upc_a'].filter(x => f.includes(x)); if (want.length) S2.det = new BarcodeDetector({formats:want}); } catch(e) {} }
    if (!S2.det) {
      try { await loadZX(); const h = new Map(); h.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.EAN_13, ZXing.BarcodeFormat.EAN_8, ZXing.BarcodeFormat.UPC_A]); h.set(ZXing.DecodeHintType.TRY_HARDER, true);
        S2.zr = new ZXing.MultiFormatReader(); S2.zr.setHints(h); S2.cv = document.createElement('canvas'); }
      catch(e) { return scMsg('The scanner could not load. Type the barcode number below.', []); }
    }
  }
  if (scan !== S2) return;
  scMsg('Point the camera at the barcode', []);
  S2.hint = setTimeout(() => { if (scan === S2 && !S2.busy) scMsg('Hold the barcode 10 to 20 cm away in good light, or tap Light.', []); }, 12000);
  tick(S2);
}
function zxDecode(S2){
  const v = S2.v, W = v.videoWidth, H = v.videoHeight, cw = Math.round(W * .86), ch = Math.round(H * .56), sx = Math.round((W - cw) / 2), sy = Math.round((H - ch) / 2), k = Math.min(1, 720 / cw);
  S2.cv.width = Math.round(cw * k); S2.cv.height = Math.round(ch * k);
  const ctx = S2.cv.getContext('2d', {willReadFrequently:true}); ctx.drawImage(v, sx, sy, cw, ch, 0, 0, S2.cv.width, S2.cv.height);
  try { return S2.zr.decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.HTMLCanvasElementLuminanceSource(S2.cv)))).getText(); } catch(e) { return ''; }
}
async function tick(S2){
  if (scan !== S2 || S2.busy) return;
  try {
    const v = S2.v;
    if (v.readyState >= 2 && v.videoWidth) {
      let code = ''; if (S2.det) { const r = await S2.det.detect(v); if (r.length) code = String(r[0].rawValue || ''); } else code = zxDecode(S2);
      if (scan === S2 && eanOk(code)) return found(code, false);
    }
  } catch(e) {}
  if (scan === S2 && !S2.busy) S2.t = setTimeout(() => tick(S2), S2.det ? 100 : 150);
}
async function found(code, typed){
  const S2 = scan; if (!S2 || S2.busy) return; S2.busy = true; S2.code = code; clearTimeout(S2.t); clearTimeout(S2.hint);
  if (!typed && navigator.vibrate) navigator.vibrate(40);
  if (S2.stream) { S2.stream.getTracks().forEach(t => t.stop()); S2.stream = null; }
  S2.el.classList.add('busy'); scMsg('Found ' + code + '. Looking it up…', []);
  try {
    const p = await lookupCode(code); if (scan !== S2) return;
    if (!p) return scMsg('This barcode is not in the food database.', [['manual', 'Enter it by hand'], ['again', 'Scan again']]);
    closeScanner(); openSheet(p.hasN ? p : manualFrom(p, code), 'scan');
  } catch(e) { if (scan === S2) scMsg('Could not reach the food database. Check your connection.', [['retry', 'Try again'], ['again', 'Scan again']]); }
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (sh || ed) closeSheet(); else if (scan) closeScanner(); } });
document.addEventListener('visibilitychange', () => { if (!scan) return; if (document.hidden) { stopCamera(scan); } else if (!scan.busy) startCamera(); });

// ---------- Update check ----------
// Compares the version tag on the script link in the loaded page with the one in the live index.html. Bump ?v= in index.html on every release.
const verOf = t => { const m = /script\.js\?v=([\w.-]{1,20})/.exec(t); return m ? m[1] : ''; };
const myV = verOf((document.querySelector('script[src*="script.js"]') || {}).outerHTML || '');
let newV = '', skipV = '', checking = false, lastCheck = 0;
function showUpdate(){
  if (document.getElementById('upd') || newV === skipV) return;
  const d = document.createElement('div'); d.id = 'upd'; d.setAttribute('role', 'alert');
  const s = document.createElement('span'); s.textContent = 'A new version of FitTrack is available.';
  const r = document.createElement('button'); r.textContent = 'Reload';
  const l = document.createElement('button'); l.textContent = 'Later'; l.className = 'ghost';
  r.onclick = () => location.replace(location.pathname + '?u=' + encodeURIComponent(newV));   // new address forces a fresh download
  l.onclick = () => { skipV = newV; d.remove(); };
  d.append(s, r, l); document.body.appendChild(d);
}
async function checkUpdate(){
  if (!myV || checking || Date.now() - lastCheck < 20000) return;
  checking = true; lastCheck = Date.now();
  try {
    const r = await fetch(location.pathname + '?cb=' + Date.now(), {cache:'no-store', credentials:'omit'});
    if (r.ok) { const v = verOf((await r.text()).slice(0, 30000)); if (v && v !== myV) { newV = v; showUpdate(); } }
  } catch(e) {}
  checking = false;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
addEventListener('pageshow', checkUpdate);
setInterval(checkUpdate, 30 * 60 * 1000);
checkUpdate();
{ const s = obj(draft.sheet); if (s.ed) openEdit(obj(s.ed).id, obj(s.ed).date, s.ed); else if (s.P) { const P = cleanP(s.P); if (P.n || P.manual) openSheet(P, s.from === 'scan' ? 'scan' : 'search', s); }
  if (resumeY) requestAnimationFrame(() => scrollTo(0, resumeY)); }

// ---------- Home screen app (PWA) ----------
// Lets the app open offline from the home screen. It never caches your data: that stays in this browser and in Supabase.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
