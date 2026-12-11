// Little Red’s Lessons — the stage both pages use: a renderer with soft shadows, warm toon lighting, an orbiting camera, and the cottage (js/cottage.js),
// whose walls, roof and floor aren't drawn while the camera is outside them, so the room stays open to it from any side.
//
//   const st = Stage.create(view, { room: true });  st.scene.add(…);  st.start(dt => …)   (dt in seconds, each frame)
(function (root) {
'use strict';
const THREE = root.THREE, T = root.Toon, srgb = h => new THREE.Color(h).convertSRGBToLinear();


// One renderer for the page, handed on from each stage to the next (the world makes a new stage for every place it goes into): its shaders
// compiled the once, not again for every place, and no context left behind each time for the browser to clear away when it gets round to it
// (past sixteen it warns, and drops the oldest). Two stages at once, and the second has one of its own, let go of when it stops.
let spare = null;
// Everything a scene put on the GPU let go of, as its stage stops: its shapes, its pictures, the figures' skeletons, the sun's shadow. (Not its
// materials: their shaders are kept, for the next place to use; what's left of them goes with the scene.)
function free(scene) {
  const pics = new Set();
  scene.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.isInstancedMesh) o.dispose();
    if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose();
    if (o.isLight && o.shadow) for (const k of ['map', 'mapPass']) if (o.shadow[k]) { o.shadow[k].dispose(); o.shadow[k] = null; }
    for (const m of [].concat(o.material || [])) for (const k in m) if (m[k] && m[k].isTexture) pics.add(m[k]);
  });
  for (const t of pics) t.dispose();
}

