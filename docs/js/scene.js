// 3D-сцени (three.js r128). Hero: стрічка стріму → ножиці → вертикальні кліпи. Icon: об'ємний значок програми.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T3 = window.THREE;
  const mount = (id, build) => {
    const cv = document.getElementById(id); if (!cv) return;
    // без інтернету чи WebGL: телефони на CSS 3D замість сцени
    const fail = () => {
      const box = cv.parentElement; box.classList.add('no3d'); if (id !== 'hero3d') return;
      const d = document.createElement('div'); d.className = 'flat'; d.innerHTML = '<canvas width="324" height="576"></canvas>'.repeat(3); box.append(d);
      const o = [{ game: 'run', hook: 'Один стрибок до фінішу' }, { layout: 'split', theme: 'box', hook: 'Чат знав усе наперед', look: 1, pct: 32 }, { game: 'lava', theme: 'neon', hook: 'Лава знову перемогла', look: 2 }];
      const paint = t => [...d.children].forEach((c, i) => Clip.draw(c, o[i], t + i * 2));
      Clip.ready.then(() => { paint(1); if (!still) setInterval(() => { if (!document.hidden && scrollY < innerHeight) paint(performance.now() / 1000); }, 80); });
    };
    if (!T3) return fail();
    let r; try { r = new T3.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'low-power' }); } catch (e) { return fail(); }
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); r.outputEncoding = T3.sRGBEncoding; r.localClippingEnabled = true;
    const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(32, 1, .1, 80);
    scene.add(new T3.HemisphereLight(0xcfd8ff, 0x3a1626, .75));
    const key = new T3.DirectionalLight(0xffffff, .95); key.position.set(-4, 7, 8); scene.add(key);
    const rim = new T3.PointLight(0xff5a6a, 1.1, 30); rim.position.set(5, -2, 5); scene.add(rim);
    const tick = build(scene, cam, cv, r);
    let on = true, raf = 0, last = 0, t = 0;
    const size = () => { const b = cv.parentElement.getBoundingClientRect(); if (!b.width || !b.height) return; r.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; tick.size && tick.size(b.width, b.height); cam.updateProjectionMatrix(); if (still) { tick(3, 0); r.render(scene, cam); } };
    const loop = now => { raf = 0; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; t += dt; tick(t, dt); r.render(scene, cam); if (on && !document.hidden) raf = requestAnimationFrame(loop); };
    const go = () => { if (!still && on && !raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    const ro = new ResizeObserver(size); ro.observe(cv.parentElement); size();
    const io = new IntersectionObserver(e => { on = e[0].isIntersecting; go(); }); io.observe(cv);
    document.addEventListener('visibilitychange', go); go();
  };
  const rrect = (w, h, r) => { const s = new T3.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const slab = (w, h, r, d, b = .02) => { const g = new T3.ExtrudeGeometry(rrect(w, h, r), { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, -d / 2); return g; };
  const face = (w, h, r) => { const g = new T3.ShapeGeometry(rrect(w, h, r), 10), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; };
  const std = (color, metalness = .1, roughness = .4) => new T3.MeshStandardMaterial({ color: new T3.Color(color).convertSRGBToLinear(), metalness, roughness });
  const tex = cv => { const x = new T3.CanvasTexture(cv); x.encoding = T3.sRGBEncoding; x.minFilter = T3.LinearFilter; x.generateMipmaps = false; return x; };

  mount('hero3d', (scene, cam, cv) => {
    const world = new T3.Group(); scene.add(world);
    const GAP = 2.02, N = 9, clip = new T3.Plane(new T3.Vector3(-1, 0, 0), 0);
    // стрічка 16:9
    const names = ['run', 'lava', 'farm', 'cave'], ftex = names.map((n, i) => { const c = document.createElement('canvas'); c.width = 480; c.height = 270; return { n, i, c, x: tex(c) }; });
    const paintFrames = () => ftex.forEach(f => { const c = f.c.getContext('2d'); Clip.cover(c, Clip.img[f.n], 0, 0, 480, 270); Clip.cam(c, 14, 150, 142, 106, f.i * 1.3, 0); c.fillStyle = '#ff3b4e'; c.fillRect(404, 14, 62, 26); c.fillStyle = '#fff'; c.font = '700 17px "Segoe UI",sans-serif'; c.fillText('LIVE', 416, 33); f.x.needsUpdate = true; });
    const body = slab(1.86, 1.1, .1, .1), scr = face(1.78, 1.0, .07), dark = std(0x232838, .3, .45); dark.clippingPlanes = [clip]; dark.clipShadows = false; dark.side = T3.DoubleSide;
    const strip = []; for (let i = 0; i < N; i++) { const g = new T3.Group(), f = ftex[i % 4]; g.add(new T3.Mesh(body, dark)); const m = new T3.Mesh(scr, new T3.MeshBasicMaterial({ map: f.x, clippingPlanes: [clip] })); m.position.z = .075; g.add(m); world.add(g); strip.push(g); }
    // ножиці
    const sc = new T3.Group(); world.add(sc); sc.position.set(0, 1.12, 0);
    const steel = std(0xe4e8f2, .55, .25), red = std(0xff4d5e, .05, .32);
    const half = s => { const g = new T3.Group(), b = new T3.Shape(); b.moveTo(-.17, .3); b.lineTo(.17, .3); b.lineTo(.15, -.5); b.quadraticCurveTo(.1, -1.7, -.13 * s, -2.25); b.quadraticCurveTo(-.15, -1.2, -.17, .3);
      const bg = new T3.ExtrudeGeometry(b, { depth: .05, bevelEnabled: true, bevelSize: .015, bevelThickness: .02, bevelSegments: 2 }); const m = new T3.Mesh(bg, steel); m.position.z = s * .15 - .025; g.add(m);
      const arm = new T3.Mesh(slab(.24, .7, .1, .12, .03), red); arm.position.set(-s * .12, .55, s * .1); arm.rotation.z = s * .32; g.add(arm);
      const ring = new T3.Mesh(new T3.TorusGeometry(.36, .1, 14, 40), red); ring.scale.set(.86, 1.12, 1); ring.position.set(-s * .4, 1.16, s * .06); ring.rotation.z = s * .25; g.add(ring); return g; };
    const A = half(1), B = half(-1); sc.add(A, B); const pin = new T3.Mesh(new T3.CylinderGeometry(.11, .11, .46, 24), std(0xffc08a, .5, .3)); pin.rotation.x = Math.PI / 2; sc.add(pin);
    // кліпи
    const OPT = [{ game: 'run', theme: 'classic', hook: 'Один стрибок до фінішу', look: 0 }, { layout: 'split', filler: 'sand', theme: 'box', hook: 'Чат знав усе наперед', look: 1, pct: 32 }, { game: 'cave', theme: 'neon', hook: 'Найдовше падіння', look: 2, words: ['Лечу', 'вниз', 'уже', 'хвилину'] }, { layout: 'split', filler: 'slime', theme: 'wiggle', hook: 'Він це сказав в ефірі', look: 0, pct: 32 }, { game: 'lava', theme: 'pop', hook: 'Лава знову перемогла', look: 1, words: ['Як', 'так,', 'я', 'ж', 'стрибав'] }];
    const pb = slab(1.3, 2.3, .16, .12, .03), ps = face(1.22, 2.17, .12), shell = [0xe8394c, 0x7a4df0, 0x1fa3b0, 0xf07a2b, 0x2f9e5f].map(x => std(x, .25, .35));
    const phones = OPT.map((o, i) => { const c = document.createElement('canvas'); c.width = 324; c.height = 576; const x = tex(c), g = new T3.Group(); g.add(new T3.Mesh(pb, shell[i])); const m = new T3.Mesh(ps, new T3.MeshBasicMaterial({ map: x })); m.position.z = .095; g.add(m); world.add(g); return { o, c, x, g, i }; });
    let mx = 0, my = 0, sx = 0, sy = 0, wide = true, turn = 0;
    addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
    let ok = false; Clip.ready.then(() => { paintFrames(); phones.forEach(p => { Clip.draw(p.c, p.o, 1 + p.i); p.x.needsUpdate = true; }); ok = true; });
    const f = (t, dt) => {
      const run = t * .42;
      strip.forEach((g, i) => { const x = ((i * GAP + run * GAP) % (N * GAP)); g.position.set(x - (N - 1.4) * GAP, 0, 0); g.position.y = Math.sin(g.position.x * .5) * .07; g.rotation.y = 0; });
      const beat = (run * 1) % 1, op = .12 + .2 * Math.abs(Math.cos(beat * Math.PI)); A.rotation.z = op; B.rotation.z = -op; sc.position.y = 1.12 + .05 * Math.sin(t * 2);
      phones.forEach(p => { const n = phones.length, q = ((run / 1.6 + p.i / 1) % n) / n, e = Math.min(1, q * 7), s = e * e * (3 - 2 * e), out = Math.max(0, (q - .9) * 10);
        p.g.position.set(.9 + q * 10.2, .6 * s + Math.sin(q * Math.PI) * .7 + Math.sin(t + p.i) * .04, .5 + Math.sin(q * Math.PI) * 1.5);
        p.g.rotation.set(0, -.62 + q * .95 + Math.sin(t * .6 + p.i) * .05, (1 - s) * -.9 + .03); p.g.scale.setScalar(Math.max(.001, (.3 + 1.02 * s) * (1 - out))); });
      if (ok) { const p = phones[turn++ % phones.length]; Clip.draw(p.c, p.o, t + p.i * 2); p.x.needsUpdate = true; }
      sx += (mx - sx) * .05; sy += (my - sy) * .05; world.rotation.y = -.1 + sx * .3; world.rotation.x = .05 + sy * .16;
    };
    f.size = (w, h) => { wide = innerWidth > 900; if (wide) { cam.position.set(0, .55, 13.5); cam.lookAt(0, .55, 0); const half = Math.tan(16 * Math.PI / 180) * 13.5 * w / h; world.scale.setScalar(Math.min(1, half / 6.4)); world.position.set(half * .03, -1.3, 0); } else { cam.position.set(0, .4, 13); cam.lookAt(0, .4, 0); const half = Math.tan(16 * Math.PI / 180) * 13 * w / h; world.scale.setScalar(Math.min(1.15, Math.max(.72, half / 3.4))); world.position.set(-half * .42, -.45, 0); } };
    return f;
  });

  mount('icon3d', (scene, cam, cv) => {
    const g = new T3.Group(); scene.add(g); cam.position.set(0, 0, 9.5);
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 256, 256); gr.addColorStop(0, '#ffb21a'); gr.addColorStop(1, '#ff5a1f'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    g.add(new T3.Mesh(slab(3.6, 3.6, .85, .5, .1), std(0xff7a1f, .15, .35))); const f0 = new T3.Mesh(face(3.62, 3.62, .85), new T3.MeshStandardMaterial({ map: tex(c), roughness: .4 })); f0.position.z = .355; g.add(f0);
    // логотип HotForge: кліп, розрізаний навскіс; координати — з малюнка логотипа 512×512
    const K = .0075, X = v => (v - 256) * K, Y = v => (256 - v) * K, top = new T3.Group(), bot = new T3.Group(); g.add(top, bot);
    const part = (box, color, z, d, b, draw) => { const s = new T3.Shape(); draw(s); const m = new T3.Mesh(new T3.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: .03, bevelSegments: 3, curveSegments: 10 }), std(color, 0, .35)); m.position.z = z; box.add(m); return m; };
    part(top, 0xfbf4ec, .4, .12, .02, s => { s.moveTo(X(156), Y(74)); s.lineTo(X(300), Y(74)); s.quadraticCurveTo(X(334), Y(74), X(334), Y(108)); s.lineTo(X(334), Y(192)); s.lineTo(X(122), Y(288)); s.lineTo(X(122), Y(108)); s.quadraticCurveTo(X(122), Y(74), X(156), Y(74)); });
    part(top, 0xff6a1f, .58, .06, .05, s => { s.moveTo(X(208), Y(126)); s.lineTo(X(276), Y(166)); s.lineTo(X(208), Y(206)); s.closePath(); });
    part(bot, 0x2a1408, .4, .12, .02, s => { s.moveTo(X(380), Y(222)); s.lineTo(X(380), Y(404)); s.quadraticCurveTo(X(380), Y(438), X(346), Y(438)); s.lineTo(X(202), Y(438)); s.quadraticCurveTo(X(168), Y(438), X(168), Y(404)); s.lineTo(X(168), Y(318)); s.closePath(); });
    const dash = [[206, 362, 128, 0xfbf4ec], [206, 396, 80, 0xffb21a]].map(([l, y, w, col]) => { const b = new T3.Mesh(slab(w * K, .15, .07, .06, .02), std(col, 0, .35)), p = new T3.Group(); b.position.x = w * K / 2; p.position.set(X(l), Y(y), .62); p.add(b); bot.add(p); return p; });
    let vx = 0, ry = -.5, rx = .18, drag = null;
    cv.style.touchAction = 'pan-y';
    cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (!drag) return; vx = (e.clientX - drag[0]) * .01; ry += vx; rx = Math.max(-.8, Math.min(.8, rx + (e.clientY - drag[1]) * .006)); drag = [e.clientX, e.clientY]; });
    const up = () => drag = null; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    return (t, dt) => { if (!drag) { vx *= .95; ry += vx; ry += (-.45 * Math.sin(t * .6 + 1) - ry) * .02; rx += (.16 - rx) * .02; } g.rotation.set(rx, ry, 0); g.position.y = Math.sin(t * 1.2) * .08; dash.forEach((m, i) => m.scale.x = .82 + .18 * Math.sin(t * 3 - i)); const cut = .05 + .05 * Math.sin(t * 1.7); top.position.set(-cut * .45, cut, 0); bot.position.set(cut * .45, -cut, 0); };
  });
})();
