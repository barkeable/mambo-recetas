/* S Pen (Galaxy Note 10+): pasar el lápiz por encima resalta lo que vas a tocar, el botón del lápiz pasa de paso
   mientras cocinas, y cada receta tiene una hoja de notas escritas a mano con presión, goma y rechazo de palma.
   Todo usa Pointer Events (pointerType "pen"), así que también se puede probar con un ratón con lápiz. */
(function () {
  const S = () => APP.S;
  const SCREENS = /^(Horizontal)?(Receta|Empezar|Cocinando|Fin)$/;
  let penSeen = false, penUntil = 0, hideT = null, lastBtn = 0, prevBtns = 0, lastPen = 0, screen = '', fab = null, ov = null, hov = null;
  const COLORS = ['#ffffff', '#ffc247', '#ff5b4f', '#4da3ff', '#5fd68a'], SIZES = [2, 3.5, 6];

  const st = document.createElement('style');
  st.textContent =
    '#pen-ring{position:fixed;z-index:850;pointer-events:none;border:2px solid rgba(255,255,255,.9);box-shadow:0 0 0 4px rgba(255,255,255,.14);display:none;transition:left .08s,top .08s,width .08s,height .08s}' +
    '#pen-fab{position:fixed;right:max(10px,env(safe-area-inset-right,0px));top:42%;z-index:900;width:48px;height:48px;border-radius:24px;border:1px solid rgba(255,255,255,.22);background:rgba(30,30,30,.82);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);display:none;place-items:center;padding:0;color:#fff;touch-action:manipulation}' +
    '#pen-fab.on{display:grid;animation:pen-pop .25s cubic-bezier(.2,.8,.2,1) both}' +
    '#pen-fab i{position:absolute;right:8px;top:8px;width:9px;height:9px;border-radius:5px;background:#ffc247;display:none}#pen-fab.has i{display:block}' +
    '@keyframes pen-pop{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}@keyframes pen-fade{from{opacity:0}to{opacity:1}}' +
    '#pen-ov{position:fixed;inset:0;z-index:1000;background:#0d0d0e;color:#fff;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;display:flex;flex-direction:column;animation:pen-fade .2s ease both}' +
    '#pen-ov .cw{position:relative;flex:1;min-height:0}' +
    'body.pen-open #pen-fab{display:none!important}' + +
    '#pen-ov .bar{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 10px) 14px 10px;flex-wrap:wrap;border-bottom:1px solid rgba(255,255,255,.1)}' +
    '#pen-ov .ttl{flex:1;min-width:120px;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#bbb}' +
    '#pen-ov button{height:40px;min-width:40px;border-radius:20px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:#fff;font:inherit;font-size:14px;padding:0 14px;display:inline-grid;place-items:center}' +
    '#pen-ov button[aria-pressed=true]{background:#fff;color:#000}' +
    '#pen-ov button.sw{width:32px;min-width:32px;height:32px;padding:0;border-width:2px}#pen-ov button.sw[aria-pressed=true]{outline:2px solid #fff;outline-offset:2px;background:inherit}' +
    '#pen-ov canvas{position:absolute;left:0;top:0;width:100%;height:100%;touch-action:none;background:repeating-linear-gradient(transparent 0 35px,rgba(255,255,255,.05) 35px 36px)}' +
    '#pen-ov .hint{position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 14px);text-align:center;color:#777;font-size:13px;pointer-events:none}';
  document.head.appendChild(st);

  // ---------- reconocer el lápiz, hover y botón
  const interactive = (el) => { while (el && el !== document.body) { if (el.matches && el.matches('button,a[href],[role=button],[data-tap]')) return el; if (el.__h && el.__h.click) return el; el = el.parentNode; } return null; };
  function seen(e) {
    lastPen = Date.now(); const was = Date.now() < penUntil; penUntil = lastPen + 5000; penSeen = true;
    clearTimeout(hideT); hideT = setTimeout(refresh, 5200);
    if (!was) refresh();
  }
  function ring() { let r = document.getElementById('pen-ring'); if (!r) { r = document.createElement('div'); r.id = 'pen-ring'; document.body.appendChild(r); } return r; }
  function unhover() { hov = null; const r = document.getElementById('pen-ring'); if (r) r.style.display = 'none'; }
  function hoverOn(el) { const b = el.getBoundingClientRect(); if (b.width < 8 || b.height < 8) return unhover(); const r = ring(); hov = el; r.style.display = 'block'; r.style.left = (b.left - 4) + 'px'; r.style.top = (b.top - 4) + 'px'; r.style.width = (b.width + 8) + 'px'; r.style.height = (b.height + 8) + 'px'; try { r.style.borderRadius = getComputedStyle(el).borderRadius; } catch (x) {} }
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'pen') return; seen(e);
    if (ov || e.buttons) { unhover(); return; }
    const el = interactive(e.target); if (!el) return unhover(); hoverOn(el);
  }, true);
  document.addEventListener('pointerleave', unhover, true);
  document.addEventListener('pointerdown', (e) => { if (e.pointerType === 'pen') { seen(e); unhover(); } }, true);
  document.addEventListener('contextmenu', (e) => { if (ov || penSeen) e.preventDefault(); }, true);

  // botón del lápiz: un toque con el botón pulsado (o el botón mientras el lápiz flota) = acción
  //   cocinando: siguiente paso · hoja de notas: deshacer (con el botón pulsado y arrastrando, borra)
  function penButton(e, contact) {
    const now = Date.now(); if (now - lastBtn < 350) return; lastBtn = now;
    if (ov) { if (!contact && window.PEN._undo) window.PEN._undo(); return; }
    if (!/^(Horizontal)?Cocinando$/.test(screen) || !DC.cur) return;
    try { const i = DC.cur.inst, n = i.steps().length, c = i.st().cur; if (c < n - 1) { i.go(c + 1); if (window.FX) FX.tick(); } } catch (x) {}
  }
  const BTN = 2 | 32;
  function btnEdge(e) {
    if (e.pointerType !== 'pen') return false; const on = (e.buttons & BTN) !== 0 || e.button === 5; const edge = on && !prevBtns; prevBtns = on ? 1 : 0; return edge;
  }
  function diag(t) { const d = document.getElementById('pen-diag'); if (d) d.textContent = 'lápiz: ' + t; }
  ['pointermove', 'pointerdown', 'pointerup', 'pointercancel'].forEach((n) => document.addEventListener(n, (e) => {
    if (e.pointerType !== 'pen') return;
    diag(n.replace('pointer', '') + ' botones=' + e.buttons + ' btn=' + e.button + ' presión=' + (e.pressure || 0).toFixed(2));
    if (n === 'pointerup' || n === 'pointercancel') prevBtns = 0;
    if (btnEdge(e) && !(ov && e.target && e.target.closest && e.target.closest('canvas') && n === 'pointerdown')) {
      if (n === 'pointerdown' && !ov) { e.preventDefault(); e.stopPropagation(); }
      penButton(e, n === 'pointerdown');
    }
  }, true));
  document.addEventListener('contextmenu', (e) => { if (Date.now() - lastPen < 1500) { diag('contextmenu (botón)'); penButton(e, false); } }, true);
  document.addEventListener('auxclick', (e) => { if (e.pointerType === 'pen' || Date.now() - lastPen < 1500) { diag('auxclick botón ' + e.button); penButton(e, false); } }, true);
  document.addEventListener('keydown', (e) => { if (ov || Date.now() - lastPen < 3000) diag('tecla ' + e.key + ' (' + e.code + ')'); }, true);

  // ---------- botón flotante
  function mkFab() {
    fab = document.createElement('button'); fab.id = 'pen-fab'; fab.type = 'button'; fab.setAttribute('aria-label', 'Notas a mano');
    fab.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4L17 4l3 3L8 19z"/><path d="M14.5 6.5l3 3"/></svg><i></i>';
    fab.addEventListener('click', openOv); document.body.appendChild(fab);
  }
  function refresh() {
    if (!fab) mkFab();
    const rid = APP.rid && APP.rid(); const has = rid && S().hw && S().hw[rid] && S().hw[rid].strokes.length;
    fab.classList.toggle('on', Date.now() < penUntil && SCREENS.test(screen) && !ov);
    fab.classList.toggle('has', !!has);
  }

  // ---------- hoja de notas
  function openOv() {
    if (ov) return; const rid = APP.rid(), r = APP.D.BY[rid]; S().hw = S().hw || {};
    const doc = S().hw[rid] || (S().hw[rid] = { w: innerWidth, h: innerHeight, strokes: [] });
    let color = COLORS[0], size = 1, erase = false, cur = null;
    ov = document.createElement('div'); ov.id = 'pen-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Notas a mano');
    ov.innerHTML = '<div class="bar"><button type="button" data-k="done" aria-label="Guardar y cerrar">Listo</button><span class="ttl"></span>' +
      COLORS.map((c, i) => '<button type="button" class="sw" data-k="c" data-i="' + i + '" aria-label="Color ' + (i + 1) + '" aria-pressed="' + (i === 0) + '" style="background:' + c + ';border-color:' + c + '"></button>').join('') +
      SIZES.map((s, i) => '<button type="button" data-k="s" data-i="' + i + '" aria-label="Grosor ' + (i + 1) + '" aria-pressed="' + (i === 1) + '">' + ['•', '●', '⬤'][i] + '</button>').join('') +
      '<button type="button" data-k="erase" aria-pressed="false">Goma</button><button type="button" data-k="undo">Deshacer</button><button type="button" data-k="clear">Borrar todo</button></div>' +
      '<div class="cw"><canvas></canvas></div><div class="hint"><span>Escribe con el S Pen. Botón del lápiz: pulsado y arrastrando borras; un toque deshace.</span><br><small id="pen-diag" style="color:#555">lápiz: esperando…</small></div>';
    ov.querySelector('.ttl').textContent = 'Notas · ' + (r ? r.n : '');
    document.body.appendChild(ov); document.body.classList.add('pen-open'); refresh(); if (window.FX) FX.tick();
    const cv = ov.querySelector('canvas'), g = cv.getContext('2d'); let W = 0, H = 0, dpr = 1;
    const tf = () => { const k = Math.min(W / doc.w, H / doc.h) || 1; return { k, ox: (W - doc.w * k) / 2, oy: (H - doc.h * k) / 2 }; };
    function seg(s, a, b, t) { const p = ((a[2] + b[2]) / 2); g.strokeStyle = s.c; g.lineWidth = Math.max(0.6, s.w * (0.35 + 1.3 * p) * t.k); g.beginPath(); g.moveTo(a[0] * t.k + t.ox, a[1] * t.k + t.oy); g.lineTo(b[0] * t.k + t.ox, b[1] * t.k + t.oy); g.stroke(); }
    function redraw() { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round'; const t = tf(); doc.strokes.forEach((s) => { if (s.pts.length === 1) seg(s, s.pts[0], [s.pts[0][0] + 0.1, s.pts[0][1], s.pts[0][2]], t); for (let i = 1; i < s.pts.length; i++) seg(s, s.pts[i - 1], s.pts[i], t); }); }
    function fitC() { const w = cv.parentNode; dpr = Math.min(3, window.devicePixelRatio || 1); W = w.clientWidth; H = w.clientHeight; if (!W || !H) return; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); redraw(); }
    requestAnimationFrame(fitC); const onRs = () => fitC(); addEventListener('resize', onRs); let ro = null; try { ro = new ResizeObserver(fitC); ro.observe(cv.parentNode); } catch (e) {}
    const pos = (e) => { const b = cv.getBoundingClientRect(), t = tf(); const sx = b.width ? W / b.width : 1, sy = b.height ? H / b.height : 1; return [((e.clientX - b.left) * sx - t.ox) / t.k, ((e.clientY - b.top) * sy - t.oy) / t.k]; };
    const press = (e) => (e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5);
    const isErase = (e) => erase || (e.pointerType === 'pen' && ((e.buttons & 32) || (e.buttons & 2)));
    function eraseAt(p) { const R = 14 / tf().k, n = doc.strokes.length; doc.strokes = doc.strokes.filter((s) => !s.pts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < R)); if (doc.strokes.length !== n) redraw(); }
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'pen') seen(e);
      if (e.pointerType === 'touch' && Date.now() - lastPen < 1500) return;            // palma
      e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      const p = pos(e);
      if (isErase(e)) { cur = { erase: true, id: e.pointerId }; eraseAt(p); return; }
      cur = { id: e.pointerId, s: { c: color, w: SIZES[size], pts: [[p[0], p[1], press(e)]] } }; doc.strokes.push(cur.s); redraw();
    });
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'pen') seen(e);
      if (!cur || cur.id !== e.pointerId) return; e.preventDefault();
      const evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [e]; const t = tf();
      for (const ce of (evs.length ? evs : [e])) {
        const p = pos(ce);
        if (cur.erase) { eraseAt(p); continue; }
        const L = cur.s.pts[cur.s.pts.length - 1]; if (Math.hypot(p[0] - L[0], p[1] - L[1]) < 0.6) continue;
        const q = [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, Math.round(press(ce) * 100) / 100];
        cur.s.pts.push(q); seg(cur.s, L, q, t);
      }
    });
    const end = (e) => { if (!cur || cur.id !== e.pointerId) return; cur = null; if (window.APP) APP.save(); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k, i = +b.dataset.i;
      if (k === 'done') return close();
      if (k === 'c') { color = COLORS[i]; erase = false; }
      if (k === 's') { size = i; erase = false; }
      if (k === 'erase') erase = !erase;
      if (k === 'undo') { doc.strokes.pop(); redraw(); APP.save(); }
      if (k === 'clear') { doc.strokes = []; redraw(); APP.save(); }
      ov.querySelectorAll('[data-k=c]').forEach((x) => x.setAttribute('aria-pressed', !erase && COLORS[+x.dataset.i] === color));
      ov.querySelectorAll('[data-k=s]').forEach((x) => x.setAttribute('aria-pressed', !erase && +x.dataset.i === size));
      ov.querySelector('[data-k=erase]').setAttribute('aria-pressed', erase);
    });
    function close() { window.PEN._undo = null;
      removeEventListener('resize', onRs); try { ro && ro.disconnect(); } catch (e) {} if (!doc.strokes.length) delete S().hw[rid]; else { doc.w = doc.w; } APP.save();
      ov.remove(); ov = null; document.body.classList.remove('pen-open'); refresh(); if (window.FX) FX.tick();
    }
    window.PEN._close = close; window.PEN._undo = () => { doc.strokes.pop(); redraw(); APP.save(); if (window.FX) FX.tick(); };
  }

  window.PEN = { onShow(name) { screen = name; if (ov && window.PEN._close) window.PEN._close(); refresh(); }, open: () => { if (!ov) openOv(); } };
  document.addEventListener('DOMContentLoaded', refresh);
})();
