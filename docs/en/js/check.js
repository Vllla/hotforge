// «Перевірка кліпу»: відео читається лише в браузері, нікуди не надсилається.
// Пороги звуку, тиші й чорного екрана — ті самі, що в autoclipper/qc.py, спільний запас — з autoclipper/safezone.py.
window.Check = (() => {
  const HOP = 4800, RATE = 48000, QUIET = Math.pow(10, -45 / 20);
  const rest = () => new Promise(r => setTimeout(r));

  // Гучність за BS.1770 (LUFS), тиша від 2,5 с, перевантаження
  async function sound(buf, tick = () => {}) {
    const n = buf.length, hops = Math.ceil(n / HOP), pow = new Float64Array(hops), peak = new Float32Array(hops); let clip = 0;
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const x = buf.getChannelData(c); let a1 = 0, a2 = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0;
      for (let h = 0; h < hops; h++) {
        let e = 0, p = 0; const to = Math.min(n, (h + 1) * HOP);
        for (let i = h * HOP; i < to; i++) {
          const v = x[i], s = v < 0 ? -v : v; if (s > p) p = s; if (s >= .9999) clip++;
          const y = 1.53512485958697 * v - 2.69169618940638 * a1 + 1.19839281085285 * a2 + 1.69065929318241 * b1 - .73248077421585 * b2; a2 = a1; a1 = v;
          const z = y - 2 * b1 + b2 + 1.99004745483398 * c1 - .99007225036621 * c2; b2 = b1; b1 = y; c2 = c1; c1 = z; e += z * z;
        }
        pow[h] += e / HOP; if (p > peak[h]) peak[h] = p;
        if (h % 300 === 299) { tick((c + h / hops) / buf.numberOfChannels); await rest(); }
      }
    }
    const lu = p => -.691 + 10 * Math.log10(p), mean = a => a.reduce((s, v) => s + v, 0) / a.length;
    let blocks = []; for (let h = 0; h + 4 <= hops; h++) blocks.push((pow[h] + pow[h + 1] + pow[h + 2] + pow[h + 3]) / 4);
    blocks = blocks.filter(p => p > 0 && lu(p) > -70);
    let lufs = null; if (blocks.length) { const gate = lu(mean(blocks)) - 10; lufs = lu(mean(blocks.filter(p => lu(p) > gate))); }
    const silence = []; let from = -1;
    for (let h = 0; h <= hops; h++) { const q = h < hops && peak[h] < QUIET; if (q && from < 0) from = h; if (!q && from >= 0) { silence.push([from / 10, Math.min(h / 10, n / RATE)]); from = -1; } }
    return { lufs, clip, silence };
  }

  const wait = (el, ok, ms) => new Promise((res, rej) => {
    const end = (f, v) => { clearTimeout(t); el.removeEventListener(ok, good); el.removeEventListener('error', bad); f(v); };
    const good = () => end(res), bad = () => end(rej, new Error('video')), t = setTimeout(bad, ms); el.addEventListener(ok, good); el.addEventListener('error', bad);
  });

  // Кадри: чорні, застиглі, порожні смуги по краях
  async function picture(url, dur, tick = () => {}) {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    try {
      if (v.readyState < 2) await wait(v, 'loadeddata', 20000);
      const W = 72, H = Math.max(8, Math.round(W * v.videoHeight / v.videoWidth)), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const cx = cv.getContext('2d', { willReadFrequently: true }), last = Math.max(0, dur - .12);
      const at = async t => {
        t = Math.min(last, Math.max(0, t)); if (Math.abs(v.currentTime - t) > .001) { const w = wait(v, 'seeked', 8000); v.currentTime = t; await w; }
        cx.drawImage(v, 0, 0, W, H); const d = cx.getImageData(0, 0, W, H).data, y = new Uint8Array(W * H); let dark = 0;
        for (let i = 0; i < y.length; i++) { y[i] = .2126 * d[i * 4] + .7152 * d[i * 4 + 1] + .0722 * d[i * 4 + 2]; if (y[i] < 24) dark++; }
        return { t, y, black: dark >= y.length * .98 };
      };
      const n = Math.min(80, Math.max(8, Math.ceil(dur / 1.2))), s = [];
      for (let i = 0; i < n; i++) { s.push(await at(last * i / (n - 1))); tick((i + 1) / n * .9); }
      const black = [];
      if (s[0].black) { let b = 0; for (const t of [.1, .25, .5, .75, 1, 1.5, 2, 3, 4, 6]) { if (t > last || !(await at(t)).black) break; b = t; } black.push([0, b]); }
      for (let i = 1; i < n; i++) if (s[i].black && !s[i - 1].black) {
        let j = i; while (j + 1 < n && s[j + 1].black) j++;
        let a = s[i].t, b = s[j].t; while (a > .25 && (await at(a - .25)).black) a -= .25; while (b < last - .25 && (await at(b + .25)).black) b += .25;
        if (b - a >= .75) black.push([a, b]); i = j;
      }
      const freeze = []; let from = 0;
      for (let i = 1; i <= n; i++) {
        let same = false; if (i < n && !s[i].black) { let d = 0; for (let k = 0; k < s[i].y.length; k++) d += Math.abs(s[i].y[k] - s[i - 1].y[k]); same = d / s[i].y.length < .35; }
        if (!same) { const a = s[from].t, b = s[i - 1].t; if (b - a >= 3) freeze.push([a, b]); from = i; }
      }
      const seen = s.filter(f => !f.black), empty = (len, wide, idx) => { const row = k => seen.every(f => { let d = 0; for (let j = 0; j < wide; j++) if (f.y[idx(k, j)] < 24) d++; return d >= wide * .98; }); let a = 0, b = 0; while (a < len && row(a)) a++; while (b < len - a && row(len - 1 - b)) b++; return [a / len, b / len]; };
      const bars = seen.length > 2 ? { y: empty(H, W, (k, j) => k * W + j), x: empty(W, H, (k, j) => j * W + k) } : null; tick(1);
      return { black, freeze, bars };
    } finally { v.removeAttribute('src'); v.load(); }
  }

  // Що закривають кнопки (координати кадру 1080×1920). Точних офіційних розмірів немає: red — кнопки у звичайному перегляді, SPARE — спільний запас програми
  const NETS = {
    tiktok: { name: 'TikTok', red: [[0, 0, 1080, 154], [0, 1600, 1080, 320], [960, 860, 120, 740]] },
    shorts: { name: 'YouTube Shorts', red: [[0, 0, 1080, 120], [0, 1620, 1080, 300], [960, 860, 120, 760]] },
    reels: { name: 'Instagram Reels', red: [[0, 0, 1080, 210], [0, 1600, 1080, 320], [970, 1000, 110, 600]] }
  };
  const SPARE = [[0, 0, 1080, 210], [0, 1450, 1080, 470], [930, 640, 150, 810]];
  const part = (b, zones) => { let hit = 0; for (let i = 0; i < 50; i++) for (let j = 0; j < 50; j++) { const x = b.x + (i + .5) / 50 * b.w, y = b.y + (j + .5) / 50 * b.h; if (zones.some(z => x >= z[0] && x < z[0] + z[2] && y >= z[1] && y < z[1] + z[3])) hit++; } return hit / 2500; };
  // Найменший зсув, щоб рамка вийшла із запасу: по висоті, потім убік від кнопок
  const move = b => { if (b.h > 1240 || b.w > 1030) return null; let dy = 0, dx = 0; if (b.y + b.h > 1450) dy = 1450 - b.y - b.h; else if (b.y < 210) dy = 210 - b.y; if (b.y + dy + b.h > 640 && b.x + b.w > 930) dx = 930 - b.x - b.w; if (b.x + dx < 0) return null; return { dx, dy }; };
  return { sound, picture, wait, NETS, SPARE, part, move };
})();

