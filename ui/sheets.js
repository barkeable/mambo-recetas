/* Hojas propias que se abren por encima de las pantallas del diseño:
   - SHEET.filters(): filtros de Buscar (tiempo, aparatos, ingredientes que sí y que no)
   - SHEET.pick(): elegir una receta (para programar comidas en el Plan)
   Comparten el mismo bloque de controles. */
(function () {
  const S = () => APP.S;
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const DEV = [['m', 'Mambo', '#ffc247'], ['f', 'Freidora de aire', '#ff8a3d'], ['o', 'Horno-micro', '#4da3ff'], ['g', 'Plancha', '#e8664a']];
  const TIMES = [[0, 'Cualquiera'], [15, '15 min o menos'], [30, '30 min o menos'], [45, '45 min o menos'], [60, '1 h o menos'], [90, '1 h 30 o menos']];
  const blank = () => ({ maxMin: 0, devs: {}, inc: [], exc: [] });

  // ---------- lógica de filtrado (compartida con Buscar)
  const BF = {
    get() { const s = S(); s.bf = Object.assign(blank(), s.bf || {}); s.bf.devs = s.bf.devs || {}; return s.bf; },
    active(b) { b = b || BF.get(); return (b.maxMin ? 1 : 0) + DEV.filter((d) => b.devs[d[0]]).length + b.inc.length + b.exc.length; },
    pass(r, b) {
      b = b || BF.get();
      if (b.maxMin && r.min > b.maxMin) return false;
      const wanted = DEV.filter((d) => b.devs[d[0]]).map((d) => d[0]);
      if (wanted.length && !wanted.some((d) => (r.dev || '').includes(d))) return false;
      if (b.inc.length || b.exc.length) {
        const hay = (r.ings || []).map((i) => norm(i[0])); const nm = norm(r.n);
        const has = (t) => hay.some((h) => h.includes(t)) || nm.includes(t);
        if (!b.inc.every((t) => has(norm(t)))) return false;
        if (b.exc.some((t) => has(norm(t)))) return false;
      }
      return true;
    },
    clear() { S().bf = blank(); APP.save(); }
  };


  // ---------- Todoist (Sync API v1, con el token personal del usuario; todo se hace desde el móvil)
  const TD = {
    st() { const x = S(); const t = x.todo = x.todo || {}; if (typeof t.token !== 'string') t.token = ''; if (typeof t.project !== 'string') t.project = ''; if (!t.sent || typeof t.sent !== 'object') t.sent = {}; return t; },
    connected() { return !!TD.st().token; },
    uuid() { try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) {} return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }); },
    async call(commands) {
      const t = TD.st();
      let res; try { res = await fetch('https://api.todoist.com/api/v1/sync', { method: 'POST', headers: { Authorization: 'Bearer ' + t.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ commands }) }); }
      catch (e) { throw new Error('No hay conexión con Todoist. Mira que tengas internet.'); }
      if (res.status === 401 || res.status === 403) throw new Error('Todoist no acepta ese token. Copia otro desde Todoist.');
      if (!res.ok) throw new Error('Todoist respondió con un error (' + res.status + ').');
      return await res.json();
    },
    // items: [{k, n, q, aisle, f}]  -> manda solo los que no se enviaron ya
    async send(items) {
      const t = TD.st(); const fresh = items.filter((i) => !t.sent[i.k]);
      if (!fresh.length) return { sent: 0, skipped: items.length };
      const cmds = []; let tmp = null; let proj = t.project;
      if (!proj) { tmp = TD.uuid(); cmds.push({ type: 'project_add', temp_id: tmp, uuid: TD.uuid(), args: { name: 'Compra' } }); proj = tmp; }
      const ids = [];
      fresh.forEach((i) => { const u = TD.uuid(); ids.push([u, i]); cmds.push({ type: 'item_add', temp_id: TD.uuid(), uuid: u, args: { content: i.n + (i.q ? ' (' + i.q + ')' : ''), description: (i.aisle || '') + (i.f ? ' · para ' + i.f : ''), project_id: proj, labels: ['compra'] } }); });
      const j = await TD.call(cmds); const sy = (j && j.sync_status) || {};
      if (tmp && j.temp_id_mapping && j.temp_id_mapping[tmp]) t.project = j.temp_id_mapping[tmp];
      let ok = 0; ids.forEach(([u, i]) => { if (sy[u] === 'ok') { t.sent[i.k] = Date.now(); ok++; } });
      APP.save();
      if (!ok) { const bad = Object.values(sy).find((v) => v !== 'ok'); if (t.project && !tmp) { t.project = ''; APP.save(); } throw new Error('Todoist no aceptó las tareas' + (bad && bad.error ? ': ' + bad.error : '.')); }
      return { sent: ok, skipped: items.length - fresh.length, failed: fresh.length - ok };
    }
  };

  // ---------- estilos
  const st = document.createElement('style');
  st.textContent =
    '#sh-wrap{position:fixed;inset:0;z-index:1100;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.55);animation:sh-fade .18s ease both;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;color:#fff}' +
    '@keyframes sh-fade{from{opacity:0}to{opacity:1}}@keyframes sh-up{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}' +
    '#sh{width:min(100%,640px);max-height:88%;display:flex;flex-direction:column;background:#151516;border-radius:28px 28px 0 0;border:1px solid rgba(255,255,255,.1);border-bottom:0;animation:sh-up .24s cubic-bezier(.2,.8,.2,1) both;padding-bottom:env(safe-area-inset-bottom,0px)}' +
    '#sh .hd{display:flex;align-items:center;gap:10px;padding:16px 18px 10px}#sh .hd b{flex:1;font-size:19px;font-weight:500}' +
    '#sh .bd{overflow-y:auto;padding:4px 18px 18px;display:flex;flex-direction:column;gap:6px;-webkit-overflow-scrolling:touch}' +
    '#sh h3{margin:14px 0 6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8e8e8e;font-weight:500}' +
    '#sh .row{display:flex;flex-wrap:wrap;gap:6px}' +
    '#sh button,#sh input{font:inherit;color:inherit}' +
    '#sh .chip{height:36px;padding:0 14px;border-radius:18px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);font-size:14px;display:inline-flex;align-items:center;gap:8px}' +
    '#sh .chip[aria-pressed=true]{background:#fff;color:#000;border-color:#fff}' +
    '#sh .chip i{width:9px;height:9px;border-radius:5px;display:block}' +
    '#sh .tag{height:32px;padding:0 6px 0 12px;border-radius:16px;background:rgba(255,194,71,.16);border:1px solid rgba(255,194,71,.4);font-size:14px;display:inline-flex;align-items:center;gap:4px}' +
    '#sh .tag.no{background:rgba(255,91,79,.16);border-color:rgba(255,91,79,.45)}' +
    '#sh .tag button{width:26px;height:26px;border-radius:13px;background:none;border:0;font-size:16px;line-height:1}' +
    '#sh .add{display:flex;gap:6px;margin-bottom:6px}#sh .add input{flex:1;height:42px;border-radius:21px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);padding:0 16px;font-size:16px;outline:0;min-width:0}' +
    '#sh .add input:focus{border-color:#fff}' +
    '#sh .btn{height:42px;padding:0 18px;border-radius:21px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);font-size:15px}' +
    '#sh .btn.pri{background:#fff;color:#000;border-color:#fff;font-weight:500}' +
    '#sh .it{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.07);width:100%;text-align:left;background:none;border-left:0;border-right:0;border-top:0}' +
    '#sh .sq{width:44px;height:44px;border-radius:14px;flex:none}#sh .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}' +
    '#sh .tx b{font-weight:500;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#sh .tx span{font-size:13px;color:#9a9a9a}' +
    '#sh .empty{padding:26px 0;text-align:center;color:#8e8e8e}' +
    '#sh .ph{display:flex;align-items:center;gap:14px;padding:6px 0 10px}#sh .ph .pv{width:84px;height:84px;border-radius:26px;flex:none;background:#2a2a2c center/cover no-repeat}' +
    '#sh .ph .tx b{font-size:17px;white-space:normal}' +
    '#sh .ar{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.07)}#sh .ar .pv{width:48px;height:48px;border-radius:14px;flex:none;background:#2a2a2c center/cover no-repeat}#sh .ar .btn{height:36px;padding:0 12px;font-size:13px}' +
    '#sh .msg{margin:8px 0 0;font-size:14px;color:#ffc247;min-height:18px}' +
    '.ph-tile{position:relative;cursor:pointer}.ph-tile::after{content:"";position:absolute;right:-2px;bottom:-2px;width:30px;height:30px;border-radius:15px;box-shadow:0 2px 8px rgba(0,0,0,.55);background:#fff url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23000\' stroke-width=\'1.8\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M4 8h3l2-3h6l2 3h3v11H4z\'/%3E%3Ccircle cx=\'12\' cy=\'13\' r=\'3.5\'/%3E%3C/svg%3E") center/16px no-repeat}' +
    '@media (prefers-reduced-motion:reduce){#sh,#sh-wrap{animation:none}}';
  document.head.appendChild(st);

  function el(tag, props, kids) {
    const e = document.createElement(tag);
    for (const k in (props || {})) { if (k === 'text') e.textContent = props[k]; else if (k === 'html') e.innerHTML = props[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), props[k]); else if (props[k] != null) e.setAttribute(k, props[k]); }
    (kids || []).forEach((c) => c && e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return e;
  }
  let open = null;
  function shell(title, body, foot, onClose) {
    close();
    const wrap = el('div', { id: 'sh-wrap' }); const sh = el('div', { id: 'sh', role: 'dialog', 'aria-label': title });
    const hd = el('div', { class: 'hd' }, [el('b', { text: title })].concat(foot || []));
    const bd = el('div', { class: 'bd' }, [body]);
    sh.appendChild(hd); sh.appendChild(bd); wrap.appendChild(sh);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    document.body.appendChild(wrap); open = { wrap, onClose };
    return { hd, bd };
  }
  function close() { if (!open) return; const o = open; open = null; o.wrap.remove(); if (o.onClose) o.onClose(); }
  const tick = () => { if (window.FX) FX.tick(); };

  // ---------- controles de filtro (tiempo, aparatos, ingredientes)
  function controls(b, onChange) {
    const box = el('div');
    const ch = () => { build(); onChange && onChange(); };
    function tagInput(list, label, ph, cls, sugg) {
      const wrap = el('div');
      const inp = el('input', { type: 'text', placeholder: ph, autocomplete: 'off', 'aria-label': label, enterkeyhint: 'done' });
      const add = () => { const v = inp.value.trim().toLowerCase(); if (v && !list.includes(v)) { list.push(v); tick(); ch(); } else inp.value = ''; };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
      wrap.appendChild(el('div', { class: 'add' }, [inp, el('button', { type: 'button', class: 'btn', text: 'Añadir', onclick: add })]));
      const row = el('div', { class: 'row' }, list.map((t, i) => el('span', { class: 'tag ' + cls }, [t, el('button', { type: 'button', 'aria-label': 'Quitar ' + t, text: '×', onclick: () => { list.splice(i, 1); tick(); ch(); } })])));
      wrap.appendChild(row);
      if (sugg) wrap.appendChild(sugg);
      return wrap;
    }
    function build() {
      const keepFocus = document.activeElement && document.activeElement.tagName === 'INPUT' ? document.activeElement.getAttribute('aria-label') : null;
      box.textContent = '';
      box.appendChild(el('h3', { text: 'Tiempo' }));
      box.appendChild(el('div', { class: 'row' }, TIMES.map(([m, l]) => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(b.maxMin === m), text: l, onclick: () => { b.maxMin = m; tick(); ch(); } }))));
      box.appendChild(el('h3', { text: 'Aparatos (que usen alguno)' }));
      box.appendChild(el('div', { class: 'row' }, DEV.map(([k, l, c]) => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(!!b.devs[k]), onclick: () => { b.devs[k] = !b.devs[k]; tick(); ch(); } }, [el('i', { style: 'background:' + c }), l]))));
      const pan = (S().pantry || []).filter((x) => !b.inc.includes(String(x).toLowerCase())).slice(0, 8);
      const sug = pan.length ? el('div', { class: 'row', style: 'margin-top:6px' }, pan.map((x) => el('button', { type: 'button', class: 'chip', text: '+ ' + x, onclick: () => { b.inc.push(String(x).toLowerCase()); tick(); ch(); } }))) : null;
      box.appendChild(el('h3', { text: 'Con estos ingredientes' }));
      box.appendChild(tagInput(b.inc, 'Ingrediente que sí', 'Escribe uno: pollo, tomate…', '', sug));
      box.appendChild(el('h3', { text: 'Sin estos ingredientes' }));
      box.appendChild(tagInput(b.exc, 'Ingrediente que no', 'Escribe uno: cebolla, nata…', 'no', null));
      if (keepFocus) { const f = box.querySelector('input[aria-label="' + keepFocus + '"]'); if (f) f.focus(); }
    }
    build();
    box.rebuild = build;
    return box;
  }

  const SHEET = {
    close,
    // filtros globales de Buscar
    filters(onChange) {
      const b = BF.get(); const ctl = controls(b, () => { APP.save(); onChange && onChange(); });
      const clear = el('button', { type: 'button', class: 'btn', text: 'Limpiar', onclick: () => { BF.clear(); const nb = BF.get(); Object.assign(b, nb); ctl.rebuild(); onChange && onChange(); } });
      shell('Filtros', ctl, [clear, el('button', { type: 'button', class: 'btn pri', text: 'Listo', onclick: close })]);
    },
    // conectar / enviar a Todoist
    todoist(opts) {
      const t = TD.st(); const msg = el('div', { class: 'msg' }); const body = el('div');
      const draw = () => {
        body.textContent = '';
        const on = TD.connected();
        body.appendChild(el('div', { style: 'font-size:14px;line-height:1.45;color:#cfcfcf;margin-bottom:8px', text: on ? 'Todoist está conectado. Las tareas van al proyecto «Compra» (se crea solo la primera vez). Lo que ya enviaste no se repite.' : 'Para conectar: en Todoist ve a Ajustes → Integraciones → Desarrollador y copia tu «Token de API». Pégalo aquí. Se guarda solo en este móvil.' }));
        if (!on) {
          const inp = el('input', { type: 'password', placeholder: 'Pega aquí tu token de Todoist', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Token de Todoist', style: 'flex:1' });
          const save = async () => { const v = inp.value.trim(); if (v.length < 20) { msg.textContent = 'Ese token parece corto. Cópialo entero.'; return; } t.token = v; t.project = ''; APP.save(); tick(); draw(); };
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
          body.appendChild(el('div', { class: 'add' }, [inp, el('button', { type: 'button', class: 'btn pri', text: 'Conectar', onclick: save })]));
        } else {
          const n = opts && opts.count || 0;
          body.appendChild(el('div', { class: 'row', style: 'margin-top:6px' }, [
            el('button', { type: 'button', class: 'btn pri', text: n ? 'Enviar ' + n + (n === 1 ? ' producto' : ' productos') : 'No hay nada que enviar', onclick: async (e) => { if (!n) return; e.target.disabled = true; msg.textContent = 'Enviando a Todoist…'; try { const r = await TD.send(opts.items()); msg.textContent = r.sent ? '¡Listo! ' + r.sent + (r.sent === 1 ? ' tarea enviada' : ' tareas enviadas') + (r.skipped ? ' (' + r.skipped + ' ya estaban)' : '') + '.' : 'Todo esto ya estaba enviado.'; tick(); if (opts.done) opts.done(r); } catch (x) { msg.textContent = x.message || 'No se pudo enviar.'; } e.target.disabled = false; } }),
            el('button', { type: 'button', class: 'btn', text: 'Desconectar', onclick: () => { t.token = ''; t.project = ''; t.sent = {}; APP.save(); tick(); draw(); } })]));
        }
        body.appendChild(msg);
      };
      draw();
      shell('Todoist', body, [el('button', { type: 'button', class: 'btn', text: 'Cerrar', onclick: close })]);
    },
    // foto de una receta: galería o cámara
    photoMenu(r) {
      if (!r) return; const key = 'r:' + r.id; const msg = el('div', { class: 'msg' });
      const pv = el('div', { class: 'pv' }); const body = el('div');
      const draw = () => {
        const u = window.PH && PH.get(key); const w = APP.photo && APP.photo(r);
        pv.style.backgroundImage = (u || w) ? 'url("' + (u || w) + '")' : 'none';
        body.textContent = '';
        body.appendChild(el('div', { class: 'ph' }, [pv, el('div', { class: 'tx' }, [el('b', { text: r.n }), el('span', { text: u ? 'Foto tuya' : w ? 'Foto de internet' : 'Sin foto todavía' })])]));
        const go = (cam) => async () => { tick(); msg.textContent = 'Abriendo…'; try { const ok = await PH.import(key, cam); if (ok) { close(); } else msg.textContent = 'No se eligió ninguna foto.'; } catch (e) { msg.textContent = 'No se pudo usar esa foto. Prueba con otra.'; } };
        body.appendChild(el('div', { class: 'row' }, [
          el('button', { type: 'button', class: 'btn pri', text: 'Hacer una foto', onclick: go(true) }),
          el('button', { type: 'button', class: 'btn', text: 'Elegir de la galería', onclick: go(false) }),
          u ? el('button', { type: 'button', class: 'btn', text: 'Quitar mi foto', onclick: async () => { tick(); await PH.remove(key); draw(); } }) : null]));
        body.appendChild(msg);
      };
      draw();
      shell('Foto de la receta', body, [el('button', { type: 'button', class: 'btn', text: 'Cerrar', onclick: close })]);
    },
    // fotos de los accesorios del Mambo
    accessories() {
      const NAMES = ['Jarra 3,3 L', 'Cuchillas', 'Tapa', 'Vaso medidor', 'Mariposa', 'Cuchara MamboMix', 'Espátula', 'Cestillo', 'Vaporera doble', 'Báscula'];
      const body = el('div'); const msg = el('div', { class: 'msg' });
      const draw = () => {
        body.textContent = '';
        body.appendChild(el('div', { style: 'font-size:14px;color:#9a9a9a;margin-bottom:6px', text: 'Haz una foto a cada accesorio o elígela de tu galería. Saldrá en la Guía al mantener pulsado.' }));
        NAMES.forEach((n) => {
          const key = 'acc:' + n; const u = PH.get(key);
          const go = (cam) => async () => { tick(); msg.textContent = 'Abriendo…'; try { const ok = await PH.import(key, cam); msg.textContent = ok ? 'Foto guardada: ' + n : 'No se eligió ninguna foto.'; draw(); } catch (e) { msg.textContent = 'No se pudo usar esa foto.'; } };
          body.appendChild(el('div', { class: 'ar' }, [
            el('div', { class: 'pv', style: u ? 'background-image:url("' + u + '")' : '' }),
            el('div', { class: 'tx', style: 'flex:1;min-width:0' }, [el('b', { text: n, style: 'font-weight:500;font-size:15px' })]),
            el('button', { type: 'button', class: 'btn', text: 'Cámara', onclick: go(true) }),
            el('button', { type: 'button', class: 'btn', text: 'Galería', onclick: go(false) }),
            u ? el('button', { type: 'button', class: 'btn', 'aria-label': 'Quitar foto de ' + n, text: '×', onclick: async () => { tick(); await PH.remove(key); draw(); } }) : null]));
        });
        body.appendChild(msg);
      };
      draw();
      shell('Fotos de mis accesorios', body, [el('button', { type: 'button', class: 'btn pri', text: 'Listo', onclick: close })]);
    },
    // elegir receta
    pick(opts) {
      const b = blank(); let q = '';
      const list = el('div'); const info = el('div', { class: 'empty' });
      const input = el('input', { type: 'search', placeholder: 'Busca un plato o un ingrediente', autocomplete: 'off', 'aria-label': 'Buscar receta', style: 'flex:1;height:44px;border-radius:22px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);padding:0 16px;font-size:16px;outline:0;min-width:0;color:#fff' });
      const det = el('details', { style: 'margin:6px 0' }, [el('summary', { text: 'Filtros (tiempo, aparatos, ingredientes)', style: 'cursor:pointer;color:#cfcfcf;font-size:14px;padding:6px 0' })]);
      const ctl = controls(b, render); det.appendChild(ctl);
      function render() {
        const w = norm(q).split(/\s+/).filter(Boolean);
        let L = APP.D.R.filter((r) => APP.okDev(r) && APP.okAlg(r) && BF.pass(r, b) && w.every((x) => norm(r.n).includes(x) || (r.ings || []).some((i) => norm(i[0]).includes(x))));
        L = L.slice().sort((a, c) => a.rk - c.rk || a.i - c.i);
        const shown = L.slice(0, 60); list.textContent = '';
        shown.forEach((r) => {
          const col = (APP.U.TYPES[r.type] || ['', '#888'])[1];
          list.appendChild(el('button', { type: 'button', class: 'it', onclick: () => { tick(); close(); opts.onPick(r); } }, [
            el('span', { class: 'sq', style: 'background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.5),rgba(255,255,255,0) 60%),' + col }),
            el('span', { class: 'tx' }, [el('b', { text: r.n }), el('span', { text: APP.U.mins(r.min) + ' · ' + r.kcal + ' kcal' })])]));
        });
        info.textContent = L.length ? (L.length > 60 ? 'Mostrando 60 de ' + L.length + '. Busca para acotar.' : L.length + (L.length === 1 ? ' receta' : ' recetas')) : 'Nada con estos filtros.';
      }
      input.addEventListener('input', () => { q = input.value; render(); });
      const body = el('div', null, [el('div', { class: 'row', style: 'flex-wrap:nowrap' }, [input]), det, info, list]);
      const foot = [el('button', { type: 'button', class: 'btn', text: 'Cerrar', onclick: close })]; if (opts.remove) foot.unshift(el('button', { type: 'button', class: 'btn', text: 'Quitar del plan', onclick: () => { tick(); close(); opts.remove(); } }));
      shell(opts.title || 'Elegir receta', body, foot);
      render();
    }
  };
  window.SHEET = SHEET; window.BF = BF; window.TD = TD;
})();
