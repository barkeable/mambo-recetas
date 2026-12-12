/* Fotos propias (galería / cámara) y pintado de fotos en los iconos de receta.
   - PH.get(clave) -> url de la foto guardada (síncrono)
   - PH.import(clave, cámara?) -> abre galería o cámara, reduce la foto y la guarda en el móvil (IndexedDB)
   - PH.tiles() -> pone la foto (propia o de internet) dentro de los iconos de receta de la pantalla
   Claves: 'r:<id receta>' y 'acc:<nombre del accesorio>'. */
(function () {
  const APP = window.APP; const urls = {}; let db = null;
  const DBN = 'mr-img', ST = 'u';
  function openDb() { return new Promise((res, rej) => { try { const rq = indexedDB.open(DBN, 1); rq.onupgradeneeded = () => rq.result.createObjectStore(ST); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); } catch (e) { rej(e); } }); }
  async function init() {
    try {
      db = await openDb();
      const rq = db.transaction(ST, 'readonly').objectStore(ST).openCursor();
      rq.onsuccess = () => { const c = rq.result; if (c) { try { urls[c.key] = URL.createObjectURL(c.value); } catch (e) {} c.continue(); } else refresh(); };
    } catch (e) { db = null; }
  }
  function refresh() { try { if (window.DC && DC.cur) DC.cur.inst.forceUpdate(); } catch (e) {} setTimeout(tiles, 60); }
  function put(key, blob) { return new Promise((res) => { if (!db) return res(); try { const t = db.transaction(ST, 'readwrite'); t.objectStore(ST).put(blob, key); t.oncomplete = () => res(); t.onerror = () => res(); } catch (e) { res(); } }); }
  function del(key) { return new Promise((res) => { if (!db) return res(); try { const t = db.transaction(ST, 'readwrite'); t.objectStore(ST).delete(key); t.oncomplete = () => res(); t.onerror = () => res(); } catch (e) { res(); } }); }
  async function set(key, blob) { if (urls[key]) { try { URL.revokeObjectURL(urls[key]); } catch (e) {} } urls[key] = URL.createObjectURL(blob); await put(key, blob); refresh(); }
  async function remove(key) { if (urls[key]) { try { URL.revokeObjectURL(urls[key]); } catch (e) {} delete urls[key]; } await del(key); refresh(); }

  async function shrink(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) { bmp = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('No se pudo leer la foto')); im.src = URL.createObjectURL(file); }); }
    const w0 = bmp.width || bmp.naturalWidth, h0 = bmp.height || bmp.naturalHeight; const k = Math.min(1, 720 / Math.max(w0, h0));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob((b) => b ? ok(b) : no(new Error('No se pudo guardar la foto')), 'image/jpeg', 0.8));
  }
  function choose(cam) {
    return new Promise((res) => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (cam) i.setAttribute('capture', 'environment');
      i.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;width:1px;height:1px';
      i.addEventListener('change', () => { const f = i.files && i.files[0]; setTimeout(() => i.remove(), 2000); res(f || null); });
      document.body.appendChild(i); i.click();
    });
  }
  async function imp(key, cam) {
    const f = await choose(cam); if (!f) return false;
    const b = await shrink(f); await set(key, b); return true;
  }

  // ---------- pintar fotos en los iconos de receta (listas, tarjetas, etc.)
  const paint = (t, u) => {
    if ((t.style.backgroundImage || '').indexOf('url(') === 0) return;
    t.style.backgroundImage = 'url("' + u + '")'; t.style.backgroundSize = 'cover'; t.style.backgroundPosition = 'center'; t.style.backgroundRepeat = 'no-repeat';
    t.querySelectorAll('svg').forEach((s) => { s.style.opacity = '0'; });
  };
  const tileOf = (a) => { const all = a.querySelectorAll('[style*="radial-gradient"]'); for (const e of all) { const w = e.offsetWidth; if (w >= 30 && w <= 280 && e.style.borderRadius) return e; } return null; };
  function tiles() {
    try {
      const root = document.getElementById('stage'); if (!root) return;
      root.querySelectorAll('[data-p]').forEach((a) => {
        const r = APP.D.BY[a.getAttribute('data-p')]; if (!r) return; const u = APP.photo(r); if (!u) return;
        const t = tileOf(a); if (t) paint(t, u);
      });
      root.querySelectorAll('button[aria-label$="Mantén pulsado para verlo"]').forEach((b) => {
        const name = (b.getAttribute('aria-label') || '').split('. ')[0]; const u = urls['acc:' + name]; if (!u) return;
        paint(b, u);
      });
    } catch (e) {}
  }
  let T = 0; const later = () => { clearTimeout(T); T = setTimeout(tiles, 60); };
  const go = () => { const st = document.getElementById('stage'); if (!st) return; new MutationObserver(later).observe(st, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] }); later(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();

  // la foto propia manda sobre la de internet
  const orig = APP.photo; APP.photo = function (r) { return (r && urls['r:' + r.id]) || (orig ? orig(r) : null); };

  window.PH = { get: (k) => urls[k] || null, has: (k) => !!urls[k], set, remove, import: imp, tiles };
  init();
})();
