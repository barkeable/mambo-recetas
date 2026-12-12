/* Data layer: recipes (recetas.json), user store (localStorage) and helpers shared by every board. */
(function () {
  const APP = (window.APP = window.APP || {});
  const KEY = 'mambo-recetas-v2';
  const DEF = () => ({ set: { name: 'Álvaro', kcal: 2000, alg: [], dev: { f: true, o: true, g: true }, h12: false, sound: true, vib: true, awake: true }, fav: [], hist: [], pantry: [], shop: [], queue: [], notes: {}, cooking: null, welcomed: false, plan: {}, bf: null, hw: {} });
  let S = DEF();
  try { const raw = localStorage.getItem(KEY); if (raw) { const o = JSON.parse(raw); S = Object.assign(S, o); S.set = Object.assign({}, DEF().set, o.set || {}); S.set.dev = Object.assign({}, DEF().set.dev, (o.set || {}).dev || {}); } } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  APP.S = S; APP.save = save;

  const ICON = {
    all: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    carne: 'M14 4a6 6 0 0 1 6 6c0 3-3 5-6 5l-5 5-3-3 5-5c0-3 0-8 3-8z', pescado: 'M3 12c3-5 10-6 14 0-4 6-11 5-14 0zM17 12l4-4v8z', verdura: 'M5 19C5 10 10 5 19 5c0 9-5 14-14 14zM5 19l8-8',
    arroz: 'M4 12h16a8 8 0 0 1-16 0zM9 9.5c0-2 1.3-3.5 3-3.5s3 1.5 3 3.5zM11 9.5V12M13 9.5V12', legumbre: 'M4 10a3 2 0 1 0 6 0a3 2 0 1 0-6 0M13 8a3 2 0 1 0 6 0a3 2 0 1 0-6 0M8 15a3 2 0 1 0 6 0a3 2 0 1 0-6 0',
    sopa: 'M4 11h16a8 8 0 0 1-16 0zM16 11l4-6', masa: 'M5 10a7 4 0 0 1 14 0v9H5zM9 10v3M12 10v3M15 10v3', postre: 'M4 20h16v-7H4zM4 15h16M12 13V9',
    salsa: 'M8 3h8v3l2 3v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9l2-3zM6 12h12', bebida: 'M7 4h10l-1.5 16h-7zM8 9h8'
  };
  const TYPES = { carne: ['Carnes', '#ff5b4f'], pescado: ['Pescados', '#4da3ff'], verdura: ['Verduras y huevos', '#5fd68a'], arroz: ['Arroces y pastas', '#ffc247'], legumbre: ['Legumbres', '#c98b5a'], sopa: ['Sopas y cremas', '#3fd0c9'], masa: ['Masas y panes', '#f2e6d0'], postre: ['Postres', '#ff7eb6'], salsa: ['Salsas', '#a98bff'], bebida: ['Bebidas', '#c6f05a'] };
  const COLS = [['clasicos', 'Clásicos de robot', '#ffc247', 'Lo más famoso de los robots de cocina, adaptado a tu Mambo'], ['espana', 'España', '#ff5b4f', 'Lo de casa, de norte a sur'], ['inter', 'Internacional', '#4da3ff', 'Viajar sin salir de la cocina'], ['chefs', 'Chefs, libros e internet', '#a98bff', 'Versiones propias de platos que se hicieron famosos'], ['street', 'Street food', '#ff8a3d', 'Para comer con las manos'], ['francia', 'Francia', '#7fb2ff', 'Bistró en casa']];
  const ALG = {
    gluten: ['Gluten', 'M12 21V8M12 8c-2-1-3-3-3-5 2 0 3 2 3 5zM12 8c2-1 3-3 3-5-2 0-3 2-3 5zM12 13c-2-1-4-2-4-4 2 0 4 1 4 4zM12 13c2-1 4-2 4-4-2 0-4 1-4 4z'],
    lacteos: ['Lácteos', 'M9 3h6v3l2 3v12H7V9l2-3zM7 13h10'], huevo: ['Huevo', 'M12 3c-4 0-6 6-6 10a6 6 0 0 0 12 0c0-4-2-10-6-10z'], pescado: ['Pescado', 'M3 12c3-5 10-6 14 0-4 6-11 5-14 0zM17 12l4-4v8z'],
    sulfitos: ['Sulfitos', 'M8 3h8c0 5-1 8-4 8s-4-3-4-8zM12 11v8M8 21h8'], apio: ['Apio', 'M9 21V9M12 21V7M15 21V9M9 9c0-3-2-5-4-5M15 9c0-3 2-5 4-5M12 7c0-2 0-3 1-4'],
    sesamo: ['Sésamo', 'M6 9a2 3 0 1 0 4 0a2 3 0 1 0-4 0M13 8a2 3 0 1 0 4 0a2 3 0 1 0-4 0M10 16a2 3 0 1 0 4 0a2 3 0 1 0-4 0'],
    frutos_secos: ['Frutos secos', 'M12 3c4 2 6 6 6 10a6 6 0 0 1-12 0c0-4 2-8 6-10zM12 3v18'], cacahuete: ['Cacahuete', 'M9 4a3 3 0 0 1 6 0c0 2-1 3-1 4.5S15 11 15 13a3 3 0 0 1-6 0c0-2 1-3 1-4.5S9 6 9 4z'],
    soja: ['Soja', 'M5 15a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 9a4 4 0 1 0 8 0a4 4 0 1 0-8 0'], marisco: ['Marisco', 'M4 14c0-5 4-9 9-9 3 0 5 2 5 5 0 4-4 8-9 8-3 0-5-1-5-4zM9 12l4 4'],
    moluscos: ['Moluscos', 'M12 4c5 0 8 4 8 8s-4 8-8 8-8-4-8-8 3-8 8-8zM12 4c-2 3-2 13 0 16M12 4c2 3 2 13 0 16'], mostaza: ['Mostaza', 'M10 3h4v4l3 3v11H7V10l3-3zM7 14h10'], altramuz: ['Altramuz', 'M12 3l3 6-3 3-3-3zM12 12v9M8 15l4 3 4-3']
  };
  const DEVN = { m: 'Mambo', f: 'freidora', o: 'horno-micro', g: 'plancha' };
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const mix = (hex, t, to) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => Math.round(v + (to - v) * t)); return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''); };
  const grad = (c) => 'radial-gradient(circle at 30% 25%,' + mix(c, 0.55, 255) + ' 0%,' + c + ' 58%,' + mix(c, 0.6, 0) + ' 100%)';
  const mins = (m) => m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
  const fmtN = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const hhmm = (d) => { const h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0'); if (!S.set.h12) return h + ':' + m; return ((h % 12) || 12) + ':' + m + (h < 12 ? ' a. m.' : ' p. m.'); };
  const secsTxt = (s) => s < 60 ? s + ' s' : s < 3600 ? Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + (s % 60) + ' s' : '') : s >= 86400 && s % 86400 === 0 ? s / 86400 + (s === 86400 ? ' día' : ' días') : Math.floor(s / 3600) + ' h' + (Math.round((s % 3600) / 60) ? ' ' + Math.round((s % 3600) / 60) + ' min' : '');
  const OMODE = { P100: 'micro 100 %', P80: 'micro 80 %', P50: 'micro 50 %', P30: 'micro 30 %', P10: 'micro 10 %', G: 'grill', 'C-1': 'combi 1', 'C-2': 'combi 2' };
  const stepMeta = (s) => {
    const t = secsTxt(s.s);
    if (s.d === 'm') return [t, s.temp ? s.temp + ' °C' : 'sin calor', s.v === 'turbo' ? 'turbo' : 'vel ' + String(s.v || 'v1').slice(1), s.acc || ''].filter(Boolean).join(' · ');
    if (s.d === 'f') return [t, s.temp + ' °C', 'freidora', s.prog || ''].filter(Boolean).join(' · ');
    if (s.d === 'o') return t + ' · ' + (OMODE[s.mode] || s.mode || '') + ' · horno-micro';
    if (s.d === 'g') return t + ' · ' + (s.temp === 'max' ? 'a tope' : /^\d/.test(String(s.temp)) ? s.temp + ' °C' : 'fuego ' + s.temp) + ' · plancha ' + (s.pos === 'abierta' ? 'abierta' : 'cerrada');
    if (s.d === 'w') return 'espera ' + t;
    return t + ' · tú';
  };
  // per-ingredient quantity for a number of servings
  const PL = { diente: 'dientes', cda: 'cdas', cdta: 'cdtas', rama: 'ramas', trozo: 'trozos', hoja: 'hojas', rebanada: 'rebanadas', sobre: 'sobres', 'lámina': 'láminas', lata: 'latas', tallo: 'tallos', muslo: 'muslos', cabeza: 'cabezas', pizca: 'pizcas', manojo: 'manojos', loncha: 'lonchas', filete: 'filetes', pechuga: 'pechugas', placa: 'placas', cubito: 'cubitos', gota: 'gotas' };
  const SG = Object.fromEntries(Object.entries(PL).map(([a, b]) => [b, a]));
  const frac = (x) => { const w = Math.floor(x), f = x - w; for (const [v, c] of [[0.25, '¼'], [0.33, '⅓'], [0.5, '½'], [0.66, '⅔'], [0.75, '¾']]) if (Math.abs(f - v) < 0.05) return (w ? w : '') + c; return String(Math.round(x * 10) / 10).replace('.', ','); };
  const qty = (q, u, k) => {
    if (q == null) return 'al gusto';
    let x = q * k;
    if (u === 'g' || u === 'ml') { if (x >= 1000) return String(Math.round(x / 100) / 10).replace('.', ',') + (u === 'g' ? ' kg' : ' l'); x = x >= 50 ? Math.round(x / 5) * 5 : Math.round(x); return x + ' ' + u; }
    if (u === 'kg' || u === 'l') return frac(x) + ' ' + u;
    const n = frac(x); if (!u || u === 'ud') return n;
    const one = Math.abs(x - 1) < 0.01 || x < 1; return n + ' ' + (one ? (SG[u] || u) : (PL[u] || u));
  };
  const ingName = (a, u) => (u && u !== 'ud' && u !== 'g' && u !== 'ml' && u !== 'kg' && u !== 'l') ? a.replace(/^de /, '') : a;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  APP.U = { ICON, TYPES, COLS, ALG, DEVN, norm, mix, grad, mins, fmtN, hhmm, secsTxt, stepMeta, qty, ingName, cap, frac };

  APP.D = { R: [], BY: {} };
  APP.ready = fetch('recetas.json').then((r) => r.json()).then((list) => {
    list.forEach((r, i) => {
      r.i = i; APP.D.BY[r.id] = r;
      r.alg = r.alg || []; r.ings = r.ings || []; r.steps = r.steps || []; r.mac = r.mac || [0, 0, 0];
      if (typeof r.dev !== 'string') r.dev = 'mfog'.split('').filter((d) => r.steps.some((s) => s.d === d)).join('');
    });
    APP.D.R = list;
  });
  const devs = (r) => 'mfog'.split('').filter((d) => (r.dev || '').includes(d));
  APP.okDev = (r) => devs(r).every((d) => d === 'm' || S.set.dev[d] !== false);
  APP.okAlg = (r) => !(r.alg || []).some((a) => S.set.alg.includes(a));
  APP.rid = () => APP.param || sessionStorage.getItem('mr-rid') || (APP.D.R[0] || {}).id;
  APP.setRid = (id) => { try { sessionStorage.setItem('mr-rid', id); } catch (e) {} };
})();
