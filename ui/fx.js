/* Efectos: vibración, sonidos, animaciones y pantalla encendida.
   Los boards del diseño ya llaman a navigator.vibrate(...). Aquí lo interceptamos para:
   1) respetar el ajuste "Vibración" y "Sonido";
   2) poner un sonido a cada patrón (toque suave, alarma del temporizador, receta guardada). */
(function () {
  const S = () => (window.APP && APP.S && APP.S.set) || { vib: true, sound: true, awake: true };
  const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

  // ---------- sonido (WebAudio, sin archivos)
  let ctx = null, alarmNodes = [];
  function audio() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }
  function tone(freq, t0, dur, vol, type) {
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    const t = a.currentTime + t0;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.03);
    alarmNodes.push(o); o.onended = () => { alarmNodes = alarmNodes.filter((x) => x !== o); };
  }
  const FX = {
    vibOn() { return S().vib !== false; },
    sndOn() { return S().sound !== false; },
    tick() { if (!FX.sndOn()) return; tone(1500, 0, 0.045, 0.05, 'sine'); },
    chime() { if (!FX.sndOn()) return; [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.13, 0.5, 0.11, 'sine')); },
    alarm() { if (!FX.sndOn()) return; [0, 0.34, 0.68].forEach((t) => { tone(880, t, 0.22, 0.16, 'triangle'); tone(1320, t + 0.02, 0.2, 0.07, 'sine'); }); },
    stopAlarm() { alarmNodes.forEach((o) => { try { o.stop(); } catch (e) {} }); alarmNodes = []; },
    // llamada desde los boards a través de navigator.vibrate
    pattern(p) {
      if (Array.isArray(p)) {
        if (p.some((x) => x >= 400)) FX.alarm();                       // alarma del temporizador
        else if (p.length >= 3) FX.chime();                             // guardado / terminado
        else FX.tick();
      } else if (typeof p === 'number' && p >= 10) FX.tick();           // paso, play/pausa, estrellas
    }
  };

  // ---------- navigator.vibrate respeta los ajustes
  const nat = navigator.vibrate ? navigator.vibrate.bind(navigator) : null;
  try {
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: function (p) {
        if (p === 0 || (Array.isArray(p) && !p.length)) { FX.stopAlarm(); return nat ? nat(0) : false; }
        FX.pattern(p);
        if (!FX.vibOn()) return false;
        return nat ? nat(p) : false;
      }
    });
  } catch (e) {}

  // ---------- toque: vibración corta + "rebote" visual
  const SEL = 'button, a[href], [role=button], input[type=range], [data-tap]';
  function hit(e) {
    let el = e.target && e.target.closest ? e.target.closest(SEL) : null;
    if (!el) { let n = e.target; while (n && n !== document.body) { if (n.__h && (n.__h.click || n.__h.pointerdown)) { el = n; break; } n = n.parentNode; } }
    return el;
  }
  document.addEventListener('pointerdown', (e) => {
    audio();                                                            // desbloquea el audio en el primer toque
    const el = hit(e); if (!el) return;
    if (FX.vibOn() && nat) { try { nat(6); } catch (x) {} }
    if (reduce() || !el.animate) return;
    try {
      if (getComputedStyle(el).transform !== 'none') return;
      el.animate([{ transform: 'scale(1)' }, { transform: 'scale(.94)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
    } catch (x) {}
  }, true);

  // ---------- entrada de pantalla
  const css = document.createElement('style');
  css.textContent =
    '@keyframes fx-in{from{opacity:0;transform:translateY(16px) scale(.985)}to{opacity:1;transform:none}}' +
    '@keyframes fx-fade{from{opacity:0}to{opacity:1}}' +
    '#board.fx-in>*{animation:fx-in .34s cubic-bezier(.2,.8,.2,1) both}' +
    '#board.fx-fade>*{animation:fx-fade .2s ease both}' +
    '@media (prefers-reduced-motion:reduce){#board.fx-in>*,#board.fx-fade>*{animation:none}}';
  document.head.appendChild(css);
  let last = null;
  FX.onShow = function (name, kind) {
    const b = document.getElementById('board'); if (!b) return;
    b.classList.remove('fx-in', 'fx-fade'); void b.offsetWidth;
    b.classList.add(kind === 'resize' || (last && last.replace(/^Horizontal/, '') === name.replace(/^Horizontal/, '')) ? 'fx-fade' : 'fx-in');
    last = name;
    if (window.PEN) PEN.onShow(name);
    if (/^(Horizontal)?Fin$/.test(name)) setTimeout(FX.chime, 250);
  };

  // ---------- pantalla encendida mientras la app está abierta
  let lock = null;
  async function wake() {
    if (!navigator.wakeLock || document.visibilityState !== 'visible' || S().awake === false) return;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !lock) wake(); });
  wake();


  // ---------- fotos de recetas (se piden desde el móvil a Wikipedia; si no hay foto buena, se queda el dibujo)
  const PK = 'mr-photos'; let PC = {}; const pend = {}; let fails = 0;
  try { PC = JSON.parse(localStorage.getItem(PK) || '{}'); } catch (e) {}
  const savePC = () => { try { localStorage.setItem(PK, JSON.stringify(PC)); } catch (e) {} };
  const STOP = new Set('de la el los las con al del en y a un una para sin por o u lo se su sus que'.split(' '));
  const nrm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const stem = (w) => w.replace(/(es|s)$/, '');
  const toks = (s) => nrm(s).split(/[^a-z0-9ñ]+/).filter((w) => w && !STOP.has(w));
  function matches(title, recipe) {
    const t = toks(title), r = new Set(toks(recipe).map(stem));
    return t.length > 0 && t.some((w) => w.length >= 5) && t.every((w) => r.has(stem(w)));
  }
  async function lookup(r) {
    const q = r.n.replace(/\(.*?\)/g, ' ');
    const u = 'https://es.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=3&gsrsearch=' + encodeURIComponent(q) + '&prop=pageimages&piprop=thumbnail&pithumbsize=480';
    const res = await fetch(u); if (!res.ok) throw new Error('http ' + res.status);
    const j = await res.json(); const pages = j && j.query && j.query.pages ? Object.values(j.query.pages).sort((a, b) => a.index - b.index) : [];
    const hit = pages.find((p) => p.thumbnail && p.thumbnail.source && matches(p.title, r.n));
    return hit ? hit.thumbnail.source : null;
  }
  APP.photo = function (r) {
    if (!r || S().photos === false) return null;
    const v = PC[r.id]; if (v) return v; if (v === 0 || pend[r.id] || fails > 3) return null;
    pend[r.id] = 1;
    lookup(r).then((url) => { PC[r.id] = url || 0; savePC(); delete pend[r.id]; if (url && window.DC && DC.cur) DC.cur.inst.forceUpdate(); })
      .catch(() => { fails++; setTimeout(() => { delete pend[r.id]; }, 60000); });
    return null;
  };

  window.FX = FX;
})();