function create(view, opts) {
  opts = opts || {};
  // (the drawing buffer isn't kept between frames: the one picture taken of it (a save's backdrop) is read as it's drawn; and no finer than one and
  // a half pixels to the point, which on the sharpest screens is near half the pixels of two, and hard to tell apart)
  const renderer = spare || new THREE.WebGLRenderer({ antialias: true }); spare = null;
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.setPixelRatio(Math.min(1.5, root.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  view.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(srgb('#2a1f1c'));
  const camera = new THREE.PerspectiveCamera(opts.fov || 34, 1, 0.5, 600);
  // (a left drag always goes round, whatever's held: Shift is to run, and the controls would take it, with Ctrl or Cmd, to mean pan. Seen
  // first, before the controls' own listener, the press is made to look unmodified to them)
  const unshift = e => { if (e.pointerType === 'mouse') for (const k of ['shiftKey', 'ctrlKey', 'metaKey']) Object.defineProperty(e, k, { value: false }); };
  renderer.domElement.addEventListener('pointerdown', unshift, true);
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 10; controls.maxDistance = 140; controls.minPolarAngle = 0.01; controls.maxPolarAngle = Math.PI - 0.01;      // (all the way round, over and under: the floor, like the walls, faces in, so from below it isn't drawn)
  // Light: a warm sky and a bounce off the floor, and the sun through the window, which casts the shadows.
  const hemi = new THREE.HemisphereLight(srgb('#fff4e4'), srgb('#8a6448'), 0.62); scene.add(hemi);
  const sun = new THREE.DirectionalLight(srgb('#fff0d8'), 0.72); sun.position.set(-30, 60, 40); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);      // (soft-edged as they are, a quarter the texels of 4096 shows no difference at this size of figure)
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 260 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; sun.shadow.radius = 3;
  sun.shadow.camera.layers.enable(1);      // (what the camera's had cut away out of its view still casts its shadow: js/toon.js's Cut)
  scene.add(sun); scene.add(sun.target);
  // The set: the cottage, unless the page brings its own (opts.set: scene → { group, update(camera), tick(dt), world }), or none.
  const cottage = opts.set ? opts.set(scene) : opts.room !== false && root.Cottage ? root.Cottage.build(scene) : null;
  // The time of day, 0 (afternoon) to 1 (night): the sun lowers and reddens and fades, the sky dims through gold and rose to blue, and a set
  // can follow it (its own lights, fog, glowing windows) with set.light(t).
  const C = (a, b, t) => new THREE.Color(srgb(a)).lerp(new THREE.Color(srgb(b)), t);
  const KEYS = [[0, '#fff0d8', 0.72, '#fff4e4', '#8a6448', 0.62], [0.45, '#ffc88a', 0.62, '#ffe2c0', '#7a5640', 0.52], [0.7, '#ff9a6a', 0.34, '#c8a0b8', '#4a3a40', 0.38], [1, '#6a7ab8', 0.1, '#506088', '#1e1a24', 0.22]];
  function setLight(t) {
    t = Math.max(0, Math.min(1, t)); let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = (t - a[0]) / (b[0] - a[0]);
    sun.color.copy(C(a[1], b[1], k)); sun.intensity = a[2] + (b[2] - a[2]) * k;
    hemi.color.copy(C(a[3], b[3], k)); hemi.groundColor.copy(C(a[4], b[4], k)); hemi.intensity = a[5] + (b[5] - a[5]) * k;
    if (cottage && cottage.light) cottage.light(t, api);
    api.time = t;
  }
  function resize() { const w = view.clientWidth || 800, h = view.clientHeight || 600; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  root.addEventListener('resize', resize); resize();
  let running = false, last = 0;
  // Cameras move smoothly to a new view.
  let tween = null;
  function go(pos, look, ms) {
    if (!ms) { camera.position.copy(pos); controls.target.copy(look); controls.update(); tween = null; return; }
    tween = { t0: performance.now(), ms, p0: camera.position.clone(), p1: pos.clone(), l0: controls.target.clone(), l1: look.clone() };
  }
  function start(each) {
    running = true; last = performance.now();
    const loop = now => {
      if (!running) return; if (api.held) { requestAnimationFrame(loop); return; } const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (tween) { const k = Math.min(1, (now - tween.t0) / tween.ms), e = k * k * (3 - 2 * k); camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.l0, tween.l1, e); if (k >= 1) tween = null; }
      if (each) each(dt); controls.update(); if (api.afterControls) api.afterControls(); if (cottage) { cottage.tick(dt); cottage.update(camera); } draw(); requestAnimationFrame(loop);      // (afterControls: a page's last word on the camera, after the controls' own easing)
    };
    requestAnimationFrame(loop);
  }
  // A frame: first each figure's outer clothes as depth (so the parts under them show their colour only where they poke through), then the scene,
  // its scenery only as far as the camera (and the sun) can see it (js/toon.js's groves).
  // (and then anything drawn over it, such as a speaker's portrait: api.overlays, each fn(renderer, scene, camera)). Once stopped, nothing: the
  // renderer's the next stage's by then.
  let stopped = false;
  function draw() { if (stopped) return; if (T && T.clipPass) T.clipPass(renderer, scene, camera); if (T && T.cullGroves) T.cullGroves(scene, camera, sun); renderer.render(scene, camera); for (const f of api.overlays) f(renderer, scene, camera); }
  function stop() {
    if (stopped) return; stopped = true; running = false; root.removeEventListener('resize', resize);
    renderer.domElement.removeEventListener('pointerdown', unshift, true); controls.dispose();
    free(scene); if (T && T.release) T.release(scene);
    if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    renderer.setRenderTarget(null);
    if (spare) { renderer.dispose(); renderer.forceContextLoss(); } else spare = renderer;      // (kept for the next stage; or, one kept already, let go)
  }
  // Characters cast shadows (their outlines do not); they take none themselves, which keeps their shading clean.
  const cast = rig => { for (const m of rig.meshes) m.castShadow = true; };
  // (held: the loop idles, for stepping frames by hand)
  const api = { renderer, scene, camera, controls, sun, resize, start, stop, go, cast, cottage, draw, held: false, overlays: [], hemi, setLight, time: 0, get moving() { return !!tween; } };      // (moving: on its way to a shot)
  return api;
}

root.Stage = { create };
})(typeof window !== 'undefined' ? window : globalThis);
