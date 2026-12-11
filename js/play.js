// Little Red’s Lessons — Rose about the cottage (play.html): walk or run her round the room (js/motion.js moves her), the camera on the room;
// open and shut the door and the chest, take things down, carry them and set them down, sit on a stool or the bed, lie down on it.
//
//   const p = Play.create(view, { prompt: el })      p.input.move / p.input.run (set by the page's keys and touch stick); p.use() does the action offered
(function (root) {
'use strict';
const THREE = root.THREE, V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function create(view, opts) {
  opts = opts || {};
  // (opts.set: the set to play in, scene → set (js/cottage.js by default, js/cabin.js, js/wood.js); opts.start: { at: [x, z], yaw }; opts.light: the
  // time of day, 0..1; opts.npc: who else is there, { id, key, name, at, yaw, voice, tint, bg } (her mother at home by default, or none: null);
  // opts.talk: the conversation offered with them (a function giving a script); opts.onExit(exit): she's walked into one of the set's exits)
  const st = Stage.create(view, { fov: 40, set: opts.set }), W = st.cottage.world, B = W.bounds;
  W.obstacles = W.obstacles || []; W.items = W.items || []; W.seats = W.seats || []; W.surfaces = W.surfaces || []; W.pegs = W.pegs || []; W.exits = W.exits || [];
  st.setLight(opts.light || 0);
  let look = (root.Looks && Looks.load ? Looks.load() : {}).red;
  let gown = opts.gown || null;      // (what she's wearing under the cloak, when it's not her everyday: { kind: 'fair', spoil: { earth, soot, wet, tear } }, js/fair.js)
  const dressed = l => gown ? Object.assign({}, l, gown.kind === 'undressed' ? { bodice: false, feet: 'slippers' } : { gown: gown.kind, spoil: gown.spoil || {} }, { outfit: 'No cloak' }) : l;      // (the fair dress: no cloak over it; 'undressed': in her chemise, the bodice off, as the character editor shows it)
  let rig = Toon.make('red', dressed(look)); st.scene.add(rig.root); st.cast(rig);
  const sc = rig.scaleW, R = 3.2 * sc, start = opts.start || { at: [4, 2], yaw: Math.PI };
  rig.root.position.set(start.at[0], 0, start.at[1]); rig.root.rotation.y = start.yaw;
  let dress = { skirt: 'down' };

  // What's in her way: the walls, and the furniture (boxes and round things), as a circle of radius r pushed clear of each. The door, open, is a
  // board on its hinge.
  const doorAt = () => { const h = W.door.pivot.getWorldPosition(new V3()), a = W.door.pivot.getWorldQuaternion(new THREE.Quaternion()); return { h, dir: new V3(1, 0, 0).applyQuaternion(a) }; };
  // (who: 'npc' when it's the other one moving, so she isn't kept out of her own place)
  function collide(p, r, who) {
    const q = p.clone();
    for (let k = 0; k < 2; k++) {
      for (const o of W.obstacles) {
        if ((o.npc && who === 'npc') || (o.fig && o.fig === who) || (o.rose && !who)) continue;      // (each kept out of the others, not out of their own place; who: 'npc', a figure's key, or none (her))
        if (o.r != null) { const d = new V3(q.x - o.x, 0, q.z - o.z), l = d.length(), m = o.r + r; if (l < m) { if (l < 1e-4) d.set(1, 0, 0); else d.divideScalar(l); q.x = o.x + d.x * m; q.z = o.z + d.z * m; } continue; }
        const cx = clamp(q.x, o.x0, o.x1), cz = clamp(q.z, o.z0, o.z1), dx = q.x - cx, dz = q.z - cz, l = Math.hypot(dx, dz);
        if (l >= r) continue;
        if (l > 1e-4) { q.x = cx + dx / l * r; q.z = cz + dz / l * r; }
        else { const ex = [o.x0 - r - q.x, o.x1 + r - q.x], ez = [o.z0 - r - q.z, o.z1 + r - q.z], bx = Math.abs(ex[0]) < Math.abs(ex[1]) ? ex[0] : ex[1], bz = Math.abs(ez[0]) < Math.abs(ez[1]) ? ez[0] : ez[1]; if (Math.abs(bx) < Math.abs(bz)) q.x += bx; else q.z += bz; }
      }
      // The door leaf: a line from the hinge, 13 long.
      if (W.door && W.door.open > 0.15) { const { h, dir } = doorAt(), v = new V3(q.x - h.x, 0, q.z - h.z), t = clamp(v.dot(dir), 0, 13), c = h.clone().setY(0).addScaledVector(dir, t), d = new V3(q.x - c.x, 0, q.z - c.z), l = d.length(); if (l < r + 0.8 && l > 1e-4) { d.multiplyScalar((r + 0.8) / l); q.x = c.x + d.x; q.z = c.z + d.z; } }
      if (W.constrain) q.copy(W.constrain(q, r, who));      // (a set's own limits: the path through the wood; who, as above)
      if (B) { q.x = clamp(q.x, B.x0 + r - 2.4, B.x1 - r + 2.4); q.z = clamp(q.z, B.z0 + r - 2.4, B.z1 - r + 2.4); }
    }
    return q;
  }
  const ground = W.ground ? p => W.ground(p) : null;      // (a set's floor where it isn't level: the cottage's steps down from the door)
  let m = Motion.create(rig, { collide, ground });

  // ── Whoever else is there (her mother at home, by the hearth, unless the page says otherwise): in Rose's way like the furniture, and someone to
  // talk to. (Their own collisions are only the set's.)
  const NPC = opts.npc === undefined ? { id: 'gerda', key: 'mother', name: 'Mother', at: [-12, 20], yaw: Math.PI, voice: 'gerda', tint: '#6a3a4a', bg: '#e6d8e6' } : opts.npc;
  let mom = null, mm = null;
  if (NPC) {
    const looks = root.Looks && Looks.load ? Looks.load() : {};
    mom = Toon.make(NPC.id, looks[NPC.id] || {}); st.scene.add(mom.root); st.cast(mom);
    mom.root.position.set(NPC.at[0], 0, NPC.at[1]); mom.root.rotation.y = NPC.yaw;
    mm = Motion.create(mom, { collide: (p, r) => collide(p, r, 'npc'), ground });      // (kept out of the furniture, and the walls, as Rose is; and out of Rose)
    W.obstacles.push({ get x() { return m.pos.x; }, get z() { return m.pos.z; }, r: 3.4, rose: true });
    W.obstacles.push({ get x() { return mm.pos.x; }, get z() { return mm.pos.z; }, r: 3.6, npc: true });
  }
  // ── Conversations (js/talk.js, js/story.js): Rose on the left, whoever she's with on the right.
  const castOf = () => { const c = { red: { rig, name: 'Red', side: 'left', voice: 'red', tint: '#9a1a26', bg: '#f1d9cf' } }; if (NPC) c[NPC.key] = { rig: mom, name: NPC.name, side: 'right', voice: NPC.voice, tint: NPC.tint, bg: NPC.bg }; return c; };
  // (and anyone else in the place, by their key: js/villagers.js's figures, each with its rig and motion)
  const figs = {}, moverOf = who => who === 'red' ? m : figs[who] ? figs[who].motion : mm;
  const talk = root.Talk ? Talk.create(st, { cast: castOf(), turn: (who, yaw) => moverOf(who).face(yaw), look: (who, at) => moverOf(who).lookAt(at),
    clamp: (pos, look) => { if (st.cottage && st.cottage.keepCamera) st.cottage.keepCamera({ position: pos }, look); } }) : null;      // (a conversation's shot, outdoors: never through a cottage wall)
  // Others in the place (the village's people): added with their rig and motion, in the cast for conversations, in her way and she in theirs.
  function addFigure(key, f) {
    figs[key] = f; st.scene.add(f.rig.root); st.cast(f.rig); if (talk) talk.cast[key] = Object.assign({ rig: f.rig, side: 'right' }, f.cast);
    if (!W.obstacles.some(o => o.rose)) W.obstacles.push({ get x() { return m.pos.x; }, get z() { return m.pos.z; }, r: 3.4, rose: true });
    f.ob = { get x() { return f.motion.pos.x; }, get z() { return f.motion.pos.z; }, r: 3.6, fig: key }; W.obstacles.push(f.ob);
  }
  function removeFigure(key) { const f = figs[key]; if (!f) return; st.scene.remove(f.rig.root); if (talk) delete talk.cast[key]; const i = W.obstacles.indexOf(f.ob); if (i >= 0) W.obstacles.splice(i, 1); delete figs[key]; }

  // ── The camera, between scenes. It's anchored on her, she in the middle of the view, and goes with her (indoors, any wall between it and her
  // isn't drawn while it's there). Either way, a drag moves it any way about the anchor, round
  // it and up over it or down toward the floor (never under it), and the camera button or the wheel steps between near, medium (where it starts)
  // and far; on a touch screen a pinch goes anywhere between near and far. Where it's been turned to, it stays: it doesn't swing round after her. (A scene can take it for a shot of its own: camHeld; or a page can leave it free: opts.camFree.)
  const chest = () => m.pos.clone().setY(rig.root.position.y + (m.lieW > 0.5 ? 2 : 20 * sc));
  const indoors = !opts.followCam;
  const anchor = () => chest();      // (on her, indoors and out: indoors, a wall between the camera and her isn't drawn while it's there)
  const camT = anchor();
  st.controls.minDistance = 14; st.controls.maxDistance = 200; st.controls.enablePan = false; st.controls.enableZoom = false;
  const LEVEL = Math.PI / 2 - 0.04, UNDER = 2.3; st.controls.maxPolarAngle = LEVEL;      // (in play, a drag down stops at the horizontal; in a correction it goes on past level, the camera sliding along the floor toward the anchor: see inRoom, ground)
  // (indoors: the camera kept inside the room, so there's never the blank outside of it in view: within the walls, above the floor and under
  // the roof's slope. Pulled in along its line to the anchor as far as it must be: so on the floor, dragged further down, it slides along it
  // toward the anchor.)
  const RB = null;      // (no longer kept inside the room: it goes where it must to keep her in view, and the walls it's beyond aren't drawn)
  const inside = p => { const m = 1.6, R = RB, half = (R.Z1 - R.Z0) / 2, roof = R.EAVE + (R.RIDGE - R.EAVE) * Math.max(0, 1 - Math.abs(p.z - (R.Z0 + R.Z1) / 2) / half);
    return p.x > R.X0 + m && p.x < R.X1 - m && p.z > R.Z0 + m && p.z < R.Z1 - m && p.y > 3 && p.y < roof - 3; };
  const inRoom = () => { if (!RB) return; const T = st.controls.target, off = st.camera.position.clone().sub(T); if (inside(st.camera.position) || !inside(T)) return;
    let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (inside(T.clone().addScaledVector(off, mid))) lo = mid; else hi = mid; }
    st.camera.position.copy(T).addScaledVector(off, lo); };
  // (outdoors: kept above the ground the same way, pulled in along its line toward the anchor, so looking up from low it slides along the grass)
  // (the floor where it is: the set's own, where it isn't level; above it a little, the camera's lowest. With the anchor itself that low, it's
  // lifted straight up instead)
  const floorAt = p => (W.ground ? W.ground(p) || 0 : 0) + 3;
  let camR = 0, pulled = false;      // (how far out it was before the floor pulled it in: and back out to it, as it's lifted off the floor again; only what the floor took)
  const aboveGround = () => { if (RB) return; const T = st.controls.target, c = st.camera.position, lo = Math.max(floorAt(c), floorAt(T));
    if (c.y >= lo + 0.05) { const r = c.distanceTo(T);
      if (pulled && camR > r + 0.05 && T.y > lo) { const off = c.clone().sub(T), n = Math.min(camR, r + 1.5), low = off.y < 0 ? (T.y - lo) / -off.y * r : Infinity; off.setLength(Math.min(n, low)); c.copy(T).add(off); }
      else { pulled = false; camR = r; } return; }
    pulled = true;
    if (T.y <= lo + 0.5) { c.y = lo; return; }
    const off = c.clone().sub(T), k = (T.y - lo) / (T.y - c.y); c.copy(T).addScaledVector(off, k); };      // (the line measured before the camera's moved onto it)
  const correcting = () => typeof document !== 'undefined' && document.body.classList.contains('correcting');      // (a correction: the camera the player's, within the room)
  // (in a correction, slid along the floor toward the anchor it's nearer than its usual least: so it's let be that near, or the controls would
  // push it back out, under the floor)
  st.afterControls = () => { st.controls.maxPolarAngle = correcting() ? UNDER : LEVEL; st.controls.minDistance = correcting() ? 3 : 14; st.controls.enablePan = correcting(); st.controls.screenSpacePanning = true;      // (in a correction, the camera's centre dragged about too, as in the editors: right-drag, or two fingers)
    if (!opts.camFree && (correcting() || (!camHeld && !(talk && talk.playing))) && !st.moving && st.controls.enabled) { inRoom(); aboveGround(); if (st.cottage && st.cottage.keepCamera) st.cottage.keepCamera(st.camera, st.controls.target); } };      // (outdoors, a set can keep it out of its buildings: the village's)      // (after the controls' own easing, last thing before it's drawn)
  // (its three distances from the anchor, across the floor and up: near, medium (the usual), far. Outdoors, from her, scaled to her; indoors,
  // from the middle of the room, medium holding the whole room)
  // (camZ: where it is between them, 0..2, set by the camera button or the wheel to one of the three, by a pinch anywhere between)
  const STEPS = indoors ? [[26, 9], [42, 15], [62, 24]] : [[24, 6], [40, 10], [64, 17]], SCALE = sc; let camZ = 1, camHeld = false;      // (indoors a little higher: over the furniture) (camHeld: a scene has the camera on a shot of its own)
  const stepAt = z => { const i = Math.min(1, Math.floor(z)), u = z - i, a = STEPS[i], b = STEPS[i + 1]; return [(a[0] + (b[0] - a[0]) * u) * SCALE, (a[1] + (b[1] - a[1]) * u) * SCALE]; };
  const camBack = !indoors && opts.camBack ? opts.camBack : stepAt(1);      // (a wider opening view in the open, easing in to medium)
  const az = start.yaw + Math.PI + (opts.camTurn || 0);      // (behind her as she starts, or turned round from there by opts.camTurn)
  st.go(camT.clone().add(new V3(Math.sin(az) * camBack[0], camBack[1], Math.cos(az) * camBack[0])), camT);

  // ── The camera by hand. On a touch screen, only the fingers that came down on the view itself count (not the stick's, nor a button's): one
  // turns the camera round, two pinch it nearer or further, freely between the nearest and the furthest. (OrbitControls counts every finger
  // on the screen, so a thumb on the stick and a finger on the view made a pinch.) With a mouse, the wheel steps between near, medium and far.
  // (each taken off again as the place is left: the view, and now the canvas, outlast it)
  const unlisten = [];
  { const cv = st.renderer.domElement, host = cv.parentNode; let one = null, pinch = null, wheelAt = 0;
    const orbit = (dx, dy) => { const off = st.camera.position.clone().sub(st.controls.target), sp = new THREE.Spherical().setFromVector3(off);
      sp.theta -= dx * 0.007; sp.phi = Math.max(0.2, Math.min(st.controls.maxPolarAngle, sp.phi - dy * 0.005)); off.setFromSpherical(sp); st.camera.position.copy(st.controls.target).add(off); };
    const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const listen = (el, type, fn, o) => { el.addEventListener(type, fn, o); unlisten.push(() => el.removeEventListener(type, fn, o)); };
    const on = (type, fn) => listen(host, type, e => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); if (!st.controls.enabled) return; fn(e.targetTouches); }, { capture: true, passive: false });
    const begin = t => { one = t.length === 1 ? { x: t[0].clientX, y: t[0].clientY } : null;
      pinch = t.length >= 2 ? { d: gap(t), z: camZ, r: st.camera.position.distanceTo(st.controls.target) } : null; };
    on('touchstart', begin); on('touchend', begin); on('touchcancel', begin);
    on('touchmove', t => {
      if (t.length === 1 && one) { orbit(t[0].clientX - one.x, t[0].clientY - one.y); one = { x: t[0].clientX, y: t[0].clientY }; }
      else if (t.length >= 2 && pinch) { const k = pinch.d / Math.max(10, gap(t));      // (fingers apart: nearer)
        if (!opts.camFree && !correcting()) camZ = Math.max(0, Math.min(2, pinch.z + Math.log(k) * 2.4));
        else { const off = st.camera.position.clone().sub(st.controls.target); off.setLength(Math.max(st.controls.minDistance, Math.min(st.controls.maxDistance, pinch.r * k))); st.camera.position.copy(st.controls.target).add(off); } }
    });
    if (!opts.camFree) listen(cv, 'wheel', e => { e.preventDefault(); if (!st.controls.enabled) return;
      if (correcting()) { const off = st.camera.position.clone().sub(st.controls.target); off.setLength(Math.max(12, Math.min(110, off.length() * (e.deltaY > 0 ? 1.12 : 0.89)))); st.camera.position.copy(st.controls.target).add(off); return; }      // (in a correction: nearer or further, freely)
      const now = performance.now(); if (now - wheelAt < 220 || Math.abs(e.deltaY) < 1) return; wheelAt = now; camZ = Math.max(0, Math.min(2, Math.round(camZ) + (e.deltaY > 0 ? 1 : -1))); }, { passive: false });
    else st.controls.enableZoom = true;
  }

  // ── Things to do: whatever's nearest in front of her, of the things she could do from where she is.
  const input = { move: { x: 0, z: 0 }, run: false, act: false };      // (act: the act held down, js/hud.js: sweeping)
  const tired = { level: 0 };
  let encumbered = null;      // (when she last thought why she can't run)
  const loadThought = it => it.kind === 'butt' ? 'Not with the butt full. Run, and half of it’s down my skirt.' : it.kind === 'basket' && (it.contents || []).includes('the pot') ? 'Not with the pot in my basket. It’d have my arm out of its socket.' : 'Not carrying ' + (it.name || 'this') + '. I’ll walk.';      // (how worn she is: 0 fine, 1 low, 2 worn through (js/capacity.js))
  let doing = null, sitting = null, lying = false;
  const wp = o => o.getWorldPosition(new V3());
  const flat = v => v.clone().setY(0);
  const sideOf = y => new V3(Math.cos(y), 0, -Math.sin(y)), angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const fwd = () => new V3(Math.sin(m.yaw), 0, Math.cos(m.yaw));
  const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
  // A place on the floor to stand to reach p, `off` in front of it along n (its way into the room), and the way to face.
  const standFor = (p, n, off) => { const s = flat(p).addScaledVector(n, off); return { at: collide(s, R), yaw: Math.atan2(-n.x, -n.z) }; };
  const surfaceFree = (s, at, rad) => !W.items.some(it => it !== m.carry && !it.peg && Math.abs(it.obj.position.y - s.y) < 0.5 && flat(it.obj.position).distanceTo(flat(at)) < (it.radius + rad + 0.4));
  const TAKE = 16;      // (how near a thing to take up must be: close by it, as at the bakery)
  function options() {
    const out = [], me = flat(m.pos), f = fwd();
    const add = (o, p, reach) => { const d = flat(p).distanceTo(me); if (d > (reach || 24 * sc + 8)) return; const ahead = flat(p).sub(me).normalize().dot(f); o.score = d - ahead * 6; out.push(o); };      // (reach: a wider one, for a task she's sent to: offered as she comes toward it)
    if (lying) return [{ label: 'Get up', run: getUp, score: 0 }];
    if (talk && mm && !npcAway && mom.root.visible && !sitting && opts.talk !== null) add({ label: 'Talk to ' + NPC.name, run: () => talkToMother({ stay: true }) }, mm.pos.clone().setY(18));
    if (sitting) return [{ label: 'Get up', run: getUp, alt: sitting.kind === 'bed' && !m.carry ? lieDown : null, altLabel: 'Lie down', score: 0 }];
    // The door, and the chest.
    // (a set's or a scene's own things to do: { label, at, run })
    for (const a of (W.actions || []).concat(opts.actions ? opts.actions() : [], ...(W.more || []).map(f => f()))) if (!a.when || a.when()) add({ label: a.label, run: a.run, full: a.full, pick: a.pick }, a.at, a.reach);      // (W.more: a set's actions as they stand this moment)
    if (W.door) { const d = W.door, p = wp(d.latch); add({ label: d.knock && !d.target ? 'Knock at ' + d.name : (d.target ? 'Shut ' : 'Open ') + d.name, run: () => useDoor() }, p); }      // (knock: a door that's someone else's, opened to her from inside)
    if (W.chest) { const c = W.chest, p = c.front.clone(); if (!(m.carry && c.target === 0)) add({ label: (c.target ? 'Close ' : 'Open ') + c.name, run: () => useChest() }, p); }
    // (her cloak: it stays on, only off when the story takes it (the shoe, later); if it's hung on its hook, taken down and put on)
    if (W.cloakHooks && !m.carry) { const h = W.cloakHooks;
      if (look.outfit === 'No cloak' && h.redHung) add({ label: 'Put on your cloak', run: () => hangCloak(false) }, h.peg); }
    // (things to take: with her hands full, she'll have to put down what she has first; and she says so)
    for (const it of W.items) if (!it.away && !it.fixed && it !== m.carry && !(opts.canTake && !opts.canTake(it))) {      // (canTake: the story's say on what's hers to pick up today)
      const p = it.obj.position.clone().add(it.grip), into = !!(opts.stowable && opts.stowable(it)); add({ label: into ? 'Put ' + it.name + ' in your basket' : 'Take ' + it.name, run: m.carry && !into ? () => handsFull() : () => take(it), full: !!m.carry && !into, pick: true }, p, TAKE); }      // (pick: taking up and putting down are Q's; E is for doing)      // (into: what goes in her basket, the pot, the loaf; tools want her hands empty)
    if (!m.carry || m.carry.kind === 'basket') { for (const s of W.seats) if (!s.noSit) add({ label: 'Sit on ' + s.name, run: () => sitOn(s) }, s.at); }      // (her basket on her arm as she sits: she has it out of doors always)
    else if (!m.carry.keep) {      // (keep: kept in her hands, nothing offered to put it down: the bluebells, till her mother has them. Anything else: Q puts it down, where she stands)
      const it = m.carry;
      if (it.hangs) for (const pg of W.pegs) if (!pg.item) add({ label: 'Hang ' + it.name + ' up', run: () => putOn({ peg: pg }) }, pg.at);
      if (W.chest && W.chest.open > 0.9) add({ label: 'Put ' + it.name + ' in the chest', run: () => putOn({ inChest: true }) }, W.chest.front);
    }
    return (W.hold ? out.filter(o => !W.hold(o)) : out).sort((a, b) => a.score - b.score);      // (W.hold: a scene's say on what's not to be done while it lasts)
  }
  // (her mother out, at the farm: walked to the door and gone, and back in by it, to her place. door: where inside the door to go to, or come from)
  let npcAway = false, npcMoving = null;
  function npcGo(away, door) {
    if (!mom || away === npcAway) return; npcAway = away;
    // (the cottage's own door, where it has one: opened, she comes in over the threshold and down the steps, and it's shut behind her; or out
    // the same way. Elsewhere, the point given)
    const D = W.door, DW = W.doorway, thud = () => { const A = root.GameAudio; if (A && A.thud) A.thud(0.3); };
    if (door && D && DW && !D.knock) {
      const run2 = async () => {
        if (away) { mm.auto = null; await Promise.race([mm.goTo(collide(DW.foot.clone(), 3.6, 'npc'), null), wait(8)]); D.target = 1; thud(); await wait(0.5);
          await Promise.race([mm.goTo(DW.at.clone(), null), wait(3)]); if (npcAway) { mom.root.visible = false; mm.warp(new V3(0, 0, -900), 0); } await wait(0.3); D.target = 0; thud(); return; }
        D.target = 1; thud(); await wait(0.6);
        const home = new V3(NPC.at[0], 0, NPC.at[1]); mom.root.visible = true; mm.warp(DW.at.clone(), Math.atan2(DW.inward.x, DW.inward.z)); mom.root.position.copy(mm.pos);
        await Promise.race([mm.goTo(DW.foot.clone(), null), wait(1.1)]); if (Math.hypot(mm.pos.x - DW.foot.x, mm.pos.z - DW.foot.z) > 2) { mm.auto = null; mm.warp(DW.foot.clone(), mm.yaw); mom.root.position.copy(mm.pos); }      // (down the steps: held up on them, set at their foot)
        D.target = 0; thud();
        await Promise.race([mm.goTo(home, NPC.yaw), wait(10)]);
      };
      npcMoving = run2().then(() => { npcMoving = null; }); return;
    }
    const run = async () => {
      if (away) { if (door) { mm.auto = null; await Promise.race([mm.goTo(collide(door.clone(), 3.6, 'npc'), null), wait(8)]); } if (npcAway) { mom.root.visible = false; mm.warp(new V3(0, 0, -900), 0); } }
      else { const home = new V3(NPC.at[0], 0, NPC.at[1]); mom.root.visible = true; if (door) { mm.warp(collide(door.clone(), 3.6, 'npc'), Math.PI); mom.root.position.copy(mm.pos); await Promise.race([mm.goTo(home, NPC.yaw), wait(10)]); } else { mm.warp(home, NPC.yaw); mom.root.position.copy(home); } }
    };
    npcMoving = run().then(() => { npcMoving = null; });
  }
  const busy = () => !!doing || !!m.auto || !!(talk && talk.playing);
  // Run one action: nothing else starts until it's done; moving off isn't possible while she's about it (the keys wait).
  function act(fn) { if (doing) return; doing = Promise.resolve().then(fn).catch(e => console.error(e)).finally(() => { doing = null; }); }
  // Pauses in an action run on the scene's own clock (so they keep pace with her however fast the frames come).
  let clock = 0; const timers = [];
  const wait = s => new Promise(r => timers.push({ at: clock + s, r }));

  // The door (in the left wall: into the room is +x; it swings in on its hinge at the far end from the latch, toward the hinge side). Opening it,
  // she takes the latch in the hand on the side it will swing to (from inside, facing it, her left), pulls, and her hand goes with it until
  // it's out of reach, then the door swings on. Shutting it, she uses whichever hand is nearer the latch as she comes to it: facing the doorway,
  // her left; with her back to it, her right, behind her.
  async function useDoor() {
    const d = W.door, latch = wp(d.latch), n = d.inward ? d.inward.clone() : new V3(1, 0, 0), hinge = wp(d.pivot), opening = d.target === 0;      // (n: into the room)
    if (opening && opts.doorGuard) { const held = opts.doorGuard(); if (held) { await held; return; } }      // (a page can keep it shut: her mother calling her back for a basket)
    if (opening && d.knock) { await d.knock(); return; }      // (someone else's door: she knocks, and it's for them to say come in)
    const toHinge = flat(hinge).sub(flat(latch)).normalize();
    // (the hand on the hinge side, as she faces the doorway from inside)
    const hingeHand = sideOf(Math.atan2(-n.x, -n.z)).dot(toHinge) > 0 ? 'L' : 'R', other = hingeHand === 'L' ? 'R' : 'L';
    let side;
    if (opening) {
      const s = { at: collide(flat(latch).addScaledVector(n, 6).addScaledVector(toHinge, -2.5), R), yaw: Math.atan2(-n.x, -n.z) };
      await m.goTo(s.at, yawTo(s.at, latch));
      side = sideOf(m.yaw).dot(toHinge) > 0 ? 'L' : 'R';
    } else {
      // (she goes to stand just past the end of the open leaf, clear of its swing, on the room side, coming at it however she comes, and turns
      // only as far as she must)
      const leaf = flat(latch).sub(flat(hinge)).normalize(), shut = new V3(1, 0, 0).applyQuaternion(d.pivot.parent.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
      let room = new V3(leaf.z, 0, -leaf.x); if (room.dot(shut) < 0) room.negate();      // (room: square off the leaf, on the side it shuts through)
      const at = collide(flat(hinge).addScaledVector(leaf, 14).addScaledVector(room, 2.8), R);
      await m.goTo(at, null);
      const to = flat(latch).sub(flat(m.pos)).normalize(), ahead = fwd().dot(to);
      if (ahead > -0.3) await m.goTo(m.pos, m.yaw + angDiff(m.yaw, yawTo(m.pos, latch)) * 0.75);
      side = fwd().dot(n) < 0 ? hingeHand : other;      // (facing the doorway, the hand on the hinge side is the near one; with her back to it, the other)
    }
    if (m.carry && m.carryStyle === 'hang') side = 'L';      // (her basket on her right arm: the left for the latch)
    const reach = () => m.armReach(side);
    m.lookAt(() => wp(d.latch)); await m.reach(side, () => wp(d.latch).add(new V3(0.6, 0, 0)));
    d.target = opening ? 1 : 0;
    // (her hand stays on the latch as the door moves, until the latch is past where she can follow, or it's there)
    for (let k = 0; k < 40; k++) { await wait(0.04); if (Math.abs(d.open - d.target) < 0.05 || wp(d.latch).distanceTo(m.shoulder(side)) > reach() * 0.98) break; }
    await m.release(side); m.lookAt(null);
    // (opened, and it leads somewhere: she's through it, into the place it opens on, without walking the doorway)
    if (opening) { const ex = W.exits.find(e => e.at && flat(e.at).distanceTo(flat(latch)) < 26); if (ex) exitBy(ex.name); }
  }
  // Out by one of the place's exits, by name (a door opened, a gate gone through): as if she'd walked into it.
  function exitBy(name) { const ex = W.exits.find(e => e.name === name); if (!ex || exited || !opts.onExit) return false; exited = ex; if (opts.onExit(ex) === false) { exited = null; return false; } return true; }      // (onExit → false: not let out, after all)
  async function useChest() {
    const c = W.chest, n = c.normal || new V3(0, 0, 1), side = new V3(-n.z, 0, n.x), s = standFor(c.front, n, 5.5);      // (n: out of its front, however it's turned)
    await m.goTo(s.at, s.yaw);
    m.lookAt(() => wp(c.grip)); await m.reach('R', () => wp(c.grip).add(new V3(0, 0.4, 0).addScaledVector(n, 0.4))); m.reach('L', () => wp(c.grip).add(new V3(0, 0.4, 0).addScaledVector(n, 0.4)).addScaledVector(side, 2.4));
    c.target = c.target ? 0 : 1; await wait(0.7); m.release('L'); await m.release('R'); m.lookAt(null);
  }
  // Her cloak off and onto its hook (off: true), or down from it and on: she goes to the hooks, reaches up to the peg, and it's done.
  async function hangCloak(off) {
    const h = W.cloakHooks, at = collide(flat(h.stand), R);
    await m.goTo(at, yawTo(at, h.peg)); m.lookAt(h.peg.clone()); await m.reach('R', h.peg.clone()); await wait(0.35);
    h.setRed(off); setOutfit(off ? 'No cloak' : 'Hood down', true);      // (built again as she is now: the hand comes down from there)
    await wait(0.2); m.lookAt(null);
  }
  // Where to stand for a thing on a peg or a surface: in front of it, out from the wall or the table's edge.
  function approachFor(p) {
    let n = new V3(0, 0, 1);
    for (const s of W.surfaces) if (p.x >= s.x0 - 3 && p.x <= s.x1 + 3 && p.z >= s.z0 - 3 && p.z <= s.z1 + 3) { n = s.front.clone(); return standFor(s.front.x ? new V3(s.front.x < 0 ? s.x0 : s.x1, 0, p.z) : new V3(p.x, 0, s.front.z > 0 ? s.z1 : s.z0), n, 7); }
    if (B && p.z < B.z0 + 8) return standFor(p, n, 7.5);      // (on the back wall's pegs)
    return standFor(p, flat(m.pos).sub(flat(p)).normalize(), 6);
  }
  // A knock at a door (at: a point on it): the arm up once, and the knuckles rapping n times, a knock heard each time they meet the wood;
  // then the arm down.
  async function knock(at, n) {
    const N = n || 3, beat = 0.3, out = flat(m.pos).sub(flat(at)), A = root.GameAudio; if (out.lengthSq() < 1e-4) out.set(0, 0, 1); out.normalize();
    let t = -1, last = -1;
    const off = () => { if (t < 0) return 1.6; const k = Math.floor(t / beat); if (k >= N) return 1.6; const u = (t % beat) / beat; return 1.6 - 1.45 * Math.sin(Math.PI * Math.min(1, u * 1.6)); };      // (in to the wood quick, and back)
    const un = tick(dt => { if (t < 0) return; t += dt; const k = Math.floor((t - beat * 0.31) / beat); if (k > last && k < N) { last = k; if (A && A.knock) A.knock(0.5); } });      // (the sound as the knuckles meet the wood: a third of the way into each beat)
    const hand = m.carry && m.carryStyle === 'hang' ? 'L' : 'R';      // (her basket on her right arm: knocking with the left)
    m.lookAt(at.clone()); await m.reach(hand, () => at.clone().addScaledVector(out, off()));
    t = 0; await wait(beat * N + 0.15); un(); await m.release(hand); m.lookAt(null);
  }
  // (her hands full, going for something else: a thought, and nothing taken)
  function handsFull() { const it = m.carry; if (!it || !talk) return; const S = root.Story; talk.muse(S && S.handsFull ? S.handsFull(it) : 'My hands are full.', { face: 'calm' }); }
  // (put down, where she stands: Q. Outdoors, it stays where it was put (opts.onPut: the page keeps it there))
  async function putDown() { const it = m.carry; if (!it || it.keep) return; await putOn({ floor: true }); if (!W.items.includes(it)) W.items.push(it); if (opts.onPut) opts.onPut(it); }
  // (what Q does now: the offer's own other thing (lie down, on a bed); or, with something in her hands, put it down)
  // (shown: only when there's call for it, the offer something her hands are too full to take; Q puts it down whenever)
  // (Q, the hand's own button: the nearest thing to take up or put down (pick); else the offer's other thing, or what's in her hands put down)
  const actOffer = () => offer.find(x => !x.pick) || null, pickOffer = () => offer.find(x => x.pick) || null;
  function altOf(shown) { const pk = pickOffer(); if (pk) return { label: pk.label, run: pk.run, down: /^(Put|Lean)/.test(pk.label) }; const o = actOffer(); if (o && o.alt) return { label: o.altLabel || 'Lie down', run: o.alt }; if (m.carry && !m.carry.keep && !sitting && !lying && (!shown || (o && o.full))) return { label: 'Put ' + m.carry.name + ' down', run: putDown, down: true }; return null; }
  async function take(it) {
    const p = it.obj.position.clone().add(it.grip), s = approachFor(p);
    await Promise.race([m.goTo(s.at, yawTo(s.at, p)), wait(4)]); if (m.auto) { m.auto = null; m.face(yawTo(m.pos, p)); }      // (held up short of it (the hearth's stone in the way): reached for from where she's got to)
    m.lookAt(p); const two = !it.hangs && it.radius > 2.6;
    if (two) { m.reach('L', p.clone().add(new V3(Math.cos(m.yaw) * it.radius * 0.8, 0, -Math.sin(m.yaw) * it.radius * 0.8))); await m.reach('R', p.clone().add(new V3(-Math.cos(m.yaw) * it.radius * 0.8, 0, Math.sin(m.yaw) * it.radius * 0.8))); }
    else await m.reach('R', p);
    if (opts.caught && await opts.caught(it)) { m.release('L'); await m.release('R'); m.lookAt(null); return; }      // (seen, or heard: it stays where it is (the loaf, her mother in))
    if (opts.stowable && opts.stowable(it)) { m.release('L'); await m.release('R'); m.lookAt(null); opts.stow(it); return; }      // (into her basket)
    if (it.peg) { it.peg.item = null; it.peg = null; }
    it.panel = null; it.inChest = false; m.hold(it, it.hangs || !two ? 'hang' : 'front'); it.spin = it.obj.rotation.y - m.yaw;
    m.release('L'); await m.release('R'); m.lookAt(null);
    if (opts.onTake) opts.onTake(it);
  }
  async function putOn(where) {
    const it = m.carry; let p, s;
    if (where.peg) { p = where.peg.at.clone(); s = standFor(p, new V3(0, 0, 1), 7.5); }
    else if (where.surface) { p = where.at.clone(); s = approachFor(p); }
    else if (where.inChest) { const c = W.chest, n = c.normal || new V3(0, 0, 1), side = new V3(-n.z, 0, n.x); p = c.front.clone().setY(8.6).addScaledVector(n, -4.5).addScaledVector(side, (W.items.filter(x => x.inChest).length % 3 - 1) * 5); s = standFor(c.front, n, 7.5); }
    else {
      // On the floor in front of her, or, if that's in the way of something, to one side (she turns to it).
      for (const da of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) { const a = m.yaw + da, q = flat(m.pos).add(new V3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(6.5)), c = collide(q, it.radius + 0.5); p = c; if (c.distanceTo(q) < 0.3) break; }
      s = { at: m.pos.clone() };
    }
    await m.goTo(s.at, yawTo(s.at, p));
    const base = where.peg ? p.clone().sub(it.grip) : p.clone();      // (where the thing's base goes)
    const hand = base.clone().add(it.grip);
    m.lookAt(hand);
    const two = m.carryStyle === 'front';
    if (two) { m.reach('L', hand.clone().add(new V3(Math.cos(m.yaw) * it.radius * 0.8, 0, -Math.sin(m.yaw) * it.radius * 0.8))); await m.reach('R', hand.clone().add(new V3(-Math.cos(m.yaw) * it.radius * 0.8, 0, Math.sin(m.yaw) * it.radius * 0.8))); }
    else await m.reach('R', hand);
    m.drop(); it.obj.position.copy(base); it.obj.quaternion.setFromAxisAngle(new V3(0, 1, 0), m.yaw + (it.spin || 0));
    it.panel = where.peg ? where.peg.panel : where.surface ? where.surface.panel : where.inChest ? W.chest.pivot.parent : null; it.inChest = !!where.inChest;
    if (where.peg) { where.peg.item = it; it.peg = where.peg; }
    m.release('L'); await m.release('R'); m.lookAt(null);
  }
  // (a way there round what's in it: straight, if nothing's between; else by the shortest corner, a point round the far end, both legs clear)
  const clearLine = (a, b, r) => { const d = b.distanceTo(a), n = Math.max(2, Math.ceil(d / 2)); for (let k = 1; k < n; k++) { const p = a.clone().lerp(b, k / n); if (collide(p, r).distanceTo(p) > 0.6) return false; } return true; };
  function around(to, r) {
    const from = flat(m.pos); if (clearLine(from, to, r)) return [];
    let best = null;
    for (const rad of [10, 16, 24, 34]) { for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, q = to.clone().add(new V3(Math.cos(a) * rad, 0, Math.sin(a) * rad)), c = collide(q, r);
      if (c.distanceTo(q) > 0.6 || !clearLine(from, q, r) || !clearLine(q, to, r)) continue; const len = from.distanceTo(q) + q.distanceTo(to); if (!best || len < best.len) best = { q, len }; } if (best) break; }
    return best ? [best.q] : [];
  }
  async function sitOn(seat) {
    // Up to the seat (round the table, or whatever's between), turn her back to it, and sit.
    const f = new V3(Math.sin(seat.facing), 0, Math.cos(seat.facing)), front = collide(flat(seat.at).addScaledVector(f, 4.5 * sc + 2), R * 0.5);
    for (const q of around(front, R * 0.8)) await Promise.race([m.goTo(q, null), wait(4)]);
    await Promise.race([m.goTo(front, seat.facing), wait(4)]);
    // (held up on the way: set before the seat, so she sits from there, and stands up there again, never back where she started)
    if (Math.hypot(m.pos.x - front.x, m.pos.z - front.z) > 2) { m.auto = null; m.warp(front, seat.facing); rig.root.position.copy(m.pos); }
    await m.sit(seat); sitting = seat;
  }
  async function lieDown() { await m.lie(sitting); lying = true; }
  async function getUp() { await m.stand(); sitting = null; lying = false; }

  // Talking to her mother: started by the player, they stay where they are and turn to each other; started by a scene, Rose goes to stand
  // before her, a comfortable distance apart, and they turn to each other. The camera settles on Red, from her mother's side, and
  // the conversation plays. At its end she's to come to her mother: the page is told (opts.after), and can go on to the lap scene.
  // (the player starting it: they stay where they are, and turn to each other; a scene starting it brings her over: see approach)
  async function faceEachOther() { m.face(yawTo(m.pos, mm.pos)); mm.face(yawTo(mm.pos, m.pos)); await wait(0.5); }
  async function talkToMother(how) {
    const meet = () => how && how.seated ? Promise.resolve() : how && how.stay ? faceEachOther() : approach();      // (seated: at the table already, across it from her)
    if (opts.talk) { const script = opts.talk(); if (!script || !script.length) return; await meet(); talk.cast.red.rig = rig; const picks = await talk.play(script); if (opts.after) await opts.after('talk', picks); return; }      // (nothing to say: nothing played, rather than an empty box)
    if (!NPC || NPC.key !== 'mother') return;      // (the homecoming is her mother's, and no one else's)
    // (she came home in her grandmother's cloak)
    if (look.outfit === 'No cloak') setOutfit('Hood down', true);
    await meet();
    talk.cast.red.rig = rig;
    const picks = await talk.play(Story.homecoming(opts.homecoming ? opts.homecoming() : undefined));      // (opts.homecoming: what the scene knows of her way home)
    // (and she keeps her cloak on, through the correction and after it, until bed: taking it off would be to be Rose again)
    if (opts.after) await opts.after('homecoming', picks);      // (and whatever comes of it, before she's free again)
  }
  // (Rose goes to stand before them, a little apart, and they turn to each other)
  async function approach(dist) {
    const away = flat(m.pos).sub(flat(mm.pos)); if (away.lengthSq() < 1) away.set(0, 0, -1); away.normalize();
    const at = collide(flat(mm.pos).addScaledVector(away, dist || 15), R);      // (a comfortable distance for talking, not close up)
    await m.goTo(at, yawTo(at, mm.pos));
    mm.face(yawTo(mm.pos, m.pos)); await wait(0.5);
  }
  // A conversation as a scene runs it, where they stand (or sit), the cast as they are now.
  async function converse(script, o) { talk.cast.red.rig = rig; return talk.play(script, o); }
  let offer = [];
  function use(alt) { if (busy()) return; if (alt) { const a = altOf(); if (a) act(a.run); return; } const o = actOffer(); if (!o) return; act(o.run); }

  // ── Each frame.
  // (anything else that runs with the scene, frame by frame, and stops when it's paused: P.tick(fn) → a function to take it off again)
  const tickers = [], tick = f => { tickers.push(f); return () => { const i = tickers.indexOf(f); if (i >= 0) tickers.splice(i, 1); }; };
  function frame(dt) {
    clock += dt; for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= clock) { timers[i].r(); timers.splice(i, 1); }
    // Keys move her relative to the camera.
    const cf = flat(st.controls.target.clone().sub(st.camera.position)).normalize(), cr = new V3(-cf.z, 0, cf.x);
    const mv = busy() ? { x: 0, z: 0 } : { x: cf.x * input.move.z + cr.x * input.move.x, z: cf.z * input.move.z + cr.z * input.move.x };
    const t = tired.level, mv2 = t ? { x: mv.x * (t > 1 ? 0.72 : 0.86), z: mv.z * (t > 1 ? 0.72 : 0.86) } : mv;      // (tired: her pace slower, and worn through, slower still, no running)
    const heavy = !!(m.carry && m.carry.heavy);
    // (trying to run with something heavy: she says to herself what's stopping her, now and again)
    if (input.run && heavy && t < 2 && !opts.noRun && (mv.x || mv.z) && !busy() && talk && clock - (encumbered || -99) > 25) { encumbered = clock; talk.muse(loadThought(m.carry), { face: 'wince' }); }
    m.update(dt, { move: mv2, run: input.run && t < 2 && !opts.noRun && !heavy }); rig.tick(dt); if (mm) { mm.update(dt, null); mom.tick(dt); }      // (opts.noRun: walking only, there; and with a heavy thing in her arms, the butt full)
    // Exits: walking into one tells the page (once).
    if (opts.onExit && !exited) for (const e of W.exits) if ((!e.when || e.when()) && flat(m.pos).distanceTo(flat(e.at)) < e.r) { exited = e; if (opts.onExit(e) === false) exited = null; break; }
    // (the set: anything between the camera and her is cut away; only in play, with her there to be seen, not in a shot of the page's own)
    if (st.cottage.follow) st.cottage.follow(m.pos, dt, st.camera, rig.root.visible && !opts.camFree ? chest() : null);
    if (opts.onFrame) opts.onFrame(dt);
    for (const f of tickers.slice()) f(dt);
    // The camera between scenes (see above): the target easing to the anchor (the room's middle, or her), and the camera round it at the distance
    // chosen, at whatever turn it's been given. (Not while a scene has it, or a conversation, or it's on its way to a shot.)
    if (!opts.camFree && !camHeld && !(talk && talk.playing) && !correcting() && !st.moving && st.controls.enabled) {      // (she's followed while she's about something too: watering down a row, walking to a door; not in a conversation, or a scene's own shot)
      const want = anchor(), k = 1 - Math.exp(-dt * (indoors ? 3 : 6));
      camT.copy(st.controls.target).lerp(want, k); const d = camT.clone().sub(st.controls.target); st.controls.target.add(d); st.camera.position.add(d);      // (from wherever a scene left it)
      // (the distance is the step's; which way it looks at the anchor from, round and over, is the player's: a drag goes any way about it)
      const off = st.camera.position.clone().sub(st.controls.target), s = stepAt(camZ), dist = Math.hypot(s[0], s[1]), L = off.length();
      off.setLength(L + (dist - L) * Math.min(1, dt * 2.2)); st.camera.position.copy(st.controls.target).add(off);
      inRoom();      // (pulled in along its line, before anything lifts it off the floor: lifted, it would creep away along it)
    } else camT.copy(st.controls.target);
    if (indoors && st.camera.position.y < 3) st.camera.position.y = 3; else aboveGround();
    offer = busy() ? [] : options();
    if (opts.prompt) { const o = actOffer(), a = altOf(true); const txt = doing ? '' : [o ? 'E  ' + o.label : '', a ? 'Q  ' + a.label : ''].filter(Boolean).join('   ·   '); if (opts.prompt.textContent !== txt) opts.prompt.textContent = txt; opts.prompt.classList.toggle('on', !!txt); }
  }
  st.start(frame);
  // What she wears: the skirt (on, lifted or off), and her outfit (her cloak, with the hood down or up, or none). The outfit is part of how she's
  // built, so changing it builds her again where she stands, carrying whatever she was carrying; it's kept with her looks, for every page.
  function setDress(d) { dress = Object.assign({}, dress, d); rig.setDress(dress); }
  // (her gown: the fair dress, or her everyday (null); spoil: what's on it. Built again, as setOutfit)
  function setGown(g) { gown = g || null; setOutfit(look.outfit, true); }
  function setOutfit(outfit, force) {
    if ((doing && !force) || !root.Looks) return;
    const all = Looks.load(); all.red.outfit = outfit; look = Looks.save(all).red;
    if (sitting || lying) { sitting = null; lying = false; }
    const at = m.pos.clone(), yaw = m.yaw, carry = m.carry, style = m.carryStyle;
    st.scene.remove(rig.root);
    rig = Toon.make('red', dressed(look)); st.scene.add(rig.root); st.cast(rig); rig.root.position.copy(at); rig.root.rotation.y = yaw;
    m = Motion.create(rig, { collide, ground }); if (carry) m.hold(carry, style);
    rig.setDress(dress); if (talk) talk.cast.red.rig = rig;
  }
  let exited = null;
  // Seated already, as a scene opens: Rose (who 'red') or the other, on a seat, there and then.
  // (from the seat itself, wherever it stands: getting up, that's where they stand)
  function seatNow(seat, who) { const mo = who === 'npc' ? mm : m; mo.warp(flat(seat.at), seat.facing); mo.sit(seat); mo.sitW = 1; if (who !== 'npc') sitting = seat; }
  // Gone: the stage stopped and its canvas taken away, the conversation box with it.
  function dispose() { for (const f of unlisten.splice(0)) f(); if (talk) talk.destroy(); st.stop(); }
  return { get npcAway() { return npcAway; }, get npcMoving() { return !!npcMoving; }, npcGo, set tiredness(v) { tired.level = v; }, get camHeld() { return camHeld; }, set camHeld(v) { camHeld = !!v; }, get follows() { return !opts.camFree; }, get camZoom() { return Math.round(camZ); }, set camZoom(v) { camZ = ((Math.round(v) % 3) + 3) % 3; }, FOLLOW_NAMES: ['Near', 'Medium', 'Far'], stage: st, mother: mom, npc: mom, get npcMotion() { return mm; }, talk, talkToMother, approach, converse, dispose, wait, collide, castOf, seatNow, get sitting() { return sitting; }, get lying() { return lying; }, set sitting(v) { sitting = v; }, get rig() { return rig; }, get motion() { return m; }, get outfit() { return look.outfit; }, setDress, setOutfit, setGown, get gown() { return gown; }, input, use, frame, tick, world: W, options: () => offer, get offer() { return actOffer(); }, get alt() { return busy() ? null : altOf(true); }, get altAny() { return busy() ? null : altOf(false); },      // (altAny: whatever Q would do now, put-downs included: the touch button's)
    handsFull, putDown, knock, get busy() { return busy(); }, get noRun() { return !!opts.noRun; }, act, take, putOn, sitOn, lieDown, getUp, useDoor, useChest, exitBy, addFigure, removeFigure, figure: key => figs[key] || null, get figures() { return figs; } };
}

root.Play = { create };
})(typeof window !== 'undefined' ? window : globalThis);
