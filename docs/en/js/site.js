{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MIN = 'min', HOUR = 'h', MINUTE = 'minutes', START = 'start', EN = document.documentElement.lang === 'en';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, root = document.documentElement;
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };

  // мова: та сама сторінка й розділ
  $$('.langs a').forEach(a => a.addEventListener('click', () => { a.hash = location.hash; }));

  // відкрили сторінку одразу на розділі: стати на нього без анімації
  const jump = () => { const t = location.hash && document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView({ behavior: 'instant' }); };
  jump(); addEventListener('load', jump);

  // меню й тема
  const tb = $('#theme'), tl = () => { const l = root.dataset.theme === 'light'; $('span', tb).textContent = l ? 'Dark theme' : 'Light theme'; }; tl();
  const flip = () => { root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light'; store.set('theme', root.dataset.theme); tl(); dispatchEvent(new Event('themechange')); };
  // нова тема проходить сторінку хвилею зліва направо (вигляд — у site.css); старий браузер або «менше руху» — одразу
  let wave = null;
  tb.onclick = () => { if (wave) wave.skipTransition(); if (still || !document.startViewTransition) return flip();
    root.classList.add('wave'); const w = wave = document.startViewTransition(flip); w.ready.catch(() => { });
    w.finished.finally(() => { if (wave === w) { wave = null; root.classList.remove('wave'); } }); };
  const menu = $('#menu'), open = v => { document.body.classList.toggle('open', v); menu.setAttribute('aria-expanded', v); if (v) $('.side a').focus(); };
  menu.onclick = e => { e.stopPropagation(); open(!document.body.classList.contains('open')); };
  document.addEventListener('click', e => { if (!e.target.closest('.side')) open(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('open')) { open(false); menu.focus(); } });

  // нахил за мишкою
  if (!still && matchMedia('(hover:hover)').matches) $$('[data-tilt]').forEach(b => { const x = b.firstElementChild, base = b.dataset.tilt.split(',').map(Number);
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); x.style.transform = `rotateY(${base[0] + ((e.clientX - r.left) / r.width - .5) * 22}deg) rotateX(${base[1] - ((e.clientY - r.top) / r.height - .5) * 14}deg)`; });
    b.addEventListener('pointerleave', () => x.style.transform = ''); });

  // анімація лише того, що видно
  const live = (el, fps, fn) => { let on = false, t0 = performance.now(), last = 0, raf = 0;
    const loop = n => { raf = 0; if (n - last > 1000 / fps) { last = n; fn((n - t0) / 1000); } if (on) raf = requestAnimationFrame(loop); };
    const io = new IntersectionObserver(e => { on = e[0].isIntersecting && !still; if (on && !raf) raf = requestAnimationFrame(loop); }); io.observe(el); Clip.ready.then(() => fn(1.1)); };

  // Майстерня
  const lab = $('#lab');
  if (lab) {
    const DEF = { layout: 'game', sub: 'words', theme: 'classic', filler: 'sand', game: 'run', pct: 28, hook: 'One jump to the finish', nick: '', hookOn: 1, bar: 1, zoom: 1, emojiOn: 1, cam: 1, creditOn: 1, nickOn: 1 }, o = { ...DEF };
    try { const s = JSON.parse(store.get('style') || '{}'); for (const k in DEF) if (typeof s[k] === typeof DEF[k] && (!$(`[data-k="${k}"]`, lab) || $(`[data-k="${k}"][data-v="${CSS.escape(s[k])}"]`, lab))) o[k] = s[k]; o.pct = Math.min(40, Math.max(20, Math.round(o.pct))); } catch { }
    const cv = $('#labcv'), why = { game: 'For game streams: full-width game, webcam in the corner, a blurred strip with subtitles below.', split: 'The streamer just talks: on top, with a filler video below to hold attention.', watch: 'The streamer is watching a video: they are on top and what they watch is below. In the app this is the “Auto” layout.' };
    let now = 1; const paint = t => { now = t; Clip.draw(cv, { ...o, hook: o.hookOn ? o.hook : '', emoji: o.emojiOn ? '😱' : '', credit: o.creditOn ? 'twitch.tv/demo' : '', nick: o.nickOn ? o.nick.trim() || '@demo.clips' : '' }, t); };
    // код стилю: той самий формат читає autoclipper/stylecode.py
    const styleCode = () => { const p = ['sub=' + o.sub]; if (o.sub === 'words') p.push('theme=' + o.theme); p.push('layout=' + o.layout); if (o.layout !== 'game') p.push('pct=' + o.pct); p.push('hook=' + o.hookOn, 'zoom=' + o.zoom, 'emoji=' + o.emojiOn, 'bar=' + o.bar, 'credit=' + o.creditOn); const nick = o.nick.replace(/\p{Surrogate}/gu, '').trim(); if (!o.nickOn) p.push('nick='); else if (nick) p.push('nick=' + encodeURIComponent(nick)); const s = p.join('&'); let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 65536; return 'autoclip-style:1?' + s + '&sum=' + h.toString(16).padStart(4, '0'); };
    const code = $('#code'), copied = $('#copied');
    const sync = () => { $$('[data-k]', lab).forEach(b => b.setAttribute('aria-pressed', String(o[b.dataset.k]) === b.dataset.v)); $$('[data-c]', lab).forEach(c => c.checked = !!o[c.dataset.c]); for (const id of ['hook', 'nick', 'pct']) if ($('#' + id).value !== String(o[id])) $('#' + id).value = o[id]; $('#why').textContent = why[o.layout]; $('#fb').hidden = o.layout !== 'split'; $('#pb').hidden = o.layout === 'game'; $('#gb').hidden = o.layout === 'split'; $('#tb').hidden = o.sub !== 'words'; $('#hb').hidden = !o.hookOn; $('#nb').hidden = !o.nickOn; $('#pv').textContent = o.pct + ' % of the screen'; $('#zones').hidden = !$('#zon').checked; if (code.value !== styleCode()) { code.value = styleCode(); copied.textContent = ''; } store.set('style', JSON.stringify(o)); if (still) paint(1.1); };
    lab.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { o[b.dataset.k] = b.dataset.v; sync(); } });
    lab.addEventListener('input', e => { const i = e.target; if (i.id === 'hook' || i.id === 'nick') o[i.id] = i.value; else if (i.id === 'pct') o.pct = +i.value; else if (i.dataset.c) o[i.dataset.c] = i.checked ? 1 : 0; sync(); });
    $('#mix').onclick = () => { const p = a => a[Math.floor(Math.random() * a.length)]; o.layout = p(['game', 'split', 'watch']); o.theme = p(Object.keys(Clip.THEMES)); o.filler = p(['sand', 'clay', 'slime', 'jump']); o.game = p(['run', 'lava', 'farm', 'cave']); o.sub = 'words'; o.hook = p(['Chat knew it all along', 'Lava wins again', 'That was not a bug', 'He said it live', '30 seconds of panic']); sync(); };
    $('#reset').onclick = () => { Object.assign(o, DEF); sync(); };
    code.onfocus = () => code.select();
    $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(code.value); copied.textContent = 'Copied. Now open the app.'; } catch { code.focus(); code.select(); copied.textContent = document.execCommand('copy') ? 'Copied. Now open the app.' : 'The code is selected. Press Ctrl+C to copy it.'; } };
    sync(); live(cv, 30, paint);
  }
  const mini = $('#mini'); if (mini) live(mini, 24, t => Clip.draw(mini, { layout: 'split', filler: 'sand', theme: ['classic', 'box', 'neon', 'wiggle'][Math.floor(t / 4) % 4], hook: 'Chat knew it all along', pct: 32 }, t));

  // карусель стилів субтитрів
  const ring = $('#ring');
  if (ring) {
    const box = ring.firstElementChild, ks = Object.keys(Clip.THEMES), n = ks.length, R = 300, games = ['run', 'cave', 'lava', 'farm'];
    box.innerHTML = ks.map((k, i) => `<figure style="transform:rotateY(${i * 360 / n}deg) translateZ(${R}px)"><canvas width="300" height="534"></canvas><figcaption>${Clip.THEMES[k].name}</figcaption></figure>`).join('');
    const cs = $$('canvas', box); let a = 0, goal = 0, drag = null, i = 0, idle = 0;
    const put = () => box.style.transform = `translateZ(${-R}px) rotateX(-3deg) rotateY(${a}deg)`; put();
    const one = (j, t) => Clip.draw(cs[j], { theme: ks[j], game: games[j % 4], look: j, hook: '' }, t + j);
    ring.addEventListener('pointerdown', e => { drag = e.clientX; ring.setPointerCapture(e.pointerId); });
    ring.addEventListener('pointermove', e => { if (drag === null) return; goal += (e.clientX - drag) * .35; drag = e.clientX; idle = 0; if (still) { a = goal; put(); } });
    const up = () => drag = null; ring.addEventListener('pointerup', up); ring.addEventListener('pointercancel', up);
    const step = d => { goal = Math.round(goal / (360 / n) + d) * (360 / n); idle = 0; if (still) { a = goal; put(); } }; $('#rp').onclick = () => step(1); $('#rn').onclick = () => step(-1);
    Clip.ready.then(() => cs.forEach((_, j) => one(j, 1.1)));
    live(ring, 40, t => { if (still) return; idle++; if (idle > 200 && drag === null) goal -= .22; a += (goal - a) * .12; put(); one(i++ % n, t); });
  }

  // розібраний кліп
  const boom = $('#boom');
  if (boom) {
    const box = boom.firstElementChild, ord = Clip.ORDER, op = { layout: 'game', theme: 'classic' };
    box.innerHTML = ord.map(k => `<canvas width="324" height="576" data-l="${k}"></canvas>`).join('');
    const cs = $$('canvas', box), sl = $('#gap'), z = () => cs.forEach((c, i) => c.style.transform = `translateZ(${(i - 2.5) * sl.value}px)`); z(); sl.oninput = z;
    live(boom, 20, t => cs.forEach(c => { if (still || c.dataset.l !== 'hook' || t < 2) Clip.draw(c, op, t, c.dataset.l); }));
    $$('.lay button').forEach(b => b.onclick = () => { const was = b.getAttribute('aria-pressed') === 'true'; $$('.lay button').forEach(x => x.setAttribute('aria-pressed', x === b && !was)); boom.classList.toggle('pick', !was); cs.forEach(c => c.classList.toggle('on', !was && c.dataset.l === b.dataset.l)); });
  }

  // сигнали: 60 хвилин прикладу
  const sig = $('#sig');
  if (sig) {
    const P = [[8, 'Viewer clips', 'Viewers have already clipped this moment on Twitch. It is the most reliable hint, so the bonus is big.'], [19, 'Laughter and shouting', 'The volume jumps and it sounds like laughter. The streamer says “insane” and “no way”.'], [31, 'Action without words', 'The streamer is silent, but there are explosions and the picture changes sharply. The moment is still found.'], [44, 'Chat spike', 'The chat the app was listening to suddenly fills with “haha” and KEKW.'], [54, 'A story with a payoff', 'The AI read the text and saw a complete story. The clip ends on the payoff, not mid-word.']];
    const svg = $('svg', sig), v = []; for (let i = 0; i < 120; i++) { const m = i / 2; let h = .13 + .1 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * .61)); P.forEach(p => h += .72 * Math.exp(-((m - p[0]) ** 2) / 1.6)); v.push(Math.min(1, h)); }
    let cur = 1; const draw = () => { const W = svg.clientWidth, H = 300, b = W / 120; let s = '';
      P.forEach((p, i) => { const x = (p[0] - 2) / 60 * W, w = 4 / 60 * W; s += `<g data-i="${i}" role="button" tabindex="0" aria-label="${p[1]}, ${p[0]} ${MINUTE}" style="cursor:pointer"><rect x="${x}" y="26" width="${w}" height="${H - 56}" rx="8" fill="#ff4d5e" fill-opacity="${i === cur ? .32 : .12}" stroke="#ff4d5e" stroke-width="${i === cur ? 2 : 1}"/><text x="${x + w / 2}" y="16" text-anchor="middle" fill="var(--strong)" font-size="14" font-weight="600">${p[0]} ${MIN}</text></g>`; });
      s += '<g pointer-events="none">' + v.map((h, i) => { const hot = P.some(p => Math.abs(i / 2 - p[0]) <= 2), y = h * (H - 80); return `<rect x="${i * b + b * .18}" y="${H - 36 - y}" width="${b * .64}" height="${y}" rx="${Math.min(3, b * .3)}" fill="${hot ? '#ff5a5a' : 'var(--btnhi)'}"/>`; }).join('') + '</g>';
      s += [0, 15, 30, 45, 60].map(m => `<text x="${m / 60 * W}" y="${H - 8}" text-anchor="${m ? m === 60 ? 'end' : 'middle' : 'start'}" fill="var(--muted)" font-size="13">${m ? m + ':00' : START}</text>`).join(''); svg.innerHTML = s; $('#sigt').textContent = P[cur][1]; $('#sigd').textContent = P[cur][2]; };
    const pick = e => { const g = e.target.closest('[data-i]'); if (g) { cur = +g.dataset.i; draw(); $(`[data-i="${cur}"]`, svg).focus({ preventScroll: true }); } }; svg.onclick = pick; svg.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e); } };
    const ro = new ResizeObserver(draw); ro.observe(svg.parentElement);
  }

  // калькулятор часу (числа з інструкції програми)
  const calc = $('#calc');
  if (calc) { const M = { two: [15, 20], norm: [20, 40], full: [27, 27] }; let m = 'two', p = 'calm';
    // режими: у скільки разів довше [розпізнавання, монтаж]. Заміряно 29.12 на цьому ноутбуці: «Покій» — 3 потоки замість 4 (×1,14) і монтаж 45 с проти 43, та ще перерви 5/1 (×1,2)
    const P = { calm: [1.37, 1.26], mid: [1, 1], ultra: [1, .98] };
    const f = x => { x = Math.round(x); return (x < 60 ? x + ' ' + MIN : Math.floor(x / 60) + ' ' + HOUR + (x % 60 ? ' ' + x % 60 + ' ' + MIN : '')).replace(/ /g, '\u00a0'); };
    const go = () => { const h = +$('#ch').value, n = +$('#cn').value, a = M[m][0] * P[p][0] * h + n * P[p][1] * (1 + 10 / 60), b = M[m][1] * P[p][0] * h + n * P[p][1] * (1.5 + 20 / 60); $('#chv').textContent = (EN ? String(h) : String(h).replace('.', ',')) + ' ' + HOUR; $('#cnv').textContent = n; $('#cr').textContent = f(a) + ' – ' + f(b); $$('[data-m]', calc).forEach(x => x.setAttribute('aria-pressed', x.dataset.m === m)); $$('[data-p]', calc).forEach(x => x.setAttribute('aria-pressed', x.dataset.p === p)); $$('[data-note]', calc).forEach(x => { x.hidden = x.dataset.note !== p; }); };
    calc.oninput = go; calc.onclick = e => { const d = e.target.dataset; if (d.m || d.p) { m = d.m || m; p = d.p || p; go(); } }; go(); }

  // пошук: можливості та питання
  const q = $('#q');
  if (q) { const items = $$('[data-f]'), groups = $$('.grp'), run = () => { const w = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean); let n = 0; items.forEach(i => { const s = i.textContent.toLowerCase(), ok = w.every(x => s.includes(x)); i.hidden = !ok; if (ok) n++; }); groups.forEach(g => g.hidden = !$$('[data-f]', g).some(i => !i.hidden)); $('#qn').textContent = w.length ? 'Found: ' + n : 'Total: ' + items.length; $('#none').hidden = n > 0; }; q.oninput = run; run(); }

  // огляд вікон
  const tour = $('#tour');
  if (tour) { const D = JSON.parse($('#tourdata').textContent), tabs = $('#tabs'), im = $('#shot'), pins = $('#pins'), notes = $('#notes'), ids = Object.keys(D); let cur;
    const on = (i, v) => { [$$('.pin', pins)[i], $$('li', notes)[i]].forEach(x => x && x.classList.toggle('on', v)); };
    const show = (id, focus) => { cur = id; const d = D[id]; im.src = 'img/' + d.img + '.webp'; im.alt = 'App window: ' + d.name; $('#tn').textContent = d.name; $('#td').textContent = d.text;
      $$('button', tabs).forEach(b => { const s = b.dataset.t === id; b.setAttribute('aria-selected', s); b.tabIndex = s ? 0 : -1; if (s && focus) b.focus(); });
      pins.innerHTML = d.pins.map((p, i) => `<button class="pin" style="left:${p[0]}%;top:${p[1]}%" aria-label="${p[2]}">${i + 1}</button>`).join(''); notes.innerHTML = d.pins.map((p, i) => `<li><span class="num">${i + 1}</span><div><h3>${p[2]}</h3><p>${p[3]}</p></div></li>`).join('');
      [pins, notes].forEach(b => [...b.children].forEach((x, i) => { x.onmouseenter = x.onfocus = () => on(i, true); x.onmouseleave = x.onblur = () => on(i, false); if (b === pins) x.onclick = () => { [...pins.children].forEach((_, j) => on(j, j === i)); notes.children[i].scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' }); }; })); };
    tabs.innerHTML = ids.map(i => `<button role="tab" data-t="${i}" aria-controls="panel">${D[i].name}</button>`).join('');
    tabs.onclick = e => { if (e.target.dataset.t) { show(e.target.dataset.t); history.replaceState(null, '', '#' + e.target.dataset.t); } };
    tabs.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) show(ids[(ids.indexOf(cur) + d + ids.length) % ids.length], true); };
    const h = () => show(D[location.hash.slice(1)] ? location.hash.slice(1) : ids[0]); addEventListener('hashchange', h); h(); }

  // зміст посібника
  const toc = $('.toc');
  if (toc) { const as = $$('a', toc), io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) as.forEach(a => a.classList.toggle('on', a.hash === '#' + e.target.id)); }), { rootMargin: '-10% 0px -75% 0px' }); $$('.doc section').forEach(s => io.observe(s)); }
}
