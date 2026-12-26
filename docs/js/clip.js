// Малює «готовий кліп» 9:16 на canvas: ті самі шари, що й у програмі.
// Використовується у 3D-сцені, в «Майстерні» та в розібраному кліпі.
window.Clip = (() => {
  const img = {};
  const ready = Promise.all(Object.entries(window.FRAMES || {}).map(([k, src]) => new Promise(ok => {
    const i = new Image(); i.onload = () => { img[k] = i; ok(); }; i.onerror = ok; i.src = src;
  })));

  // Кольори й масштаб — з autoclipper/subtitles.py
  const THEMES = {
    classic: { name: 'Класика', text: '#fff', hl: '#FFE500', up: 1, scale: 1.12 },
    neon: { name: 'Неон', text: '#fff', hl: '#39FF14', up: 1, scale: 1.16, glow: '#0B5D00' },
    box: { name: 'Плашка', text: '#fff', hl: '#fff', up: 1, scale: 1.04, box: '#FF3B4E' },
    pop: { name: 'Поп', text: '#FFE500', hl: '#fff', up: 1, scale: 1.08, pop: 1 },
    minimal: { name: 'Мінімал', text: '#fff', hl: '#7FD4FF', up: 0, scale: 1, thin: 1 },
    bounce: { name: 'Стрибок', text: '#fff', hl: '#FFE500', up: 1, scale: 1.14, anim: 'bounce' },
    wiggle: { name: 'Качання', text: '#fff', hl: '#FF6BD6', up: 1, scale: 1.12, anim: 'wiggle' }
  };
  const DEF = { game: 'run', filler: 'sand', pct: 28, layout: 'game', theme: 'classic', hook: 'Один стрибок до фінішу',
    words: ['Та', 'ні,', 'я', 'це', 'зараз', 'пройду'], bar: 1, cam: 1, credit: 'twitch.tv/demo', nick: '@demo.clips', emoji: '😱', zoom: 1, look: 0 };
  const LOOK = [['#5b95ff', '#3b2417'], ['#34c97a', '#1d1d24'], ['#ff9a4a', '#8a4b20']];

  function cover(c, i, x, y, w, h, z = 1, px = .5) {
    if (!i) { c.fillStyle = '#33205a'; c.fillRect(x, y, w, h); return; }
    const s = Math.max(w / i.width, h / i.height) * z, sw = w / s, sh = h / s;
    c.drawImage(i, (i.width - sw) * px, (i.height - sh) / 2, sw, sh, x, y, w, h);
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  // Мальований стрімер — замість справжньої людини
  function cam(c, x, y, w, h, t, look = 0, frame = 1) {
    const [shirt, hair] = LOOK[look % 3];
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#432d78'); g.addColorStop(1, '#1b1636');
    c.fillStyle = g; c.fillRect(x, y, w, h);
    c.fillStyle = '#ff7a45'; c.beginPath(); c.arc(x + w * .84, y + h * .22, h * .13, 0, 7); c.fill();
    c.fillStyle = '#5b95ff55'; c.fillRect(x + w * .06, y + h * .14, w * .16, h * .06); c.fillRect(x + w * .06, y + h * .24, w * .1, h * .06);
    const u = Math.min(w * .75, h), cx = x + w / 2 + Math.sin(t * 1.7) * u * .012, cy = y + h * .47 + Math.sin(t * 3.1) * u * .012;
    c.fillStyle = shirt; rr(c, cx - u * .36, cy + u * .29, u * .72, u * .6, u * .16); c.fill();
    c.fillStyle = '#d99a74'; c.fillRect(cx - u * .07, cy + u * .17, u * .14, u * .17);
    c.fillStyle = hair; c.beginPath(); c.ellipse(cx, cy - u * .08, u * .22, u * .25, 0, 0, 7); c.fill();
    c.fillStyle = '#f0b48c'; c.beginPath(); c.ellipse(cx, cy, u * .19, u * .24, 0, 0, 7); c.fill();
    c.fillStyle = hair; c.beginPath(); c.ellipse(cx, cy - u * .15, u * .2, u * .1, 0, Math.PI, 0); c.fill();
    const blink = t % 3.4 < .12;
    c.fillStyle = '#20160f';
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(cx + s * u * .075, cy - u * .02, u * .018, blink ? u * .004 : u * .027, 0, 0, 7); c.fill(); }
    c.fillStyle = '#7a1f2b'; c.beginPath(); c.ellipse(cx, cy + u * .12, u * .05, u * (.02 + .035 * Math.abs(Math.sin(t * 7))), 0, 0, 7); c.fill();
    c.strokeStyle = '#e6e8f0'; c.lineWidth = u * .03; c.beginPath(); c.arc(cx, cy - u * .02, u * .24, Math.PI * 1.04, Math.PI * 1.96); c.stroke();
    c.fillStyle = '#ff4d5e'; for (const s of [-1, 1]) { rr(c, cx + s * u * .22 - u * .035, cy - u * .07, u * .07, u * .15, u * .03); c.fill(); }
    c.restore();
    if (frame) { c.strokeStyle = '#fff'; c.lineWidth = Math.max(2, h * .035); c.strokeRect(x, y, w, h); }
  }

  const split = (o, h) => o.layout === 'game' ? h * .72 : h * (1 - o.pct / 100);

  const L = {
    stream(c, w, h, o, t) {
      const y = split(o, h), z = o.zoom && t % 6 > 4.4 ? 1 + .1 * Math.sin((t % 6 - 4.4) / 1.6 * Math.PI) : 1, p = .5 + Math.sin(t * .35) * .4;
      if (o.layout === 'game') cover(c, img[o.game], 0, 0, w, y, 1.05 * z, p);
      else cam(c, 0, 0, w, y, t, o.look, 0);
    },
    cam(c, w, h, o, t) { if (o.cam && o.layout === 'game') cam(c, w * .05, h * .2, w * .38, w * .285, t, o.look); },
    filler(c, w, h, o, t) {
      const y = split(o, h);
      if (o.layout === 'game') { c.save(); c.beginPath(); c.rect(0, y, w, h - y); c.clip(); c.filter = `blur(${w / 28}px)`; cover(c, img[o.game], -w * .1, y - w * .1, w * 1.2, h - y + w * .2, 1.6); c.filter = 'none'; c.fillStyle = '#0008'; c.fillRect(0, y, w, h - y); c.restore(); }
      else if (o.layout === 'watch') cover(c, img[o.game], 0, y, w, h - y, 1, .5);
      else cover(c, img[o.filler], 0, y, w, h - y, 1.08, .5 + Math.sin(t * .5) * .35);
    },
    hook(c, w, h, o, t) {
      if (!o.hook || !o.hook.trim()) return;
      // Біла плашка, як у autoclipper/titles.py: 72 кеглі на кадр 1080, рядки якомога рівніші, літери як написано
      const s = o.hook.trim(), words = (s[0].toUpperCase() + s.slice(1)).split(/\s+/), room = w * .87 - w * .06; let f = w * .0667;
      const font = () => c.font = `900 ${f}px "Segoe UI Black","Arial Black",sans-serif`, wide = r => Math.max(...r.map(x => c.measureText(x).width));
      const split = (ws, n) => { if (n === 1) return [ws.join(' ')]; let best; for (let i = 1; i <= ws.length - n + 1; i++) { const r = [ws.slice(0, i).join(' '), ...split(ws.slice(i), n - 1)]; if (!best || wide(r) < wide(best)) best = r; } return best; };
      font(); let rows; for (let n = 1; n <= Math.min(3, words.length); n++) { rows = split(words, n); if (wide(rows) <= room) break; }
      f *= Math.min(1, room / wide(rows)); font(); c.textAlign = 'center'; c.textBaseline = 'middle';
      const lh = f * 1.2, pad = f * .14, y = h * .085; c.fillStyle = '#fff';
      rows.forEach((r, i) => { const lw = c.measureText(r).width + f * .84; rr(c, w / 2 - lw / 2, y + i * lh, lw, lh + pad * 2, f * .34); c.fill(); });
      c.fillStyle = '#111'; rows.forEach((r, i) => c.fillText(r, w / 2, y + pad + (i + .5) * lh));
    },
    subs(c, w, h, o, t) {
      if (o.sub === 'none') return;
      const T = THEMES[o.theme], n = 2, words = o.words, step = .42, k = Math.floor(t / step) % words.length, st = Math.floor(k / n) * n;
      const lines = o.sub === 'lines', show = lines ? words : words.slice(st, st + n);
      const y0 = o.layout === 'game' ? h * .77 : split(o, h) - h * .065;
      let f = w * (lines ? .062 : T.thin ? .092 : .105); const font = () => c.font = T.thin || lines ? `600 ${f}px "Segoe UI",system-ui,sans-serif` : `900 ${f}px "Arial Black",Impact,sans-serif`;
      font(); const txt = show.map(s => T.up && !lines ? s.toUpperCase() : s), gap = () => f * .46;
      const tw = () => txt.reduce((a, s) => a + c.measureText(s).width, 0) + gap() * (txt.length - 1);
      while (tw() > w * .86 && f > 6) { f *= .95; font(); }
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      let x = (w - tw()) / 2; const q = (t % step) / step;
      txt.forEach((s, i) => {
        const sw = c.measureText(s).width, on = !lines && st + i === k; c.save(); c.translate(x + sw / 2, y0);
        if (on) {
          c.scale(T.scale, T.scale);
          if (T.anim === 'bounce') c.translate(0, -Math.sin(Math.min(1, q * 1.6) * Math.PI) * f * .32);
          if (T.anim === 'wiggle') c.rotate(Math.sin(q * Math.PI * 4) * .09);
          if (T.pop) { const p = 1 + .16 * Math.sin(Math.min(1, q * 2) * Math.PI); c.scale(p, p); }
          if (T.box) { c.fillStyle = T.box; rr(c, -sw / 2 - f * .16, -f * .66, sw + f * .32, f * 1.3, f * .12); c.fill(); }
          if (T.glow) { c.strokeStyle = T.hl + '55'; c.lineWidth = f * .5; c.strokeText(s, 0, 0); }
        }
        c.strokeStyle = on && T.glow ? T.glow : '#000'; c.lineWidth = f * (T.thin || lines ? .13 : .2); if (!(on && T.box)) c.strokeText(s, 0, 0);
        c.fillStyle = on ? T.hl : lines ? '#fff' : T.text; c.fillText(s, 0, 0); c.restore(); x += sw + gap();
      });
      if (o.emoji && !lines && k > words.length - 3) { c.font = `${w * .13}px "Segoe UI Emoji","Noto Color Emoji",sans-serif`; c.fillText(o.emoji, w * .8, y0 - w * .17 - Math.sin(Math.min(1, q * 2) * 3.14) * w * .02); }
    },
    top(c, w, h, o, t) {
      if (o.bar) { c.fillStyle = '#ff4d5e'; c.fillRect(0, 0, w * ((t % 9) / 9), Math.max(3, h * .009)); }
      c.textBaseline = 'middle'; c.font = `700 ${w * .036}px "Segoe UI",sans-serif`; c.shadowColor = '#000'; c.shadowBlur = w * .012; c.fillStyle = '#fffd';
      if (o.credit) { c.textAlign = 'left'; c.fillText(o.credit, w * .04, h * .05); }
      if (o.nick) { c.textAlign = 'right'; c.fillText(o.nick, w * .96, h * .05); } c.shadowBlur = 0;
    }
  };
  const ORDER = ['stream', 'filler', 'cam', 'hook', 'subs', 'top'];
  function draw(cv, opt, t, only) {
    const c = cv.getContext('2d'), o = { ...DEF, ...opt }; c.clearRect(0, 0, cv.width, cv.height);
    for (const k of only ? [only] : ORDER) { c.save(); L[k](c, cv.width, cv.height, o, t); c.restore(); }
  }
  return { ready, draw, THEMES, img, cam, cover, ORDER };
})();
