'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'], DIAS_L = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const nDia = (f) => { const [y, m, d] = f.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const fDia = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
const dSem = (f) => (((nDia(f) + 3) % 7) + 7) % 7;
const mas = (f, n) => fDia(nDia(f) + n);
const lunesDe = (f) => mas(f, -dSem(f));
const diaTxt = (f) => `${DIAS[dSem(f)]} ${Number(f.slice(8))}`;
const diaLargo = (f) => `${DIAS_L[dSem(f)]} ${Number(f.slice(8))} de ${MESES[f.slice(5, 7) - 1]}`;
const corta = (f) => f.split('-').reverse().slice(0, 2).join('/');
const rango = (l) => { const a = l, b = mas(l, 6), m = (f) => MESES[f.slice(5, 7) - 1]; return m(a) === m(b) ? `${Number(a.slice(8))} a ${Number(b.slice(8))} de ${m(b)}` : `${Number(a.slice(8))} de ${m(a)} a ${Number(b.slice(8))} de ${m(b)}`; };
const aMin = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const hh = (m) => { m = Math.round(m); return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
const pad = (n) => String(n).padStart(2, '0');
const hora = (ts) => { if (!ts) return '—'; const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fechaTs = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Correo y móvil propios, con la casilla para recibir avisos por cada medio. Lo usan el equipo y el responsable. */
const camposCanales = (p, disp) => [['email', 'Recibir avisos por correo', 'porEmail', 'Tu correo', 'type="email" autocomplete="email"'], ['whatsapp', 'Recibir avisos por WhatsApp', 'porWhatsapp', 'Tu móvil', 'type="tel" autocomplete="tel"']].map(([k, t, n, l, at]) => {
  const no = !disp[k] && !p.canales[k], campo = k === 'email' ? 'email' : 'telefono';
  return `<div><label class="casilla"><input type="checkbox" name="${n}" ${p.canales[k] ? 'checked' : ''} ${no ? 'disabled' : ''}> ${t}${no ? ' (aún no disponible)' : ''}</label><label>${l}<input name="${campo}" ${at} maxlength="${k === 'email' ? 120 : 20}" value="${esc(p[campo] || '')}"></label></div>`;
}).join('');

let tTostada;
function decir(msg, mal) {
  const t = $('#tostada'); t.textContent = msg; t.className = mal ? 'mal' : '';
  if (t.showPopover) { if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); } else t.hidden = false;
  clearTimeout(tTostada); tTostada = setTimeout(() => { if (t.hidePopover) t.hidePopover(); else t.hidden = true; }, mal ? 7000 : 3500);
}
/** Llamadas al servidor. `credencial` devuelve el código o token; `alCaducar` se ejecuta con un 401. */
function cliente(raiz, credencial, alCaducar) {
  return async (ruta, cuerpo) => {
    let r;
    try { r = await fetch(`/api/${raiz}/${ruta}`, { method: cuerpo ? 'POST' : 'GET', headers: { Authorization: `Bearer ${credencial()}`, ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined }); }
    catch { throw Object.assign(new Error('Sin conexión. Comprueba la red y vuelve a intentarlo.'), { red: true }); }
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) alCaducar(d.error);
    if (!r.ok) throw Object.assign(new Error(d.error || 'No se ha podido completar'), d, { status: r.status });
    return d;
  };
}
function escuchar(fn) { const es = new EventSource('/api/eventos'); let t; es.onmessage = () => { clearTimeout(t); t = setTimeout(fn, 250); }; return es; }
