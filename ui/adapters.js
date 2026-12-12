/* Adapters: feed the design boards with the real recipes and the user's data.
   Each board keeps its own markup and logic; here we (1) swap hard-coded sample text in the template for {{ holes }},
   (2) override the board's data methods, and (3) add the extra values those holes need. */
(function () {
  const APP = window.APP, U = APP.U, S = APP.S;
  const MISS = [];
  const rep = (t, a, b, name, opt) => { if (typeof a === 'string') { if (t.indexOf(a) < 0) { if (!opt) MISS.push(name + ': ' + a.slice(0, 50)); return t; } return t.split(a).join(b); } if (!a.test(t)) { if (!opt) MISS.push(name + ': ' + String(a).slice(0, 50)); return t; } return t.replace(a, b); };
  APP.MISS = MISS;
  const cur = () => APP.D.BY[APP.rid()] || APP.D.R[0];
  const paxOf = (r) => { let p = Number(sessionStorage.getItem('mr-pax-' + r.id)); if (!p) p = Math.max(1, Math.min(8, r.serv)); return p; };
  const setPax = (r, p) => { try { sessionStorage.setItem('mr-pax-' + r.id, p); } catch (e) {} };
  const stepSecs = (r) => r.steps.reduce((a, s) => a + s.s, 0);
  const active = (r) => Math.max(3, Math.round(r.steps.filter((s) => s.d === 't').reduce((a, s) => a + s.s, 0) / 60) + 2);
  const typeOf = (r) => U.TYPES[r.type] || ['', '#ffc247'];
  const algList = (r) => (r.alg || []).map((k) => ({ n: (U.ALG[k] || [k])[0], d: (U.ALG[k] || ['', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z'])[1] }));
  const lowerList = (r) => (r.alg || []).map((k) => (U.ALG[k] || [k])[0].toLowerCase());
  const colName = (r) => (U.COLS.find((c) => c[0] === r.col) || ['', ''])[1];
  const alloc = (S.set.kcal || 2000) / 3;
  const artVals = (r) => { const c = typeOf(r)[1]; return { photoMenu: () => { SHEET.photoMenu(r); }, rName: r.n, rType: typeOf(r)[0], rColor: c, rGrad: (APP.photo && APP.photo(r)) ? 'url("' + APP.photo(r) + '") center/cover no-repeat, ' + U.grad(c) : U.grad(c), rIcon: (APP.photo && APP.photo(r)) ? 'M0 0' : (U.ICON[r.type] || U.ICON.arroz), rAlg: algList(r), rAlgTxt: lowerList(r).length ? U.cap(lowerList(r).join(' · ')) : 'Sin alérgenos declarados', rSub: r.note || colName(r), rMin: r.min < 60 ? r.min : Math.floor(r.min / 60), rMinU: r.min < 60 ? 'min' : 'h' + (r.min % 60 ? ' ' + (r.min % 60) : ''), rAct: active(r), rN: r.steps.length, rKcal: r.kcal }; };

  // ---- common template patches for the "hero art" (icon tile, type label, name, allergens) -------------
  const ALGRE = /(<span[^>]*aria-label="Alérgeno:[^>]*>[\s\S]*?<\/span>\s*){3}<span[^>]*>Lácteos · sulfitos · apio<\/span>/;
  const ALGLOOP = '<sc-for list="{{ rAlg }}" as="a"><span class="g2" role="img" aria-label="Alérgeno: {{ a.n }}" style="width:28px;height:28px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);display:grid;place-items:center"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e6e6e6" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="{{ a.d }}"/></svg></span></sc-for><span style="font-size:12px;color:#8e8e8e">{{ rAlgTxt }}</span>';
  const ICONPATH = 'M4 12h16a8 8 0 0 1-16 0zM9 9.5c0-2 1.3-3.5 3-3.5s3 1.5 3 3.5zM11 9.5V12M13 9.5V12';
  const GRAD = 'radial-gradient(circle at 30% 25%,#ffe3a3 0%,#e0a325 58%,#8a5a0c 100%)';
  const small3 = /<svg[^>]*aria-label="Alérgeno: lácteos"[\s\S]*?<\/svg>\s*<svg[^>]*aria-label="Alérgeno: sulfitos"[\s\S]*?<\/svg>\s*<svg[^>]*aria-label="Alérgeno: apio"[\s\S]*?<\/svg>/;
  const SMALLLOOP = '<sc-for list="{{ rAlg }}" as="a"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9a9a9a" stroke-width="1.6" stroke-linejoin="round" role="img" aria-label="Alérgeno: {{ a.n }}"><path d="{{ a.d }}"/></svg></sc-for>';

  const patchers = {

    Buscar(t, n) {
      const SL = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ffc247" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/></svg>';
      return rep(t, /<a href="((?:Horizontal)?Recetario\.dc\.html)"([^>]*)>([\s\S]*?)<\/a>/, (m0, h, at, inner) => '<span style="display:flex;gap:8px;flex:none;align-items:center"><button type="button" onClick="{{ openFilters }}" aria-label="Filtros" ' + at + '>' + SL + 'Filtros{{ bfTxt }}</button><a href="' + h + '"' + at + '>' + inner + '</a></span>', n);
    },
    Guia(t, n) {
      t = rep(t, /(<span style="font-size:12px;color:#8e8e8e">mantén pulsado para verlo en grande<\/span>)/, (m0, s0) => '<span style="display:flex;align-items:center;gap:10px">' + s0 + '<button type="button" onClick="{{ accPhotos }}" class="g2" style="height:28px;padding:0 12px;border-radius:14px;background:rgba(255,255,255,0.1);font-size:12px;font-weight:500;color:#fff;white-space:nowrap">Mis fotos</button></span>', n);
      t = rep(t, /(<\/svg><\/div>)(<\/div><div style="[^"]*"><span[^>]*>ACCESORIO DEL MAMBO<\/span>)/, (m0, p1, p2) => p1 + '<div style="position:absolute;inset:0;background:{{ pkPhoto }};opacity:{{ pkPhotoO }};transition:opacity .15s;pointer-events:none"></div>' + p2, n);
      return t;
    },
    Calendario(t, n) {
      t = rep(t, /[0-9]+ – [0-9]+ de [a-zé]+ · cocinas (<b[^>]*>)[^<]*<\/b>/, (m0, b) => '{{ weekTxt }} · cocinas ' + b + '{{ cookTxt }}</b>', n);
      t = rep(t, 'aria-label="Semana anterior" class=', 'aria-label="Semana anterior" onClick="{{ prevWk }}" class=', n);
      t = rep(t, 'aria-label="Semana siguiente" class=', 'aria-label="Semana siguiente" onClick="{{ nextWk }}" class=', n);
      t = rep(t, /<a href="(?:Horizontal)?Buscar\.dc\.html" class="g2"/, '<a href="#" onClick="{{ m.add }}" class="g2"', n);
      const CH = '<span role="button" aria-label="Cambiar receta" onClick="{{ m.change }}" class="g2" style="width:32px;height:32px;flex:none;margin-left:4px;border-radius:16px;display:grid;place-items:center;background:rgba(255,255,255,0.1);font-size:18px;line-height:1">⋯</span>';
      if (/^Horizontal/.test(n)) t = rep(t, /(<a href="HorizontalReceta\.dc\.html"[^>]*>[\s\S]*?)(<\/a>\s*<\/sc-if>)/, (m0, a1, a2) => a1 + CH + a2, n);
      else t = rep(t, /(\{\{ m\.state \}\}<\/span>)/, (m0, s0) => s0 + CH, n);
      return t;
    },
    Main(t, n) {
      t = rep(t, /<a href="(Horizontal)?Cocinando\.dc\.html" class="g2"([^>]*)>([\s\S]*?)<\/a>/, '<sc-if value="{{ hasCook }}"><a data-p="{{ cookId }}" href="$1Cocinando.dc.html" class="g2"$2>$3</a></sc-if>', n);
      t = rep(t, /(<button type="button" onClick="\{\{ openRate \}\}"[\s\S]*?<\/button>)/, '<sc-if value="{{ hasPending }}">$1</sc-if>', n, true);
      t = rep(t, '<b style="font-weight:500">pasta boloñesa</b> de ayer?', '<b style="font-weight:500">{{ pendName }}</b> {{ pendWhen }}?', n, true);
      t = rep(t, '¿Qué tal la pasta boloñesa?', '{{ pendTitle }}', n);
      t = rep(t, 'AYER · TE QUEDÓ PENDIENTE', '{{ pendKicker }}', n);
      t = rep(t, />Á<\/span>/, '>{{ initial }}</span>', n);
      t = rep(t, /<b style="font-weight:500;color:#fff">4<\/b> semanas/, '<b style="font-weight:500;color:#fff">{{ streak }}</b> {{ streakU }}', n);
      return t;
    },
    Receta(t, n) {
      t = rep(t, ALGRE, ALGLOOP, n, true); t = rep(t, /(?:<svg[^>]*>(?:(?!<\/svg>)[\s\S])*<\/svg>\s*){3}Lácteos · sulfitos · apio/, ALGLOOP.replace(/<span style="font-size:12px;color:#8e8e8e">\{\{ rAlgTxt \}\}<\/span>$/, '{{ rAlgTxt }}').replace(/<span class="g2"[\s\S]*?<\/span><\/sc-for>/, '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9a9a9a" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="{{ a.d }}"/></svg></sc-for>'), n, true); t = rep(t, ICONPATH, '{{ rIcon }}', n); t = rep(t, GRAD, '{{ rGrad }}', n);
      t = rep(t, 'background:#ffc247"></span>Arroces y pastas', 'background:{{ rColor }}"></span>{{ rType }}', n);
      t = rep(t, 'aria-label="Risotto de setas"', 'aria-label="{{ rName }}"', n); t = rep(t, '>Risotto de setas</h1>', '>{{ rName }}</h1>', n);
      t = rep(t, '>con parmesano<', '>{{ rSub }}<', n, true);
      t = rep(t, '<b style="font-weight:500">35</b> min</span>', '<b style="font-weight:500">{{ rMin }}</b> {{ rMinU }}</span>', n);
      t = rep(t, '<b style="font-weight:500">8</b> min</span>', '<b style="font-weight:500">{{ rAct }}</b> min</span>', n);
      t = rep(t, 'Ver los 7 pasos', 'Ver los {{ rN }} pasos', n, true);
      return t;
    },
    Empezar(t, n) {
      t = rep(t, ICONPATH, '{{ rIcon }}', n); t = rep(t, GRAD, '{{ rGrad }}', n);
      t = rep(t, 'aria-label="Risotto de setas"', 'aria-label="{{ rName }}"', n); t = rep(t, '>Risotto de setas</span>', '>{{ rName }}</span>', n);
      t = rep(t, small3, SMALLLOOP, n);
      t = rep(t, 'Para 2 · 35 min · <b style="font-weight:500;color:#fff">604 kcal</b> por ración', 'Para {{ pax }} · {{ rMinTxt }} · <b style="font-weight:500;color:#fff">{{ rKcal }} kcal</b> por ración', n);
      t = rep(t, '· para 2</span>', '· para {{ pax }}</span>', n);
      return t;
    },
    Cocinando(t, n) {
      t = rep(t, '>Risotto de setas</span>', '>{{ rName }}</span>', n);
      t = rep(t, small3, SMALLLOOP, n);
      t = rep(t, '</b>/7</span>', '</b>/{{ total }}</span>', n);
      t = rep(t, '¿Qué hacemos con el risotto?', '¿Qué hacemos con la receta?', n);
      t = rep(t, 'Vas por el paso {{ num }} de 7.', 'Vas por el paso {{ num }} de {{ total }}.', n);
      t = rep(t, /<span style="([^"]*)">PARA ESTE PASO<\/span>/, '<sc-if value="{{ hasIngs }}"><span style="$1">PARA ESTE PASO</span></sc-if><sc-if value="{{ noIngs }}"><span style="$1">{{ devLabel }}</span></sc-if>', n);
      return t;
    },
    Compra(t, n) {
      t = rep(t, 'Para el plan del sábado y el domingo', '{{ cSub }}', n);
      t = rep(t, 'No incluye lo que ya tienes en casa (17 productos). En Todoist se crean como tareas en el proyecto «Compra», separadas por pasillo.', 'No incluye lo que ya tienes en casa ({{ cHave }}). En Todoist se crean como tareas en el proyecto «Compra». «Notas» comparte la lista donde quieras.', n);

      return t;
    },
    Valorar(t, n) {
      t = rep(t, 'Viernes, 11 de diciembre', '{{ vDate }}', n, true); t = rep(t, '¿Qué tal la pasta boloñesa?', '{{ vTitle }}', n, true); t = rep(t, 'AYER · TE QUEDÓ PENDIENTE', 'TE QUEDÓ PENDIENTE', n, true);
      t = rep(t, /(<a href="Main\.dc\.html")((?:(?!<\/a>)[\s\S])*?Guardar)/, '<a onClick="{{ saveR }}" href="Main.dc.html"$2', n, true);
      return t;
    },
    Fin(t, n) {
      t = rep(t, '<b style="font-weight:500;color:#fff">Risotto de setas</b>', '<b style="font-weight:500;color:#fff">{{ rName }}</b>', n);
      t = rep(t, '<b style="font-weight:500">36</b> min', '<b style="font-weight:500">{{ finTotal }}</b> min', n);
      t = rep(t, '<b style="font-weight:500">9</b> min', '<b style="font-weight:500">{{ finAct }}</b> min', n);
      t = rep(t, '<b style="font-weight:500;color:#ffc247">5</b> semanas', '<b style="font-weight:500;color:#ffc247">{{ streak }}</b> {{ streakU }}', n);
      t = t.replace(/<a href="Main\.dc\.html"(?![^>]*onClick)/g, '<a onClick="{{ later }}" href="Main.dc.html"');
      t = rep(t, /<span style="(font-size:1[45]px)">La próxima vez, un poco menos de sal<\/span>/, '<span style="$1">{{ finNote }}</span>', n);
      t = rep(t, /<div style="[^"]*"><svg[^>]*>(?:(?!<\/div>)[\s\S])*?<\/svg><span style="[^"]*">Paso 6: <b[^>]*>16 min<\/b> en vez de 15<\/span><\/div>/, '', n);
      return t;
    }
  };

  // ---- anchors that open a recipe carry its id -----------------------------------------------------------
  const tagRecipeLinks = (t) => {
    const re = /<sc-for[^>]*\bas="(\w+)"[^>]*>|<\/sc-for>|<a ([^>]*)href="(Horizontal)?Receta\.dc\.html"/g; const stack = []; let out = '', last = 0, m;
    while ((m = re.exec(t))) {
      if (m[0].indexOf('<sc-for') === 0) stack.push(m[1]);
      else if (m[0] === '</sc-for>') stack.pop();
      else if (stack.length) { out += t.slice(last, m.index) + '<a ' + m[2] + 'data-p="{{ ' + stack[stack.length - 1] + '.id }}" href="' + (m[3] || '') + 'Receta.dc.html"'; last = m.index + m[0].length; }
    }
    return out + t.slice(last);
  };

  // ======================================================================================================
  //  RECETA  (ficha de receta + ajuste de macros)
  // ======================================================================================================
  const GR = { diente: 4, pizca: 0, cda: 15, cdta: 5, rama: 3, hoja: 1, trozo: 40, rebanada: 30, sobre: 8, 'lámina': 3, lata: 120, tallo: 40, muslo: 150, cabeza: 60, manojo: 40, loncha: 15, filete: 120, pechuga: 180, placa: 5, cubito: 10, gota: 0.1, ud: 80 };
  const DENS = [[/aceite|mantequilla|manteca|nata |^nata|mayonesa|tahini|sebo|grasa/, [88, 0, 0]], [/almendra|nuez|nueces|avellana|pistacho|cacahuete|anacardo|coco|sésamo|chocolate|aguacate/, [50, 20, 14]], [/queso|parmesano|mozzarella|feta|mascarpone|burrata|ricotta|yogur/, [24, 3, 20]], [/pollo|pavo|ternera|cerdo|cordero|carne|lomo|solomillo|jamón|chorizo|panceta|bacon|salchicha|costilla|pato|conejo/, [12, 0, 21]], [/pescado|merluza|salmón|atún|bacalao|gamba|langostino|mejillón|calamar|pulpo|sepia|almeja|rape|dorada|lubina|anchoa/, [5, 0, 20]], [/huevo/, [10, 1, 13]], [/lenteja|garbanzo|alubia|judía seca|haba|soja/, [3, 55, 22]], [/arroz|pasta|harina|azúcar|azucar|patata|pan |^pan|fideo|espagueti|macarron|miel|sémola|avena|maíz|boniato|masa|galleta|cuscús|quinoa|polenta|tortilla|obleas?/, [1, 76, 8]], [/caldo|agua|vino|leche|zumo|cerveza|vinagre|licor|brandy|nata líquida/, [1, 3, 1.2]]];
  const dens = (n) => { const x = U.norm(n); for (const [re, v] of DENS) if (re.test(x) || re.test(n.toLowerCase())) return v; return [0.4, 6, 1.5]; };
  const grams = (q, u) => q == null ? 0 : (u === 'g' || u === 'ml') ? q : (u === 'kg' || u === 'l') ? q * 1000 : q * (GR[u] != null ? GR[u] : 40);
  const baseFor = (r) => {
    const seen = {};
    return r.ings.map(([a, q, u]) => {
      let n = U.cap(U.ingName(a, u)); if (seen[n]) n += ' (' + (++seen[n]) + ')'; else seen[n] = 1;
      const k = 2 / r.serv; const un = (u === 'kg') ? 'g' : (u === 'l') ? 'ml' : (u === 'ud' ? '' : u); const qq = q == null ? null : (u === 'kg' || u === 'l') ? q * 1000 * k : q * k;
      return { n, q: qq == null ? 1 : qq, u: qq == null ? 'al gusto' : un, pl: PL1(u), none: q == null, g: grams(q == null ? 0 : (u === 'kg' || u === 'l') ? q * 1000 : q, u) * k };
    });
  };
  const PL1 = (u) => ({ diente: 'dientes', cda: 'cdas', cdta: 'cdtas', rama: 'ramas', trozo: 'trozos', hoja: 'hojas', rebanada: 'rebanadas', sobre: 'sobres', 'lámina': 'láminas', lata: 'latas', tallo: 'tallos', muslo: 'muslos', cabeza: 'cabezas', pizca: 'pizcas', manojo: 'manojos', loncha: 'lonchas', filete: 'filetes', pechuga: 'pechugas', placa: 'placas', cubito: 'cubitos', gota: 'gotas' })[u] || u;
  // nutrition model: density guess per ingredient, then scaled so the sum equals the recipe's real macros
  const nutModel = (r) => {
    if (r._nut) return r._nut;
    const B = baseFor(r), M = (r.mac || [0, 0, 0]).map((v) => v * 2);
    const raw = B.map((b) => dens(b.n).map((v) => v * b.g / 100));
    const sums = [0, 1, 2].map((i) => raw.reduce((a, x) => a + x[i], 0));
    const sc = [0, 1, 2].map((i) => sums[i] > 0.01 ? M[i] / sums[i] : 0);
    const N = {}; B.forEach((b, j) => { const g100 = b.g > 0 ? 100 / b.g : 0; N[b.n] = [0, 1, 2].map((i) => raw[j][i] * sc[i] * g100); });
    // which ingredients the sliders may change: the top contributor of each macro
    const ADJ = {}; [0, 1, 2].forEach((i) => { let bj = -1, bv = 0; B.forEach((b, j) => { const v = raw[j][i] * sc[i]; if (v > bv) { bv = v; bj = j; } }); if (bj >= 0 && bv > M[i] * 0.2 && !ADJ[B[bj].n] && B[bj].g > 0) ADJ[B[bj].n] = i === 0 ? [0.3, 1.3] : i === 1 ? [0.5, 1.4] : [0.6, 1.5]; });
    return (r._nut = { N, ADJ, B });
  };

  function extendReceta(C) {
    return class extends C {
      constructor() { super(); this.state = null; try { this.state = this.st(); } catch (e) { this.state = null; } }
      r() { return cur(); }
      base() { return nutModel(this.r()).B; }
      N() { const r = this.r(); const N = Object.assign({}, nutModel(r).N); N['Pechuga de pollo'] = [2.6, 0, 22.5]; return N; }
      ADJ() { return nutModel(this.r()).ADJ; }
      gr(b) { return b.g != null ? b.g : 0; }
      kOf(b, mx) { return mx[b.n] || 1; }
      fq(b, f) { if (b.none) return 'al gusto'; const v = b.q * f; if (b.u === 'g' || b.u === 'ml') { const r = v < 20 ? Math.round(v) : b.u === 'ml' && v >= 100 ? Math.round(v / 10) * 10 : Math.round(v / 5) * 5; return r + ' ' + b.u; } const c = Math.max(1, Math.round(v)); return b.u === '' ? String(c) : c + ' ' + (c > 1 ? b.pl : b.u); }
      st() { const r = this.r(), B = this.base(); let bi = 0; B.forEach((b, i) => { if ((b.u === 'g' || b.u === 'ml') && b.q > (B[bi].u === 'g' || B[bi].u === 'ml' ? B[bi].q : 0)) bi = i; }); const p = paxOf(r); return Object.assign({ mode: 'pax', pax: p, ingIdx: bi, ingAmt: Math.round(B[bi].q * p / 2) }, this.state || {}); }
      solve(T, allow) {
        const N = this.N(), A = this.ADJ(), B = this.base(); const vars = []; const fixed = [0, 0, 0];
        B.forEach((b) => { const a = N[b.n].map((v) => v * b.g / 100); if (A[b.n]) vars.push({ n: b.n, a, lo: A[b.n][0], hi: A[b.n][1], x0: 1, lam: 0.03 }); else for (let i = 0; i < 3; i++) fixed[i] += a[i]; });
        if (allow) vars.push({ n: 'pollo', a: N['Pechuga de pollo'], lo: 0, hi: 2, x0: 0, lam: 0.004, add: true });
        const S3 = [5, 14, 5]; const x = vars.map((v) => v.x0);
        const curm = () => { const t = fixed.slice(); vars.forEach((v, j) => { for (let i = 0; i < 3; i++) t[i] += v.a[i] * x[j]; }); return t.map((q) => q / 2); };
        for (let it = 0; it < 60; it++) vars.forEach((v, j) => { const m = curm(); let g = 0, h = 0; for (let i = 0; i < 3; i++) { const ai = v.a[i] / 2; g += 2 * (m[i] - T[i]) * ai / (S3[i] * S3[i]); h += 2 * ai * ai / (S3[i] * S3[i]); } g += 2 * v.lam * (x[j] - v.x0); h += 2 * v.lam; x[j] = Math.max(v.lo, Math.min(v.hi, x[j] - g / h)); });
        const mx = {}; let add = 0; vars.forEach((v, j) => { if (v.add) add = Math.round(x[j] * 10) * 10; else mx[v.n] = x[j]; });
        B.forEach((b) => { if (mx[b.n] != null && b.q > 0) mx[b.n] = Math.round(b.q * mx[b.n] / 5) * 5 / b.q || mx[b.n]; });
        if (add < 30) add = 0; return { mx, add };
      }
      renderVals() {
        const v = super.renderVals(); const r = this.r(); const s = this.st();
        APP.setRid(r.id); if (s.mode === 'pax') setPax(r, s.pax); else setPax(r, v.pax);
        Object.assign(v, artVals(r), { rMinTxt: U.mins(r.min) });
        const end = new Date(Date.now() + r.min * 60000); v.finish = U.hhmm(end);
        v.note = (v.note || '').replace('El caldo cambia junto con el arroz para que el risotto no quede seco.', '').replace('El pollo va en el paso 4, con las setas.', 'Añádelo al empezar.').trim() || 'Los cambios se reparten entre los ingredientes que más pesan en cada macro.';
        const B = this.base(); const f = s.mode === 'pax' ? s.pax / 2 : Math.max(0.05, (Number(s.ingAmt) || 0) / (B[s.ingIdx].q || 1));
        const vol = B.reduce((a, b) => a + (b.g || 0), 0) * f * 0.85;
        if (r.dev.includes('m')) { v.capColor = vol > 1800 ? '#ff7a6e' : '#9a9a9a'; v.capText = vol > 1800 ? 'No cabe de una vez: con el vaso girando caben 1,8 L. Hazlo en dos tandas.' : 'Cabe en el vaso: unos ' + (Math.round(vol / 100) / 10).toString().replace('.', ',') + ' L de 1,8 L.'; } else { v.capColor = '#9a9a9a'; v.capText = 'Esta receta no usa el Mambo.'; }
        return v;
      }
    };
  }

  // ======================================================================================================
  //  EMPEZAR  (antes de cocinar)
  // ======================================================================================================
  function extendEmpezar(C) {
    return class extends C {
      renderVals() {
        const v = super.renderVals(); const r = cur(); const p = paxOf(r), k = p / r.serv;
        Object.assign(v, artVals(r), { pax: p, rMinTxt: U.mins(r.min) });
        v.finish = U.hhmm(new Date(Date.now() + r.min * 60000));
        v.ingredientes = r.ings.map(([a, q, u]) => ({ n: U.cap(U.ingName(a, u)), q: U.qty(q, u, k) }));
        v.pasos = r.steps.map((s, i) => ({ i: String(i + 1), t: s.x, m: U.stepMeta(s) }));
        return v;
      }
    };
  }

  // ======================================================================================================
  //  COCINANDO  (paso a paso)
  // ======================================================================================================
  const DEVLBL = { m: 'PON EN EL MAMBO', f: 'PON EN LA FREIDORA', o: 'PON EN EL HORNO-MICRO', g: 'PON EN LA PLANCHA', t: 'TE TOCA A TI', w: 'TOCA ESPERAR' };
  const stepsFor = (r, pax) => {
    const k = pax / r.serv;
    return r.steps.map((s) => {
      const x = U.norm(s.x); const ings = [];
      r.ings.forEach(([a, q, u]) => { if (q == null) return; const w = U.norm(U.ingName(a, u)).split(/\s+/).filter((t) => t.length > 3)[0]; if (w && x.indexOf(w.slice(0, Math.max(4, w.length - 2))) >= 0 && ings.length < 4) ings.push({ n: U.cap(U.ingName(a, u)), q: u === 'kg' ? q * 1000 * k : u === 'l' ? q * 1000 * k : q * k, u: u === 'kg' ? 'g' : u === 'l' ? 'ml' : (u === 'ud' ? '' : u), raw: [q, u] }); });
      const real = ings.length > 0; if (!real) ings.push({ n: '—', q: 0, u: '', dummy: true });
      const acc = s.d === 'm' ? [s.acc === 'mariposa' ? 'm' : 'c'].concat(s.temp ? ['v'] : []) : [];
      const vel = s.d === 'm' ? (s.v === 'turbo' ? 10 : Number(String(s.v || 'v1').slice(1))) : 0;
      return { t: s.x, secs: s.s, temp: s.d === 'm' ? (s.temp || 0) : (Number(s.temp) || 0), vel, pot: 0, x: '', ings, acc, d: s.d, real, raw: s };
    });
  };
  function extendCocinando(C) {
    return class extends C {
      r() { return cur(); }
      steps() { const r = this.r(); const p = paxOf(r); if (!this._st || this._st.id !== r.id || this._st.p !== p) this._st = { id: r.id, p, v: stepsFor(r, p) }; return this._st.v; }
      st() {
        const r = this.r(); const sv = (S.cooking && S.cooking.id === r.id) ? S.cooking : null; const i = sv ? sv.i : 0;
        return Object.assign({ cur: i, rem: this.steps()[i].secs, running: false, alarm: false, dx: 0, dragging: false, edit: false, etab: 0, draft: '', note: S.notes[r.id] || '', asNew: false, ov: {}, dov: {}, swap: '', addIng: '' }, this.state || {});
      }
      meta(p) { if (p.d && p.d !== 'm') return U.stepMeta(p.raw).toUpperCase(); return super.meta(p); }
      qty(g) { if (g.dummy) return ''; if (g.u === 'g' || g.u === 'ml') return U.qty(g.q, g.u, 1); return U.qty(g.q, g.u || 'ud', 1); }
      go(i) { super.go(i); const r = this.r(); S.cooking = { id: r.id, i: Math.max(0, Math.min(this.steps().length - 1, i)), t: Date.now() }; APP.save(); }
      componentDidMount() { super.componentDidMount(); const r = this.r(); if (!S.cooking || S.cooking.id !== r.id) { S.cooking = { id: r.id, i: 0, t: Date.now(), start: Date.now() }; APP.save(); } }
      renderVals() {
        const v = super.renderVals(); const r = this.r(); const s = this.st(); const step = this.steps()[s.cur];
        APP.setRid(r.id);
        Object.assign(v, artVals(r), { total: this.steps().length, hasIngs: step.real, noIngs: !step.real, devLabel: DEVLBL[step.d] || 'PASO' });
        v.ings = v.ings.filter((g) => g.n !== '—');
        v.qrows = v.qrows.filter((q) => q.n !== '—');
        v.firstIng = (step.real ? step.ings[0].n : r.n).toUpperCase();
        v.note = s.note;
        if (step.d && step.d !== 'm') { v.accText = ''; }
        return v;
      }
    };
  }

  // ======================================================================================================
  //  FIN (receta terminada) and VALORAR
  // ======================================================================================================
  function weekStreak() { const w = new Set(S.hist.map((h) => { const d = new Date(h.ts); const t = new Date(d.getFullYear(), d.getMonth(), d.getDate()); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return t.getTime(); })); let n = 0; const t = new Date(); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); for (;;) { if (w.has(t.getTime())) { n++; t.setDate(t.getDate() - 7); } else break; } return n; }
  function extendFin(C) {
    return class extends C {
      renderVals() {
        const v = super.renderVals(); const r = cur(); const s = Object.assign({ stars: 0, note: '' }, this.state || {});
        const ck = S.cooking && S.cooking.id === r.id ? S.cooking : null; const real = ck && ck.start ? Math.max(1, Math.round((Date.now() - ck.start) / 60000)) : r.min;
        const sv = weekStreak() + (S.hist.some((h) => h.id === r.id && Date.now() - h.ts < 6e4) ? 0 : 1);
        Object.assign(v, artVals(r), { finTotal: Math.max(real, 1), finAct: active(r), finNote: S.notes[r.id] || 'Sin notas por hoy', streak: sv, streakU: sv === 1 ? 'semana' : 'semanas' });
        const done = (stars) => { if (!S.hist.some((h) => h.id === r.id && Date.now() - h.ts < 120000)) S.hist.unshift({ id: r.id, ts: Date.now(), r: stars, note: s.note || S.notes[r.id] || '', mins: real }); if (s.note) S.notes[r.id] = s.note; S.cooking = null; APP.save(); };
        const orig = v.save; v.save = () => { orig(); done(s.stars); }; v.later = () => done(0);
        return v;
      }
    };
  }
  function extendValorar(C) {
    return class extends C {
      renderVals() {
        const v = super.renderVals(); const pend = S.hist.find((h) => !h.r); const r = pend ? APP.D.BY[pend.id] : null; const d = new Date();
        const s = Object.assign({ stars: 0, note: '' }, this.state || {});
        const DN = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'], MN = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
        v.vDate = DN[d.getDay()] + ', ' + d.getDate() + ' de ' + MN[d.getMonth()]; v.vTitle = r ? '¿Qué tal ' + r.n.toLowerCase() + '?' : '¿Qué tal te ha salido?';
        v.saveR = () => { if (pend) { pend.r = s.stars || 0; if (s.note) { pend.note = s.note; S.notes[pend.id] = s.note; } APP.save(); } };
        return v;
      }
    };
  }

  // ======================================================================================================
  //  RECETARIO  (colecciones y favoritas)
  // ======================================================================================================
  function extendRecetario(C) {
    return class extends C {
      recData() {
        const D0 = super.recData(); const s = this.state || {}; const R = APP.D.R;
        const cnt = {}; R.forEach((r) => { cnt[r.col] = (cnt[r.col] || 0) + 1; });
        const C2 = U.COLS.map((c) => [c[0], c[1], c[2], cnt[c[0]] || 0, c[3]]);
        const fav = S.fav.map((id) => APP.D.BY[id]).filter(Boolean);
        const sortf = (a, b) => (s.sort === 1 ? a.min - b.min : s.sort === 2 ? a.kcal - b.kcal : a.rk - b.rk || a.i - b.i);
        let list = [];
        if (s.col) list = R.filter((r) => r.col === s.col && APP.okDev(r) && APP.okAlg(r)).sort(sortf);
        else U.COLS.forEach((c) => { list = list.concat(R.filter((r) => r.col === c[0] && APP.okDev(r) && APP.okAlg(r)).sort((a, b) => a.rk - b.rk || a.i - b.i).slice(0, 3)); });
        const have = new Set(list.map((r) => r.id)); fav.forEach((r) => { if (!have.has(r.id)) list.push(r); });
        const row = (r) => [r.n, r.col, r.type, r.min, r.kcal, r.dev, r.note || ''];
        this._ids = {}; list.forEach((r) => { this._ids[r.n] = r.id; });
        return { T: Object.assign({}, U.TYPES), C: C2, R: list.map(row), F: fav.map((r) => r.n) };
      }
      recVals(s, o) {
        const base = Object.assign({}, s); base.fav = null;
        const nameFav = S.fav.map((id) => (APP.D.BY[id] || {}).n).filter(Boolean);
        const v = super.recVals(Object.assign({}, s, { fav: nameFav }), o);
        const addId = (r) => { r.id = this._ids[r.n]; return r; };
        v.rows.forEach(addId); v.favRows.forEach(addId);
        // persist favourites through the board's own heart handlers
        const wrap = (r) => { const f = r.fav; r.fav = () => { const id = this._ids[r.n]; const on = S.fav.includes(id); S.fav = on ? S.fav.filter((x) => x !== id) : S.fav.concat([id]); APP.save(); f && f(); this.forceUpdate(); }; return r; };
        v.rows.forEach(wrap); v.favRows.forEach(wrap);
        v.totalL = U.fmtN(APP.D.R.length) + ' recetas · ' + U.COLS.length + ' colecciones';
        return v;
      }
    };
  }


  // ======================================================================================================
  //  INICIO (Main / HorizontalInicio)
  // ======================================================================================================
  const NUT = { verdura: ['verdura'], sopa: ['verdura'], legumbre: ['legumbre'], pescado: ['pescado', 'proteina'], carne: ['proteina'], arroz: ['cereal'], masa: ['cereal'], postre: [] };
  const STAPLES0 = ['sal', 'aceite', 'agua', 'pimienta'];
  const spicesNow = () => ((S.pantryX && S.pantryX.spices) || ['Sal', 'Aceite de oliva', 'Pimentón', 'Comino', 'Curry', 'Pimienta', 'Laurel']).map(U.norm);
  const staples = () => STAPLES0.concat(spicesNow());
  let mainCache = null;
  const mainR = () => {
    const key = S.pantry.join('|') + '#' + S.set.alg.join() + JSON.stringify(S.set.dev);
    if (mainCache && mainCache.key === key) return mainCache;
    const pset = S.pantry.map(U.norm).concat(staples());
    const kw = (n) => { const x = U.norm(n).replace(/^de /, ''); for (const p of pset) if (p && (x === p || x.indexOf(p) >= 0 || p.indexOf(x.split(' ')[0]) >= 0 && x.split(' ')[0].length > 3)) return p; return x; };
    const R = APP.D.R.filter((r) => NUT[r.type] && APP.okAlg(r) && APP.okDev(r)).map((r) => ({ id: r.id, n: r.n, type: r.type, mins: r.min, active: active(r), sv: active(r) <= 9 ? 1 : 0, steps: r.steps.length, ings: Array.from(new Set(r.ings.map(([a, , u]) => kw(U.ingName(a, u))))), tags: [r.col], nut: NUT[r.type], alg: (r.alg || []).filter((a) => U.ALG[a]), k: r.mac || [0, 0, 0], kcal: r.kcal, col: r.col, rk: r.rk }));
    return (mainCache = { key, R, P: Array.from(new Set(S.pantry.map(U.norm))) });
  };
  const histRows = () => S.hist.map((h) => { const dd = Math.max(0, Math.floor((Date.now() - h.ts) / 864e5)); const d = new Date(h.ts); const wd = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getDay()]; return { id: h.id, d: dd, day: dd === 0 ? 'Hoy' : dd === 1 ? 'Ayer · ' + wd : U.cap(wd), r: h.r || 0, note: h.note || '', ts: h.ts }; }).filter((h) => APP.D.BY[h.id]);
  const goRecipe = (id, view) => { APP.setRid(id); APP.go(view || 'Empezar'); };

  function extendMain(C) {
    return class extends C {
      setState(x) { if (x && typeof x === 'object') { if (x.queue) { S.queue = x.queue.slice(); APP.save(); } if (x.fav) { S.fav = Object.keys(x.fav).filter((k) => x.fav[k]); APP.save(); } if (x.stars != null || x.note != null) { /* rating sheet */ } } super.setState(x); }
      data() {
        const C0 = {}, I0 = { all: U.ICON.all }; ['carne', 'pescado', 'verdura', 'arroz', 'legumbre', 'sopa', 'masa', 'postre'].forEach((k) => { C0[k] = U.TYPES[k][1]; I0[k] = U.ICON[k]; });
        const m = mainR(); const A0 = {}; Object.keys(U.ALG).forEach((k) => { A0[k] = U.ALG[k]; });
        return { C: C0, I: I0, A: A0, R: m.R, H: histRows(), P: m.P };
      }
      recommend() {
        const o = super.recommend(); const now = new Date(), h = now.getHours(), day = now.toDateString();
        const M = h < 5 ? 'cen' : h < 11 ? 'des' : h < 16 ? 'com' : h < 19 ? 'mer' : 'cen'; const seed = (str) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0) / 4294967295; };
        o.scored.forEach((x) => { const r = x.r, t = r.type; let b = 0;
          if (r.kcal < 120) b -= 0.8;
          if (M === 'des') b += (['masa', 'postre', 'bebida'].includes(t) && r.mins <= 40) ? 0.3 : -0.25;
          else if (M === 'com') b += ['carne', 'pescado', 'arroz', 'legumbre', 'sopa'].includes(t) ? 0.15 : t === 'postre' ? -0.4 : 0;
          else if (M === 'mer') b += ['postre', 'masa'].includes(t) ? 0.25 : -0.15;
          else b += ['verdura', 'sopa', 'pescado'].includes(t) ? 0.15 : t === 'postre' ? -0.4 : 0;
          if (r.mins > 75) b -= 0.25; if ((h >= 22 || h < 6) && r.mins > 40) b -= 0.2;
          if (r.col === 'clasicos') b += 0.04;
          x.score += b + seed(day + r.id) * 0.18; });
        o.sorted = o.scored.slice().sort((a, b) => b.score - a.score); return o;
      }
      greetData() { const g = super.greetData(); g.name = S.set.name || 'chef'; return g; }
      componentDidMount() { const p = histRows().find((h) => !h.r); this.pending = p ? setTimeout(() => this.setState({ rate: true }), 900) : null; }
      renderVals() {
        const hist = histRows(); const pend = hist.find((h) => !h.r); const pr = pend ? APP.D.BY[pend.id] : null;
        const ck = S.cooking && APP.D.BY[S.cooking.id] ? S.cooking : null; const R0 = mainR().R;
        const favMap = {}; S.fav.forEach((id) => { favMap[id] = true; });
        this.state = Object.assign({ cooking: ck ? ck.id : (R0[0] || {}).id, queue: S.queue.slice(), fav: favMap }, this.state || {});
        if (ck && this.state.cooking !== ck.id && !this.state.conflict) this.state.cooking = ck.id;
        const v = super.renderVals(); const cr = ck ? APP.D.BY[ck.id] : null;
        const byName = {}; R0.forEach((r) => { byName[r.n] = r.id; });
        const go = (id) => () => { if (S.cooking && S.cooking.id !== id && APP.D.BY[S.cooking.id]) { this.setState({ conflict: id }); } else goRecipe(id, 'Empezar'); };
        ['picks', 'quick', 'gems'].forEach((k) => (v[k] || []).forEach((c) => { c.start = go(c.id); }));
        (v.heroes || []).forEach((h) => { if (h.isBtn) { const id = byName[h.t]; if (id) h.act = go(id); } });
        (v.again || []).forEach((a) => { const id = byName[a.n]; if (id) a.start = go(id); });
        v.hasCook = !!ck; v.cookId = ck ? ck.id : ''; if (cr) { v.cookName = cr.n; v.cookC = U.TYPES[cr.type][1]; v.cookSub = 'Paso ' + (ck.i + 1) + ' de ' + cr.steps.length + ' · '; v.cookTime = 'Seguir'; v.cookPct = Math.round((ck.i + 1) * 100 / cr.steps.length); v.curName = cr.n; v.curInfo = 'Paso ' + (ck.i + 1) + ' de ' + cr.steps.length; v.queueEta = 'Empieza al terminar la receta actual. Te aviso con vibración.'; }
        const cf = this.state.conflict ? APP.D.BY[this.state.conflict] : null;
        const stopOrig = v.doStop; v.doStop = () => { stopOrig(); if (cf) { S.cooking = null; APP.save(); goRecipe(cf.id, 'Empezar'); } };
        (v.qRows || []).forEach((q, i) => { const id = S.queue[i]; const nowO = q.now; q.now = () => { nowO(); S.cooking = null; APP.save(); goRecipe(id, 'Empezar'); }; });
        v.initial = (S.set.name || 'C').charAt(0).toUpperCase(); const sv = weekStreak(); v.streak = sv; v.streakU = sv === 1 ? 'semana' : 'semanas';
        v.hasPending = !!pr; v.pendName = pr ? pr.n.toLowerCase() : ''; v.pendWhen = pend ? (pend.d === 0 ? 'de hoy' : pend.d === 1 ? 'de ayer' : 'de hace ' + pend.d + ' días') : ''; v.pendTitle = pr ? '¿Qué tal ' + pr.n.toLowerCase() + '?' : ''; v.pendKicker = pend ? (pend.d <= 1 ? (pend.d === 0 ? 'HOY' : 'AYER') + ' · TE QUEDÓ PENDIENTE' : 'TE QUEDÓ PENDIENTE') : '';
        const sv2 = v.rateSave; v.rateSave = () => { sv2(); if (pend) { const h = S.hist.find((q) => q.ts === pend.ts); if (h) { h.r = this.state.stars || 0; if (this.state.note) { h.note = this.state.note; S.notes[h.id] = this.state.note; } APP.save(); } } };
        v.week = (ck ? [{ n: cr.n, m: 'Cocinando ahora · ' + cr.kcal + ' kcal', d: 'Hoy', c: U.TYPES[cr.type][1], id: cr.id }] : []).concat(S.queue.slice(0, 3).map((id, i) => { const r = APP.D.BY[id]; return { n: r.n, m: U.mins(r.min) + ' · ' + r.kcal + ' kcal', d: i === 0 ? 'Después' : '', c: U.TYPES[r.type][1], id }; })).concat(((v.picks || []).slice(0, 3)).map((c, i) => ({ n: c.n, m: c.meta, d: ['Mañana', 'Pasado', 'En 3 días'][i], c: c.c, id: c.id }))).slice(0, 3);
        return v;
      }
    };
  }


  // ======================================================================================================
  //  BUSCAR
  // ======================================================================================================
  function extendBuscar(C) {
    return class extends C {
      data() {
        const d0 = super.data(); const q = U.norm(((this.state || {}).q || '').trim()); const m = mainPantry();
        const bfOn = window.BF && BF.active() > 0;
        let list = APP.D.R.filter((r) => APP.okDev(r) && APP.okAlg(r) && (!window.BF || BF.pass(r)));
        if (q) list = list.filter((r) => U.norm(r.n).indexOf(q) >= 0 || r.ings.some(([a]) => U.norm(a).indexOf(q) >= 0)).sort((a, b) => a.rk - b.rk || a.i - b.i); else list = list.slice().sort((a, b) => a.rk - b.rk || a.i - b.i).slice(0, bfOn ? 120 : 60);
        list = list.slice(0, 120); this._ids = {}; list.forEach((r) => { this._ids[r.n] = r.id; });
        const pset = m.pset; const kw = (n) => { const x = U.norm(U.ingName(n[0], n[2])); for (const p of pset) if (p && (x === p || x.indexOf(p) >= 0)) return p; return x; };
        const R = list.map((r) => [r.n, r.type, r.min, active(r), active(r) <= 9 ? 1 : 0, Array.from(new Set(r.ings.map(kw))), (r.alg || []).filter((k) => U.ALG[k]), r.mac || [0, 0, 0]]);
        const A0 = {}; Object.keys(U.ALG).forEach((k) => { A0[k] = U.ALG[k]; });
        return { T: Object.keys(U.TYPES).map((k) => [k, U.TYPES[k][0], U.TYPES[k][1]]), A: A0, R, P: new Set(pset) };
      }
      renderVals() { const v = super.renderVals(); v.results.forEach((r) => { r.id = this._ids[r.n]; }); const qq = ((this.state || {}).q || '').trim(); const nb = window.BF ? BF.active() : 0; v.openFilters = () => SHEET.filters(() => this.forceUpdate()); v.bfTxt = nb ? ' · ' + nb : ''; v.bfOn = nb > 0; if (nb) v.countLabel = (v.results.length === 1 ? '1 RECETA' : v.results.length + ' RECETAS') + ' CON TUS FILTROS'; else if (!qq) v.countLabel = 'LAS ' + v.results.length + ' MÁS FAMOSAS · BUSCA EL RESTO'; else if (Object.keys(this._ids).length >= 120) v.countLabel = 'LAS ' + v.results.length + ' PRIMERAS · AFINA LA BÚSQUEDA'; v.recent = ['risotto', 'garbanzos', 'pollo', 'tarta'].map((t) => v.recent.find((x) => x.t === t) || { t, pick: () => this.setState({ q: t }) }); return v; }
    };
  }
  const mainPantry = () => ({ pset: S.pantry.map(U.norm).concat(staples()) });

  // ======================================================================================================
  //  DESPENSA  (nevera / congelador / armario)
  // ======================================================================================================
  const placeOf = (n) => /pollo|ternera|cerdo|carne|pescado|merluza|salm|leche|queso|huevo|nata|yogur|mantequilla|jam|chorizo|tomate|lechuga|espinaca|seta|champi|fruta|limon|zanahoria|pimiento|calabac|calabaza|perejil|albahaca/i.test(U.norm(n)) ? 'n' : /congelad|guisante|helado/i.test(n) ? 'c' : 'a';
  function extendDespensa(C) {
    return class extends C {
      setState(x) { if (x && typeof x === 'object') { const P = S.pantryX = S.pantryX || { added: [], pq: {}, spices: null }; if (x.added) P.added = x.added; if (x.pq) P.pq = x.pq; if (x.spices) P.spices = x.spices; if (x.added || x.pq || x.spices) { syncPantry(); APP.save(); } } super.setState(x); }
      pantryData() { const D = super.pantryData(); D.I = []; D.FL = S.shop.map((x) => x.n).slice(0, 8); return D; }
      renderVals() { const P = S.pantryX || { added: [], pq: {}, spices: null }; this.state = Object.assign({ added: P.added.slice(), pq: Object.assign({}, P.pq) }, P.spices ? { spices: P.spices.slice() } : {}, this.state || {}); return super.renderVals(); }
    };
  }
  function syncPantry() { const P = S.pantryX; const names = P.added.filter((n) => (P.pq[n] == null ? 1 : P.pq[n]) > 0).map((n) => n.toLowerCase()); S.pantry = Array.from(new Set(names.concat((P.spices || []).map((x) => x.toLowerCase())))); const gone = P.added.filter((n) => P.pq[n] === 0); gone.forEach((n) => { if (!S.shop.some((x) => x.n.toLowerCase() === n.toLowerCase())) S.shop.push({ n, q: '1', f: 'reponer' }); }); }

  // ======================================================================================================
  //  COMPRA  (ingredients missing for the queue + what ran out)
  // ======================================================================================================
  const AISLES = [['FRUTERÍA', /tomate|cebolla|ajo|patata|zanahoria|pimiento|lim[oó]n|manzana|pl[aá]tano|lechuga|espinaca|calabac|berenjena|champi|seta|perejil|albahaca|fruta|naranja|puerro|apio|calabaza|aguacate|pepino|cilantro|jengibre|boniato|col\b|repollo|coliflor|br[oó]coli|menta/i], ['CARNICERÍA', /pollo|ternera|cerdo|cordero|carne|jam[oó]n|chorizo|panceta|bacon|salchicha|costilla|pavo|lomo|pato|conejo/i], ['PESCADERÍA', /merluza|salm[oó]n|at[uú]n|bacalao|gamba|langostino|mejill[oó]n|calamar|pulpo|pescado|almeja|sepia|anchoa|rape|dorada|lubina/i], ['LÁCTEOS Y HUEVOS', /leche|queso|huevo|nata|yogur|mantequilla|parmesano|mozzarella|mascarpone|reques[oó]n/i]];
  const aisleOf = (n) => { for (const [a, re] of AISLES) if (re.test(n)) return a; return 'DESPENSA'; };
  const shopList = () => {
    const have = new Set(S.pantry.map(U.norm).concat(staples())); const items = {};
    const ids = (S.cooking ? [S.cooking.id] : []).concat(S.queue);
    ids.forEach((id) => { const r = APP.D.BY[id]; if (!r) return; r.ings.forEach(([a, q, u]) => { const nm = U.cap(U.ingName(a, u)); const x = U.norm(nm); if ([...have].some((p) => p && x.indexOf(p) >= 0)) return; const key = x; const it = items[key] = items[key] || { id: key, n: nm, q: [], f: [] }; it.q.push(U.qty(q, u, 1)); if (it.f.indexOf(r.n.toLowerCase()) < 0) it.f.push(r.n.toLowerCase()); }); });
    S.shop.forEach((x) => { const key = U.norm(x.n); if (!items[key]) items[key] = { id: key, n: U.cap(x.n), q: [x.q || '1'], f: [x.f || 'reponer'] }; });
    const groups = {}; Object.values(items).forEach((it) => { const a = aisleOf(it.n); (groups[a] = groups[a] || []).push([it.id, it.n, it.q.slice(0, 2).join(' + '), it.f.slice(0, 2).join(' y ')]); });
    return ['FRUTERÍA', 'CARNICERÍA', 'PESCADERÍA', 'LÁCTEOS Y HUEVOS', 'DESPENSA'].filter((a) => groups[a]).map((a) => [a, groups[a]]);
  };
  function extendCompra(C) {
    return class extends C {
      list() { return shopList(); }
      renderVals() {
        this.state = Object.assign({ ck: Object.assign({}, S.ck || {}) }, this.state || {});
        const v = super.renderVals(); const L = shopList(); const all = []; L.forEach((a) => a[1].forEach((i) => all.push(i))); const txt = all.map((i) => '• ' + i[1] + ' (' + i[2] + ')').join('\n');
        v.pct = v.total ? v.pct : 0;
        const qn = S.queue.length + (S.cooking ? 1 : 0); v.cSub = all.length ? 'Para ' + (qn === 1 ? 'tu receta de la cola' : qn + ' recetas de la cola') + (S.shop.length ? ' y lo que se acabó' : '') : 'Añade recetas a la cola desde Inicio y aquí verás lo que te falta';
        v.cHave = S.pantry.length + (S.pantry.length === 1 ? ' producto' : ' productos');
        v.aisles.forEach((a) => a.items.forEach((it, k) => { const p = it.pick; it.pick = () => { p(); const n = Object.assign({}, this.state.ck); S.ck = n; APP.save(); }; }));
        v.toCopy = () => { try { navigator.clipboard.writeText(txt); } catch (e) {} this.setState({ toast: 'Lista copiada', tOn: true }); setTimeout(() => this.setState({ tOn: false }), 2000); };
        v.toNotes = () => { try { if (navigator.share) { navigator.share({ title: 'Compra', text: txt }); return; } } catch (e) {} v.toCopy(); };
        const pend = () => { const o = []; L.forEach((a) => a[1].forEach((i) => { if (!(this.state.ck || {})[i[0]]) o.push({ k: i[0], n: i[1], q: i[2], f: i[3], aisle: a[0].charAt(0) + a[0].slice(1).toLowerCase() }); })); return o; };
        v.toTodoist = () => { const items = pend(); SHEET.todoist({ count: TD.st && items.filter((i) => !TD.st().sent[i.k]).length, items: pend, done: (r) => { this.setState({ toast: r.sent ? r.sent + ' tareas enviadas a Todoist' : 'Ya estaba todo enviado', tOn: true }); setTimeout(() => this.setState({ tOn: false }), 2400); } }); };
        return v;
      }
    };
  }

  // ======================================================================================================
  //  AJUSTES y BIENVENIDA (same settings component)
  // ======================================================================================================
  const ALGMAP = { Gluten: 'gluten', 'Lácteos': 'lacteos', Huevo: 'huevo', 'Frutos secos': 'frutos_secos', Cacahuete: 'cacahuete', Soja: 'soja', Pescado: 'pescado', Marisco: 'marisco', Moluscos: 'moluscos', Apio: 'apio', Mostaza: 'mostaza', 'Sésamo': 'sesamo', Sulfitos: 'sulfitos', Altramuz: 'altramuz' };
  const applyCfg = (c) => { S.cfg = c; S.set.name = c.name || ''; S.set.kcal = c.kcal || 2000; S.set.alg = (c.allerg || []).map((l) => ALGMAP[l]).filter(Boolean); S.set.dev = { f: !!c.fry, o: !!c.oven, g: !!c.grill }; if (c.clock) S.set.h12 = c.clock[0] === '12 horas'; S.set.vib = !!c.vib; S.set.awake = !!c.awake; APP.save(); };
  function extendAjustes(C) {
    return class extends C {
      setState(x) { if (x && x.cfg) applyCfg(x.cfg); super.setState(x); }
      setSpec() { const P = super.setSpec(); const D = P.D; const set = S.set; const own = { name: set.name, kcal: set.kcal, fry: set.dev.f ? 1 : 0, oven: set.dev.o ? 1 : 0, grill: set.dev.g ? 1 : 0, allerg: set.alg.map((k) => Object.keys(ALGMAP).find((l) => ALGMAP[l] === k)), vib: set.vib ? 1 : 0, awake: set.awake ? 1 : 0, clock: [set.h12 ? '12 horas' : '24 horas'] }; Object.assign(D, S.cfg || {}, own); (P.S || []).forEach((it) => { if (it[1] === 'backup') it[3] = 'Se guarda sola en este móvil'; if (it[1] === 'export') it[3] = 'Copia tus datos al portapapeles'; if (it[1] === 'photos') it[3] = 'Ahora se ven dibujos'; }); return P; }
      renderVals() {
        const v = super.renderVals();
        const wipe = v.wipeDo; if (wipe) v.wipeDo = () => { wipe(); if (this.state && this.state.wipeArm) { S.hist = []; S.notes = {}; S.hw = {}; APP.save(); } };
        const copy = () => { try { navigator.clipboard.writeText(JSON.stringify(S)); } catch (e) {} };
        if (v.backupDo) { const o = v.backupDo; v.backupDo = () => { o(); copy(); }; } if (v.exportDo) { const o = v.exportDo; v.exportDo = () => { o(); copy(); }; }
        return v;
      }
    };
  }


  // ======================================================================================================
  //  CALENDARIO / PLAN  (semanas reales, comidas programadas)
  // ======================================================================================================
  const WD = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'], WL = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const dKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const mondayOf = (wk) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 7 * wk); return d; };
  const todayIdx = () => (new Date().getDay() + 6) % 7;
  const planOf = () => (S.plan = S.plan || {});
  const catOf = (r) => ({ verdura: ['verdura'], sopa: ['verdura'], legumbre: ['legumbre'], pescado: ['pescado', 'proteina'], arroz: ['cereal'], masa: ['cereal'], carne: ['proteina'] }[r.type] || []);
  function extendCalendario(C) {
    return class extends C {
      constructor() { super(); this.state = { wk: 0, sel: todayIdx() }; }
      wk() { return (this.state && this.state.wk) || 0; }
      days() { const m = mondayOf(this.wk()); return WD.map((n, i) => { const d = new Date(m); d.setDate(m.getDate() + i); return d; }); }
      week() {
        const P = planOf(), td = dKey(new Date());
        return this.days().map((d, i) => {
          const k = dKey(d), e = P[k] || {};
          const mk = (id, slot) => { const r = id && APP.D.BY[id]; if (!r) return null; const past = k < td; const hecho = S.hist.some((h) => h.id === r.id && dKey(new Date(h.ts)) === k); return { n: r.n, id: r.id, c: (U.TYPES[r.type] || ['', '#ffc247'])[1], meta: U.mins(r.min) + ' · ' + r.kcal + ' kcal', state: hecho ? 'hecho' : (k === td && S.cooking && S.cooking.id === r.id) ? 'ahora' : 'plan', r, past }; };
          const c = mk(e.c), dn = mk(e.d);
          return { l: WL[i], n: d.getDate(), name: WD[i], cook: !!(c || dn), today: k === td, key: k, c, d: dn };
        });
      }
      RX() { const o = {}; Object.keys(planOf()).forEach((k) => { const e = planOf()[k]; [e.c, e.d].forEach((id) => { const r = id && APP.D.BY[id]; if (r) o[r.n] = r.mac || [0, 0, 0]; }); }); return o; }
      doneCounts() { const d = { verdura: 0, legumbre: 0, pescado: 0, cereal: 0, proteina: 0 }; this.week().forEach((w) => [w.c, w.d].forEach((m) => { if (m) catOf(m.r).forEach((c) => { d[c]++; }); })); return d; }
      go(n) { const wk = this.wk() + n; this.setState({ wk, sel: wk === 0 ? todayIdx() : 0 }); }
      slotSet(key, which, r) { const P = planOf(); const e = P[key] = P[key] || {}; if (r) e[which] = r.id; else delete e[which]; if (!e.c && !e.d) delete P[key]; APP.save(); this.forceUpdate(); }
      choose(i, k) {
        const W = this.week(), day = W[i], which = k === 0 ? 'c' : 'd', cur = day[which];
        SHEET.pick({ title: (k === 0 ? 'Comida' : 'Cena') + ' del ' + day.name + ' ' + day.n, onPick: (r) => this.slotSet(day.key, which, r), remove: cur ? () => this.slotSet(day.key, which, null) : null });
      }
      fillGaps() {
        const P = planOf(), td = dKey(new Date()); const used = new Set(); Object.keys(P).forEach((k) => [P[k].c, P[k].d].forEach((x) => x && used.add(x)));
        const pool = APP.D.R.filter((r) => APP.okDev(r) && APP.okAlg(r) && r.rk <= 400 && r.min <= 60 && !used.has(r.id) && r.type !== 'postre' && r.type !== 'bebida' && r.type !== 'salsa' && r.type !== 'masa').sort((a, b) => a.rk - b.rk);
        let n = 0, seed = this.wk() * 7 + 3; const next = () => { seed = (seed * 9301 + 49297) % 233280; return pool.length ? pool.splice(Math.floor(seed / 233280 * Math.min(pool.length, 80)), 1)[0] : null; };
        this.days().forEach((d) => { const k = dKey(d); if (k < td) return; const e = P[k] = P[k] || {}; ['c', 'd'].forEach((w) => { if (!e[w]) { const r = next(); if (r) { e[w] = r.id; n++; } } }); if (!e.c && !e.d) delete P[k]; });
        APP.save(); this.forceUpdate(); return n;
      }
      renderVals() {
        const v = super.renderVals(); const W = this.week(); const sel = (this.state && this.state.sel) || 0; const day = W[sel] || W[0], ds = this.days();
        const a = ds[0], b = ds[6]; v.weekTxt = a.getMonth() === b.getMonth() ? a.getDate() + ' – ' + b.getDate() + ' de ' + MES[b.getMonth()] : a.getDate() + ' ' + MES[a.getMonth()].slice(0, 3) + ' – ' + b.getDate() + ' ' + MES[b.getMonth()].slice(0, 3);
        const ck = W.filter((w) => w.cook).map((w) => w.l); v.cookTxt = !ck.length ? 'ninguno aún' : ck.length === 1 ? ck[0] : ck.slice(0, -1).join(', ') + ' y ' + ck[ck.length - 1];
        v.prevWk = () => { this.go(-1); }; v.nextWk = () => { this.go(1); };
        const stop = (e) => { if (e) { try { e.preventDefault(); e.stopPropagation(); } catch (x) {} } };
        v.slots = v.slots.map((sl, k) => { const m = k === 0 ? day.c : day.d; return Object.assign({}, sl, { id: m ? m.id : '', add: (e) => { stop(e); this.choose(sel, k); }, change: (e) => { stop(e); this.choose(sel, k); } }); });
        v.fill = () => { const n = this.fillGaps(); try { navigator.vibrate && navigator.vibrate(n ? [20, 40, 20] : 10); } catch (x) {} };
        return v;
      }
    };
  }


  function extendGuia(C) {
    return class extends C {
      renderVals() {
        const v = super.renderVals(); const st = this.state || {}; let u = null;
        try { const D = this.peekData(); const id = st.pk && D[st.pk] ? st.pk : Object.keys(D)[0]; u = window.PH && PH.get('acc:' + D[id].n); } catch (e) {}
        v.pkPhoto = u ? 'url("' + u + '") center/cover no-repeat' : 'none'; v.pkPhotoO = u ? 1 : 0;
        v.accPhotos = () => SHEET.accessories();
        return v;
      }
    };
  }

  const reg = { Buscar: extendBuscar, Despensa: extendDespensa, Compra: extendCompra, Ajustes: extendAjustes, Bienvenida: extendAjustes, Main: extendMain, Receta: extendReceta, Empezar: extendEmpezar, Cocinando: extendCocinando, Fin: extendFin, Valorar: extendValorar, Recetario: extendRecetario, Calendario: extendCalendario, Guia: extendGuia };
  const base = (n) => n.replace(/^Horizontal/, '').replace(/^Inicio$/, 'Main');
  window.APP_OPTS = {
    extend: (Component, name) => { const f = reg[base(name)]; return f ? f(Component) : Component; },
    patchJs: (js, name) => { if (base(name) !== 'Calendario') return js; return js
      .replace('const GOAL = [70, 260, 110], KG = 2100;', 'const KG = (APP.S.set.kcal || 2000), GOAL = [Math.round(KG * 0.3 / 9), Math.round(KG * 0.45 / 4), Math.round(KG * 0.25 / 4)];')
      .replace(/const done = \{[^}]*\};\s*if \(s\.filled\) \{[^}]*\}/, 'const done = this.doneCounts();'); },
    patchTpl: (tpl, name) => { const b = base(name); if (patchers[b]) tpl = patchers[b](tpl, name); if (b === 'Receta' || b === 'Empezar') tpl = tpl.replace(/<div class="g2" role="img" aria-label="(?:\{\{ rName \}\}|Risotto de setas)"/, '<div class="g2 ph-tile" role="button" tabindex="0" onClick="{{ photoMenu }}" aria-label="Cambiar foto de {{ rName }}"'); return tagRecipeLinks(tpl); }
  };
})();
