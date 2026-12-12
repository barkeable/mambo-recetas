(function () {
  const stage = document.getElementById('stage'), board = document.getElementById('board');
  const land = () => window.innerWidth > window.innerHeight;
  const ALIAS = { Inicio: 'Main' };
  const pick = (name) => {
    name = ALIAS[name] || name;
    if (land()) { const h = name === 'Main' ? 'HorizontalInicio' : 'Horizontal' + name; if (window.BOARDS[h]) return h; }
    return window.BOARDS[name] ? name : (window.BOARDS['Horizontal' + name] ? 'Horizontal' + name : null);
  };
  const base = (n) => n.replace(/^Horizontal/, '').replace(/^Inicio$/, 'Main');
  let route = 'Main', param = null;
  function fit() {
    const c = DC.cur; if (!c) return;
    const W = c.B.w, H = c.B.h, vw = window.innerWidth, vh = window.innerHeight;
    // En horizontal la cámara del Note 10+ tapa el borde: se deja un margen a la izquierda (y su hueco real si el móvil lo indica)
    let L = 0, R = 0;
    if (vw > vh) {
      try { const pr = document.createElement('div'); pr.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;padding-left:env(safe-area-inset-left,0px);padding-right:env(safe-area-inset-right,0px)'; document.body.appendChild(pr); const cs = getComputedStyle(pr); L = parseFloat(cs.paddingLeft) || 0; R = parseFloat(cs.paddingRight) || 0; pr.remove(); } catch (e) {}
      L = Math.max(L + 10, 30); R = Math.max(R, 0);
    }
    const aw = vw - L - R;
    const s = Math.min(aw / W, vh / H);
    board.style.width = W + 'px'; board.style.height = H + 'px';
    board.style.transform = 'translate(' + (L + (aw - W * s) / 2) + 'px,' + ((vh - H * s) / 2) + 'px) scale(' + s + ')';
  }
  function show() {
    if (!APP.S.welcomed && route === 'Main') route = 'Bienvenida';
    const n = pick(route); if (!n) { console.error('sin pantalla', route); return; }
    DC.mount(n, board, window.APP_OPTS || {});
    fit();
    if (window.FX) FX.onShow(n, show.kind);
    show.kind = null;
  }
  function parse() { const h = location.hash.replace(/^#\/?/, ''); const p = h.split('/'); route = p[0] || 'Main'; param = p[1] ? decodeURIComponent(p[1]) : null; window.APP = window.APP || {}; window.APP.param = param; window.APP.route = route; if (param && APP.setRid) APP.setRid(param); }
  function go(name, p) { const h = '#/' + name + (p ? '/' + encodeURIComponent(p) : ''); if (location.hash === h) { parse(); show(); } else location.hash = h; }
  window.addEventListener('hashchange', () => { parse(); show(); });
  let wasLand = land();
  window.addEventListener('resize', () => { const l = land(); if (l !== wasLand) { wasLand = l; show.kind = 'resize'; show(); } else fit(); });
  stage.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    const hr = a.getAttribute('href') || '';
    if (/\.dc\.html$/.test(hr)) { e.preventDefault(); if (route === 'Bienvenida' && !APP.S.welcomed) { APP.S.welcomed = true; APP.save(); } const nm = hr.replace(/\.dc\.html$/, ''); go(base(nm), a.getAttribute('data-p') || null); }
    else if (hr === '#' || hr === '') e.preventDefault();
  });
  window.APP = window.APP || {}; window.APP.go = go;
  (window.APP.ready || Promise.resolve()).then(() => { parse(); show(); });
})();
