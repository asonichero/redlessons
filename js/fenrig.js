// Little Red’s Lessons — a prototype: Red on the Blender-built body from asonichero/fenwick (fenwick/figure.js, fenwick/models), in place of
// js/toon.js's, for the correction test only (lap.html, "Body: Fenwick"). Nothing else in the game uses it.
//
// How it's done: the scene goes on driving her toon rig exactly as it always has (js/lap.js's springs, kicks, soothing, her face, her clothes);
// the toon rig is kept but not drawn, and each frame the fenwick body takes its joints' turns. Both rigs have their bones' rest frames lined up
// with the world, limbs running down -y (fenwick's engine came out of this game's), so a joint's turn means the same on either. The fenwick body
// is scaled so its hip joint stands where the toon's does; its proportions are its own (taller in the body, smaller in the head).
//
//   FenRig.load('fenwick/models/') → Promise(ok) · FenRig.attach(rig, look) → the fenwick figure, worn by that toon rig
(function (root) {
'use strict';
const THREE = root.THREE, V3 = THREE && THREE.Vector3;
const FenRig = { ok: false, ready: null };

// (just her body and the hair: not his, which the game never needs)
FenRig.load = function (base) {
  if (FenRig.ready) return FenRig.ready;
  const F = root.Figure; base = base || 'fenwick/models/';
  if (!F || !THREE.GLTFLoader) return (FenRig.ready = Promise.resolve(false));
  const buf = u => fetch(base + u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.arrayBuffer(); });
  FenRig.ready = fetch(base + 'fenwick_meta.json').then(r => r.json())
    .then(meta => Promise.all([buf('fenwick_f.glb').then(b => F.adopt(meta, 'f', b)), buf('fenwick_hair.glb').then(b => F.adoptHair(b)).catch(e => console.warn('FenRig: no hair', e))]))
    .then(() => (FenRig.ok = true)).catch(e => { console.warn('FenRig: the fenwick body did not load', e); return false; });
  return FenRig.ready;
};

// The toon joint each fenwick bone follows. (Fenwick's chest, collarbones, glutes, fingers and toes keep their rest: the toon rig has none.)
const MAP = { hips: 'hips', spine: 'torso', neck: 'neck', head: 'head', upperArmL: 'armL', foreArmL: 'elbowL', handL: 'handL', upperArmR: 'armR', foreArmR: 'elbowR', handR: 'handR',
  thighL: 'thighL', shinL: 'kneeL', footL: 'ankleL', thighR: 'thighR', shinR: 'kneeR', footR: 'ankleR' };

FenRig.attach = function (rig, look) {
  if (!FenRig.ok || !root.Cast || !root.Figure) return null;
  look = look || {};
  // Her as fenwick has her, in her chemise and drawers, with this game's Red's colouring.
  const spec = root.Cast.figureSpec('red', 'f', 'night');
  if (look.hair) spec.hair = look.hair; if (look.eyes) spec.eyes = look.eyes; if (look.skin) spec.skin = look.skin;
  const F = root.Figure.make(spec);
  // (the toon body still there, posed, for the scene to work on: just not drawn, nor hit by a ray, nor casting a shadow)
  rig.root.traverse(o => { if (o.isMesh || o.isLine || o.isPoints) { o.layers.set(5); o.castShadow = false; } });
  rig.root.add(F.root);
  const k = rig.hips.position.y / F.bone.hips.position.y; F.root.scale.setScalar(k);      // (her hip joint where the toon's is)
  // (fenwick skins her with dual quaternions, which carry a turn and a shift but not a scale: so the scale's taken into each mesh's bind
  // instead (its rest points scaled up before the bones move them), and out of each bone's inverse; the bones' own motions stay rigid)
  const Sk = new THREE.Matrix4().makeScale(k, k, k), Sinv = new THREE.Matrix4().makeScale(1 / k, 1 / k, 1 / k), skels = new Set();
  const rescale = () => F.root.traverse(o => { if (!o.isSkinnedMesh || o.userData.fenScaled) return; o.userData.fenScaled = true;
    o.bindMatrix.premultiply(Sk); o.bindMatrixInverse.copy(o.bindMatrix).invert();
    if (!skels.has(o.skeleton)) { skels.add(o.skeleton); for (const m of o.skeleton.boneInverses) m.multiply(Sinv); } });
  rescale();
  const fenHip = F.bone.hips.position.clone(), toonHip = rig.hips.position.clone();
  F.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  // (her clothes: the toon's skirt and drawers, as the scene sets them, read onto hers: a chemise rides up of itself as her drawers come down)
  const dress = { top: 'down', bottoms: 'up', under: 'up' }; const wear = F.setClothes; F.setClothes = st => { wear(st); rescale(); }; F.setClothes(dress);      // (a garment first put on later, scaled as the rest)
  const setDress0 = rig.setDress, setExpr0 = rig.setExpr, tick0 = rig.tick, marks = {};
  rig.setDress = d => { setDress0(d); d = d || {};
    const want = { top: d.skirt === 'down' || !d.skirt ? 'down' : 'up', bottoms: 'up', under: d.drawers === 'down' ? 'down' : 'up' };
    if (want.top !== dress.top || want.under !== dress.under) { Object.assign(dress, want); F.setClothes(dress); }
    const mk = d.marks || {};      // (the marks: each cheek's, onto her cheek and sitspot, a little onto her thighs)
    for (const [s, v] of [['L', mk.L || 0], ['R', mk.R || 0]]) for (const [spot, w] of [['cheek', 1], ['sitspot', 0.75], ['thighs', 0.35]]) {
      const key = spot + s, to = Math.min(1, v * w), was = marks[key] || 0; if (Math.abs(to - was) > 0.004) { F.mark(key, to - was); marks[key] = to; } } };
  rig.setExpr = (name, speed) => { setExpr0(name, speed); if (root.Figure.EXPRS && root.Figure.EXPRS[name]) F.setExpr(name); };
  const sync = () => {
    for (const fb in MAP) { const b = F.bone[fb], t = rig[MAP[fb]]; if (b && t) b.quaternion.copy(t.quaternion); }
    F.bone.hips.position.copy(fenHip).add(rig.hips.position.clone().sub(toonHip).divideScalar(k));
  };
  rig.tick = dt => { tick0(dt); sync(); F.tick(dt); };
  // (where the hand lands, on her: fenwick's own cheek, as it's posed)
  rig.fen = { F, crown: side => { const out = F.surface(side === 'C' ? 'cheekL' : 'cheek' + side); if (side === 'C') { const r = F.surface('cheekR'); out.p.lerp(r.p, 0.5); out.n.add(r.n).normalize(); } return out; } };
  rig.meshes = [];
  sync(); return F;
};

root.FenRig = FenRig;
if (typeof module !== 'undefined' && module.exports) module.exports = FenRig;
})(typeof window !== 'undefined' ? window : globalThis);