{
  const $ = (s, r = document) => r.querySelector(s), EN = document.documentElement.lang === 'en';
  const fill = (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]);
  const dec = (x, d = 1) => { const s = String(+x.toFixed(d)); return (EN ? s : s.replace('.', ',')).replace('-', '−'); };
  const mm = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const page = $('#check'), scr = $('#scr'), v = $('#cv'), ui = $('#ui'), boxes = $('#boxes'), list = $('#list'), say = $('#say'), head = $('#head'), seek = $('#seek'), play = $('#play');
  let run = 0, url = '', net = 'tiktok', B = [], issues = [], ready = false, busy = false;

  // ---- кнопки соцмережі поверх відео
  const I = { like: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>', talk: '<path d="M4 5h16v11h-8l-5 4v-4H4z"/>', send: '<path d="M13 5l8 7-8 7v-4c-5 0-8 1-10 4 0-6 4-10 10-10z"/>', more: '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>' };
  const TOP = { tiktok: 'Following   For You', shorts: 'Shorts', reels: 'Reels' };
  function drawNet() {
    ui.textContent = ''; const N = Check.NETS[net], z = $('#zoneson').checked, put = (r, c) => { const e = el('i', c); e.style.cssText = `left:${r[0] / 10.8}%;top:${r[1] / 19.2}%;width:${r[2] / 10.8}%;height:${r[3] / 19.2}%`; ui.append(e); return e; };
    if (z) { Check.SPARE.forEach(r => put(r, 'spare')); N.red.forEach(r => put(r, 'red')); }
    put(N.red[0], 'tabs').textContent = TOP[net];
    const r = N.red[2], col = put(r, 'acts'); col.innerHTML = ['like', 'talk', 'send', 'more'].map(k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`).join('');
    const low = put(N.red[1], 'desc'); low.append(el('b', '', '@nick'), el('span', '', 'Video description and #hashtags'), el('span', '', '♪ Music title'));
    document.querySelectorAll('#nets button').forEach(b => b.setAttribute('aria-pressed', b.dataset.n === net));
  }

  // ---- рамки навколо тексту й облич
  const clampBox = b => { b.w = Math.min(1080, Math.max(60, b.w)); b.h = Math.min(1920, Math.max(60, b.h)); b.x = Math.min(1080 - b.w, Math.max(0, b.x)); b.y = Math.min(1920 - b.h, Math.max(0, b.y)); return b; };
  const place = (e, b) => { e.style.left = b.x / 10.8 + '%'; e.style.top = b.y / 19.2 + '%'; e.style.width = b.w / 10.8 + '%'; e.style.height = b.h / 19.2 + '%'; };
  function drawBoxes(focus = -1) {
    boxes.textContent = '';
    B.forEach((b, i) => {
      const e = el('div', 'box'); e.tabIndex = 0; e.setAttribute('role', 'group'); e.setAttribute('aria-label', fill('Box {0}: arrow keys move it, Shift and arrows resize it, Delete removes it', i + 1)); place(e, b); e.append(el('span', 'no', i + 1)); const grip = el('span', 'grip'); e.append(grip);
      e.onpointerdown = ev => { ev.stopPropagation(); ev.preventDefault(); e.focus(); e.setPointerCapture(ev.pointerId); const k = 1080 / scr.clientWidth, s = { ...b }, x = ev.clientX, y = ev.clientY, size = ev.target === grip;
        e.onpointermove = m => { const dx = (m.clientX - x) * k, dy = (m.clientY - y) * k; if (size) { b.w = Math.min(1080 - s.x, s.w + dx); b.h = Math.min(1920 - s.y, s.h + dy); } else { b.x = s.x + dx; b.y = s.y + dy; } clampBox(b); place(e, b); verdict(); }; e.onpointerup = e.onpointercancel = () => { e.onpointermove = null; }; };
      e.onkeydown = ev => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; if (d) { ev.preventDefault(); if (ev.shiftKey) { b.w += d[0] * 20; b.h += d[1] * 20; } else { b.x += d[0] * 20; b.y += d[1] * 20; } clampBox(b); place(e, b); verdict(); } else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); B.splice(i, 1); drawBoxes(); $('#add').focus(); } };
      boxes.append(e); if (i === focus) e.focus({ preventScroll: true });
    });
    $('#add').disabled = !ready || B.length >= 4; $('#clear').hidden = !B.length; verdict();
  }
  scr.addEventListener('pointerdown', ev => { // мишкою рамку можна просто намалювати
    if (!ready || ev.pointerType !== 'mouse' || ev.button || B.length >= 4) return; ev.preventDefault();
    const r = scr.getBoundingClientRect(), k = 1080 / r.width, X = m => Math.min(1080, Math.max(0, (m.clientX - r.left) * k)), Y = m => Math.min(1920, Math.max(0, (m.clientY - r.top) * k)), x = X(ev), y = Y(ev), g = el('div', 'box'); boxes.append(g); let b = null;
    const mv = m => { b = { x: Math.min(x, X(m)), y: Math.min(y, Y(m)), w: Math.abs(X(m) - x), h: Math.abs(Y(m) - y) }; place(g, b); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (b && b.w > 40 && b.h > 25) { B.push(clampBox(b)); drawBoxes(B.length - 1); } else g.remove(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  $('#add').onclick = () => { B.push({ x: 190, y: 1120 - B.length * 190, w: 620, h: 150 }); drawBoxes(B.length - 1); };
  $('#clear').onclick = () => { B = []; drawBoxes(); $('#add').focus(); };

  // ---- підсумок
  const boxIssues = () => B.map((b, i) => {
    const red = [], near = []; for (const k in Check.NETS) { const p = Check.part(b, Check.NETS[k].red); if (p > .01) red.push([Check.NETS[k].name, p]); } if (!red.length && Check.part(b, Check.SPARE) > .01) near.push(1);
    if (!red.length && !near.length) return { l: 'ok', t: fill('Box {0}: visible everywhere', i + 1), d: 'TikTok, Shorts and Reels buttons do not touch it.' };
    const m = Check.move(b), tips = []; if (!m) tips.push('Make this element smaller: at this size the buttons will still touch it.'); else { if (m.dy < 0) tips.push(fill('Move this element up by {0}% of the frame height.', Math.ceil(-m.dy / 19.2))); if (m.dy > 0) tips.push(fill('Move this element down by {0}% of the frame height.', Math.ceil(m.dy / 19.2))); if (m.dx) tips.push(fill('Move this element left by {0}% of the frame width.', Math.ceil(-m.dx / 10.8))); }
    if (red.length) return { l: 'bad', t: fill('Box {0}: buttons will cover it', i + 1), d: fill('Covered: {0}.', red.map(r => r[0] + ' ' + Math.max(1, Math.round(r[1] * 100)) + (EN ? '%' : ' %')).join(', ')) + ' ' + tips.join(' ') };
    return { l: 'warn', t: fill('Box {0}: too close', i + 1), d: 'It is visible now, but a long description or another phone may cover it.' + ' ' + tips.join(' ') };
  });
  function verdict() {
    if (!ready) return; const all = [...boxIssues(), ...issues], ord = { bad: 0, warn: 1, info: 2, ok: 3 }, bad = all.filter(x => x.l === 'bad').length, warn = all.filter(x => x.l === 'warn').length;
    head.textContent = busy ? 'Checking…' : bad ? fill('To fix: {0}', bad) : warn ? fill('Could be better: {0}', warn) : B.length ? 'Ready to post' : 'The video is fine'; head.dataset.l = busy ? '' : bad ? 'bad' : warn ? 'warn' : 'ok';
    $('#hint').hidden = B.length > 0; list.textContent = '';
    all.map((x, i) => [x, i]).sort((a, b) => ord[a[0].l] - ord[b[0].l] || a[1] - b[1]).forEach(([x]) => { const li = el('li', x.l), d = el('div'); d.append(el('h3', '', x.t), el('p', '', x.d)); li.append(el('span', 'mark', { bad: '✕', warn: '!', ok: '✓', info: 'i' }[x.l]), d); if (x.at !== undefined) { const b = el('button', 'b', fill('Show {0}', mm(x.at))); b.onclick = () => { v.pause(); v.currentTime = Math.min(x.at + .05, v.duration - .05); scr.scrollIntoView({ block: 'nearest' }); }; d.append(b); } list.append(li); });
  }

  function format(w, h, dur) {
    const out = [], r = w / h, size = w + '×' + h;
    if (w >= h) out.push({ l: 'bad', t: 'The video is not vertical', d: fill('It is {0}. On a phone it will fill only a strip in the middle. You need a 9:16 frame.', size) });
    else if (Math.abs(r - 9 / 16) > .012) out.push({ l: 'warn', t: 'The frame is not 9:16', d: fill('It is {0}. The apps will add empty bars or crop the edges.', size) });
    else if (w < 700) out.push({ l: 'bad', t: 'Resolution is too low', d: fill('It is {0}. It will look blurry on a phone; 1080×1920 is better.', size) });
    else if (w < 1060) out.push({ l: 'warn', t: 'Resolution is below 1080p', d: fill('It is {0}. You can post it, but 1080×1920 looks sharper.', size) });
    else out.push({ l: 'ok', t: 'The frame size is right', d: size + ', 9:16.' });
    if (dur > 180.5) out.push({ l: 'bad', t: 'Longer than 3 minutes', d: fill('It runs {0}. YouTube will not show it as a Short, and Instagram recommends it to new people less often.', mm(dur)) });
    else if (dur < 5) out.push({ l: 'warn', t: 'A very short clip', d: fill('Only {0} s. Viewers may not have time to understand what happened.', dec(dur)) });
    else out.push({ l: 'ok', t: 'The length suits every app', d: fill('{0}. The limit for Shorts is 3 minutes.', mm(dur)) });
    return out;
  }
  function look(p, dur) {
    const out = [];
    for (const [a, b] of p.black) out.push(a === 0 ? { l: 'bad', t: 'Starts with a black screen', d: fill('About {0} s. The first frame decides whether people scroll past. Trim the start.', dec(Math.max(.1, b), 1)), at: 0 } : b > dur - .6 ? { l: 'warn', t: 'Black screen at the end', d: fill('About {0} s. Trim the end so the video loops straight away.', dec(b - a)), at: a } : { l: 'bad', t: 'Black screen in the middle', d: fill('About {0} s. It looks like an editing mistake.', dec(b - a)), at: a });
    for (const [a, b] of p.freeze) out.push({ l: 'warn', t: 'The picture is frozen', d: fill('Nothing moves from {0} to {1}. Unless you meant it, cut this part.', mm(a), mm(b)), at: a });
    if (p.bars) { const y = p.bars.y[0] + p.bars.y[1], x = p.bars.x[0] + p.bars.x[1]; if (y > .1) out.push({ l: 'warn', t: 'Empty bars at the top or bottom', d: fill('Black takes up {0}% of the height. Enlarge the video or put a filler video there.', Math.round(y * 100)) }); if (x > .1) out.push({ l: 'warn', t: 'Empty bars at the sides', d: fill('Black takes up {0}% of the width. Enlarge the video to fill the frame.', Math.round(x * 100)) }); }
    if (!out.length) out.push({ l: 'ok', t: 'The picture has no glitches', d: 'No black or frozen parts found.' }); return out;
  }
  function hear(s, dur) {
    const out = [], lu = s.lufs === null ? '' : dec(s.lufs, 0);
    if (s.lufs === null) return [{ l: 'bad', t: 'The sound is empty', d: 'There is an audio track, but it is silent. Check that sound was not muted on export.' }];
    for (const [a, b] of s.silence) { if (a === 0 && b >= .8 && b < dur - .5) out.push({ l: 'warn', t: 'A silent start', d: fill('The first {0} s are silent. Start the clip right on a word or a sound.', dec(b)), at: 0 }); else if (b - a >= 2.5) out.push({ l: 'warn', t: 'Silence in the middle', d: fill('There is no sound from {0} to {1}. Cut the pause or add music.', mm(a), mm(b)), at: a }); }
    if (s.lufs < -24) out.push({ l: 'bad', t: 'The sound is too quiet', d: fill('Loudness is {0} LUFS, while about −14 is usual for these apps. After a louder video in the feed, yours will not be heard.', lu) });
    else if (s.lufs < -18) out.push({ l: 'warn', t: 'Quieter than usual', d: fill('Loudness is {0} LUFS, while about −14 is usual for these apps. Turn it up a little.', lu) });
    if (s.clip > 200) out.push({ l: 'warn', t: 'The sound may crackle', d: 'In places it goes over the recording limit. Turn it down and export the video again.' });
    if (!out.length) out.push({ l: 'ok', t: 'The sound is fine', d: fill('Loudness is {0} LUFS, with no long pauses.', lu) }); return out;
  }

  // ---- відкрити файл
  const fail = t => { ready = false; busy = false; page.classList.remove('has'); note(t); $('#out').hidden = true; $('#add').disabled = true; };
  async function open(file, preset = []) {
    say.classList.remove('hot'); const me = ++run, mine = () => me === run; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(file); issues = []; B = []; ready = false; busy = true; say.textContent = 'Opening the video…'; $('#out').hidden = true; v.pause(); v.src = url; v.load();
    try { if (v.readyState < 1) await Check.wait(v, 'loadedmetadata', 20000); } catch { if (mine()) fail('The browser could not open this video. Save it as MP4 (H.264) or try Chrome.'); return; }
    if (!mine()) return; const dur = v.duration, w = v.videoWidth, h = v.videoHeight;
    if (!w || !isFinite(dur) || !dur) return fail('The browser could not open this video. Save it as MP4 (H.264) or try Chrome.');
    page.classList.add('has'); ready = true; $('#out').hidden = false; $('#fname').textContent = file.name; seek.max = dur; seek.value = 0; clock(); B = preset.map(b => ({ ...b })); issues = format(w, h, dur); drawBoxes(); if (innerWidth < 900) scr.scrollIntoView({ block: 'start' });
    const tell = (s, k) => { if (mine()) say.textContent = s + ' ' + Math.round(k * 100) + ' %'; };
    try { const p = await Check.picture(url, dur, k => tell('Checking the picture…', k)); if (!mine()) return; issues.push(...look(p, dur)); } catch { if (!mine()) return; issues.push({ l: 'info', t: 'The picture could not be checked', d: 'The browser would not let us read the frames. Boxes and app buttons still work.' }); }
    verdict();
    if (file.size > 4e8 || dur > 900) issues.push({ l: 'info', t: 'Sound was not checked', d: 'The file is too large to check in a browser. Trim it down to a clip and try again.' });
    else try { say.textContent = 'Checking the sound…'; const data = await file.arrayBuffer(); if (!mine()) return; const A = window.OfflineAudioContext || window.webkitOfflineAudioContext, buf = await new A(2, 1, 48000).decodeAudioData(data); if (!mine()) return; const s = await Check.sound(buf, k => tell('Checking the sound…', k)); if (!mine()) return; issues.push(...hear(s, dur)); }
    catch { if (!mine()) return; issues.push({ l: 'warn', t: 'No sound found', d: 'The file has no sound, or the browser could not read it. Play the video and listen for yourself.' }); }
    busy = false; say.textContent = 'The check is done.'; verdict();
  }

  // ---- вибір файлу й програвач
  const file = $('#file'), movie = f => f.type.startsWith('video/') || /\.(mp4|m4v|mov|webm|mkv|avi|ts)$/i.test(f.name), isFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  let asked = 0; const note = t => { say.textContent = t; say.classList.add('hot'); if (innerWidth < 900 || !ready) say.scrollIntoView({ block: 'center' }); };
  const take = list => { clearTimeout(asked); say.classList.remove('hot'); const f = [...list].find(movie); if (f) open(f); else note(list.length ? 'This is not a video. Choose an MP4, MOV or WebM file.' : 'The file did not reach the page. Open the site in a regular browser such as Chrome and try again.'); };
  // якщо вікно вибору не з'явилося (сторінку показує не браузер, а інша програма) — не мовчимо
  file.addEventListener('click', () => { clearTimeout(asked); asked = setTimeout(() => { if (document.hasFocus()) note('Did the file window not open? Drop the file here or open the site in a regular browser such as Chrome.'); }, 2500); });
  addEventListener('blur', () => clearTimeout(asked)); file.addEventListener('cancel', () => clearTimeout(asked));
  document.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => file.click()); file.onchange = () => { if (file.files.length) take(file.files); file.value = ''; };
  addEventListener('dragover', e => { if (isFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; page.classList.add('drag'); } }); addEventListener('dragleave', e => { if (!e.relatedTarget) page.classList.remove('drag'); }); addEventListener('drop', e => { page.classList.remove('drag'); if (isFiles(e)) { e.preventDefault(); take(e.dataTransfer.files); } });
  addEventListener('paste', e => { const l = e.clipboardData && e.clipboardData.files; if (l && l.length) { e.preventDefault(); take(l); } });
  $('#demo').onclick = async () => { say.textContent = 'Opening the example…'; try { const r = await fetch('img/pryklad.mp4'); if (!r.ok) throw 0; const b = await r.blob(); await open(new File([b], 'pryklad.mp4', { type: 'video/mp4' }), [{ x: 150, y: 1520, w: 780, h: 150 }]); if (ready) v.currentTime = 2; } catch { say.textContent = 'The example did not open. Try your own video.'; } };
  const clock = () => { $('#clock').textContent = mm(v.currentTime) + ' / ' + mm(v.duration || 0); if (document.activeElement !== seek || !v.paused) seek.value = v.currentTime; };
  v.ontimeupdate = clock; seek.oninput = () => { v.currentTime = +seek.value; };
  v.onplay = v.onpause = () => { play.textContent = v.paused ? 'Play' : 'Pause'; }; play.onclick = () => { if (v.paused) v.play().catch(() => {}); else v.pause(); };
  document.querySelectorAll('#nets button').forEach(b => b.onclick = () => { net = b.dataset.n; drawNet(); }); $('#zoneson').onchange = drawNet; drawNet();
}
