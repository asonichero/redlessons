// Little Red’s Lessons — the days: Mama's garden each morning, and on most days an errand, asked of her over breakfast (docs/quest-plan.md,
// Days and errands). Once the chores are agreed with her mother (the maren.chores step), each morning:
//
//   • Over breakfast her mother gives her the day's errand, if there is one: not asked, given (Red's handed the deciding back to her mother).
//     Red's yes is a promise: it must be begun by its time. Let slide past its half hour's grace, it's wilful.
//   • The week: Lay day mornings, after breakfast, her mother reckons it (wilful and naughty since the last Lay day, naughty weighed heavier,
//     each correction she's had besides): over the line, a maintenance correction there and then, the week gone through as it's given (skirt
//     lifted, drawers down, the hairbrush); near it, a warning (and midweek, at supper); a good week, said so (weekly, weekReckon, WEEK).
//   • The garden's hers every day, any time before dusk (js/garden.js: the weeds, the flowers watered, the vegetables tended); left
//     untended, it's a little broken promise.
//   • An errand's work is done where it's asked for (the well, the bakery, the forge…), and some things are carried home to her mother after.
//     What happens there doesn't spend the day: the clock stops while it plays, and moves on by the work's own time when she's done.
//   • Let the time go by without beginning it, and it's a broken promise (naughty), and she knows it.
//
//   const chores = Chores.create(w)   (w: js/world.js's world)
//   chores.on() · chores.breakfast(P) · chores.answer(id, 'yes' | 'little' | 'wont') · chores.due() · chores.actions(P, area) · chores.tick(P)
//   chores.dress(P) · chores.objective() · chores.journalLine() · chores.gardenDone() · chores.gardenTended()
// The day's state is kept in the save (state.chores): { day, garden, errand: { id, state, by }, refusals: [days], missed }.
// Errand states: 'accepted' (said yes), 'carrying' (begun: something to take home), 'done', 'broken' (not begun in time), 'little' (an honest no),
// 'wont' (a "won't").
(function (root) {
'use strict';
const THREE = root.THREE, V3 = THREE && THREE.Vector3;
const H = hm => { const [h, m] = hm.split(':').map(Number); return h * 60 + (m || 0); };
const NONE_ONE_IN = 4, SHIFT_SLACK = 15, GRACE = 30, CANS = 5;      // (GRACE: an errand's half hour past its time, not spoken of: done then, it's half the trust; after, too late)      // (a shift's begun within a quarter of an hour of its time, either side; the garden's butt wants the well again after five cans)
const INTRO = ['eggs', 'pot', 'bakery', 'jug', 'dunns', 'inn', 'well', 'bread'];      // (the first errands, in turn, from the second day: the Fowlers', the forge, the bakery's afternoon, the inn, the Dunns', the inn's evening, the well, the bakery's loaves)
let wicker = null;      // (the cottage's wicker, made once)
const NAME = { bucket: 'the bucket', loaves: 'the loaves', pot: 'the pot', jug: 'the jug', basket: 'your basket', butt: 'the little water butt' };
// (where each thing she's to take from home is kept, for the list)
const WHERE = { basket: 'your basket’s on its peg', pot: 'the pot’s on the hearth', butt: 'the little butt’s by the hearth' };

// Things carried: a bucket, two loaves in a cloth, the pot, a jug, a covered basket (o.empty: a basket with nothing in it), the little water
// butt (o.empty: dry). → an item for her hands (motion's hold), not to be set down away from home.
function prop(kind, o) {
  const T = root.Toon, g = new THREE.Group(), add = (geo, col, x, y, z, ink) => { const m = new THREE.Mesh(geo, T.mat(col)); m.position.set(x, y, z); m.add(new THREE.Mesh(T.hullGeo(geo, ink || 0.06), T.INKM[0])); m.castShadow = true; g.add(m); return m; };
  let grip = new V3(0, 0.6, 0), style = 'hang', name = 'it';
  if (kind === 'bucket') { add(new THREE.CylinderGeometry(1.6, 1.3, 2.8, 12, 1, true), '#7a5a3a', 0, -2.2, 0).material.side = THREE.DoubleSide; add(new THREE.CircleGeometry(1.5, 12).rotateX(-Math.PI / 2), '#5a8aa0', 0, -1.2, 0, 0.01);
    add(new THREE.TorusGeometry(1.6, 0.12, 4, 12, Math.PI), '#3a3634', 0, -0.9, 0, 0.03); name = 'the bucket'; }
  if (kind === 'loaves') { add(new THREE.SphereGeometry(1.3, 10, 6).scale(1.3, 0.7, 0.9), '#b8743a', -0.7, -1.2, 0); add(new THREE.SphereGeometry(1.3, 10, 6).scale(1.3, 0.7, 0.9), '#c98a4a', 0.8, -1.0, 0.2); add(new THREE.PlaneGeometry(4, 2.6).rotateX(-Math.PI / 2), '#efe6d0', 0, -1.6, 0, 0.01); grip = new V3(0, -0.4, 0); name = 'the loaves'; }
  if (kind === 'pot') { add(new THREE.SphereGeometry(2, 12, 8, 0, Math.PI * 2, Math.PI * 0.3, Math.PI * 0.7), '#2e2a28', 0, -2.2, 0); add(new THREE.TorusGeometry(2, 0.18, 4, 14).rotateX(Math.PI / 2), '#2e2a28', 0, -1.1, 0, 0.03); grip = new V3(0, -0.6, 0); style = 'front'; name = 'the pot'; }
  if (kind === 'jug') { add(new THREE.LatheGeometry([[0.01, 0], [1.1, 0.1], [1.4, 1.2], [1.0, 2.6], [0.8, 3.0], [0.95, 3.3]].map(([r, y]) => new THREE.Vector2(r, y)), 12), '#c8946a', 0, -3.2, 0); add(new THREE.TorusGeometry(0.6, 0.15, 4, 10, Math.PI), '#c8946a', 1.2, -1.2, 0, 0.03); name = 'the jug'; }
  // (the little water butt: a cask hugged in front of her, two hoops, and the water showing at the top when it's full)
  if (kind === 'butt') { const tx = root.Cottage && root.Cottage.kit ? root.Cottage.kit.textures() : null, oak = tx && tx.oak ? root.Cottage.kit.toonMap(tx.oak) : T.mat('#7a5232');
    const c = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.3, 5, 14, 1, true), oak); c.material = c.material.clone(); c.material.side = THREE.DoubleSide; c.position.y = 2.5; c.add(new THREE.Mesh(T.hullGeo(c.geometry, 0.06), T.INKM[0])); g.add(c);
    for (const y of [0.8, 4.2]) add(new THREE.TorusGeometry(2.48, 0.14, 4, 16).rotateX(Math.PI / 2), '#3a3430', 0, y, 0, 0.02);
    const water = new THREE.Mesh(new THREE.CircleGeometry(2.3, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#5a8aa0').convertSRGBToLinear() })); water.position.y = 4.4; water.visible = false; g.add(water);
    const it = { obj: g, name: 'the little water butt', kind, grip: new V3(0, 5, 0), radius: 3, keep: true, style: 'front', water };
    fill(it, !(o && o.empty)); return it; }
  const empty = kind === 'basket' && o && o.empty;
  // (a basket: the cottage's own, the wicker bowl and its handle over the top, as on the pegs at home)
  if (kind === 'basket') { const K = root.Cottage && root.Cottage.kit, wick = K ? (wicker || (wicker = K.toonMap(K.textures().wicker))) : T.mat('#b08850');
    const bowl = new THREE.LatheGeometry([[0.01, 0], [2.4, 0.2], [3.0, 1.4], [3.2, 3.2], [3.3, 3.4]].map(([r, h]) => new THREE.Vector2(r, h)), 16), handle = new THREE.TorusGeometry(3.1, 0.25, 6, 16, Math.PI);
    for (const [geo, y, ink] of [[bowl, 0, 0.1], [handle, 3.4, 0.06]]) { const mm = new THREE.Mesh(geo, wick); mm.position.y = y; if (geo === bowl) mm.material = Object.assign(wick.clone(), { side: THREE.DoubleSide }); mm.add(new THREE.Mesh(T.hullGeo(geo, ink), T.INKM[0])); mm.castShadow = true; g.add(mm); }
    grip = new V3(0, 6.5, 0); name = 'your basket'; }
  const it = { obj: g, name, kind, grip, radius: kind === 'basket' ? 3.4 : 1.2, keep: kind !== 'basket', hangs: kind === 'basket', style, fill: kind === 'basket' ? { y: 3.2, r: 3.0 } : null };
  if (kind === 'basket') { it.contents = (o && o.contents) ? o.contents.slice() : []; fill(it, it.contents.length > 0 || (!empty && !(o && o.contents))); }      // (her basket: what's in it, by name)
  return it;
}
// A basket filled (a cloth over what's in it: the eggs, the Dunns' bread), or emptied; the butt filled (and heavy: a walk with it), or emptied.
function fill(it, on) {
  if (it && it.kind === 'butt') { if (it.water) it.water.visible = !!on; it.full = it.heavy = !!on; return; }
  if (!it || !it.fill) return; const T = root.Toon;
  if (it.kind === 'basket') it.heavy = (it.contents || []).includes(POT);      // (the pot in it: heavy, a walk with it)
  if (on && !it.cloth) { const geo = new THREE.SphereGeometry(it.fill.r, 10, 6).scale(1, 0.35, 1), m = new THREE.Mesh(geo, T.mat('#e8dcc0')); m.position.y = it.fill.y; m.add(new THREE.Mesh(T.hullGeo(geo, 0.02), T.INKM[0])); it.obj.add(m); it.cloth = m; }
  if (!on && it.cloth) { it.obj.remove(it.cloth); it.cloth = null; }
  it.full = !!on;
}

// What's in her basket, by name (the eggs, the loaves, the jug, Mama's pie, a herb for her grandmother): put in, and taken out; a cloth over
// it while there's anything.
function putIn(b, what) { if (!b) return; b.contents = (b.contents || []).filter(x => x !== what).concat(what); fill(b, true); b.keep = false; }
function takeOut(b, what) { if (!b) return; b.contents = what == null ? [] : (b.contents || []).filter(x => x !== what); fill(b, b.contents.length > 0); }
const PIE = 'Mama’s pie', POT = 'the pot', LOAF = 'the loaf';
// (what goes in her basket from the house, by its kind; tools (the trowel, the can, the butt, the broom) want her hands, and not with the basket)
const STOW = { pot: POT, loaf: LOAF };
// (things the story puts in her hands, made again in each place she carries them to: kind → (P, d) put in her hands)
const MAKE = {};
// (her basket: in her hand, out of doors, and at home or at her grandmother's; set by in the places of work (the inn, the bakery, the forge),
// and at home when they sit down to the table (P.bag: see through, setBy and dress); what's in it there still hers to give)
const basketOf = P => { const it = P && P.motion.carry; return it && it.kind === 'basket' ? it : P && P.bag || null; };
// (the places indoors, where her basket is set by while she's in them)
const INSIDE = ['inn', 'bakery', 'forge'], SETBY = ['home', 'inn', 'bakery', 'forge'];      // (INSIDE: set by as she goes in; SETBY: where it can be set by at all)

function create(w) {
  const S = root.Story, save = w.save, cal = w.cal, rep = w.rep;
  const E = S.ERRANDS;
  // (the day's state, begun afresh each day)
  const st = () => { const c = save.state.chores || (save.state.chores = { day: 0, garden: false, errand: null, refusals: [], missed: 0 }); if (c.day !== cal.day) { c.owing = owed(c); c.day = cal.day; c.garden = !!(root.Garden && root.Garden.offToday(w)); c.errand = null; c.left = []; c.bag = { kind: 'basket', contents: [], at: 'home' }; } return c; };      // (left: what she's put down out of doors today, and where)      // (some days her mother has the garden: js/garden.js)
  const change = fn => save.change(s => { st(); fn(s.chores); }, { chores: true });
  const begun = () => { const c = st(); if (!on() || c.since) return; const log = (save.state.weekLog || []).map(e => e.d); c.since = log.length ? Math.max(2, Math.min(cal.day, ...log)) : cal.day; };      // (a save from before this was kept: from the first thing in its week's record)      // (since: the first day of the routine, for the fair's gates and the week's reckoning)
  // (an errand of her mother's left undone, carried over to be asked again (owing): yesterday's, if it wasn't done; kept over a day with none
  // of her mother's (Lay day, the fair, a shift); done, it's paid)
  function owed(c) { const e = c.errand; if (!e || !E[e.id] || E[e.id].shift) return c.owing || null; return e.state === 'done' ? null : e.id; }
  const owing = () => st().owing || null;
  // (the garden's butt dry, while the water from the well is owed or let slide today, till it's fetched)
  const buttDry = () => { const c = st(), e = c.errand; if (e && e.id === 'well' && e.state === 'done') return false;
    return c.owing === 'well' || !!(e && e.id === 'well' && ['broken', 'missed', 'little', 'wont'].includes(e.state)); };
  // (the garden left only for want of water: the weeds and the jobs done, the flowers all that's left, and the butt dry. Then it's the well
  // that's let slide, not the garden: her mother says so, as one thing)
  const gardenDry = () => { if (st().garden || !buttDry() || !root.Garden) return false; const p = root.Garden.progress(w); return p.dry.length > 0 && !p.weeds && !p.jobs.length; };
  const on = () => w.q.done('maren.chores');      // (once they're agreed)
  const errand = () => { const e = st().errand; return e && E[e.id] ? Object.assign({ key: e.id }, E[e.id], e) : null; };
  const clock = m => root.Calendar.clockOf(m).replace(/ in the (morning|afternoon|evening)| at night/, '');
  // Which errand today: one of them, not yesterday's, about one day in four none (the same for a day, however it's asked).
  function pick(day) {
    const normal = pickNormal(day), owe = day === cal.day ? owing() : null;
    if (!normal && !owe) return null;
    if (owe && E[owe] && !(normal && E[normal].shift) && day === cal.day && pickable(day)) return owe;      // (an errand of her mother's left undone: asked again, before anything else, unless the day's a shift's)
    return normal;
  }
  // (a day her mother asks anything at all: not Lay day, not the fair)
  const pickable = day => { const wd = root.Calendar ? root.Calendar.weekday(day) : ((day - 1) % 7) + 1; return wd !== 7 && !(root.Fair && root.Fair.isFair(w, day)); };
  function pickNormal(day) {
    const rnd = (n => () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; })(((day * 2654435761) % 2147483646) + 1); rnd(); rnd();      // (mixed, and the first draws let go: a small seed's first draw is small)
    // (at first, one of each in turn, in an order that has her meet everyone, the inn's afternoon last, so that by the time Mistress Abney asks
    // her favour she's plans and friends enough to be tempted from it; then any, about one day in four none)
    // (the week, js/calendar.js: nothing on Lay day; the carrier's evening at the inn only on Carrier's day; the bakery's afternoon not on
    // Baking day (the Pennocks at it themselves, all day) nor Lay day)
    const wd = root.Calendar ? root.Calendar.weekday(day) : ((day - 1) % 7) + 1;
    if (wd === 7) return null;
    if (root.Fair && root.Fair.isFair(w, day)) return null;      // (fair day: only the fair's own errands)
    const potAt = save.state.chores && save.state.chores.potAt, potSince = (save.state.chores && save.state.chores.potSince) || 0;
    const fits = id => !(id === 'inn' && wd !== 4) && !(id === 'bakery' && wd === 6) && !(id === 'pot' && potAt) && !(id === 'potback' && !(potAt === 'forge' && day - potSince >= 3));      // (the pot: not sent again while it's away; fetched back as an errand, once it's been three days)
    if (potAt === 'forge' && day - potSince >= 3 && E.potback) return 'potback';      // (left three days at the forge: her mother asks for it)
    const asked = (save.state.chores && save.state.chores.asked) || [], next = INTRO.find(id => E[id] && !asked.includes(id) && fits(id));
    if (next) return next;      // (the first of them not yet asked that suits the day: the inn's evening waits for Carrier's day, the rest go on meanwhile)
    if (((save.state.chores && save.state.chores.cans) || 0) >= CANS) return 'well';      // (five cans out of the butt since she last drew it full: the well, whatever else)
    if (rnd() < 1 / NONE_ONE_IN) return null;
    // (the shifts come round three times as often while what they lead to (Mistress Pennock's trust; Mistress Abney taking her in hand) is still
    // to come)
    const ids = Object.keys(E), last = save.state.chores && save.state.chores.last, open = r => w.q && w.q.stateOf && !['done'].includes(w.q.stateOf(r));
    const weight = id => (id === 'bakery' && open('pennock.trust')) || (id === 'inn' && open('abney.inhand')) ? 3 : 1;
    const bag = []; for (const id of ids) if (id !== last && id !== 'well' && fits(id)) for (let k = 0; k < weight(id); k++) bag.push(id);
    return bag[Math.floor(rnd() * bag.length)];
  }
  // (something put in her hands)
  const hand = (P, kind, o) => { const p = prop(kind, o); P.stage.scene.add(p.obj); P.motion.hold(p, p.style); return p; };
  // What's in her hands as she leaves a place, to be in them still in the next (carried); and put back in them there (regive): at home, a
  // basket is one of the cottage's own, off its peg; anywhere else, one like it (not to be set down away from home).
  const basketIn = basketOf;
  const holding = (P, kind) => { const it = P && P.motion.carry; return it && it.kind === kind ? it : null; };
  function carried(P) { const it = P && P.motion.carry; return it && it.kind ? { kind: it.kind, full: !!it.full, big: !!it.big, contents: it.contents ? it.contents.slice() : undefined } : null; }
  // Her basket: going in to a place of work, it's set by (where she's gone in); at home, set by when they sit to the table (setBy); coming out
  // of there, it's in her hand again. Each morning it's set by at home, so it goes out with her (Mama's pie in it, the day it's wanted).
  // → what she has in her hands in the place she's going
  function through(held, from, to) {
    const c = st();
    if (INSIDE.includes(to)) { if (held && held.kind === 'basket') { change(x => { x.bag = { kind: 'basket', contents: (held.contents || []).slice(), at: to }; }); return null; } return held; }
    const bag = c.bag; if (held || !bag || bag.at !== from) return held;
    const e = errand(), contents = (bag.contents || []).slice();
    if (from === 'home' && e && e.pie && e.state === 'accepted' && !contents.includes(PIE)) { contents.push(PIE); change(x => { x.pieIn = cal.day; }); }      // (Mama's pie, put in it under a cloth)
    change(x => { x.bag = null; }); return { kind: 'basket', contents, full: contents.length > 0 };
  }
  // After breakfast, as she goes out: what the day's errand wants from the house, packed for her: the pot in her basket (heavy); a tool (the little
  // butt) in her hands, and her basket left at home for it.
  function pack(P) {
    const e = errand(); if (!e || e.state !== 'accepted' || !e.needs || e.needs === 'basket') return;
    if (STOW[e.needs]) { const name = STOW[e.needs]; change(c => { if (c.bag && c.bag.at === 'home' && !(c.bag.contents || []).includes(name)) c.bag = Object.assign({}, c.bag, { contents: (c.bag.contents || []).concat(name) }); c.away = Object.assign({}, c.away, { [e.needs]: cal.day }); }); return; }
    const it = P.world.items.find(x => x.kind === e.needs && !x.away); if (it && !P.motion.carry) { it.panel = null; P.motion.hold(it, 'front'); }
  }
  // (at home, sitting down to the table: her basket set by, till she goes out again)
  function setBy(P) { const it = P && P.motion.carry; if (!it || it.kind !== 'basket') return; const bag = { kind: 'basket', contents: (it.contents || []).slice(), at: w.area };
    change(x => { x.bag = bag; }); P.motion.drop(); P.stage.scene.remove(it.obj); P.bag = st().bag; }
  // (at home, between meals, her basket in her hand again: it's only set by for the table, or a correction)
  function takeUp(P) { const b = st().bag; if (!P || w.area !== 'home' || !b || b.at !== 'home' || P.motion.carry || P.sitting || P.busy) return;
    regive(P, { kind: 'basket', contents: (b.contents || []).slice(), full: (b.contents || []).length > 0 }); change(x => { x.bag = null; }); P.bag = null; w.refresh(); }
  function regive(P, d) {
    const W = P.world;
    if (MAKE[d.kind]) { MAKE[d.kind](P, d); return; }      // (a story's own thing in her hands: the bluebells, js/chapter1.js)
    if (!LEAVES.includes(d.kind)) return;      // (only what's made here: the garden's tools (the hoe, the can) are the garden's to hand back, js/garden.js; and an old save's trowel, gone, nothing)
    if (d.kind === 'pot' || d.kind === 'butt') { const it = W.items.find(x => x.kind === d.kind && !x.away);      // (home with it: the cottage's own, in her arms)
      if (it) { it.panel = null; P.motion.hold(it, 'front'); fill(it, d.full); it.keep = !!d.full; return; } }
    const it = hand(P, d.kind, { empty: (d.kind === 'basket' || d.kind === 'butt') && !d.full, contents: d.contents }); if (d.kind === 'butt') it.keep = !!d.full;
  }
  // (the pot, gone to the smith: not in the house till it's mended, the next day)
  // (and her basket not on its peg, while she's left it somewhere out of doors)
  const away = (P) => { const W = P && P.world, a = st().away, lf = st().loaf; if (!W || !W.items) return; for (const it of W.items) { if (it.home || STOW[it.kind]) { it.away = !!(a && a[it.kind] === cal.day) || (it.kind === 'loaf' && ((!!lf && lf.day === cal.day && lf.state !== 'back') || !!(st().bread && st().bread.left <= 0))) || (it.kind === 'pot' && !!st().potAt); if (it.kind === 'pot') it.fixed = true;      /* (the pot: never off the hearth by her hand; in her basket on its errand's day, and at the forge till she brings it back) */ it.obj.visible = !it.away; } if (it.kind === 'basket' && it.peg) it.fixed = true; } };      // (the baskets on the pegs: the cottage's, not to be taken)
  // Out of doors, what she puts down stays where she put it, the rest of the day (and is there when she comes back for it); at home, it's
  // the cottage's own. (The next morning, it's all back where it lives.)
  let leftN = 0;
  const LEAVES = ['basket', 'pot', 'butt', 'bucket', 'loaves', 'jug'];      // (what can be left out of doors, and found again: what prop makes)
  function leftAt(P, it) { if (w.area === 'home' || !it || !LEAVES.includes(it.kind)) return; const id = 'l' + cal.day + '-' + (++leftN) + '-' + Date.now() % 100000; it.leftId = id;
    change(c => { c.left = (c.left || []).concat({ id, kind: it.kind, contents: it.contents ? it.contents.slice() : undefined, full: !!it.full, area: w.area, x: it.obj.position.x, z: it.obj.position.z }); }); w.refresh(); }
  // Into her basket, from the house: the pot (heavy), the loaf (her mother's, for supper: naughty, and noticed).
  const stowable = (P, it) => !!(on() && it && STOW[it.kind] && basketOf(P));
  function stow(P, it) {
    const b = basketOf(P); if (!b) return; putIn(b, STOW[it.kind]); it.obj.visible = false; it.away = true;
    change(c => { c.away = Object.assign({}, c.away, { [it.kind]: cal.day }); if (b === P.bag) c.bag = Object.assign({}, c.bag, { contents: b.contents.slice() }); if (it.kind === 'loaf') c.loaf = { day: cal.day, state: 'taken' }; });
    if (P.bag === b) P.bag = st().bag;
    if (it.kind === 'loaf') { rep.add('naughty', 1, 'taking the loaf off the board'); if (P.talk) P.talk.muse('Mama’s loaf. She won’t miss it till supper.', { face: 'cheeky' }); }
    else if (it.kind === 'pot' && P.talk) P.talk.muse('In the basket, it goes. Oof. Heavy.', { face: 'wince' });
    w.refresh();
  }
  // The loaf, with her mother in the house: seen (or, at her needlework, heard: the board scraped), and asked about; put back where it was. Naughty,
  // and a mark toward the week's three. (Out at the farm, she never knows till supper: stow, above.) → true when it's stopped her
  async function caught(P, it) {
    if (!it || it.kind !== 'loaf' || !on() || !P.npc || P.npcAway || w.area !== 'home') return false;
    const sewing = !!(root.Maren && root.Maren.at(w) === 'needle'), mm = P.npcMotion;
    if (mm && !mm.seat) mm.face(Math.atan2(P.motion.pos.x - mm.pos.x, P.motion.pos.z - mm.pos.z));
    await P.converse(S.loafStopped(sewing), { shot: ['red', 'mother'] });
    rep.add('naughty', 0.5, 'reaching for Mama’s loaf, with her in the house'); change(c => { c.refusals = (c.refusals || []).filter(d => d > cal.day - 7).concat(cal.day); });
    w.refresh(); return true;
  }
  function pickedUp(P, it) { if (!it || !it.leftId) return; const id = it.leftId; it.leftId = null; change(c => { c.left = (c.left || []).filter(l => l.id !== id); }); w.refresh(); }
  const basketLeft = () => (st().left || []).find(l => l.kind === 'basket') || null;
  // (where her basket is, when she hasn't it: on its peg, or where she put it down; → { area, at } for the guide, or null in her hands)
  function basketWhere(P) { if (basketOf(P)) return null; const l = basketLeft(); if (l) return { area: l.area, at: new V3(l.x, 0, l.z) }; const b = st().bag; return b ? { area: b.at, peg: b.at === 'home' } : null; }
  // (going to collect something that wants her basket, without it: she remembers where it is, and can't till she has it)
  async function noBasket(P) { const l = basketLeft(); await P.converse(S.basketLeft(l ? l.area : null, l && l.area === w.area), { shot: false, keepCamera: true }); }
  // (an errand that wants a thing of hers (a basket for what's fetched; the pot for the forge; the little butt for the well), and she hasn't it in
  // her hands as she goes out of the door: her mother calls after her)
  const has = (P, e) => { if (!e.needs) return true; const it = e.needs === 'basket' ? basketOf(P) : holding(P, e.needs) || (STOW[e.needs] && basketOf(P) && (basketOf(P).contents || []).includes(STOW[e.needs]) ? basketOf(P) : null); return !!it && !(e.pie && !(it.contents || []).includes(PIE)); };
  const forgot = P => { const e = errand(); return !!(e && e.needs && e.state === 'accepted' && !has(P, e) && !(e.needs === 'basket' && !holding(P, 'basket') && basketLeft())); };      // (her basket left out of doors: not to be kept in for it, but let go and fetch it)
  async function remind(P) { const e = errand(), it = P.motion.carry, need = e ? (e.pie ? 'pie' : e.needs) : 'basket';
    if (P.npcAway) { if (P.talk) P.talk.muse(S.needThought(need), { face: 'calm' }); return; }      // (her mother out at the farm: she remembers for herself)
    await P.converse(S.needReminder(need, it ? it.kind : null), { shot: ['red', 'mother'] }); }
  // What she's most known for lately, to colour how she says yes or no.
  const temper = () => { let best = null, v = 1; for (const k of ['wilful', 'mischievous', 'naughty']) if (rep.stat(k) > v) { v = rep.stat(k); best = k; } return best; };

  // ── Breakfast: the asking. (Played at home, the morning she wakes: js/world.js's morning.)
  async function breakfast(P, o) {
    if (!on() || !P || !P.npc) return;
    begun();
    st();      // (the day begun: yesterday's errand, if it was left undone, owed)
    if (root.Fair) root.Fair.arm(w);      // (the fair's days set, once its gates are met)
    if (root.Agnes) root.Agnes.morning(w);      // (after the fair: the kiss heard of; the afternoon in the wood, gone by)
    const id = pick(cal.day), e = id ? E[id] : null, by = e ? H(e.by) : 0;
    const ctx = { temper: temper(), byText: e ? clock(by) : '', garden: root.Garden ? root.Garden.offToday(w) : null, rained: root.Garden ? root.Garden.plan(cal.day).rained : false,
      needle: root.Maren && id !== 'bakery' ? root.Maren.needlework(cal.day) : null, allDay: id === 'bakery', homeBakery: id === 'bakery' && !!(root.Fair && root.Fair.phase && root.Fair.phase(w)),      // (homeBakery: the fair's run-up, her mother home, and no dinner together for it)      // (the bakery's afternoon: her mother out all day, bread and cheese left)
      agreed: !!root.Maren, lay: cal.lay, fair: root.Fair ? root.Fair.breakfast(w) : null, fairDay: !!(root.Fair && root.Fair.isFair(w)), again: !!id && id === owing(),      // (her mother's own day: js/maren.js)
      yes: async () => { answer(id, 'yes'); if (e.give) hand(P, e.give); } };      // (given her, not asked: she says yes, as she says it)
    await P.wait(0.8); if (!(o && o.seated)) await P.approach();      // (seated: across the table from her already)
    if (id) change(c => { c.asked = (c.asked || []).filter(x => x !== id).concat(id); });      // (asked: for the order they're first asked in)
    await P.converse(S.breakfast(e, ctx), { shot: ['red', 'mother'] });
    if (cal.lay) await weekly(P);      // (Lay day: the week reckoned, after breakfast)
    if (root.Fair && root.Fair.phase(w) === 'last' && !(save.state.flags || {})['fair-told']) { save.flag('fair-told', cal.day); await P.converse(S.fairAnnounce(), { shot: ['red', 'mother'] }); }      // (the planting done: the fair, a week today, told as its own)
    if (root.Loaf) { await root.Loaf.eat(P, w, 'breakfast'); await root.Loaf.shopAsk(P, w, id); await root.Loaf.heelOut(P, w); }      // (breakfast's piece of the loaf; and the shopping, if there's any, on top of the day's errand)
    w.refresh();
  }
  // Her answer to the day's errand: 'yes' (a promise, to begin by its time), 'little' (an honest no: nothing against her), 'wont' (wilful, and
  // counted: see due).
  function answer(id, how) {
    const by = H(E[id].by);
    if (how === 'wont') rep.add('wilful', 1, 'refusing an errand');
    change(c => { c.errand = { id, state: how === 'yes' ? 'accepted' : how, by }; c.last = id; if (how === 'wont') c.refusals = (c.refusals || []).filter(d => d > cal.day - 7).concat(cal.day); });
  }
  // A promise let slide (an errand broken, or missed): wilful, and counted toward the week's three. (refusals: the days of them, kept so)
  const slid = why => { rep.add('wilful', 1, why); change(c => { c.refusals = (c.refusals || []).filter(d => d > cal.day - 7).concat(cal.day); }); };
  const wont = slid;      // (the old name)
  // ── The week, reckoned on Lay day mornings, after breakfast: what she's added to wilful and naughty since the last Lay day, naughty weighed
  // heavier, and each correction she's had besides (needing them more than once in a week is the very thing a maintenance correction's
  // for). Over the line, she's set right there and then, all three ways, her mother going through the week as she does; near it, a word;
  // a good week (a little wilful, hardly naughty, nothing that needed seeing to), said so. Midweek, nearing the line, her mother warns her.
  const WEEK = { DUE: 7, WARN: 4.5, MANY: 5, W: { wilful: 1, naughty: 1.5, corrected: 0 } };      // (MANY: corrections in a week that are a reckoning of their own, all seen to as they were or not)
  const lastLay = day => { const wd = root.Calendar ? root.Calendar.weekday(day) : ((day - 1) % 7) + 1; return day - (wd === 7 ? 7 : wd); };
  function weekReckon(day) {
    const from = lastLay(day), items = rep.week ? rep.week(from, day) : []; let score = 0, wilful = 0, naughty = 0, corrected = 0;
    // (what a correction's already seen to isn't reckoned again: only what's been let go by since the last one, any giver's, counts toward
    // the line; and the corrections themselves are counted, not weighed: her mother's own question is whether she's needed so many)
    const open = []; let pend = [];
    for (const e of items) { if (e.st === 'corrected') pend = []; else if (e.st === 'wilful' || e.st === 'naughty') pend.push(e); }
    for (const e of items) if (e.st !== 'corrected' && pend.includes(e)) open.push(e);
    for (const e of items) { score += pend.includes(e) ? e.n * (WEEK.W[e.st] || 0) : 0; if (e.st === 'wilful') wilful += e.n; else if (e.st === 'naughty') naughty += e.n; else if (e.st === 'corrected') corrected++; }
    score = Math.max(0, Math.round(score * 10) / 10);
    const fresh = cal.day - (st().since || cal.day) >= 7;      // (not in her first week of the routine: there's been no week yet to reckon)
    return { from, items, open, score, wilful, naughty, corrected, due: fresh && (score >= WEEK.DUE || corrected >= WEEK.MANY), close: fresh && score >= WEEK.WARN, close: score >= WEEK.WARN, good: wilful <= 1 && naughty < 1 && corrected === 0 };
  }
  // (the Lay day morning's word on the week, and the correction, if it's come to that)
  async function weekly(P) {
    if (!cal.lay || st().weekDone === cal.day || !P || !P.npc) return;
    const k = weekReckon(cal.day); change(c => { c.weekDone = cal.day; });
    if (k.due) { await P.converse(S.weekDue(k), { shot: ['red', 'mother'] }); if (root.Evening && root.Evening.seeTo) await root.Evening.seeTo(P, w, 'maintenance', { week: k }); return; }
    await P.converse(k.good ? S.weekGood() : k.close ? S.weekClose(k) : S.weekFine(k), { shot: ['red', 'mother'] });
  }
  // (midweek, at supper: nearing the line, her mother says so, once a week)
  async function weekWarn(P) {
    if (cal.lay || !P || cal.weekday < 4) return; const k = weekReckon(cal.day), wk = lastLay(cal.day);      // (not before midweek: the first days, however they've gone, she's not told yet)
    if (!k.close || st().weekWarned === wk) return; change(c => { c.weekWarned = wk; });
    await P.converse(S.weekWarn(k), { shot: ['red', 'mother'] });
  }
  const due = () => false;      // (the old three-in-a-week count, kept for what still asks: the week's reckoning is Lay day's now)
  // The maintenance correction itself, when the evening comes to it: and after it, she's set right.
  async function maintenance(P, w_, how) {
    const r = await root.Correction.run(P, { corrector: 'maren', turns: [{ subject: 'red', script: Sc => S.maintenanceCorrection(Sc, how) }], fade: on_ => w.fade(on_) });
    settled();
    if (r && r.rose) save.flag('rose-said', cal.day);
    return r;
  }

  // (after it: her wilfulness settled, and the count of refusals begun again)
  const settled = () => { rep.settle('wilful', 1); rep.settle('naughty', 0.4); change(c => { c.refusals = []; }); };

  // ── What she can do, where she is: the garden and the errand's place (the village); giving what she's brought home to her mother (home).
  function actions(P, area) {
    if (!on() || !P) return [];
    const out = [], e = errand(), c = st(), W = P.world, sp = W.spots || {}, m = P.motion;
    if (area === 'village' && P.garden) out.push(...P.garden.actions());      // (the garden's own work, and its bench)      // (the garden's own work, from the paths between its rows: js/garden.js)
    if (e && (e.area || 'village') === area && area !== 'home') {      // (the errand's own place: the village's, or the Fowlers')
      const early = e && e.shift && e.state === 'accepted' && cal.minute < e.by - SHIFT_SLACK;      // (a shift: not before a quarter of an hour before its time)
      if (e && !early && (e.state === 'accepted' || (e.state === 'broken' && e.shift) || e.state === 'working' || (e.state === 'missed' && e.gone && !e.knocked)) && sp[e.place] && (e.state === 'working' || e.state === 'missed' || has(P, e) || e.needs === 'basket')) out.push({ label: e.state === 'working' ? 'Back in to work' : e.action, at: sp[e.place].at, run: () => doErrand(P, e) });
    }
    // (the pot at the forge, mended, from the day after: hers to fetch home in her basket, asked or not)
    if (area === 'village' && c.potAt === 'forge' && cal.day > (c.potSince || 0) && !cal.lay && !(e && e.id === 'potback' && e.state === 'accepted') && sp.forge && cal.minute < H('18:00'))      // (not on Lay day: the forge is shut, and Master Ferrier not there)
 out.push({ label: 'Ask Master Ferrier for Mama’s pot', at: sp.forge.at.clone().setY(14), run: () => fetchPot(P) });
    // (home with it: back on the hearth, where it lives)
    if (area === 'home' && c.potAt === 'carrying' && basketOf(P) && (basketOf(P).contents || []).includes(POT) && !(e && e.id === 'potback' && e.state === 'carrying')) { const it = W.items.find(x => x.kind === 'pot'); if (it) out.push({ label: 'Put the pot back on the hearth', at: it.obj.position.clone().setY(4), run: () => potHome(P) }); }
    if (root.Loaf) out.push(...root.Loaf.actions(P, w, area));      // (a fresh loaf, fetched from the counter; the loaf, back on the board: js/loaf.js)
    if (area === 'home' && e && e.state === 'carrying' && m.carry && m.carry.home && m.carry.kind === e.carry) { const it = m.carry;      // (the water: back in its place by the hearth, whether she's in or not)
      out.push({ label: 'Put ' + (e.carryName || NAME[e.carry]) + ' back by the hearth', at: it.home.clone().setY(4), run: async () => { const to = P.collide(it.home.clone().setY(0).add(m.pos.clone().setY(0).sub(it.home.clone().setY(0)).setLength(6)), 3.2); await Promise.race([m.goTo(to, Math.atan2(it.home.x - to.x, it.home.z - to.z)), P.wait(5)]); m.auto = null; handOver(P, e); if (P.npc && !P.npcAway && e.back) await P.converse([e.back], { shot: ['red', 'mother'] }); else if (P.talk) P.talk.muse(S.leftForMama(e.key), { face: 'calm' }); } }); }
    else if (area === 'home' && e && e.state === 'carrying' && (m.carry || basketOf(P)) && P.npc && !P.npcAway) out.push({ label: 'Give Mama ' + (e.carryName || NAME[e.carry]), at: P.npcMotion.pos.clone().setY(18), run: () => giveHome(P, e) });
    // (her mother out at the farm: left on the table for her, and the errand's done)
    else if (area === 'home' && e && e.state === 'carrying' && (m.carry || basketOf(P)) && P.npcAway) { const tb = P.world.surfaces.find(s => s.name === 'the table');
      if (tb) out.push({ label: 'Leave ' + (e.carryName || NAME[e.carry]) + ' on the table for Mama', at: new V3((tb.x0 + tb.x1) / 2, tb.y + 2, (tb.z0 + tb.z1) / 2), run: () => leaveHome(P, e, tb) }); }
    return out;
  }
  // The pot, fetched from the forge: Master Ferrier's word, into her basket (heavy), and home with it.
  async function fetchPot(P) {
    const b = basketOf(P); if (!b) { await noBasket(P); return; }
    const sp = P.world.spots.forge; await Promise.race([P.motion.goTo(sp.at, sp.yaw), P.wait(5)]);
    await P.converse(S.potFetched(), { shot: P.figure && P.figure('smith') ? ['red', 'smith'] : false, keepCamera: !(P.figure && P.figure('smith')) });
    putIn(b, POT); b.heavy = true; change(c => { c.potAt = 'carrying'; }); cal.advance(10); w.refresh();
  }
  // Back on the hearth: out of her basket, and the pot where it lives.
  async function potHome(P) {
    const b = basketOf(P), it = P.world.items.find(x => x.kind === 'pot'); if (!b || !it) return;
    await Promise.race([P.motion.goTo(P.collide(it.obj.position.clone().setY(0).add(new V3(0, 0, -9)), 3.2), 0), P.wait(4)]);
    await P.motion.reach('R', it.obj.position.clone().setY(3)); takeOut(b, POT); b.heavy = false; change(c => { c.potAt = null; }); it.away = false; it.obj.visible = true; await P.motion.release('R');
    if (P.talk) P.talk.muse('Back where it lives. Handle like new.', { face: 'smile' }); w.refresh();
  }
  // The garden: its work done (js/garden.js plays it), it's tended for the day.
  const gardenDone = () => { change(c => { c.garden = true; }); w.refresh(); };
  const gardenTended = () => st().garden;
  // The errand's work, where it's asked for: the scene (off the clock), then the time it took.
  async function doErrand(P, e) {
    if (e.needs === 'basket' && !basketOf(P) && e.state !== 'working' && e.state !== 'missed') { await noBasket(P); return; }      // (to collect, but no basket: she remembers where it is)
    const sp = P.world.spots[e.place], m = P.motion;
    await m.goTo(sp.at, sp.yaw);
    // (a shift of work, played inside: js/work.js; the errand's done when the work is)
    if (e.shift && e.state === 'broken') { await P.converse(S.shiftMissed(e), { shot: false, keepCamera: true }); return; }      // (too late: they've managed without her)
    if (e.from && cal.minute < H(e.from)) { await P.converse(e.early, { shot: false, keepCamera: true }); return; }      // (too early: nobody up to answer)
    if (e.state === 'missed') { change(c => { c.errand.knocked = true; }); await P.converse(e.gone, { shot: false, keepCamera: true }); return; }      // (too late: he's gone out)
    if (e.shift && root.Work) { if (!root.Work.current(w)) root.Work.begin(w, e.shift, { short: e.short, mode: e.short ? 'short' : 'errand' }); change(c => { c.errand.state = 'working'; c.errand.late = e.state === 'broken'; }); await w.go(root.Work.SHIFTS[e.shift].area, 'door'); return; }      // (short: Mistress Abney's afternoon, offered on the day)
    if (e.leave === 'pot') change(c => { c.potAt = 'forge'; c.potSince = cal.day; });      // (at the forge now, till she fetches it home: from tomorrow)
    if (e.leave && !holding(P, e.leave) && STOW[e.leave] && basketIn(P)) { takeOut(basketIn(P), STOW[e.leave]); change(c => { c.away = Object.assign({}, c.away, { [e.leave]: cal.day }); }); }      // (out of her basket, and left with the smith)
    else if (e.leave && holding(P, e.leave)) { const it = m.drop(); if (it) { it.obj.visible = false; it.panel = null; it.away = !!it.home; change(c => { c.away = Object.assign({}, c.away, { [e.leave]: cal.day }); }); } }      // (left with the smith)
    if (e.pie && P.villagers && P.villagers.summon && basketIn(P)) { await pieAtDoor(P, e); fulfilled(P, e); return; }      // (played: the knock, Master William at his door)
    if (e.pie && basketIn(P)) takeOut(basketIn(P), PIE);      // (the pie out of it, into Master William's hands)
    if (e.pails) await pails(P, e);      // (the well: three pails drawn, and into the butt)
    // (the one it's for, not out of doors: they come out to her, with it: Mistress Abney from the inn with Mama's jug)
    { const OUTOF = { abney: 'innDoor' }, door = OUTOF[e.who];
      if (door && e.met && P.villagers && P.villagers.summon && P.world.spots[door] && !(P.figure && P.figure(e.who))) { await comesOut(P, e, e.who, door); fulfilled(P, e); return; } }
    // (the one it's for, if they're there: facing her, and their own word for it)
    const f = e.who && P.figure ? P.figure(e.who) : null;
    if (f && e.met) { if (!f.sat) f.motion.face(Math.atan2(m.pos.x - f.motion.pos.x, m.pos.z - f.motion.pos.z)); m.face(Math.atan2(f.motion.pos.x - m.pos.x, f.motion.pos.z - m.pos.z)); }
    await P.converse(f && e.met ? e.met : e.there, { shot: false, keepCamera: true });
    fulfilled(P, e);
  }
  // Someone the errand's for, indoors: seen from within, out at their door to her, what's hers handed over with their word, and in again.
  async function comesOut(P, e, who, doorSpot) {
    const flat = v => new V3(v.x, 0, v.z), yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
    const V = P.villagers, m = P.motion, d = P.world.spots[doorSpot], door = d.look.clone().setY(0), out = flat(d.at).sub(door).normalize();
    await P.wait(0.8);
    const f = V.summon(who, doorSpot), from = door.clone().addScaledVector(out, 3);
    f.motion.warp(from, yawTo(from, m.pos)); f.rig.root.position.copy(from); f.rig.root.rotation.y = f.motion.yaw;
    { const A = root.GameAudio; if (A && A.thud) A.thud(0.3); }      // (the door)
    const to = P.collide(flat(m.pos).add(flat(f.motion.pos).sub(flat(m.pos)).setLength(9)), 3.2);
    await Promise.race([V.walkTo(who, to, yawTo(to, m.pos)), P.wait(5)]); f.motion.face(yawTo(f.motion.pos, m.pos)); m.face(yawTo(m.pos, f.motion.pos));
    const mid = () => f.motion.pos.clone().add(m.pos).multiplyScalar(0.5).setY(10.5);
    m.reach('L', mid()); await Promise.race([f.motion.reach('R', mid()), P.wait(1.6)]); await P.wait(0.3); m.release('L'); await Promise.race([f.motion.release('R'), P.wait(1)]);      // (handed over)
    await P.converse(e.met, { shot: ['red', who] });
    await Promise.race([V.walkTo(who, door.clone().addScaledVector(out, 1), null), P.wait(5)]);
    V.letGo(who);      // (in again)
  }
  // The Dunns': a knock, and Master William to the door as he is in the house, woken; the pie out of her basket into his hands, and a word;
  // then in again, and her own thought, going.
  async function pieAtDoor(P, e) {
    const flat = v => new V3(v.x, 0, v.z), yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
    const V = P.villagers, m = P.motion, d = P.world.spots.dunnsDoor, door = d.look.clone().setY(0), out = flat(d.at).sub(door).normalize();
    await P.knock(d.look.clone().setY(16), 3);
    const back = P.collide(door.clone().addScaledVector(out, 15), 3.2); await m.goTo(back, yawTo(back, door));      // (a step back from the door, for it to open)
    await P.wait(1.4);
    const f = V.summon('willie', 'dunnsDoor', { indoors: true }), at = door.clone().addScaledVector(out, 4);
    f.motion.warp(at, yawTo(at, m.pos)); f.rig.root.position.copy(at); f.rig.root.rotation.y = f.motion.yaw;
    { const A = root.GameAudio; if (A && A.thud) A.thud(0.3); }      // (the latch)
    const b = basketIn(P), mid = () => f.motion.pos.clone().add(m.pos).multiplyScalar(0.5).setY(10.5);
    const lines = e.met.map(l => l.give ? { run: async () => {      // (the pie handed over: out from under its cloth, and into his hands)
      m.reach('L', mid()); await f.motion.reach('R', mid()); if (b) takeOut(b, PIE); m.release('L'); await f.motion.release('R'); } } : l);
    await P.converse(lines, { shot: ['red', 'willie'] });
    { const to = door.clone().addScaledVector(out, 1); f.motion.face(yawTo(f.motion.pos, to)); await Promise.race([f.motion.goTo(to, null), P.wait(2.5)]); }      // (a step back over his own threshold: straight in, no turning about)
    { const A = root.GameAudio; if (A && A.thud) A.thud(0.3); }
    if (V.inNow) V.inNow('willie'); else V.letGo('willie');      // (in again: no station of his till the bell, so in at his door, and gone)
    await P.converse(e.after, { shot: false, keepCamera: true });
  }
  // The well: the pail let down and drawn up, three times, and tipped into the butt at her feet; then it's full. Agnes Thatcher's at the well
  // too, and talks the while.
  async function pails(P, e) {
    const m = P.motion, b = holding(P, 'butt'), sp = P.world.spots[e.place];
    // (square to the well, whatever way she came at it: in her place before it, facing it)
    if (sp && sp.at) { if (Math.hypot(m.pos.x - sp.at.x, m.pos.z - sp.at.z) > 2) { m.auto = null; m.warp(sp.at.clone().setY(0), m.yaw); P.rig.root.position.copy(m.pos); }
      const lk = sp.look || sp.at; await m.face(Math.atan2(lk.x - m.pos.x, lk.z - m.pos.z)); }
    const f = new V3(Math.sin(m.yaw), 0, Math.cos(m.yaw));
    if (!b) return; m.drop(); b.obj.position.copy(m.pos.clone().setY(0).addScaledVector(f, 0.5).addScaledVector(new V3(f.z, 0, -f.x), 6)); b.obj.rotation.set(0, m.yaw, 0);      // (set down at her side, clear of the well's wall)
    const well = (sp && sp.at ? sp.at.clone() : m.pos.clone()).addScaledVector(f, 6).setY(10), butt = b.obj.position.clone().setY(6);
    const n = (st().fills || 0) + 1; change(c => { c.fills = n; });
    const V = P.villagers, agnes = V && V.summon && !(root.Agnes && root.Agnes.away(w)) ? V.summon('agnes', 'wellSide') : null;      // (not after the fair, till it's settled: she keeps away from the well)
    if (agnes) { const at = P.collide(m.pos.clone().setY(0).addScaledVector(new V3(f.z, 0, -f.x), -12).addScaledVector(f, 3), 3.2); await Promise.race([V.walkTo('agnes', at, Math.atan2(m.pos.x - at.x, m.pos.z - at.z)), P.wait(6)]); agnes.motion.face(Math.atan2(m.pos.x - agnes.motion.pos.x, m.pos.z - agnes.motion.pos.z)); }
    let talking = !!agnes;      // (with Agnes there: her three pails drawn as they talk, and then, if they're still talking, she turns to her)
    const draw = async () => { for (let k = 0; k < 3; k++) {
      m.reach('L', well.clone().add(new V3(f.z, 0, -f.x).multiplyScalar(-1.5))); await m.reach('R', well.clone().add(new V3(f.z, 0, -f.x).multiplyScalar(1.5))); await P.wait(agnes ? 1.6 : 0.7);
      m.reach('L', butt.clone().add(new V3(f.z, 0, -f.x).multiplyScalar(-1.5))); await m.reach('R', butt.clone().add(new V3(f.z, 0, -f.x).multiplyScalar(1.5))); await P.wait(agnes ? 1 : 0.4);
      m.release('L'); await m.release('R');
      if (P.talk && !agnes) P.talk.muse(['One.', 'Two. My arms…', 'Three, and full.'][k], { face: k === 2 ? 'smile' : 'calm' });
    }
      if (agnes && talking) await m.face(Math.atan2(agnes.motion.pos.x - m.pos.x, agnes.motion.pos.z - m.pos.z)); };
    if (agnes) { await Promise.all([draw(), P.converse(S.agnesWell(n - 1), { shot: ['red', 'agnes'], still: ['red'] }).then(r => { talking = false; return r; })]); V.letGo('agnes'); if (!!(P.talk && P.talk.fresh)) rep.trusts('agnes', 0.5); }      // (she talks; Red draws)
    else await draw();
    fill(b, true); const p = b.obj.position.clone().add(b.grip); m.lookAt(p);
    m.reach('L', p.clone().add(new V3(f.z, 0, -f.x).multiplyScalar(-2.4))); await m.reach('R', p.clone().add(new V3(f.z, 0, -f.x).multiplyScalar(2.4)));
    m.hold(b, 'front'); b.keep = true; m.release('L'); await m.release('R'); m.lookAt(null);
  }
  // (the errand's done, its work or its word given: what it was for, and whatever she's to carry home)
  function fulfilled(P, e) {
    const late = e.state === 'broken' || cal.minute > e.by;      // (in its unspoken grace: half the trust)
    if (e.trust) rep.trusts(e.trust, late ? 0.5 : 1);
    if (e.quest && w.q.stateOf && w.q.stateOf(e.quest) === 'offered') w.complete(e.quest);      // (a step of a line, done by the work: the first morning at the bakery)
    if (e.carry) { const b = holding(P, e.carry); if (b && b.kind === 'basket') putIn(b, e.carryName || NAME[e.carry]); else if (b) { fill(b, true); b.keep = true; } else hand(P, e.carry); change(c => { c.errand.state = 'carrying'; c.errand.late = late; }); }      // (into the basket she brought; the butt, full)
    else change(c => { c.errand.state = 'done'; c.errand.late = late; });
    cal.advance(e.mins); w.refresh();
  }
  // (a can filled at the garden's butt; and the butt filled again from the well, the count begun again)
  const canFilled = () => change(c => { c.cans = (c.cans || 0) + 1; });
  // (handed over somewhere else than its place: the eggs, at the Fowlers' gate, the first time; → whether it was this errand, and still owed)
  function fulfil(P, key) { const e = errand(); if (!e || e.key !== key || e.state !== 'accepted') return false; fulfilled(P, e); return true; }
  const owes = key => { const e = errand(); return !!(e && e.key === key && e.state === 'accepted'); };
  // Asked on the day, by Mistress Pennock (before noon, at her counter: any day Red hasn't been asked for the bakery's afternoon) or Mistress Abney (before one, if
  // Red's nothing else promised). Mistress Pennock's is a head start on the clearing down, there and then, while she sells (js/work.js); by
  // Mistress Abney, the inn's afternoon is without the carrier's men: they're only expected on a day it's asked for at breakfast.
  const OFFER = { pennock: { id: 'bakery', before: H('12:00'), sold: H('12:10') },      /* (the morning's shift picked up: Mistress Pennock back by ten past twelve, time to be home for dinner; from half eleven, Red knows she'd miss it, and may still choose to) */ abney: { id: 'inn', before: H('13:00'), by: H('14:00') } };      // (by her, the inn's afternoon is at two)
  function canOffer(who) {
    const o = OFFER[who], c = st(), e = c.errand; if (!o || !on() || cal.minute >= o.before || (c.offered || {})[who] === cal.day || cal.lay || (root.Fair && root.Fair.isFair(w))) return false;      // (fair day: no shifts)      // (Lay day: no work offered)
    if (who === 'pennock') return !(e && e.id === 'bakery') && !(root.Work && root.Work.current(w));      // (any day she's not been asked for the afternoon's: and not twice)
    return !e || e.state === 'done' || e.state === 'little';
  }
  async function offer(P, who) {
    const o = OFFER[who]; let yes = false; change(c => { c.offered = Object.assign({}, c.offered, { [who]: cal.day }); });
    await P.converse(S.shiftOffer(who, { late: who === 'pennock' && cal.minute >= H('11:30'), fairWeek: !!(root.Fair && ['last', 'week'].includes(root.Fair.phase(w))), yes: () => { yes = true; } }), { shot: ['red', who] });
    if (yes && who === 'pennock' && root.Work) { root.Work.begin(w, 'bakery', { mode: 'picked', until: Math.max(OFFER.pennock.sold, cal.minute + 40) }); w.refresh(); await w.go('bakery', 'door'); return true; }      // (in, and at it: till she's sold out)
    if (yes) change(c => { c.errand = { id: o.id, state: 'accepted', by: o.by || H(E[o.id].by), short: who === 'abney' }; c.last = o.id; });
    w.refresh(); return yes;
  }
  // A shift's work done (js/work.js): the errand with it, and what it was for. (o.short: the list not finished: done with, but nothing for it)
  function shiftDone(id, o) {
    const e = errand(); if (!e || e.key !== id) return;
    if (!(o && o.short)) { if (e.trust) rep.trusts(e.trust, 1); if (e.quest && w.q.stateOf && w.q.stateOf(e.quest) === 'offered') w.complete(e.quest); }
    change(c => { c.errand.state = 'done'; c.errand.short = !!(o && o.short); if (!(o && o.short)) { c.worked = c.worked || {}; c.worked[id] = (c.worked[id] || 0) + 1; } }); w.refresh();      // (worked: shifts seen through, each kind, toward the fair's gates: js/fair.js)
  }
  // Home with it: handed to her mother, and her word for it.
  async function leaveHome(P, e, tb) {
    const m = P.motion, mid = new V3((tb.x0 + tb.x1) / 2, 0, (tb.z0 + tb.z1) / 2), at = P.collide(mid.clone().add(m.pos.clone().setY(0).sub(mid).setLength(9)), 3.2);
    await m.goTo(at, Math.atan2(mid.x - at.x, mid.z - at.z)); await m.reach('R', mid.clone().setY(tb.y + 2)); await P.wait(0.3); await m.release('R');
    handOver(P, e); if (P.talk) P.talk.muse(S.leftForMama(e.key), { face: 'calm' });
  }
  // (at dinner, at the table: what she's brought, handed over in the talk)
  function handIn(P) { const e = errand(); if (!(e && e.state === 'carrying' && (P.motion.carry || basketOf(P)))) return null;
    return [{ who: 'red', face: 'smile', listen: { mother: 'smile' }, text: 'I’ve brought ' + (e.carryName || NAME[e.carry]) + ', Mama. Here.' }, { run: () => handOver(P, e) }, e.back]; }
  async function giveHome(P, e) { await P.approach(9); await P.converse(marenTalk(P), { shot: ['red', 'mother'] }); }
  // (what she's brought, out of her hands and her mother's: and the errand's done)
  function handOver(P, e) {
    if (e.key === 'potback') { change(c => { c.potAt = null; }); const pot = P.world.items && P.world.items.find(x => x.kind === 'pot'); if (pot) { pot.away = false; pot.obj.visible = true; } }      // (Mama's pot: on the hearth again)
    const it = P.motion.carry, b = it && it.kind === e.carry && it.kind !== 'basket' ? null : basketIn(P);      // (the butt in her hands: that, not her basket set by at the table)
    if (b) takeOut(b, e.carryName || NAME[e.carry]);      // (the eggs out of it, and her basket hers again)
    else if (it && it.home) { const out = !P.npc || P.npcAway; P.motion.drop(); fill(it, out); it.keep = false; it.obj.position.copy(it.home); it.obj.rotation.set(0, 0, 0); if (out) change(c => { c.buttWaiting = true; }); }      // (the butt: back by the hearth; emptied into the big one by her mother, there and then, or when she's home)
    else { const x = P.motion.drop(); if (x) x.obj.visible = false; }
    change(c => { c.errand.state = 'done'; c.errand.told = true; if (e.key === 'well') c.cans = 0; }); if (e.key === 'bread' && root.Loaf) root.Loaf.fresh(w); cal.advance(5); w.refresh();      // (Master Pennock's loaves: a whole one on the board)
  }
  // Talking to her mother in the day: what she's brought, given first (and the errand done); or how the errand went, if it was one with
  // nothing to bring, Red's to say; or a reminder, if it's still to do; or a word about nothing much. Then the garden, if it's not done, or
  // supper at six.
  function marenTalk(P) {
    const e = errand(), c = st(), out = [];
    if (e && e.state === 'carrying' && (P.motion.carry || basketOf(P))) out.push({ run: () => handOver(P, e) }, e.back);
    else if (e && e.state === 'missed' && !e.told) { const b = basketIn(P); if (b) takeOut(b, PIE); out.push(...S.marenMissed(e, { told: () => change(cc => { cc.errand.told = true; }) })); }      // (the pie still in the basket)
    else if (e && (e.state === 'accepted' || e.state === 'broken') && !e.told) out.push(...S.marenReminds(e, clock(e.by), e.state === 'broken', () => change(cc => { cc.errand.told = true; })));      // (broken: said once, and done with)
    else if (e && e.state === 'done' && !e.told) out.push(...S.marenAsks(e, { told: () => change(cc => { cc.errand.told = true; }) }));
    else out.push(...S.marenChat(cal.day, cal.part, { errand: e, asked: !!c.errand }));
    const garden = !c.garden && cal.minute < H('19:00') && !(root.Garden && root.Garden.offToday(w));
    if (garden) out.push(...(gardenDry() ? S.marenGardenDry() : S.marenGarden()));      // (only the flowers left, the butt dry: the water's what wants fetching)
    else if (cal.minute < H('18:00')) out.push(...S.marenSupper());
    return out;
  }
  // What she's carrying, as she comes into a place: in her hands still.
  function dress(P, held) {
    if (P && root.Garden) root.Garden.boots(P, w);      // (petals still on her boots, from her mother's flowers)
    if (P && held && !P.motion.carry) regive(P, held);      // (whatever she had in her hands, still in them)
    if (P) { const b = st().bag; P.bag = b && b.at === w.area && SETBY.includes(w.area) ? b : null; }      // (her basket, set by in here)
    away(P);
    if (P && w.area === 'home' && root.Loaf && root.Loaf.show) root.Loaf.show(P, w);      // (the loaf on the board, as much as is left of it)
    if (P && w.area === 'home' && st().buttWaiting) { const b = P.world.items && P.world.items.find(x => x.kind === 'butt'); if (b && b !== P.motion.carry) fill(b, true); }      // (still full by the hearth, her mother not yet in to see to it)
    if (P && w.area !== 'home') for (const l of st().left || []) if (l.area === w.area) {      // (what she put down here, where she put it)
      const it = prop(l.kind, { empty: !l.full, contents: l.contents }); it.keep = false; it.leftId = l.id; it.obj.position.set(l.x, 0, l.z); P.stage.scene.add(it.obj); P.world.items.push(it); }
    const e = errand(); if (!e || !P) return;
    const kind = e.state === 'carrying' ? e.carry : e.state === 'accepted' ? e.give : null;
    if (kind && !P.motion.carry && w.area !== 'home' && !(st().left || []).some(l => l.kind === kind)) hand(P, kind);      // (out, with nothing in her hands that should be: given her)
  }
  // Each moment: the time gone by an errand not begun (a broken promise, and she knows it); the garden still untended at dusk.
  // (what's in her hands, kept in the save as it changes, so a game picked up again has it in them still)
  let handWas = '';
  function keepHand(P) { const h = carried(P), k = JSON.stringify(h) + cal.day; if (k === handWas) return; handWas = k; change(c => { c.hand = h ? Object.assign({ day: cal.day }, h) : null; }); }
  function savedHand() { const c = st(), h = c.hand;
    if (!h || h.day !== cal.day) { const anywhere = c.bag || (c.left || []).some(l => l.kind === 'basket'); return on() && !anywhere ? { kind: 'basket', contents: [], full: false } : null; }      // (her basket, not set by nor put down anywhere: in her hand, then, as she'd have had it)
    const o = Object.assign({}, h); delete o.day; return o; }
  function tick(P) {
    if (!on()) return;
    if (P) keepHand(P);
    if (P && w.area === 'home' && !(typeof document !== 'undefined' && document.body.classList.contains('correcting'))) takeUp(P);
    if (P && w.area === 'home' && st().buttWaiting && P.npc && !P.npcAway) { const b = P.world.items && P.world.items.find(x => x.kind === 'butt'); if (b && b !== P.motion.carry) { fill(b, false); change(x => { x.buttWaiting = false; }); } }      // (her mother in: the little butt into the big one)      // (her basket: in her hand at home, but at table and for a correction)
    const e = errand(), c = st();
    { const c0 = st(); if (c0.pieIn === cal.day && w.area !== 'home' && P.talk) { change(x => { x.pieIn = -1; }); P.talk.muse('Mama’s pie in my basket, under a cloth. Still warm.', { face: 'smile' }); } }      // (put in as she went out of the door)
    if (e && e.state === 'accepted' && cal.minute > e.by + (e.shift ? SHIFT_SLACK : e.fails ? 0 : GRACE)) {      // (a shift has a quarter of an hour's grace; an errand, its half hour, unspoken; the Dunns' pie, none: he's gone out)
      change(cc => { cc.errand.state = e.fails ? 'missed' : 'broken'; }); slid('a promise let slide: ' + e.title.toLowerCase()); if (root.Maren && root.Maren.warned(w, 'errand')) rep.add('wilful', 0.5, 'after Mama’s word at dinner');      // (fails: past its time, it can't be done at all)
      if (P && P.talk) for (const [face, text] of S.broken(e)) P.talk.muse(text, { face });
      w.refresh();
    }
    if (!c.garden && c.missed !== cal.day && cal.minute >= H('19:00') && gardenDry()) {      // (left only for want of the water: the well's to answer for, not the garden)
      change(cc => { cc.missed = cal.day; }); if (P && P.talk) P.talk.muse('The flowers. Dry, because the butt is. Because of me, and the well.', { face: 'wince' });
    }
    if (!c.garden && c.missed !== cal.day && cal.minute >= H('19:00')) {
      change(cc => { cc.missed = cal.day; }); rep.add('naughty', 0.5, 'Mama’s garden left untended');
      if (root.Maren && root.Maren.warned(w, 'garden')) rep.add('wilful', 0.5, 'the garden left, after Mama’s word at dinner');      // (she was told)
      if (P && P.talk) P.talk.muse('The garden. I never went near it today.', { face: 'wince' });
    }
  }
  // What's hers to do now, for the objective: the errand (begun by when), what to take home, the garden.
  // What's hers to do now: everything at once (objectives: the evening's matters, the errand, the garden), and the first of them (objective).
  function objectives() {
    if (!on()) return [];
    { const fm = root.FairDay && root.FairDay.morningObjective(w); if (fm) return [fm]; }      // (fair morning, in the cottage: only that)
    const out = [], e = errand(), c = st();
    if (root.FairDay) out.push(...root.FairDay.objectives(w));      // (fair day: the day's errands)
    for (const M of [root.Fair, root.Evening, root.Pie, root.AbneyPromise, root.Peter]) { const t = M && M.objective(w); if (t) out.push(t); }
    { const V = w.P && w.P.villagers, t = V && V.dareObjective && V.dareObjective(); if (t) out.unshift(t); }      // (Tom's dare, taken: js/villagers.js)      // (walked home by the Watchman; sent home by Mistress Pennock; Bess tonight; Peter at the beech; Grandmother's herbs)
    if (root.Maren && root.Maren.bakeryDay(w)) { if (cal.minute >= (root.Maren.allDay(w) ? H('11:30') : root.Maren.DINNER) && cal.minute < root.Maren.HOME && root.Maren.stateOf(w).dinner !== cal.day) out.push('Bread and cheese on the table at home, when you want it.'); }      // (her mother out all day)
    else if (root.Maren && !(root.Fair && root.Fair.isFair(w)) && cal.minute < root.Maren.BACK && root.Maren.stateOf(w).dinner !== cal.day) out.push('Home for dinner with Mama, at half past twelve.');      // (from the morning, on the days there's dinner at home)      // (she's back from the farm for it)
    const k = root.Work && root.Work.current(w), left = k && (e || k.mode === 'picked') ? root.Work.leftOf(k).filter(t => t.kind !== 'service') : null;
    const orders = k && root.InnShift ? (((save.state.work || {}).svc || {}).orders || []).filter(x => x && x.state === 'waiting') : [];      // (the carrier's men's, as they call them)
    if ((left && left.length) || orders.length) {      // (at work: every task still to do, each its own line; a timed one, when she's back)
      out.push((e ? e.title : 'Mistress Pennock’s list') + (k.until && !k.back ? ' (she’s back at ' + clock(k.until) + ')' : '') + ':');
      for (const x of orders) { const D = root.InnShift.MEN.find(d => d.key === x.who); out.push('· ' + (x.want === 'ale' ? 'Ale' : 'Stew') + ' for ' + (D ? D.name : 'him')); }
      for (const t of left || []) out.push('· ' + (t.label || t.what)); }
    else if (e && e.state === 'accepted') out.push(e.title + (e.shift ? ': at ' + clock(e.by) + ', give or take a quarter of an hour' : e.from ? ': after ' + clock(H(e.from)) + ', before ' + clock(e.by) : ': begin by ' + clock(e.by)) + (e.needs && w.P && !has(w.P, e) && (w.area === 'home' || e.needs === 'basket') ? ' (' + (w.P.motion.carry && !holding(w.P, e.needs) ? 'put ' + w.P.motion.carry.name + ' down; ' : '') + (e.needs === 'basket' && basketLeft() ? 'your basket’s where you left it' : WHERE[e.needs]) + ')' : '') + '.');
    else if (e && e.state === 'carrying') out.push('Take ' + (e.carryName || NAME[e.carry]) + ' home to Mama.');
    if (!c.garden && cal.minute < H('19:00')) out.push(root.Garden && w.area === 'village' && w.P && root.Garden.inside(w.P.motion.pos) ? 'Mama’s garden: ' + root.Garden.progressText(w) + '.' : 'Tend Mama’s garden.');      // (what's left in it, once she's through the gate)
    { const t = root.Loaf && root.Loaf.objective(w); if (t) out.push(t); }      // (a fresh loaf, from Mistress Pennock's counter)
    { const t = root.Herbs && root.Herbs.objective(w); if (t) out.push(t); }      // (Grandmother's herbs: after what's asked at home)
    if (c.potAt === 'forge' && cal.day > (c.potSince || 0) && !(e && e.id === 'potback')) out.push('Mama’s pot, mended, at the forge: fetch it home in your basket.');
    else if (c.potAt === 'carrying' && !(e && e.id === 'potback')) out.push('Put Mama’s pot back on the hearth.');
    { const t = root.Flock && root.Flock.objective(w); if (t) out.unshift(t); }      // (Bo's strays: while they're loose, first)
    return out;
  }
  const objective = () => objectives()[0] || null;

  function journalLine() {
    if (!on()) return null;
    const e = errand(), c = st(), parts = [];
    parts.push(c.garden ? 'The garden: tended.' : 'The garden: not yet.');
    if (e) parts.push(e.title + ({ accepted: ': begin by ' + clock(e.by), working: ': under way', carrying: ': to take home', done: e.late ? ': done, late' : ': done', broken: ': not begun in time', missed: ': too late to do', little: ': not today (honestly)', wont: ': refused' })[e.state]);
    else parts.push('Nothing asked today.');
    return { name: 'Today', state: 'offered', step: { title: parts[1], hint: parts[0] } };
  }
  // (what's hers to pick up: the little butt only on a water day, the errand hers and not yet done; nothing else held back)
  function canTake(P, it) {
    if (!it || it.kind !== 'butt') return true;
    if (it.home && it.obj.position.distanceTo(it.home) > 3) return true;      // (left about somewhere: hers to bring back)
    const c = st(), e = c.errand; return !!(e && e.id === 'well' && c.day === cal.day && ['accepted', 'broken', 'carrying'].includes(e.state));
  }
  // (an errand that's hers to see to with someone: till it's done, it's what there is to say to them; no passing the time of day first)
  function errandWith(key) {
    if (!on()) return false; const e = errand(), c = st();
    if (e && e.who === key && !e.shift && ['accepted', 'working'].includes(e.state)) return true;
    if (key === 'smith' && c.potAt === 'forge' && cal.day > (c.potSince || 0) && !cal.lay && cal.minute < H('18:00')) return true;      // (the pot, mended: asked for at the forge)
    return false;
  }
  const since = () => st().since || 0, worked = id => { const n = (st().worked || {})[id]; if (n != null) return n; const q = id === 'inn' ? 'abney.work' : id === 'bakery' ? 'pennock.helps' : null; return q && w.q.done && w.q.done(q) ? 1 : 0; };      // (a save from before the count was kept: its first shift, if that's done)
  return { since, worked, errandWith, canTake, weekReckon, weekly, weekWarn, WEEK, savedHand, takeUp, caught, owing, buttDry, gardenDry, pack, stowable, stow, has, handIn, through, setBy, maintenance, slid, leftAt, pickedUp, basketWhere, noBasket, canFilled, canOffer, offer, marenTalk, carried, forgot, remind, fill, on, breakfast, answer, wont, due, settled, shiftDone, fulfil, owes, objectives, gardenDone, gardenTended, actions, tick, dress, objective, journalLine, pick, prop, ERRANDS: E };
}

root.Chores = { create, prop, putIn, takeOut, basketOf, MAKE, PIE, POT, LOAF, INSIDE };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Chores;
})(typeof window !== 'undefined' ? window : globalThis);
