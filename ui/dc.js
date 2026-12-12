/* Mini runtime for the design boards (.dc.html): template + Component class -> live DOM.
   Boards keep their own markup, styles and logic; this file only mounts them, patches the DOM
   (so CSS transitions keep working), wires events, and scales the 412x869 / 869x412 canvas to the screen. */
(function () {
  const EV = { onClick: 'click', onInput: 'input', onChange: 'change', onBlur: 'blur', onKeyDown: 'keydown', onKeyUp: 'keyup', onContextMenu: 'contextmenu', onPointerDown: 'pointerdown', onPointerUp: 'pointerup', onPointerMove: 'pointermove', onPointerCancel: 'pointercancel', onScroll: 'scroll' };
  const EVL = {}; Object.keys(EV).forEach((k) => { EVL[k.toLowerCase()] = EV[k]; });
  const SVGNS = 'http://www.w3.org/2000/svg';
  const look = (scope, path) => { const p = path.split('.'); let v = scope[p[0]]; for (let i = 1; i < p.length; i++) v = v == null ? v : v[p[i]]; return v; };
  const sub = (s, scope) => s.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, k) => { if (k === 'true' || k === 'false') return k; const v = look(scope, k); return v == null ? '' : String(v); });
  const ev = (s, scope) => { const m = /^\s*\{\{\s*([\w.]+)\s*\}\}\s*$/.exec(s || ''); if (!m) return s; if (m[1] === 'true') return true; if (m[1] === 'false') return false; return look(scope, m[1]); };

  function build(node, scope, out) {
    if (node.nodeType === 3) { out.push(document.createTextNode(sub(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    const tag = node.tagName.toLowerCase();
    if (tag === 'sc-for') {
      const list = ev(node.getAttribute('list'), scope) || []; const as = node.getAttribute('as');
      const arr = Array.isArray(list) ? list : [];
      for (const it of arr) { const s2 = Object.create(scope); s2[as] = it; for (const ch of node.childNodes) build(ch, s2, out); }
      return;
    }
    if (tag === 'sc-if') { if (ev(node.getAttribute('value'), scope) && ev(node.getAttribute('value'), scope) !== 'false') for (const ch of node.childNodes) build(ch, scope, out); return; }
    const svg = node.namespaceURI === SVGNS;
    const el = svg ? document.createElementNS(SVGNS, node.tagName) : document.createElement(node.tagName);
    const H = {};
    for (const a of node.attributes) {
      if (a.name.indexOf('hint-') === 0) continue;
      if (/^on[a-z]+$/i.test(a.name) && (EVL[a.name.toLowerCase()] || /^on/i.test(a.name))) { const f = ev(a.value, scope); const evn = EVL[a.name.toLowerCase()]; if (evn && typeof f === 'function') H[(a.name.toLowerCase() === 'onchange' && (tag === 'input' || tag === 'textarea')) ? 'input' : evn] = f; continue; }
      el.setAttribute(a.name, sub(a.value, scope));
    }
    el.__h = H;
    const kids = []; for (const ch of node.childNodes) build(ch, scope, kids);
    for (const k of kids) el.appendChild(k);
    if (tag === 'select' || tag === 'input' || tag === 'textarea') { const v = node.getAttribute('value'); if (v != null) el.__v = sub(v, scope); }
    if (tag === 'textarea') el.__v = sub(node.getAttribute('value') || '', scope);
    out.push(el);
  }

  function syncHandlers(live, fresh) {
    const H = fresh.__h || {}; live.__h = H;
    live.__L = live.__L || {};
    for (const k in H) if (!live.__L[k]) { live.__L[k] = 1; live.addEventListener(k, (e) => { const f = live.__h && live.__h[k]; if (f) f(e); }); }
  }
  function setVal(live, fresh) {
    const t = live.tagName;
    if (t !== 'INPUT' && t !== 'TEXTAREA' && t !== 'SELECT') return;
    if (fresh.__v != null && live.value !== fresh.__v && document.activeElement !== live) live.value = fresh.__v;
    else if (fresh.__v != null && t === 'SELECT' && live.value !== fresh.__v) live.value = fresh.__v;
  }
  function patchAttrs(live, fresh) {
    for (const a of Array.from(live.attributes)) if (!fresh.hasAttribute(a.name)) live.removeAttribute(a.name);
    for (const a of fresh.attributes) if (live.getAttribute(a.name) !== a.value) live.setAttribute(a.name, a.value);
  }
  function patch(live, fresh) {
    if (live.nodeType === 3) { if (live.nodeValue !== fresh.nodeValue) live.nodeValue = fresh.nodeValue; return; }
    patchAttrs(live, fresh); syncHandlers(live, fresh);
    patchKids(live, fresh);
    setVal(live, fresh);
  }
  function patchKids(live, fresh) {
    const fk = Array.from(fresh.childNodes);
    for (let j = 0; j < fk.length; j++) {
      const lc = live.childNodes[j], fc = fk[j];
      if (!lc) { live.appendChild(adopt(fc)); continue; }
      if (lc.nodeType !== fc.nodeType || (lc.nodeType === 1 && lc.tagName !== fc.tagName)) { live.replaceChild(adopt(fc), lc); continue; }
      patch(lc, fc);
    }
    while (live.childNodes.length > fk.length) live.removeChild(live.lastChild);
  }
  // moving `fresh` into the live tree also moves its handlers; make sure listeners are installed
  function adopt(n) { wire(n); return n; }
  function wire(n) {
    if (n.nodeType !== 1) return;
    syncHandlers(n, n);
    if (n.__v != null) { try { n.value = n.__v; } catch (e) {} }
    for (const c of n.childNodes) wire(c);
  }

  const DC = {
    cur: null,
    mount(name, host, opts) {
      opts = opts || {};
      DC.unmount();
      const B = window.BOARDS[name]; if (!B) throw new Error('No hay pantalla ' + name);
      let js = B.js, tpl = B.tpl;
      if (opts.patchTpl) tpl = opts.patchTpl(tpl, name);
      if (opts.patchJs) js = opts.patchJs(js, name);
      const style = document.createElement('style'); style.id = 'dc-style'; style.textContent = B.css; document.head.appendChild(style);
      class DCLogic { constructor() { this.state = null; this._q = false; } setState(x) { this.state = Object.assign({}, this.state || {}, typeof x === 'function' ? x(this.state || {}) : x); this._sched(); } forceUpdate() { this._sched(); } _sched() { if (this._q || this._dead) return; this._q = true; requestAnimationFrame(() => { this._q = false; if (!this._dead) this._render(); }); } }
      let Component = new Function('DCLogic', js + '\nreturn Component;')(DCLogic);
      if (opts.extend) Component = opts.extend(Component, name) || Component;
      const inst = new Component();
      const t = document.createElement('template'); t.innerHTML = tpl;
      const root = host;
      inst._render = () => {
        let vals; try { vals = inst.renderVals(); } catch (e) { console.error('renderVals ' + name, e); root.textContent = 'Error en ' + name + ': ' + e.message; return; }
        const out = []; for (const ch of t.content.childNodes) build(ch, vals, out);
        const tmp = document.createElement('div'); for (const o of out) tmp.appendChild(o);
        if (!root.__init) { root.__init = true; root.textContent = ''; while (tmp.firstChild) { const c = tmp.firstChild; root.appendChild(c); wire(c); } }
        else patchKids(root, tmp);
      };
      DC.cur = { name, inst, style, root, B };
      inst._render();
      try { if (inst.componentDidMount) inst.componentDidMount(); } catch (e) { console.error('didMount ' + name, e); }
      return inst;
    },
    unmount() {
      const c = DC.cur; if (!c) return;
      c.inst._dead = true;
      try { if (c.inst.componentWillUnmount) c.inst.componentWillUnmount(); } catch (e) {}
      c.style.remove(); c.root.__init = false; c.root.textContent = ''; DC.cur = null;
    }
  };
  window.DC = DC;
})();
