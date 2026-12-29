'use strict';
let S = null, vista = location.hash === '#avisos' ? 'avisos' : 'hoy', dia = '', ocupado = false, desfase = 0;
let codigo = localStorage.getItem('codigo') || '';
const zona = $('#zona'), dlg = $('#dlg');
const api = cliente('yo', () => codigo, () => { codigo = ''; localStorage.removeItem('codigo'); zona.hidden = $('#pie').hidden = true; $('#acceso').hidden = false; });
const color = (t) => (S.tipos.find((x) => x.id === t.tipoId) || {}).color || '#5b6b75';
const inicio = (t) => +new Date(`${t.fecha}T${t.inicio}`), fin = (t) => { const f = t.fin <= t.inicio ? mas(t.fecha, 1) : t.fecha; return +new Date(`${f}T${t.fin}`); };
const ahora = () => Date.now() + desfase;
const describe = (t) => (t ? `${mayus(diaTxt(t.fecha))} ${t.inicio}–${t.fin}, ${esc(t.puesto)}` : 'Turno eliminado');
const pendiente = (t) => S.ofertas.some((o) => o.estado === 'aceptada' && o.turno.id === t.id);

async function cargar() { S = await api('estado'); desfase = S.ahora - Date.now(); dia = dia || S.hoy; $('#acceso').hidden = true; zona.hidden = $('#pie').hidden = false; pintar(); }
async function refrescar() { if (codigo) try { await cargar(); } catch (e) { if (e.red) decir(e.message, true); } }
async function hacer(ruta, cuerpo, ok) {
  if (ocupado) return; ocupado = true;
  try { await api(ruta, cuerpo); if (dlg.open) dlg.close(); await cargar(); if (ok) decir(ok); return true; } catch (e) { decir(e.message, true); if (!e.red) refrescar(); } finally { ocupado = false; }
}
function pintar() {
  const n = S.ofertas.filter((o) => o.estado === 'enviada').length + S.cambios.filter((c) => !c.mio && c.estado === 'companero').length + S.avisos.filter((a) => !a.leido).length;
  $('#pie').innerHTML = [['hoy', 'Hoy'], ['turnos', 'Mi horario'], ['avisos', 'Avisos'], ['mas', 'Mis datos']].map(([k, v]) => `<button data-a="vista" data-v="${k}" ${k === vista ? 'aria-current="page"' : ''}>${v}${k === 'avisos' && n ? ` <b>${n}</b>` : ''}</button>`).join('');
  zona.innerHTML = PINTA[vista]();
}
const companeros = (t) => S.equipo.filter((x) => x.fecha === t.fecha && x.inicio < (t.fin <= t.inicio ? '24' : t.fin) && (x.fin <= x.inicio ? '24' : x.fin) > t.inicio);
const PINTA = {
  hoy() {
    const t = S.turnos.find((x) => fin(x) > ahora()), f = S.fichaje;
    const cuando = t && (t.fecha === S.hoy ? 'Hoy' : t.fecha === mas(S.hoy, 1) ? 'Mañana' : mayus(diaLargo(t.fecha)));
    const c = t ? companeros(t) : [];
    const llama = S.ofertas.filter((o) => o.estado === 'enviada').length;
    return `<h1>Hola, ${esc(S.yo.nombre.split(' ')[0])}</h1>
      ${llama ? `<button class="opcion" data-a="vista" data-v="avisos"><span class="crece"><b>${llama === 1 ? 'Hay un turno disponible para ti' : `Hay ${llama} turnos disponibles para ti`}</b>Se lo queda quien acepte primero</span></button>` : ''}
      ${t ? `<div class="senal"><p><b>${cuando}</b>${pendiente(t) ? ', pendiente de aprobar' : ''}</p><p class="hora">${t.inicio}</p><p>${esc(t.puesto)}, hasta las ${t.fin}</p><p class="gente">${c.length ? `Con ${c.map((x) => esc(x.nombre)).join(', ')}` : 'Sin compañeros asignados a esa hora'}</p></div>` : '<p class="vacio-txt">No tienes turnos publicados. Te avisaremos cuando salga el próximo cuadrante.</p>'}
      <section><div class="fila"><h2 class="crece">Fichaje</h2><span class="marca ${{ trabajando: 'ok', pausa: 'ojo' }[f.estado] || ''}">${{ fuera: 'Fuera', trabajando: `Desde las ${hora(f.entrada)}`, pausa: 'En pausa' }[f.estado]}</span></div>
      <div class="fichar">${f.estado === 'fuera' ? '<button class="pri" data-a="fichar" data-v="entrada">Fichar entrada</button>' : f.estado === 'pausa' ? '<button class="pri" data-a="fichar" data-v="reanudar">Volver de la pausa</button><button data-a="fichar" data-v="salida">Fichar salida</button>' : '<button data-a="fichar" data-v="pausa">Empezar pausa</button><button class="pri" data-a="fichar" data-v="salida">Fichar salida</button>'}</div></section>
      ${!S.yo.pushActivo ? '<section><h2>Recibe tu horario en este móvil</h2><p>Activa los avisos para saber al momento cuándo se publica el cuadrante o cambia un turno.</p><button data-a="push">Activar avisos</button></section>' : ''}`;
  },
  turnos() {
    const l = lunesDe(dia), pub = S.semanas.includes(l), dias = [...Array(7)].map((_, i) => mas(l, i));
    return `<div class="fila"><button data-a="semana" data-n="-7" aria-label="Semana anterior" ${l <= mas(S.hoy, -8) ? 'disabled' : ''}>‹</button><h1 class="crece" style="font-size:1.25rem">${rango(l)}</h1><button data-a="semana" data-n="7" aria-label="Semana siguiente" ${l >= mas(S.hoy, 35) ? 'disabled' : ''}>›</button></div>
      ${pub ? `<ul class="lista">${dias.map((d) => { const ts = S.turnos.filter((t) => t.fecha === d); return (ts.length ? ts : [null]).map((t) => `<li class="jorn" style="${t ? `--c:${color(t)}` : ''}"><span>${mayus(DIAS[dSem(d)])}<br>${Number(d.slice(8))}</span><span>${t ? `<b>${t.inicio}–${t.fin}</b><br><span class="gris">${esc(t.puesto)}${pendiente(t) ? ', pendiente de aprobar' : ''}</span>` : `<span class="gris">${S.festivos.includes(d) ? 'Festivo' : 'Libras'}</span>`}</span>${t && inicio(t) > ahora() && !pendiente(t) ? `<button class="mini" data-a="cambiar" data-id="${t.id}">Cambiar</button>` : '<span></span>'}</li>`).join(''); }).join('')}</ul>` : '<p class="vacio-txt">Esta semana aún no está publicada.</p>'}
      ${pub ? `<section><h2>Quién trabaja</h2><label>Día<select data-dia>${dias.map((d) => `<option value="${d}" ${d === dia ? 'selected' : ''}>${mayus(diaLargo(d))}</option>`).join('')}</select></label>${(() => { const q = S.equipo.filter((t) => t.fecha === dia).sort((a, b) => (a.inicio + a.puesto < b.inicio + b.puesto ? -1 : 1)); return q.length ? `<ul class="lista">${q.map((t) => `<li class="jorn" style="--c:${color(t)}"><span class="fino">${t.inicio}<br>${t.fin}</span><span>${esc(t.nombre)}<br><span class="gris fino">${esc(t.puesto)}</span></span><span></span></li>`).join('')}</ul>` : '<p class="gris">Nadie más trabaja ese día.</p>'; })()}</section>` : ''}`;
  },
  avisos() {
    const ab = S.ofertas, reciben = S.cambios.filter((c) => !c.mio && c.estado === 'companero'), otros = S.cambios.filter((c) => !reciben.includes(c)).slice(0, 8);
    const EST = { companero: ['ojo', 'Espera a tu compañero'], responsable: ['ojo', 'Espera aprobación'], aprobado: ['ok', 'Aprobado'], rechazado: ['mal', 'Rechazado'], anulado: ['', 'Anulado'], caducado: ['', 'Caducado'] };
    return `<h1>Avisos</h1>${ab.length ? `<section><h2>Turnos disponibles</h2><ul class="lista">${ab.map((o) => `<li class="pila"><div><b>${describe(o.turno)}</b><br><span class="gris fino">${esc(o.motivos.join('. '))}</span></div>${o.estado === 'aceptada' ? '<span class="marca ojo">Aceptado, espera la aprobación</span>' : `<div class="fichar"><button data-a="oferta" data-id="${o.id}" data-v="rechazar">No puedo</button><button class="pri" data-a="oferta" data-id="${o.id}" data-v="aceptar">Aceptar turno</button></div>`}</li>`).join('')}</ul></section>` : ''}
      ${reciben.length ? `<section><h2>Te proponen un cambio</h2><ul class="lista">${reciben.map((c) => `<li class="pila"><div><b>${esc(c.de)}</b><br>Tú harías: ${describe(c.turno)}${c.porTurno ? `<br>Dejarías: ${describe(c.porTurno)}` : ''}</div><div class="fichar"><button data-a="cambio" data-id="${c.id}" data-v="rechazar">Rechazar</button><button class="pri" data-a="cambio" data-id="${c.id}" data-v="aceptar">Aceptar cambio</button></div></li>`).join('')}</ul></section>` : ''}
      ${otros.length ? `<section><h2>Tus cambios</h2><ul class="lista">${otros.map((c) => `<li class="fila"><div class="crece">Con <b>${esc(c.mio ? c.con : c.de)}</b><br><span class="fino">${describe(c.turno)}${c.porTurno ? ` por ${describe(c.porTurno)}` : ''}${c.motivo ? `. ${esc(c.motivo)}` : ''}</span></div><div><span class="marca ${EST[c.estado][0]}">${EST[c.estado][1]}</span>${c.mio && ['companero', 'responsable'].includes(c.estado) ? `<br><button class="enlace fino" data-a="cambio" data-id="${c.id}" data-v="retirar">Retirar</button>` : ''}</div></li>`).join('')}</ul></section>` : ''}
      <section><h2>Mensajes</h2>${S.avisos.length ? `<ul class="lista">${S.avisos.map((a) => `<li><b>${a.leido ? '' : '<span class="punto" style="--c:var(--peligro)" title="Nuevo"></span> '}${esc(a.titulo)}</b> <span class="gris fino">${corta(fechaTs(a.ts))} ${hora(a.ts)}</span><br>${esc(a.texto)}</li>`).join('')}</ul>` : '<p class="vacio-txt">Aquí verás el cuadrante publicado y cualquier cambio en tus turnos.</p>'}</section>`;
  },
  mas() {
    const TIP = { libre: 'No trabajas', vacaciones: 'Vacaciones', baja: 'Baja', permiso: 'Permiso', falta: 'Falta' }, EST = { pendiente: ['ojo', 'Pendiente'], aprobada: ['ok', 'Aprobada'], rechazada: ['mal', 'No aprobada'], anulada: ['', 'Anulada'] }, k = S.canalesServidor;
    return `<h1>Ausencias y mis datos</h1><section><p><b>${S.yo.vacaciones} de ${S.yo.vacacionesTotal}</b> días naturales de vacaciones aprobados este año.</p><div class="fichar"><button class="pri" data-a="pedir">Pedir días</button><button data-a="baja">No puedo ir a trabajar</button></div>
      ${S.ausencias.length ? `<ul class="lista">${S.ausencias.map((a) => `<li class="fila"><div class="crece"><b>${TIP[a.tipo]}</b><br>${corta(a.desde)} al ${corta(a.hasta)}</div><div><span class="marca ${EST[a.estado][0]}">${EST[a.estado][1]}</span>${a.estado === 'pendiente' ? `<br><button class="enlace fino" data-a="anular" data-id="${a.id}">Retirar</button>` : ''}</div></li>`).join('')}</ul>` : ''}</section>
      <section><h2>Cómo quieres recibir los avisos</h2><p class="gris fino">Tú decides. El email y el WhatsApp personales solo se usan si los activas, y puedes quitarlos cuando quieras.</p>
      <label class="casilla"><input type="checkbox" data-c="push" ${S.yo.pushActivo ? 'checked' : ''}> Avisos en este móvil</label>
      <label class="casilla"><input type="checkbox" data-c="email" ${S.yo.canales.email ? 'checked' : ''} ${k.email && S.yo.email ? '' : 'disabled'}> Email ${S.yo.email ? esc(S.yo.email) : '(tu responsable no lo ha añadido)'}${k.email ? '' : ', no disponible'}</label>
      <label class="casilla"><input type="checkbox" data-c="whatsapp" ${S.yo.canales.whatsapp ? 'checked' : ''} ${k.whatsapp && S.yo.telefono ? '' : 'disabled'}> WhatsApp ${S.yo.telefono ? esc(S.yo.telefono) : '(tu responsable no lo ha añadido)'}${k.whatsapp ? '' : ', no disponible'}</label></section>
      <section><h2>Mi registro de jornada</h2>${S.jornadas.length ? `<ul class="lista">${S.jornadas.map((j) => `<li class="fila"><span class="crece">${mayus(diaTxt(fechaTs(j.entrada)))}: ${hora(j.entrada)}–${j.salida ? hora(j.salida) : 'abierta'}${j.corregida ? ' <span class="marca">Corregida</span>' : ''}</span><b>${j.min == null ? '' : hh(j.min)}</b></li>`).join('')}</ul>` : '<p class="gris">Sin jornadas en los últimos 35 días.</p>'}</section>
      <button class="enlace" data-a="salir">Cerrar sesión en este móvil</button>`;
  },
};
async function activarPush(si) {
  if (!si) { const r = await navigator.serviceWorker?.getRegistration(), s = r && await r.pushManager.getSubscription(); if (s) await s.unsubscribe(); return hacer('push', { suscripcion: null }, 'Avisos desactivados en este móvil'); }
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return decir(/iPhone|iPad/.test(navigator.userAgent) ? 'En iPhone: pulsa Compartir, «Añadir a pantalla de inicio» y abre la app desde ese icono.' : 'Este navegador no admite avisos.', true);
  if (await Notification.requestPermission() !== 'granted') return decir('Avisos bloqueados. Permítelos en los ajustes del navegador.', true);
  const r = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
  const k = Uint8Array.from(atob(S.clavePush.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  return hacer('push', { suscripcion: (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k })).toJSON() }, 'Avisos activados');
}
const abrir = (h) => { dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); };
const cerrar = '<button type="button" data-a="cerrar">Cancelar</button>';
const A = {
  async vista(d) { vista = d.v; pintar(); scrollTo(0, 0); if (vista === 'avisos' && S.avisos.some((a) => !a.leido)) setTimeout(() => api('leido', {}).catch(() => {}), 2500); },
  semana(d) { dia = mas(lunesDe(dia), Number(d.n)); if (dia < S.hoy && lunesDe(S.hoy) === dia) dia = S.hoy; pintar(); },
  fichar: (d) => hacer('fichar', { tipo: d.v }, { entrada: 'Entrada fichada', salida: 'Salida fichada', pausa: 'Pausa empezada', reanudar: 'Pausa terminada' }[d.v] + ` a las ${hora(ahora())}`),
  push: () => activarPush(true),
  oferta: (d) => hacer(`ofertas/${d.id}`, { respuesta: d.v }, d.v === 'aceptar' ? 'Turno aceptado. Falta la aprobación' : 'De acuerdo, buscaremos a otra persona'),
  cambio: (d) => hacer(`cambios/${d.id}`, { accion: d.v }, { aceptar: 'Aceptado. Falta la aprobación de tu responsable', rechazar: 'Cambio rechazado', retirar: 'Solicitud retirada' }[d.v]),
  async cambiar(d) {
    const t = S.turnos.find((x) => x.id === d.id), { opciones } = await api(`cambios?turno=${d.id}`);
    abrir(`<div class="pila"><h2>Cambiar ${describe(t)}</h2>${opciones.length ? `<p class="gris fino">Solo aparecen los cambios que cumplen descansos y convenio.</p>${opciones.map((o) => `<details><summary><b>${esc(o.nombre)}</b></summary><div style="padding:.6rem 0">${o.cede ? `<button class="opcion" data-a="proponer" data-t="${t.id}" data-e="${o.empleadoId}">Cederle el turno</button>` : ''}${o.por.map((p) => `<button class="opcion" data-a="proponer" data-t="${t.id}" data-e="${o.empleadoId}" data-p="${p.id}">Por su turno del ${describe(p)}</button>`).join('')}</div></details>`).join('')}` : '<p>Ahora mismo ningún compañero puede hacer este turno respetando los descansos. Habla con tu responsable.</p>'}${cerrar}</div>`);
  },
  proponer: (d) => hacer('cambios', { turnoId: d.t, conId: d.e, porTurnoId: d.p || null }, 'Propuesta enviada a tu compañero'),
  pedir: () => abrir(`<form id="fPedir" class="pila"><h2>Pedir días</h2><label>Tipo<select name="tipo"><option value="vacaciones">Vacaciones</option><option value="permiso">Permiso</option></select></label><div class="campos"><label>Desde<input type="date" name="desde" min="${S.hoy}" required></label><label>Hasta<input type="date" name="hasta" min="${S.hoy}" required></label></div><label>Nota (opcional)<input name="nota" maxlength="200"></label><div class="fila"><button class="pri">Enviar solicitud</button>${cerrar}</div></form>`),
  baja: () => abrir(`<form id="fPedir" class="pila"><input type="hidden" name="tipo" value="baja"><h2>No puedo ir a trabajar</h2><p>Tus turnos de esos días quedan libres ahora mismo y se busca a alguien para cubrirlos. No indiques el motivo médico.</p><div class="campos"><label>Desde<input type="date" name="desde" value="${S.hoy}" required></label><label>Hasta (si lo sabes)<input type="date" name="hasta" value="${S.hoy}" required></label></div><div class="fila"><button class="pri">Avisar de mi ausencia</button>${cerrar}</div></form>`),
  anular: (d) => hacer(`ausencias/${d.id}`, {}, 'Solicitud retirada'),
  cerrar: () => dlg.close(),
  salir() { localStorage.removeItem('codigo'); location.reload(); },
};
document.addEventListener('click', async (ev) => { const b = ev.target.closest('[data-a]'); if (b && !b.disabled) try { await A[b.dataset.a](b.dataset); } catch (e) { decir(e.message, true); } });
document.addEventListener('change', async (ev) => {
  const x = ev.target; if (x.dataset.dia !== undefined) { dia = x.value; pintar(); }
  if (x.dataset.c) { try { if (x.dataset.c === 'push') await activarPush(x.checked); else await hacer('canales', { ...S.yo.canales, [x.dataset.c]: x.checked }, 'Preferencia guardada'); } catch (e) { decir(e.message, true); } pintar(); }
});
document.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (ev.target.id === 'fPedir') { const d = Object.fromEntries(new FormData(ev.target)); return hacer('ausencias', d, d.tipo === 'baja' ? 'Ausencia comunicada. Cuídate' : 'Solicitud enviada'); }
  codigo = $('#codigo').value.trim().toUpperCase();
  try { await cargar(); localStorage.setItem('codigo', codigo); } catch (e) { decir(e.message, true); }
});
if (codigo) refrescar(); else $('#acceso').hidden = false;
escuchar(() => { if (!dlg.open) refrescar(); }); setInterval(() => { if (!dlg.open) refrescar(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !dlg.open) refrescar(); });
