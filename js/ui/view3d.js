/* 3D view (three.js). Draws the SAME 2D game world (maps, areas, player, guard) as a real 3D scene with a third-person camera.
   Game rules, collision, guard AI and the HUD are untouched: this file only READS world data (x,y -> 3D x,z; up = y) and draws it.
   The HUD / menus stay on the 2D canvas, which sits on top of the WebGL canvas.
   If WebGL (or three.js) is missing, or in Node tests, this module reports inactive and every scene falls back to the 2D renderer.
   Controls: drag the mouse (or Q / R) to orbit, mouse wheel to zoom, F4 switches 3D <-> classic 2D. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const THREE = g.THREE;
  const noop = () => {};
  if (!THREE || typeof document === 'undefined') {
    CSim.View3D = { active: () => false, available: () => false, update: noop, endFrame: noop, toggle: noop, renderLevel1: noop, renderArea: noop, hint: () => '' };
    return;
  }

  const TAU = Math.PI * 2, W = 960, H = 540;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

  /* ------------------------------------------------------------------ state ------------------------------------------------------------------ */
  const V = { enabled: true, failed: false, ready: false, yaw: 0, pitch: 0.95, dist: 400, drawn: false };
  let renderer = null, camera = null, glCanvas = null, lastT = 0, worldKey = null, snap = true;
  const camTarget = new THREE.Vector3(), camPos = new THREE.Vector3();
  const worlds = new Map();
  let playerRig = null, guardRig = null, markers = null;

  /* ------------------------------------------------------------------ helpers ------------------------------------------------------------------ */
  const srgb = (t) => { if ('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; else if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding; return t; };
  const texCache = new Map();
  function canvasTex(key, w, h, draw, opts) {
    if (key && texCache.has(key)) return texCache.get(key);
    const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h));
    const x = c.getContext('2d'); draw(x, c.width, c.height);
    const t = srgb(new THREE.CanvasTexture(c)); t.anisotropy = 8;
    if (opts && opts.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (key) texCache.set(key, t);
    return t;
  }
  const repeated = (t, rx, ry) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(rx, ry); c.wrapS = c.wrapT = THREE.RepeatWrapping; return c; };
  const FONT = '"Oswald","Arial Narrow","Segoe UI",Arial,sans-serif';
  function roundRectPath(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  /* Text on a transparent / coloured plate. */
  function labelTex(text, o) {
    o = o || {}; const size = o.size || 64, pad = o.pad == null ? 18 : o.pad;
    const key = 'L|' + text + '|' + JSON.stringify(o);
    if (texCache.has(key)) return texCache.get(key);
    const m = document.createElement('canvas').getContext('2d'); m.font = `${o.weight || 700} ${size}px ${FONT}`;
    const tw = Math.ceil(m.measureText(text).width) + pad * 2, th = Math.ceil(size * 1.35) + pad;
    const w = o.w || tw, h = o.h || th;
    const t = canvasTex(key, w, h, (x) => {
      if (o.bg) { roundRectPath(x, 2, 2, w - 4, h - 4, o.radius == null ? 14 : o.radius); x.fillStyle = o.bg; x.fill(); if (o.border) { x.lineWidth = 4; x.strokeStyle = o.border; x.stroke(); } }
      x.font = `${o.weight || 700} ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      if (o.shadow) { x.shadowColor = 'rgba(0,0,0,0.7)'; x.shadowBlur = 8; }
      x.fillStyle = o.color || '#fff'; x.fillText(text, w / 2, h / 2 + size * 0.04);
    });
    t.userData = { aspect: w / h };
    return t;
  }
  const matCache = new Map();
  function M(color, o) {
    o = o || {}; const key = color + JSON.stringify(o, (k, v) => (v && v.isTexture ? v.uuid : v));
    if (matCache.has(key)) return matCache.get(key);
    const m = new THREE.MeshLambertMaterial(Object.assign({ color }, o)); matCache.set(key, m); return m;
  }
  const MB = (color, o) => new THREE.MeshBasicMaterial(Object.assign({ color }, o));

  /* Box from 2D rectangle coordinates: x,z = top-left corner, w,d = size, y0 = base height, h = height. */
  function box(parent, x, z, w, d, y0, h, mat, o) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x + w / 2, y0 + h / 2, z + d / 2); m.castShadow = !(o && o.noCast); m.receiveShadow = !(o && o.noReceive); parent.add(m); return m;
  }
  function plane(parent, x, z, w, d, y, mat, o) {           // flat, facing up, from 2D rect
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2; m.position.set(x + w / 2, y, z + d / 2); m.receiveShadow = !(o && o.noReceive); parent.add(m); return m;
  }
  function cyl(parent, x, y, z, r0, r1, h, mat, seg) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg || 12), mat); m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  function sprite(text, o) {
    const t = labelTex(text, o), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false }));
    const hgt = (o && o.height) || 14; s.scale.set(hgt * t.userData.aspect, hgt, 1); s.renderOrder = 20; return s;
  }
  function signPlane(parent, text, o, x, y, z, w, h, rotY) {
    const t = labelTex(text, o), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h || w / t.userData.aspect), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = rotY || 0; parent.add(m); return m;
  }

  /* ------------------------------------------------------------------ init ------------------------------------------------------------------ */
  function init() {
    if (V.ready || V.failed) return V.ready;
    try {
      glCanvas = document.getElementById('gl');
      if (!glCanvas) throw new Error('no #gl canvas');
      renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(g.devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      camera = new THREE.PerspectiveCamera(46, W / H, 8, 5200);
      playerRig = makePerson('student'); guardRig = makePerson('guard'); markers = makeMarkers();
      V.ready = true;
    } catch (e) { V.failed = true; V.error = String(e); if (g.console) console.warn('3D view unavailable, using the 2D view:', e); }
    return V.ready;
  }

  /* ------------------------------------------------------------------ characters ------------------------------------------------------------------ */
  const STYLE = {
    student: { skin: '#d9a07a', hair: '#1d130f', top: '#c92f6e', topDk: '#8f1c4d', pants: '#3b5683', shoe: '#ececec', arm: '#c92f6e', r: 1.0 },
    guard: { skin: '#c88f68', hair: '#1a110c', top: '#3a5680', topDk: '#223653', pants: '#1f2a40', shoe: '#141418', arm: '#3a5680', r: 1.18 },
  };
  function makePerson(kind) {
    const S = STYLE[kind], guard = kind === 'guard', k = S.r;
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const L = (c) => new THREE.MeshLambertMaterial({ color: c });
    const part = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; (parent || body).add(m); return m; };
    // legs (pivot at the hip)
    const legs = [-1, 1].map((sx) => {
      const p = new THREE.Group(); p.position.set(sx * 3.9 * k, 24, 0); body.add(p);
      part(new THREE.CapsuleGeometry(3.0 * k, 17, 4, 8), L(S.pants), 0, -11.5, 0, p);
      part(new THREE.BoxGeometry(5.6 * k, 3.6, 9.2 * k), L(S.shoe), 0, -23, 1.8, p);
      return p;
    });
    // torso
    const torso = part(new THREE.CapsuleGeometry(7.2 * k, 9, 4, 12), L(S.top), 0, 33.5, 0); torso.scale.set(1, 1, guard ? 0.8 : 0.66);
    part(new THREE.BoxGeometry(14.6 * k, 1.4, 9.6 * k), L(S.topDk), 0, 25.3, 0);                          // hem / belt line
    // arms (pivot at the shoulder)
    const arms = [-1, 1].map((sx) => {
      const p = new THREE.Group(); p.position.set(sx * 8.9 * k, 41, 0); body.add(p);
      part(new THREE.CapsuleGeometry(2.6 * k, 12, 4, 8), L(S.arm), 0, -8.5, 0, p);
      part(new THREE.SphereGeometry(2.5, 8, 6), L(S.skin), 0, -17.5, 0, p);
      return p;
    });
    // head
    part(new THREE.CylinderGeometry(2.2, 2.6, 3, 8), L(S.skin), 0, 44.5, 0);
    const head = part(new THREE.SphereGeometry(5.6, 16, 12), L(S.skin), 0, 50, 0); head.scale.set(0.95, 1.05, 1);
    for (const sx of [-1, 1]) part(new THREE.SphereGeometry(0.75, 6, 6), new THREE.MeshBasicMaterial({ color: '#1a1210' }), sx * 2.1, 50.6, 5.1);
    if (!guard) {
      part(new THREE.SphereGeometry(5.95, 16, 10, 0, TAU, 0, Math.PI * 0.58), L(S.hair), 0, 50.4, -0.7);   // hair
      part(new THREE.TorusGeometry(5.2, 1.9, 6, 14), L(S.topDk), 0, 44.6, -0.4).rotation.x = Math.PI / 2;   // hood bunched at the neck
      part(new THREE.BoxGeometry(11.5, 15, 6), L('#3a2d66'), 0, 34, -7.2);                                  // backpack
      part(new THREE.BoxGeometry(11.9, 4, 6.4), L('#2a2050'), 0, 39.5, -7.2);
      for (const sx of [-1, 1]) part(new THREE.BoxGeometry(1.8, 14, 1.6), L('#2a2050'), sx * 4.6, 36, 3.9);   // straps
    } else {
      part(new THREE.SphereGeometry(5.9, 16, 8, 0, TAU, 0, Math.PI * 0.42), L('#162338'), 0, 51.2, 0);       // cap crown
      part(new THREE.BoxGeometry(9, 0.9, 5.2), L('#0e1626'), 0, 52.0, 5.6);                                  // cap brim
      part(new THREE.CylinderGeometry(6.1, 6.1, 1.2, 14), L('#c9a444'), 0, 53.3, 0).scale.set(1, 1, 1);     // cap band (gold)
      part(new THREE.BoxGeometry(15.5 * k, 2.4, 10.2 * k), L('#0d0f16'), 0, 25.2, 0);                       // belt
      part(new THREE.BoxGeometry(3, 3, 0.8), L('#c9a444'), 0, 25.2, 5.4 * k);                               // buckle
      part(new THREE.BoxGeometry(3.4, 4.4, 0.8), L('#c9a444'), 4.8, 38, 6.0);                               // badge
      part(new THREE.BoxGeometry(3.2, 6, 2.2), L('#10131c'), -8.6, 40, 1.6);                                // shoulder radio
      for (const sx of [-1, 1]) part(new THREE.BoxGeometry(5.4, 1.6, 3.6), L(S.topDk), sx * 6.2, 42.2, 0);  // epaulettes
      part(new THREE.CylinderGeometry(0.9, 0.9, 10, 6), L('#10131c'), 8.2, 24, 0).rotation.z = 0.2;          // baton
    }
    // footprint ring (readable from a high camera)
    const ring = new THREE.Mesh(new THREE.RingGeometry(10.5, 12.5, 32), new THREE.MeshBasicMaterial({ color: guard ? '#ffd23a' : '#ff3d8b', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.9; root.add(ring);
    return { root, body, legs, arms, ring, heading: null, amp: 0, kind, crouch: 0, lastPhase: 0 };
  }
  function poseRig(rig, x, z, heading, phase, moving, run, dt, crouch, ringColor) {
    rig.root.position.set(x, 0, z);
    const target = Math.PI / 2 - heading;
    if (rig.heading == null) rig.heading = target; else rig.heading += angDiff(target, rig.heading) * (1 - Math.exp(-16 * dt));
    rig.root.rotation.y = rig.heading;
    const wantAmp = moving ? (run ? 0.95 : 0.62) : 0; rig.amp += (wantAmp - rig.amp) * (1 - Math.exp(-14 * dt));
    const sw = Math.sin(phase) * rig.amp;
    rig.legs[0].rotation.x = sw; rig.legs[1].rotation.x = -sw;
    rig.arms[0].rotation.x = -sw * 0.85; rig.arms[1].rotation.x = sw * 0.85;
    if (run) { rig.arms[0].rotation.x -= 0.3; rig.arms[1].rotation.x -= 0.3; }
    rig.crouch += ((crouch ? 1 : 0) - rig.crouch) * (1 - Math.exp(-14 * dt));
    const bob = moving ? Math.abs(Math.cos(phase)) * rig.amp * 1.6 : Math.sin(performance.now() / 600) * 0.25;
    rig.body.position.y = bob - rig.crouch * 9; rig.body.scale.y = 1 - rig.crouch * 0.36;
    rig.body.rotation.x = (run ? 0.16 : 0.03) * rig.amp / 0.62 + rig.crouch * 0.25;
    if (ringColor) rig.ring.material.color.set(ringColor);
  }

  /* guard vision cone, awareness ring, "?" / "!" bubble; destination beacon */
  function makeMarkers() {
    const N = 34, pos = new Float32Array((N + 2) * 3), col = new Float32Array((N + 2) * 4), idx = [];
    for (let i = 0; i <= N; i++) idx.push(0, i + 1, i + 2 > N + 1 ? N + 1 : i + 2);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setIndex(idx);
    const cone = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    cone.frustumCulled = false; cone.renderOrder = 5;
    const edgeGeo = new THREE.BufferGeometry(); edgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 3) * 3), 3));
    const edge = new THREE.Line(edgeGeo, new THREE.LineBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0.7 })); edge.frustumCulled = false; edge.renderOrder = 6;
    const aware = new THREE.Mesh(new THREE.RingGeometry(63, 65.5, 64), new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
    aware.rotation.x = -Math.PI / 2; aware.renderOrder = 4;
    const q = sprite('?', { size: 96, color: '#ffb02e', weight: 800, pad: 6, shadow: true, height: 26 }), ex = sprite('!', { size: 96, color: '#ff3b4e', weight: 800, pad: 6, shadow: true, height: 30 });
    return { cone, edge, aware, q, ex, N };
  }
  function updateCone(guard, map, hasLOS) {
    const G = CSim.Config.guard, mk = markers, N = mk.N, half = (G.coneHalfAngleDeg * Math.PI) / 180;
    const tint = { PATROL: '#ffd23a', RETURN: '#ffd23a', SUSPICIOUS: '#ff9a28', SEARCH: '#ff9a28', CHASE: '#ff3b4e' }[guard.state] || '#ffd23a';
    const c = new THREE.Color(tint), faint = CSim.state.id.status === 'VALID' ? 0.3 : 1;
    const p = mk.cone.geometry.attributes.position, col = mk.cone.geometry.attributes.color, ep = mk.edge.geometry.attributes.position;
    const y = 1.2, a0 = 0.26 + 0.3 * guard.meter, a1 = 0.07 + 0.12 * guard.meter;
    p.setXYZ(0, guard.x, y, guard.y); col.setXYZW(0, c.r, c.g, c.b, a0 * faint); ep.setXYZ(0, guard.x, y, guard.y);
    for (let i = 0; i <= N; i++) {
      const a = guard.facing - half + (2 * half * i) / N, d = hasLOS ? CSim.Sight.castRay(map, guard.x, guard.y, a, G.coneRange) : G.coneRange;
      p.setXYZ(i + 1, guard.x + Math.cos(a) * d, y, guard.y + Math.sin(a) * d); col.setXYZW(i + 1, c.r, c.g, c.b, a1 * faint);
      ep.setXYZ(i + 1, guard.x + Math.cos(a) * d, y, guard.y + Math.sin(a) * d);
    }
    ep.setXYZ(N + 2, guard.x, y, guard.y);
    p.needsUpdate = col.needsUpdate = ep.needsUpdate = true;
    mk.edge.material.color.copy(c); mk.edge.material.opacity = 0.7 * faint; mk.aware.material.color.copy(c); mk.aware.material.opacity = 0.35 * faint;
    mk.aware.position.set(guard.x, 1.0, guard.y);
  }

  /* ------------------------------------------------------------------ world scaffolding ------------------------------------------------------------------ */
  function skyTex(top, mid, bot) {
    return canvasTex('sky|' + top + mid + bot, 4, 256, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, bot); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
  }
  function newWorld(o) {
    const scene = new THREE.Scene();
    scene.background = skyTex(o.skyTop || '#5fa8e8', o.skyMid || '#bfe0f5', o.skyBot || '#ffe2b8');
    scene.fog = new THREE.Fog(o.fog || '#ffe2b8', o.fogNear || 1100, o.fogFar || 3000);
    scene.add(new THREE.HemisphereLight(o.hemiSky || '#cfe4ff', o.hemiGround || '#8c7a58', o.hemi == null ? 0.78 : o.hemi));
    const sun = new THREE.DirectionalLight(o.sunColor || '#fff0d2', o.sun == null ? 0.95 : o.sun);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -560; sc.right = 560; sc.top = 560; sc.bottom = -560; sc.near = 10; sc.far = 2200;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6; scene.add(sun, sun.target);
    return { scene, sun, sunOffset: new THREE.Vector3(-340, 620, -260), occ: [], anim: [], groundY: o.groundY || 0 };
  }
  function grassTex() {
    return canvasTex('grass', 256, 256, (x, w, h) => {
      x.fillStyle = '#5d9a47'; x.fillRect(0, 0, w, h); x.fillStyle = '#548f40'; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 32, h);
      let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 700; i++) { x.fillStyle = r() > 0.5 ? 'rgba(40,100,40,0.25)' : 'rgba(150,210,100,0.18)'; x.fillRect(r() * w, r() * h, 2, 3 + r() * 3); }
    }, { repeat: true });
  }
  function addBaseGround(w, cx, cz, color) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), color ? new THREE.MeshLambertMaterial({ color }) : new THREE.MeshLambertMaterial({ map: repeated(grassTex(), 9000 / 160, 9000 / 160) }));
    m.rotation.x = -Math.PI / 2; m.position.set(cx, w.groundY - 0.4, cz); m.receiveShadow = true; w.scene.add(m);
  }
  /* things that fade when they hide the player from the camera (tall buildings, canopies, gate arch) */
  function occluder(w, obj, mats, shape) { w.occ.push({ obj, mats, shape, op: 1 }); }
  const fadeMat = (m) => { const c = m.clone(); c.transparent = false; return c; };

  /* ------------------------------------------------------------------ shared building blocks ------------------------------------------------------------------ */
  function facadeTex(w, h, o) {
    o = o || {}; const key = `F|${Math.round(w)}x${Math.round(h)}|${JSON.stringify(o)}`;
    return canvasTex(key, w, h, (x, cw, ch) => {
      const floors = o.floors || 3, fh = ch / floors;
      x.fillStyle = o.wall || '#fff0d6'; x.fillRect(0, 0, cw, ch);
      if (o.glass) {
        const gr = x.createLinearGradient(0, 0, cw, ch); gr.addColorStop(0, '#24445f'); gr.addColorStop(1, '#5d93bd'); x.fillStyle = gr; x.fillRect(0, 0, cw, ch);
        x.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = 0; i < cw; i += 20) x.fillRect(i, 0, 1.5, ch); for (let j = 0; j < ch; j += 28) x.fillRect(0, j, cw, 1.5);
        return;
      }
      for (let f = 0; f < floors; f++) {
        const y0 = ch - (f + 1) * fh, ground = f === 0;
        if (ground && o.band) { x.fillStyle = '#f26a21'; x.fillRect(0, y0, cw, fh); x.fillStyle = '#c24e10'; x.fillRect(0, y0, cw, 4); }
        for (let wx = 12; wx < cw - 26; wx += o.pitch || 34) {
          const ww = 20, wy = y0 + fh * 0.26, wh = fh * 0.46, gr = x.createLinearGradient(0, wy, 0, wy + wh);
          gr.addColorStop(0, '#6fa6cf'); gr.addColorStop(1, '#1d3a57'); x.fillStyle = gr; x.fillRect(wx, wy, ww, wh);
          x.fillStyle = 'rgba(255,255,255,0.28)'; x.beginPath(); x.moveTo(wx + 2, wy + wh - 2); x.lineTo(wx + 9, wy + 2); x.lineTo(wx + 13, wy + 2); x.lineTo(wx + 6, wy + wh - 2); x.fill();
          x.fillStyle = ground && o.band ? '#8a3a10' : '#cdbb94'; x.fillRect(wx - 2, wy + wh, ww + 4, 3);
        }
        x.fillStyle = '#e4cfa6'; x.fillRect(0, y0, cw, 3);
      }
      x.fillStyle = '#d6bf92'; x.fillRect(0, 0, cw, 7);
      x.fillStyle = '#f26a21'; for (let f = 1; f < floors; f++) x.fillRect(0, ch - f * fh - 2, cw, 5);   // orange slab lines like the campus photos
    });
  }
  function roofTex(w, d, label) {
    return canvasTex(`R|${Math.round(w)}x${Math.round(d)}|${label || ''}`, Math.min(w, 512), Math.min(d, 512), (x, cw, ch) => {
      x.fillStyle = '#efe0c4'; x.fillRect(0, 0, cw, ch); x.fillStyle = 'rgba(0,0,0,0.07)';
      for (let y = 14; y < ch; y += 18) x.fillRect(6, y, cw - 12, 2);
      if (label) { x.font = `800 ${Math.min(34, cw / (label.length * 0.62))}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(194,78,16,0.9)'; x.fillText(label, cw / 2, ch / 2); }
    });
  }
  function hazardTex() {
    return canvasTex('hazard', 128, 32, (x, w, h) => {
      x.fillStyle = '#2b2b2b'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffc233';
      for (let i = -h; i < w + h; i += 24) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + 12, h); x.lineTo(i + 12 + h, 0); x.lineTo(i + h, 0); x.fill(); }
    });
  }
  /* glowing "GTA-style" mission pad: coloured floor rect, light beam, floating label */
  function addPad(w, r, color, label, o) {
    o = o || {};
    const t = canvasTex(`P|${r.w}x${r.h}|${color}|${o.arrow || ''}|${o.text || ''}`, r.w * 2, r.h * 2, (x, cw, ch) => {
      roundRectPath(x, 6, 6, cw - 12, ch - 12, 16); x.fillStyle = color + '55'; x.fill(); x.lineWidth = 7; x.strokeStyle = color; x.stroke();
      if (o.arrow) {
        x.strokeStyle = color; x.lineWidth = 9; x.lineJoin = 'round'; x.lineCap = 'round';
        const cx = cw / 2, dir = o.arrow === 'up' ? -1 : 1;
        for (let i = 0; i < 2; i++) { const cy = ch / 2 + (i - 0.5) * ch * 0.3; x.beginPath(); x.moveTo(cx - 28, cy - 9 * dir); x.lineTo(cx, cy + 13 * dir); x.lineTo(cx + 28, cy - 9 * dir); x.stroke(); }
      }
    });
    const root = new THREE.Group(); root.position.set(r.x + r.w / 2, 0, r.y + r.h / 2); w.scene.add(root);
    const padM = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); padM.rotation.x = -Math.PI / 2; padM.position.y = (o.y || 0) + 0.7; padM.renderOrder = 3; root.add(padM);
    const beamTex = canvasTex('beam', 4, 128, (x, cw, ch) => { const gr = x.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.9)'); x.fillStyle = gr; x.fillRect(0, 0, cw, ch); });
    const bh = o.beam || 70, beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, bh, 20, 1, true), new THREE.MeshBasicMaterial({ color, map: beamTex, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.scale.set(r.w * 0.44, 1, r.h * 0.44); beam.position.y = (o.y || 0) + bh / 2; beam.renderOrder = 4; root.add(beam);
    if (label) { const s = sprite(label, { size: 52, color: '#fff', bg: color + 'e6', weight: 700, pad: 12, radius: 12, height: o.labelH || 15 }); s.position.y = (o.y || 0) + bh + 14; root.add(s); w.anim.push((tm) => { s.position.y = (o.y || 0) + bh + 14 + Math.sin(tm * 2 + r.x) * 2.5; }); }
    w.anim.push((tm) => { const k = 0.65 + 0.35 * Math.sin(tm * 3 + r.x * 0.1); padM.material.opacity = k; beam.material.opacity = 0.32 + 0.22 * k; });
    return root;
  }
  function addTree(w, x, z, type, r) {
    const grp = new THREE.Group(); grp.position.set(x, 0, z); w.scene.add(grp);
    const mats = [];
    if (type === 'palm') {
      const dark = M('#5a3c24'); let px = 0, py = 0;
      for (let i = 0; i < 7; i++) { const t0 = i / 7, bend = (v) => 7 * v * v; const seg = cyl(grp, bend(t0), i * 12.5, 0, 4.6 - i * 0.3, 4.2 - i * 0.3, 13, i % 2 ? dark : M('#6b4a2b'), 8); seg.rotation.z = -0.1 * (1 - t0); px = bend(t0 + 1 / 7); py = (i + 1) * 12.5; }
      const crown = new THREE.Group(); crown.position.set(px, py, 0); grp.add(crown);
      const frondMat = new THREE.MeshLambertMaterial({ color: '#2a8a4a', side: THREE.DoubleSide }); mats.push(frondMat);
      const frondGeo = new THREE.CylinderGeometry(0.3, 5.2, r * 1.0, 3, 1); frondGeo.rotateZ(-Math.PI / 2); frondGeo.scale(1, 0.18, 1.2); frondGeo.translate(r * 0.5, 0, 0);
      for (let i = 0; i < 9; i++) { const piv = new THREE.Group(); piv.rotation.y = (i / 9) * TAU; const f = new THREE.Mesh(frondGeo, frondMat); f.rotation.z = -0.42 - (i % 2) * 0.22; f.castShadow = true; piv.add(f); crown.add(piv); }
      const nutMat = new THREE.MeshLambertMaterial({ color: '#7a5a2a' }); mats.push(nutMat);
      for (let i = 0; i < 3; i++) { const n = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 6), nutMat); n.position.set(Math.cos(i * 2.1) * 4, -3, Math.sin(i * 2.1) * 4); crown.add(n); }
      occluder(w, grp, mats, { type: 'sphere', c: new THREE.Vector3(x + px, py, z), r: r * 0.85 });
    } else {
      cyl(grp, 0, 0, 0, 5, 3.6, 44, M('#5a3c24'), 8);
      const m1 = new THREE.MeshLambertMaterial({ color: '#2d7a38', flatShading: true }), m2 = new THREE.MeshLambertMaterial({ color: '#3b9446', flatShading: true }); mats.push(m1, m2);
      const blob = (mat, rr, bx, by, bz) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(rr, 1), mat); m.position.set(bx, by, bz); m.castShadow = true; m.receiveShadow = true; grp.add(m); };
      blob(m1, r * 0.66, 0, 62, 0); blob(m2, r * 0.5, -r * 0.36, 70, r * 0.12); blob(m1, r * 0.46, r * 0.34, 56, -r * 0.2); blob(m2, r * 0.4, r * 0.1, 82, r * 0.05);
      occluder(w, grp, mats, { type: 'sphere', c: new THREE.Vector3(x, 66, z), r: r * 0.85 });
    }
  }
  function addBush(parent, x0, z0, w0, d0, h0) {                       // hedge / planter style
    const g2 = new THREE.Group(); parent.add(g2);
    box(g2, x0 + 1, z0 + 1, w0 - 2, d0 - 2, 0, h0 * 0.72, M('#2f7a3a'));
    const top = box(g2, x0 + 3, z0 + 3, w0 - 6, d0 - 6, h0 * 0.55, h0 * 0.45, M('#3f9a4b')); top.scale.y = 1;
    return g2;
  }

  /* ------------------------------------------------------------------ STAGE A (campus gate) ------------------------------------------------------------------ */
  function groundTexA(r) {
    const w = r.w, h = r.h;
    return canvasTex(`G|${r.kind}|${w}x${h}`, Math.min(w, 1600), Math.min(h, 1200), (x, cw, ch) => {
      const sx = cw / w, sy = ch / h; x.scale(sx, sy);
      if (r.kind === 'street') { x.fillStyle = '#4a4a4f'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8e8e0'; for (let i = 0; i < w; i += 80) x.fillRect(i, h / 2 - 2, 40, 4); x.fillStyle = '#6a6a70'; x.fillRect(0, 0, w, 4); }
      else if (r.kind === 'road') {
        x.fillStyle = '#5a5a60'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8e8e0'; x.fillRect(4, 0, 3, h); x.fillRect(w - 7, 0, 3, h);
        for (let y = 0; y < h; y += 50) x.fillRect(w / 2 - 1.5, y, 3, 26);
      } else if (r.kind === 'plaza') {
        x.fillStyle = '#e7d3b1'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d2bb94'; x.lineWidth = 1;
        for (let i = 0; i <= w; i += 40) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let j = 0; j <= h; j += 40) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); }
      } else if (r.kind === 'courtFloor') {
        x.fillStyle = '#2f8f83'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e9f6f3'; x.lineWidth = 3; x.strokeRect(10, 10, w - 20, h - 20);
        x.beginPath(); x.moveTo(w / 2, 10); x.lineTo(w / 2, h - 10); x.stroke(); x.beginPath(); x.arc(w / 2, h / 2, 32, 0, 7); x.stroke();
        x.beginPath(); x.arc(10, h / 2, 60, -Math.PI / 2, Math.PI / 2); x.stroke(); x.beginPath(); x.arc(w - 10, h / 2, 60, Math.PI / 2, Math.PI * 1.5); x.stroke();
      } else if (r.kind === 'clay') {
        x.fillStyle = '#c4663a'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 2; x.strokeRect(14, 14, w - 28, h - 28);
        x.beginPath(); x.moveTo(w / 2, 14); x.lineTo(w / 2, h - 14); x.moveTo(14, h / 2); x.lineTo(w - 14, h / 2); x.stroke();
      } else if (r.kind === 'lane') { x.fillStyle = '#a9835a'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(70,45,20,0.25)'; for (let i = 0; i < 60; i++) x.fillRect((i * 37) % w, (i * 53) % h, 3, 2); }
      else if (r.kind === 'lawnPatch') { x.fillStyle = 'rgba(255,255,255,0.07)'; x.fillRect(0, 0, w, h); }
    });
  }
  function buildStageA(map) {
    const w = newWorld({}); const S = w.scene;
    addBaseGround(w, map.width / 2, map.height / 2);
    // painted ground
    const layer = { street: 0.1, lawnPatch: 0.15, plaza: 0.2, road: 0.25, courtFloor: 0.3, clay: 0.3, lane: 0.3 };
    for (const r of map.ground) {
      const rr = r.kind === 'road' ? { x: r.x - 8, y: r.y, w: r.w + 16, h: r.h, kind: 'road' } : r;
      const m = plane(S, rr.x, rr.y, rr.w, rr.h, layer[r.kind] || 0.2, new THREE.MeshLambertMaterial({ map: groundTexA(rr) })); m.material.polygonOffset = true; m.material.polygonOffsetFactor = -1;
      if (r.kind === 'road') for (let y = r.y; y < r.y + r.h; y += 20) for (const sx of [r.x - 8, r.x + r.w]) box(S, sx, y, 8, 20, 0, 3, M(((y - r.y) / 20) % 2 ? '#111111' : '#f4f4f4'), { noCast: true });   // black/white kerbs
      if (r.kind === 'street') box(S, r.x, r.y - 2, r.w, 3, 0, 2.5, M('#9a9aa2'), { noCast: true });   // pavement edge
      if (r.kind === 'plaza') box(S, r.x - 2, r.y - 2, r.w + 4, 2, 0, 1.5, M('#cdb98f'), { noCast: true });
    }
    for (const s of map.solids) addSolidA(w, s, map);
    for (const t of map.trees) addTree(w, t.x, t.y, t.type, t.r);
    // safe zone marker
    const z = map.zones.find((q) => q.tag === 'safe');
    if (z) addPad(w, { x: z.x, y: z.y, w: z.w, h: z.h }, '#19e0b0', 'SAFE ZONE', { beam: 90, labelH: 17 });
    // main gate sign arch (photo: "M S RAMAIAH UNIVERSITY OF APPLIED SCIENCES" board)
    const gt = map.gate, arch = new THREE.Group(); S.add(arch);
    const beamM = box(arch, gt.x - 18, gt.y - 4, gt.w + 36, 16, 78, 26, M('#f7f3ea'));
    box(arch, gt.x - 18, gt.y - 4, gt.w + 36, 16, 78, 5, M('#c2185b'));
    for (const rot of [0, Math.PI]) signPlane(arch, 'M S RAMAIAH UNIVERSITY', { size: 46, color: '#2b2f8f', weight: 800, pad: 6 }, gt.x + gt.w / 2, 94, gt.y + (rot ? -4.6 : 12.6), gt.w + 4, 15, rot);
    occluder(w, arch, arch.children.map((c) => c.material = fadeMat(c.material)).filter(Boolean), { type: 'box', b: new THREE.Box3(new THREE.Vector3(gt.x - 18, 76, gt.y - 4), new THREE.Vector3(gt.x + gt.w + 18, 106, gt.y + 12)) });
    // outside the wall: a few parked cars on the public street for atmosphere (not solid, outside the playable lane)
    return Object.assign(w, { clamp: { x0: 0, z0: 0, x1: map.width, z1: map.height } });
  }
  const heightByBuilding = (s) => (s.label === 'HOSTEL BLOCK' ? 150 : s.label === 'MAIN BLOCK' || (s.label === '' && s.w >= 200) ? 170 : s.label === 'BLOCK C' ? 140 : s.w === 80 ? 110 : 120);
  function addSolidA(w, s, map) {
    const S = w.scene, cx = s.x + s.w / 2, cz = s.y + s.h / 2;
    switch (s.kind) {
      case 'wall': { const m = M('#eadfc6'); box(S, s.x, s.y, s.w, s.h, 0, 44, m); box(S, s.x - 2, s.y - 2, s.w + 4, s.h + 4, 44, 5, M('#cdbf9f')); break; }
      case 'pillar': box(S, s.x, s.y, s.w, s.h, 0, 78, M('#2b3038')); box(S, s.x - 2, s.y - 2, s.w + 4, s.h + 4, 78, 5, M('#4a5260')); break;
      case 'gateLeaf': {
        box(S, s.x, s.y, s.w, s.h, 4, 34, M('#c9ccd2'), { noCast: false });
        for (let gx = s.x + 5; gx < s.x + s.w - 2; gx += 8) box(S, gx, s.y - 0.5, 2, s.h + 1, 4, 34, M('#2b3038'), { noCast: true }); break;
      }
      case 'desk': {
        box(S, s.x + 4, s.y + 8, s.w - 8, s.h - 12, 0, 16, M('#8a6a48'));
        cyl(S, cx, 0, cz, 1.2, 1.2, 62, M('#444'), 6);
        const um = new THREE.Mesh(new THREE.ConeGeometry(36, 14, 14, 1, true), new THREE.MeshLambertMaterial({ color: '#3b6fb6', side: THREE.DoubleSide })); um.position.set(cx, 66, cz); um.castShadow = true; S.add(um);
        signPlane(S, 'SECURITY', { size: 40, color: '#fff', bg: '#16304f', pad: 8, radius: 6 }, cx, 12, s.y + s.h - 1.5, 30, null, 0); break;
      }
      case 'planter': { cyl(S, cx, 0, cz, s.w / 2, s.w / 2 - 2, 14, M('#c8502b'), 12); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s.w / 2 - 1, 1), new THREE.MeshLambertMaterial({ color: '#3f9a4b', flatShading: true })); b.position.set(cx, 22, cz); b.castShadow = true; S.add(b); break; }
      case 'hedge': addBush(S, s.x, s.y, s.w, s.h, 30); break;
      case 'bikeShed': {
        box(S, s.x, s.y, s.w, s.h, 38, 4, M('#4e5967'));
        for (const [px, pz] of [[s.x + 3, s.y + 3], [s.x + s.w - 6, s.y + 3], [s.x + 3, s.y + s.h - 6], [s.x + s.w - 6, s.y + s.h - 6]]) box(S, px, pz, 3, 3, 0, 38, M('#7b8794'));
        for (let i = 0; i < 4; i++) { const wheel = new THREE.Mesh(new THREE.TorusGeometry(7, 1, 6, 14), M('#222')); wheel.rotation.y = Math.PI / 2; wheel.position.set(s.x + 12 + i * 16, 8, cz + 6); wheel.castShadow = true; S.add(wheel); const w2 = wheel.clone(); w2.position.z = cz - 8; S.add(w2); }
        break;
      }
      case 'bus': {
        const b = new THREE.Group(); S.add(b);
        box(b, s.x, s.y, s.w, s.h, 8, 46, M('#f5b301'));
        box(b, s.x + 2, s.y + 2, s.w - 4, s.h - 4, 54, 3, M('#d99a00'));
        const win = M('#1a2a40');
        for (let i = 0; i < 5; i++) { box(b, s.x - 0.6, s.y + 12 + i * 24, s.w + 1.2, 16, 30, 14, win, { noCast: true }); }
        box(b, s.x + 6, s.y + s.h - 0.8, s.w - 12, 0.8, 28, 20, win, { noCast: true }); // windscreen (front = south)
        box(b, s.x, s.y, s.w, s.h, 8, 4, M('#222'));
        for (const dz of [24, s.h - 26]) for (const sx of [s.x - 2, s.x + s.w - 2]) { const wh = cyl(S, sx + 2, 0, s.y + dz, 9, 9, 6, M('#151515'), 14); wh.rotation.z = Math.PI / 2; wh.position.y = 9; }
        signPlane(b, 'COLLEGE BUS', { size: 40, color: '#fff', bg: '#16304f', pad: 8, radius: 6 }, s.x + s.w + 0.3, 40, cz, 50, null, Math.PI / 2); break;
      }
      case 'fence': {
        const long = s.w > s.h, len = long ? s.w : s.h, ft = canvasTex('fence', 64, 64, (x2) => { x2.strokeStyle = 'rgba(40,48,60,0.95)'; x2.lineWidth = 3; for (let i = -64; i < 128; i += 12) { x2.beginPath(); x2.moveTo(i, 0); x2.lineTo(i + 64, 64); x2.stroke(); x2.beginPath(); x2.moveTo(i + 64, 0); x2.lineTo(i, 64); x2.stroke(); } });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 34), new THREE.MeshBasicMaterial({ map: repeated(ft, len / 24, 34 / 24), transparent: true, side: THREE.DoubleSide, alphaTest: 0.2 }));
        m.position.set(cx, 17, cz); if (!long) m.rotation.y = Math.PI / 2; S.add(m);
        box(S, s.x - 1, s.y - 1, s.w + 2, s.h + 2, 33, 3, M('#303844')); for (let p = 0; p <= len; p += 60) box(S, long ? s.x + Math.min(p, len - 4) : s.x - 1, long ? s.y - 1 : s.y + Math.min(p, len - 4), 4, 4, 0, 36, M('#303844')); break;
      }
      case 'hoop': {
        const top = s.y < 960; box(S, s.x + 3, s.y + 22, 6, 6, 0, 70, M('#222'));
        const bx = s.x < 1000 ? s.x + 10 : s.x - 4; box(S, bx, s.y + 8, 3, 34, 56, 26, M('#f2f2f2')); box(S, bx + (s.x < 1000 ? 3 : -8), s.y + 22, 8, 6, 60, 2, M('#e35d2b')); break;
      }
      case 'plane': {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(6, 4, s.w, 14), M('#d7dde5')); f.rotation.z = Math.PI / 2; f.position.set(cx, 34, cz); f.castShadow = true; S.add(f);
        const nose = new THREE.Mesh(new THREE.ConeGeometry(6, 14, 14), M('#c0392b')); nose.rotation.z = -Math.PI / 2; nose.position.set(s.x + s.w + 7, 34, cz); nose.castShadow = true; S.add(nose);
        box(S, cx - 16, s.y - 8, 26, s.h + 16, 33, 2.5, M('#b4bdc9')); box(S, s.x + 2, cz - 1.2, 16, 2.4, 40, 22, M('#b4bdc9')); box(S, s.x + 2, cz - 8, 12, 16, 40, 2, M('#b4bdc9'));
        box(S, cx - 8, cz - 3, 6, 6, 0, 30, M('#555b66')); signPlane(S, 'DISPLAY AIRCRAFT', { size: 30, color: '#fff', bg: '#16304f', pad: 8, radius: 6 }, cx, 10, s.y + s.h + 14, 44, null, 0); break;
      }
      case 'trunk': break;                                                    // drawn as part of the tree
      case 'building': addBuildingA(w, s); break;
      default: box(S, s.x, s.y, s.w, s.h, 0, 20, M('#ff00ff'));
    }
  }
  function addBuildingA(w, s) {
    const S = w.scene, hgt = heightByBuilding(s), atrium = s.w === 80, floors = Math.max(2, Math.round(hgt / 46));
    const side = (ww, band) => new THREE.MeshLambertMaterial({ map: facadeTex(ww, hgt, { floors, band, glass: atrium }) });
    const mats = [side(s.h, false), side(s.h, false), new THREE.MeshLambertMaterial({ map: roofTex(s.w, s.h, s.label) }), new THREE.MeshLambertMaterial({ color: '#c9b58f' }), side(s.w, true), side(s.w, false)];
    const m = new THREE.Mesh(new THREE.BoxGeometry(s.w, hgt, s.h), mats);
    m.position.set(s.x + s.w / 2, hgt / 2, s.y + s.h / 2); m.castShadow = true; m.receiveShadow = true; S.add(m);
    const par = M('#e4cfa6'); for (const [x, z, ww, dd] of [[s.x, s.y, s.w, 4], [s.x, s.y + s.h - 4, s.w, 4], [s.x, s.y, 4, s.h], [s.x + s.w - 4, s.y, 4, s.h]]) box(S, x, z, ww, dd, hgt, 6, par);
    if (!atrium && s.w > 150) { box(S, s.x + s.w * 0.7, s.y + s.h * 0.25, 30, 22, hgt + 6, 12, M('#b9c0c9')); box(S, s.x + s.w * 0.2, s.y + s.h * 0.55, 16, 16, hgt + 6, 22, M('#9aa6b4')); }   // rooftop units / water tank
    if (s.door === 'east') { box(S, s.x + s.w, s.y + 120, 2.5, 60, 0, 48, M('#6b2f10')); box(S, s.x + s.w, s.y + 117, 4, 66, 48, 4, M('#f26a21')); }
    if (s.label === '' && atrium) {                                                // main block atrium: sign above the glass entrance
      signPlane(S, 'MAIN BLOCK', { size: 56, color: '#fff', bg: '#c24e10', pad: 10, radius: 8, weight: 800 }, s.x + s.w / 2, hgt - 16, s.y + s.h + 0.6, 78, null, 0);
      const doors = M('#0f2338', { transparent: true, opacity: 0.8 }); box(S, s.x + 10, s.y + s.h, 60, 1, 0, 36, doors);
    }
    // fade the tall buildings when they hide the player (only matters if you orbit the camera)
    const fm = mats.map((mm) => fadeMat(mm)); m.material = fm;
    occluder(w, m, fm, { type: 'box', b: new THREE.Box3(new THREE.Vector3(s.x, 0, s.y), new THREE.Vector3(s.x + s.w, hgt + 8, s.y + s.h)) });
  }

  /* ------------------------------------------------------------------ STAGE B: quad + interiors ------------------------------------------------------------------ */
  const PLAZA = '#d6c4aa';
  function balconyFace(len, hgt, floors, letter, courtyard) {
    return canvasTex(`BF|${len}x${hgt}|${floors}|${letter}|${courtyard}`, len, hgt, (x, cw, ch) => {
      const fh = (ch - 28) / floors;
      x.fillStyle = '#f3e7d0'; x.fillRect(0, 0, cw, ch);
      for (let f = 0; f < floors; f++) {
        const y0 = ch - (f + 1) * fh;
        if (courtyard) {
          x.fillStyle = '#6b5a45'; x.fillRect(0, y0 + 6, cw, fh - 14);               // shaded corridor recess
          x.fillStyle = '#8a7656'; for (let i = 0; i < 6; i++) { const dx = 20 + i * (cw - 40) / 6; x.fillRect(dx + 10, y0 + 14, (cw - 40) / 6 - 24, fh - 22); }
          x.fillStyle = '#f26a21'; x.fillRect(0, y0 + fh - 10, cw, 10);                // orange balcony fascia
          x.fillStyle = '#cdd6de'; x.fillRect(0, y0 + fh - 24, cw, 2.5); for (let i = 0; i < cw; i += 16) x.fillRect(i, y0 + fh - 24, 2, 14);   // railing
        } else {
          for (let wx = 14; wx < cw - 30; wx += 40) { const gr = x.createLinearGradient(0, y0 + 14, 0, y0 + fh - 18); gr.addColorStop(0, '#6fa6cf'); gr.addColorStop(1, '#1d3a57'); x.fillStyle = gr; x.fillRect(wx, y0 + 14, 24, fh - 32); }
          x.fillStyle = '#f26a21'; x.fillRect(0, y0 + fh - 8, cw, 8);
        }
      }
      x.fillStyle = '#f26a21'; x.fillRect(0, 0, cw, 28);
      if (courtyard && letter) { x.font = `800 22px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(`${letter} BLOCK`, cw / 2, 15); }
    });
  }
  function buildQuad(area, closed) {
    const w = newWorld({ groundY: 0 }); const S = w.scene;
    addBaseGround(w, area.width / 2, area.height / 2);
    const plazaTex = canvasTex('plazaB', 256, 256, (x, cw, ch) => { x.fillStyle = PLAZA; x.fillRect(0, 0, cw, ch); x.strokeStyle = 'rgba(120,90,60,0.22)'; x.lineWidth = 2; for (let i = 0; i <= cw; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, ch); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(cw, i); x.stroke(); } }, { repeat: true });
    plane(S, 500, 0, 500, area.height, 0.15, new THREE.MeshLambertMaterial({ map: repeated(plazaTex, 500 / 64, area.height / 64) }));
    const gTex = canvasTex('sportsG', 460, 200, (x, cw, ch) => { x.fillStyle = '#c98a52'; x.fillRect(0, 0, cw, ch); x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 3; x.strokeRect(10, 10, cw - 20, ch - 20); x.beginPath(); x.moveTo(cw / 2, 10); x.lineTo(cw / 2, ch - 10); x.stroke(); x.beginPath(); x.arc(cw / 2, ch / 2, 34, 0, 7); x.stroke(); x.font = `800 30px ${FONT}`; x.fillStyle = 'rgba(255,255,255,0.85)'; x.textAlign = 'center'; x.fillText('GROUND', cw / 2, ch / 2 + 62); });
    plane(S, 520, 30, 460, 200, 0.3, new THREE.MeshLambertMaterial({ map: gTex }));
    for (let y = 240; y < 1210; y += 24) for (const x of [494, 1000]) box(S, x, y, 6, 24, 0, 3, M((y / 24) % 2 ? '#222222' : '#ffffff'), { noCast: true });   // kerb
    plane(S, 600, 1222, 300, 12, 0.4, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    // compound wall around the quad + main gate
    const wm = M('#eadfc6'), cap = M('#cdbf9f'), gx0 = 585, gx1 = 915, E = 1500, Hh = 1300;
    box(S, -14, -14, E + 28, 14, 0, 46, wm); box(S, -14, 0, 14, Hh, 0, 46, wm); box(S, E, 0, 14, Hh, 0, 46, wm);
    box(S, -14, Hh, gx0 + 14, 14, 0, 46, wm); box(S, gx1, Hh, E - gx1 + 14, 14, 0, 46, wm);
    for (const px of [gx0 - 12, gx1]) { box(S, px, Hh - 6, 12, 26, 0, 96, M('#c24e10')); box(S, px - 3, Hh - 9, 18, 32, 96, 8, M('#f7f3ea')); }
    box(S, gx0 - 12, Hh - 4, gx1 - gx0 + 24, 20, 78, 30, M('#f7f3ea')); box(S, gx0 - 12, Hh - 4, gx1 - gx0 + 24, 20, 78, 5, M('#c2185b'));
    for (const rot of [0, Math.PI]) signPlane(S, 'MAIN GATE', { size: 60, color: '#2b2f8f', weight: 800, pad: 8 }, 750, 94, Hh + (rot ? -4.6 : 16.6), 150, null, rot);
    // blocks
    for (const s of area.solids) {
      if (s.kind === 'block') addBlock(w, s);
      else if (s.kind === 'canteen') addCanteen(w, s);
      else if (s.kind === 'trunk') addTree(w, s.cx, s.cy, 'tree', 44);
    }
    // sky bridges (3rd floor, glass)
    for (const d of area.decor) if (d.kind === 'bridge') {
      const yb = 182, g2 = new THREE.Group(); S.add(g2);
      box(g2, d.x, d.y, d.w, d.h, yb, 3, M('#8b97a4')); box(g2, d.x, d.y, d.w, 3, yb, 40, M('#6f7c8a')); box(g2, d.x, d.y + d.h - 3, d.w, 3, yb, 40, M('#6f7c8a'));
      box(g2, d.x, d.y, d.w, d.h, yb + 40, 3, M('#8b97a4'));
      const gl = new THREE.Mesh(new THREE.BoxGeometry(d.w, 34, d.h - 4), new THREE.MeshLambertMaterial({ color: '#a9d6ee', transparent: true, opacity: 0.32, depthWrite: false })); gl.position.set(d.x + d.w / 2, yb + 22, d.y + d.h / 2); g2.add(gl);
      for (let px = d.x + 40; px < d.x + d.w - 20; px += 140) box(g2, px, d.y + 18, 6, 6, 0, yb, M('#9aa6b4'));
      signPlane(g2, d.label, { size: 46, color: '#fff', bg: '#16304f', pad: 8, radius: 8 }, d.x + d.w / 2, yb + 52, d.y + d.h / 2 + 22.5, 160, null, 0);
    }
    for (const p of area.portals) { if (closed && closed.has(p.id)) addBarricade(w, p); else addPortalA(w, p, area); }
    return Object.assign(w, { clamp: { x0: 0, z0: 0, x1: area.width, z1: area.height } });
  }
  function addBlock(w, s) {
    const S = w.scene, hgt = 244, W2 = s.side === 'W';      // W blocks face east (+x)
    const plain = (len) => new THREE.MeshLambertMaterial({ map: balconyFace(len, hgt, 4, s.letter, false) });
    const court = new THREE.MeshLambertMaterial({ map: balconyFace(s.h, hgt, 4, s.letter, true) });
    const roof = new THREE.MeshLambertMaterial({ map: canvasTex('roofB' + s.letter, 400, 300, (x, cw, ch) => { x.fillStyle = '#cf7d70'; x.fillRect(0, 0, cw, ch); x.fillStyle = '#dd958a'; x.fillRect(16, 16, cw - 32, ch - 32); x.fillStyle = 'rgba(255,255,255,0.92)'; x.font = `800 140px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s.letter, cw / 2, ch / 2 - 12); x.font = `700 40px ${FONT}`; x.fillText('BLOCK', cw / 2, ch / 2 + 78); }) });
    const mats = [W2 ? court : plain(s.h), W2 ? plain(s.h) : court, roof, new THREE.MeshLambertMaterial({ color: '#b69e86' }), plain(s.w), plain(s.w)].map(fadeMat);
    const m = new THREE.Mesh(new THREE.BoxGeometry(s.w, hgt, s.h), mats); m.position.set(s.x + s.w / 2, hgt / 2, s.y + s.h / 2); m.castShadow = true; m.receiveShadow = true; S.add(m);
    for (const [x, z, ww, dd] of [[s.x, s.y, s.w, 5], [s.x, s.y + s.h - 5, s.w, 5], [s.x, s.y, 5, s.h], [s.x + s.w - 5, s.y, 5, s.h]]) box(S, x, z, ww, dd, hgt, 8, M('#e8b0a6'));
    box(S, s.x + 30, s.y + 40, 40, 30, hgt + 8, 18, M('#aab4bf')); box(S, s.x + s.w - 90, s.y + s.h - 80, 26, 26, hgt + 8, 28, M('#9aa6b4'));
    // doorway on the courtyard side
    const fx = W2 ? s.x + s.w : s.x - 3, cz = s.y + s.h / 2;
    box(S, fx, cz - 34, 3, 68, 0, 46, M('#3b2a1f')); box(S, fx - (W2 ? 0 : 1), cz - 38, 4, 76, 46, 6, M('#f26a21'));
    occluder(w, m, mats, { type: 'box', b: new THREE.Box3(new THREE.Vector3(s.x, 0, s.y), new THREE.Vector3(s.x + s.w, hgt + 8, s.y + s.h)) });
  }
  function addCanteen(w, s) {
    const S = w.scene, hgt = 70;
    box(S, s.x, s.y, s.w, s.h, 0, 4, M('#b8bfc6'));
    for (let x = s.x + 14; x < s.x + s.w; x += 62) box(S, x, s.y + 8, 8, 8, 0, hgt, M('#9aa6b4'));
    for (let x = s.x + 14; x < s.x + s.w; x += 62) box(S, x, s.y + s.h - 16, 8, 8, 0, hgt, M('#9aa6b4'));
    box(S, s.x - 8, s.y - 8, s.w + 16, s.h + 16, hgt, 6, M('#cfd5da')); box(S, s.x - 8, s.y + s.h + 2, s.w + 16, 6, hgt - 14, 20, M('#f26a21'));
    for (let i = 0; i < 4; i++) box(S, s.x + 30 + i * 74, s.y + 60, 56, 30, 0, 14, M('#b08a5a'));
    for (let i = 0; i < 4; i++) box(S, s.x + 30 + i * 74, s.y + 130, 56, 30, 0, 14, M('#b08a5a'));
    box(S, s.x + 10, s.y + 190, s.w - 20, 40, 0, 26, M('#6f7c8a'));
    signPlane(S, 'CANTEEN', { size: 78, color: '#fff', bg: '#f26a21', weight: 800, pad: 14, radius: 10 }, s.x + s.w / 2, hgt - 4, s.y + s.h + 8.5, 190, null, 0);
  }
  function addPortalA(w, p, area) {
    if (p.kind === 'door') {
      const blk = area.solids.find((s) => s.letter === p.letter), west = blk.side === 'W';
      addPad(w, { x: p.x, y: p.y, w: p.w, h: p.h }, '#2bb8ff', `${p.letter} BLOCK`, { beam: 80, labelH: 16 });
    } else addPad(w, { x: p.x, y: p.y, w: p.w, h: p.h }, '#2bb8ff', p.label, {});
  }

  function floorY(f) { return -(f * 70 + 20); }
  function buildInterior(a, closed) {
    const IW = a.width, WALK = a.bounds.h, f = a.floor;
    const w = newWorld({ groundY: floorY(f), sun: 1.0, hemi: 0.82, fog: '#e8d8c0', fogNear: 1300, fogFar: 3400 }); const S = w.scene;
    addBaseGround(w, IW / 2, 900);
    const gy = floorY(f);
    // courtyard far below: plaza strip + trees + the facing block
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(190, 1500), new THREE.MeshLambertMaterial({ color: PLAZA })); strip.rotation.x = -Math.PI / 2; strip.position.set(655, gy + 0.2, 1200); strip.receiveShadow = true; S.add(strip);
    for (let x = 80; x < IW; x += 170) { const tr = new THREE.Group(); tr.position.set(x, gy, 540 + (x % 3) * 30); cyl(tr, 0, 0, 0, 5, 3.6, 40, M('#5a3c24'), 7); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(34, 1), new THREE.MeshLambertMaterial({ color: '#2d7a38', flatShading: true })); b.position.y = 62; b.castShadow = true; tr.add(b); S.add(tr); }
    const farH = 260 + Math.abs(gy) * 0.0, far = new THREE.Mesh(new THREE.BoxGeometry(IW + 600, 4 * 70 + 6, 140), new THREE.MeshLambertMaterial({ map: balconyFace(1024, 280, 4, '', true) }));
    far.position.set(IW / 2, gy + (4 * 70 + 6) / 2, 1280); far.rotation.y = Math.PI; far.castShadow = true; far.receiveShadow = true; S.add(far);
    // slab + floor surfaces
    const slabTop = 0, ZN = 30, ZS = WALK + 12;
    box(S, 0, ZN, IW, ZS - ZN, -16, 16, M('#c9bda5')); box(S, 0, WALK, IW, 12, -16, 16, M('#f26a21'));               // orange curved balcony edge
    box(S, 0, WALK + 12, IW, 2, -26, 10, M('#d8d0c0'));
    const tile = canvasTex('corridor', 128, 128, (x, cw, ch) => { x.fillStyle = '#f1e6cf'; x.fillRect(0, 0, cw, ch); x.strokeStyle = 'rgba(120,90,50,0.16)'; x.lineWidth = 2; x.strokeRect(0, 0, cw, ch); x.strokeStyle = 'rgba(120,90,50,0.07)'; x.beginPath(); x.moveTo(0, ch / 2); x.lineTo(cw, ch / 2); x.moveTo(cw / 2, 0); x.lineTo(cw / 2, ch); x.stroke(); }, { repeat: true });
    plane(S, 20, 270, IW - 40, WALK - 270, 0.1, new THREE.MeshLambertMaterial({ map: repeated(tile, (IW - 40) / 50, (WALK - 270) / 50) }));
    plane(S, 0, ZN, IW, 240, 0.08, new THREE.MeshLambertMaterial({ color: '#d9c9a6' }));
    const wood = canvasTex('roomFloor', 128, 128, (x, cw, ch) => { x.fillStyle = '#f2e9d6'; x.fillRect(0, 0, cw, ch); x.strokeStyle = 'rgba(140,100,60,0.18)'; x.lineWidth = 2; for (let i = 0; i < cw; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, ch); x.stroke(); } }, { repeat: true });
    for (const z of a.rooms) plane(S, z.x, z.y, z.w, z.h + 8, 0.2, new THREE.MeshLambertMaterial({ map: repeated(wood, z.w / 64, (z.h + 8) / 64) }));
    // walls
    const wallM = M('#ecdfc4'), wallDk = M('#d3c4a2'), core = canvasTex('core', 128, 128, (x, cw, ch) => { x.fillStyle = '#d8c5a2'; x.fillRect(0, 0, cw, ch); x.fillStyle = 'rgba(120,90,50,0.22)'; for (let i = 6; i < ch; i += 10) x.fillRect(0, i, cw, 3); });
    for (const s of a.solids) {
      if (s.kind === 'wall') {
        const outer = s.w >= IW - 1 || s.h > 300 || s.w >= 1000 || (s.h >= 400 && s.w <= 20);
        const hgt = outer ? 112 : 70, mm = outer ? M('#e6d7b8') : wallM;
        if (outer) { const mesh = box(S, s.x, s.y, s.w, s.h, 0, hgt, fadeMat(mm)); box(S, s.x - 1, s.y - 1, s.w + 2, s.h + 2, hgt, 4, wallDk); if (s.w >= IW - 1) occluder(w, mesh, [mesh.material], { type: 'box', b: new THREE.Box3(new THREE.Vector3(s.x, 0, s.y), new THREE.Vector3(s.x + s.w, hgt + 4, s.y + s.h)) }); }
        else { box(S, s.x, s.y, s.w, s.h, 0, hgt, mm); box(S, s.x - 0.5, s.y - 0.5, s.w + 1, s.h + 1, hgt, 3, wallDk); }
      } else if (s.kind === 'stairCore') {
        const mesh = box(S, s.x, s.y, s.w, s.h, 0, 104, new THREE.MeshLambertMaterial({ map: repeated(core, 1, 1) })); mesh.material = fadeMat(mesh.material);
        occluder(w, mesh, [mesh.material], { type: 'box', b: new THREE.Box3(new THREE.Vector3(s.x, 0, s.y), new THREE.Vector3(s.x + s.w, 106, s.y + s.h)) });
        signPlane(S, 'STAIRS', { size: 52, color: '#8a7550', bg: '#f3ead6', pad: 10, radius: 8, weight: 800 }, s.x + s.w / 2, 60, s.y + s.h + 0.6, 66, null, 0);
      } else if (s.kind === 'railing') {
        box(S, s.x, s.y + 2, s.w, 3, 26, 3, M('#aeb8c2')); box(S, s.x, s.y + 3, s.w, 1.5, 12, 1.5, M('#cdd6de'));
        for (let x = s.x; x < s.x + s.w; x += 36) box(S, x, s.y + 1, 3.5, 6, 0, 28, M('#d5dde4'));
        const gl = new THREE.Mesh(new THREE.BoxGeometry(s.w, 14, 1), new THREE.MeshLambertMaterial({ color: '#b8dcef', transparent: true, opacity: 0.25, depthWrite: false })); gl.position.set(s.x + s.w / 2, 18, s.y + 4); S.add(gl);
      }
    }
    // door lintels + plates (read these to find your room!)
    for (const z of a.rooms) {
      box(S, z.doorX - 32, 262, 64, 8, 46, 24, wallM); box(S, z.doorX - 33, 261, 66, 10, 70, 3, wallDk);
      const dm = new THREE.Mesh(new THREE.PlaneGeometry(58, 19), new THREE.MeshBasicMaterial({ map: labelTex(z.id, { size: 64, color: '#fff', bg: '#16304f', weight: 800, pad: 8, radius: 8, border: '#f26a21' }), transparent: true })); dm.position.set(z.doorX, 58, 270.3); S.add(dm);
      box(S, z.doorX - 32, 262, 3, 8, 0, 46, M('#f26a21')); box(S, z.doorX + 29, 262, 3, 8, 0, 46, M('#f26a21'));       // door frame posts
    }
    // furniture
    const deskTop = M('#c9a36b'), deskDk = M('#8a6a48'), tdesk = M('#a77d49');
    for (const d of a.decor) {
      if (d.kind === 'desk') { box(S, d.x, d.y, d.w, d.h, 11, 3, deskTop); box(S, d.x + 2, d.y + 2, 3, 3, 0, 11, deskDk); box(S, d.x + d.w - 5, d.y + 2, 3, 3, 0, 11, deskDk); box(S, d.x + 2, d.y + d.h - 5, 3, 3, 0, 11, deskDk); box(S, d.x + d.w - 5, d.y + d.h - 5, 3, 3, 0, 11, deskDk); box(S, d.x + 8, d.y + d.h + 3, 22, 14, 7, 2.5, M('#3b6fb6')); box(S, d.x + 8, d.y + d.h + 14, 22, 2.5, 7, 14, M('#3b6fb6')); }
      else if (d.kind === 'teacherDesk') { box(S, d.x, d.y, d.w, d.h, 0, 16, tdesk); box(S, d.x - 1, d.y - 1, d.w + 2, d.h + 2, 16, 2, M('#8f6a3a')); }
      else if (d.kind === 'board') { box(S, d.x - 3, d.y - 4, d.w + 6, 3, 22, 38, M('#c9bda5')); box(S, d.x, d.y - 1.2, d.w, 2, 25, 32, M('#2f5b45')); }
    }
    // portals
    for (const p of a.portals) {
      if (closed.has(p.id)) { addBarricade(w, p); continue; }
      if (p.kind === 'stairs') {
        const up = p.dir === 'up'; addPad(w, { x: p.x, y: p.y, w: p.w, h: p.h }, up ? '#19e0b0' : '#ff8a1f', p.label, { arrow: up ? 'up' : 'down', beam: 64, labelH: 13 });
        for (let i = 0; i < 6; i++) box(S, p.x + 4, p.y + 3 + i * 8, p.w - 8, 5, 0, 0.6, M('#c9b78f'), { noCast: true });
      } else if (p.kind === 'exit') addPad(w, { x: p.x, y: p.y, w: p.w, h: p.h }, '#2bb8ff', 'EXIT TO COURTYARD', { beam: 70, labelH: 14 });
      else if (p.kind === 'bridge') addPad(w, { x: p.x, y: p.y, w: p.w, h: p.h }, '#2bb8ff', p.label, { beam: 70, labelH: 14 });
    }
    if (f === 3) {                                                // glass sky-bridge tube leaving the balcony
      box(S, 592, WALK, 126, 90, -4, 4, M('#8b97a4')); const gl = new THREE.Mesh(new THREE.BoxGeometry(126, 42, 90), new THREE.MeshLambertMaterial({ color: '#a9d6ee', transparent: true, opacity: 0.3, depthWrite: false })); gl.position.set(655, 24, WALK + 45); S.add(gl);
      box(S, 590, WALK, 4, 90, 0, 44, M('#6f7c8a')); box(S, 716, WALK, 4, 90, 0, 44, M('#6f7c8a')); box(S, 590, WALK, 130, 90, 44, 3, M('#6f7c8a'));
    }
    if (f === 0) for (let i = 0; i < 5; i++) box(S, 596, WALK + 12 + i * 8, 118, 8, -4 - i * 4, 4, M('#cdbb94'));   // front steps down to the courtyard
    return Object.assign(w, { clamp: { x0: 0, z0: 0, x1: IW, z1: WALK } });
  }
  function addBarricade(w, p) {
    const S = w.scene, hz = hazardTex(), m = new THREE.MeshLambertMaterial({ map: repeated(hz, p.w / 40, 1) });
    box(S, p.x, p.y + p.h / 2 - 5, p.w, 10, 6, 22, m); for (const px of [p.x + 2, p.x + p.w - 6]) box(S, px, p.y + p.h / 2 - 4, 4, 8, 0, 34, M('#2b2b2b'));
    const s = sprite('CLOSED', { size: 52, color: '#fff', bg: '#d11f2f', pad: 10, radius: 10, height: 14 }); s.position.set(p.x + p.w / 2, 46, p.y + p.h / 2); S.add(s);
  }

  /* ------------------------------------------------------------------ camera, occlusion, frame ------------------------------------------------------------------ */
  const ray = new THREE.Ray(), tmp = new THREE.Vector3(), sph = new THREE.Sphere();
  function occlusion(world, dt) {
    const o = camPos, tgt = tmp.copy(camTarget), len = o.distanceTo(tgt);
    ray.origin.copy(o); ray.direction.copy(tgt).sub(o).normalize();
    const hit = new THREE.Vector3();
    for (const e of world.occ) {
      let block = false;
      if (e.shape.type === 'sphere') { sph.set(e.shape.c, e.shape.r); block = !!ray.intersectSphere(sph, hit) && hit.distanceTo(o) < len - 4; }
      else block = !!ray.intersectBox(e.shape.b, hit) && hit.distanceTo(o) < len - 4;
      const want = block ? 0.16 : 1; e.op += (want - e.op) * (1 - Math.exp(-9 * dt));
      const tr = e.op < 0.985;
      for (const m of e.mats) { m.opacity = e.op; if (m.transparent !== tr) { m.transparent = tr; m.depthWrite = !tr; m.needsUpdate = true; } }
    }
  }
  function placeCamera(dt, px, pz) {
    const k = snap ? 1 : 1 - Math.exp(-7 * dt);
    camTarget.x += (px - camTarget.x) * k; camTarget.z += (pz - camTarget.z) * k; camTarget.y = 18;
    const cp = Math.cos(V.pitch), d = V.dist;
    camPos.set(camTarget.x + Math.sin(V.yaw) * cp * d, camTarget.y + Math.sin(V.pitch) * d, camTarget.z + Math.cos(V.yaw) * cp * d);
    camera.position.copy(camPos); camera.lookAt(camTarget);
  }

  function getWorld(key, build) {
    let w = worlds.get(key); if (!w) { w = build(); worlds.set(key, w); }
    return w;
  }
  function begin(key, build) {
    if (!init()) return null;
    const now = performance.now(); let dt = Math.min(0.05, Math.max(0.001, (now - (lastT || now)) / 1000)); lastT = now;
    const w = getWorld(key, build);
    if (key !== worldKey) { worldKey = key; snap = true; }
    for (const rig of [playerRig, guardRig]) if (rig.root.parent !== w.scene) w.scene.add(rig.root);
    return { w, dt, t: now / 1000 };
  }
  function finish(ctxs, w, dt, t, px, pz) {
    placeCamera(dt, px, pz); snap = false;
    w.sun.position.copy(camTarget).add(w.sunOffset); w.sun.target.position.copy(camTarget);
    for (const fn of w.anim) fn(t);
    occlusion(w, dt);
    renderer.render(w.scene, camera);
    glCanvas.style.visibility = 'visible'; V.drawn = true;
  }
  function posePlayer(p, dt) { poseRig(playerRig, p.x, p.y, p.heading, p.walkPhase, p.moving, p.running, dt, p.hidden); }

  /* ------------------------------------------------------------------ public API ------------------------------------------------------------------ */
  CSim.View3D = {
    available: () => !V.failed && (V.ready || (typeof WebGLRenderingContext !== 'undefined')),
    active: () => V.enabled && !V.failed && (V.ready || init()),
    toggle() { V.enabled = !V.enabled; if (!V.enabled) CSim.Player.viewYaw = 0; },
    hint: () => (V.enabled && !V.failed ? 'Drag mouse / Q R: orbit camera   |   Wheel: zoom   |   F4: classic 2D view' : 'F4: 3D view'),
    /* call once per update tick from a gameplay scene */
    update(input, dt) {
      if (input.wasPressed('F4')) this.toggle();
      if (!(V.enabled && !V.failed && V.ready)) { CSim.Player.viewYaw = 0; return; }
      const m = input.mouse;
      if (input.isDown('KeyQ')) V.yaw -= 1.8 * dt; if (input.isDown('KeyR')) V.yaw += 1.8 * dt;
      if (m.down && (m.dx || m.dy)) { V.yaw -= m.dx * 0.0065; V.pitch = clamp(V.pitch + m.dy * 0.004, 0.55, 1.3); }
      if (m.wheel) V.dist = clamp(V.dist * Math.exp(m.wheel * 0.0012), 230, 760);
      V.yaw = ((V.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
      CSim.Player.viewYaw = V.yaw;
    },
    endFrame() { if (glCanvas && !V.drawn) glCanvas.style.visibility = 'hidden'; V.drawn = false; },
    /* Stage A (the gate). scene = the Level1Scene */
    renderLevel1(sc) {
      const map = sc.map, ctxs = begin('level1', () => buildStageA(map)); if (!ctxs) return false;
      const { w, dt, t } = ctxs;
      posePlayer(sc.player, dt); guardRig.root.visible = true;
      const gd = sc.guard, moving = gd._wp3 !== gd.walkPhase; gd._wp3 = gd.walkPhase;
      poseRig(guardRig, gd.x, gd.y, gd.facing, gd.walkPhase, moving, gd.state === 'CHASE', dt, false, { PATROL: '#ffd23a', RETURN: '#ffd23a', SUSPICIOUS: '#ff9a28', SEARCH: '#ff9a28', CHASE: '#ff3b4e' }[gd.state]);
      for (const o of [markers.cone, markers.edge, markers.aware, markers.q, markers.ex]) if (o.parent !== w.scene) w.scene.add(o);
      updateCone(gd, map, true);
      const alert = gd.state === 'CHASE', susp = gd.state === 'SUSPICIOUS' || gd.state === 'SEARCH';
      markers.q.visible = susp; markers.ex.visible = alert;
      const bob = Math.sin(t * 7) * 2.2, sc2 = alert ? 1 + 0.12 * Math.sin(t * 14) : 1;
      for (const s of [markers.q, markers.ex]) { s.position.set(gd.x, 78 + bob, gd.y); s.scale.setScalar(1); }
      markers.ex.scale.multiplyScalar(sc2 * 1.0);
      finish(ctxs, w, dt, t, sc.player.x, sc.player.y); return true;
    },
    /* Stage B (quad + block floors). scene = the StageBScene */
    renderArea(sc) {
      const a = sc.area, closedKey = [...sc.closed].sort().join(','), key = `${a.id}|${closedKey}`;
      const ctxs = begin(key, () => (a.kind === 'quad' ? buildQuad(a, sc.closed) : buildInterior(a, sc.closed))); if (!ctxs) return false;
      const { w, dt, t } = ctxs;
      guardRig.root.visible = false; posePlayer(sc.player, dt);
      for (const o of [markers.cone, markers.edge, markers.aware, markers.q, markers.ex]) if (o.parent) o.parent.remove(o);
      finish(ctxs, w, dt, t, sc.player.x, sc.player.y); return true;
    },
    _debug: () => ({ V, worlds }),
  };
})(globalThis);
