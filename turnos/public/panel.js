'use strict';
let S = null, vista = 'cuadrante', semana = '', mesF = '', horasMes = [], ocupado = false, pendiente = false;
let token = sessionStorage.getItem('panel') || '';
const zona = $('#zona'), dlg = $('#dlg');
const api = cliente('panel', () => token, (m) => { token = ''; sessionStorage.removeItem('panel'); if (dlg.open) dlg.close(); $('#app').hidden = true; $('#acceso').hidden = false; $('#pin').focus(); });
const E = (id) => (id === 'responsable' ? { nombre: 'Responsable', habilidades: [] } : 0) || S.empleados.find((e) => e.id === id) || { nombre: 'Persona eliminada', habilidades: [] };
const P = (id) => (S.puestos.find((p) => p.id === id) || { nombre: 'Puesto eliminado' }).nombre;
const tipo = (id) => S.tipos.find((t) => t.id === id);
const activos = () => S.empleados.filter((e) => e.activo !== false).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
const T = (t) => (t ? `${mayus(diaTxt(t.fecha))} ${t.inicio}–${t.fin}, ${esc(P(t.puestoId))}` : 'Turno eliminado');
// Etiqueta breve para las barras: «M 7-8» si el puesto son muelles
const PC = (id) => { const p = S.puestos.find((x) => x.id === id), n = P(id), m = (p && p.muelles) || [], r = m.length > 1 && m[m.length - 1] - m[0] === m.length - 1 ? `${m[0]}-${m[m.length - 1]}` : m.join('-'); return m.length ? (r.length > 4 ? '' : 'M ') + r : p && p.refuerzo ? 'Ref.' : n.length > 6 ? n.slice(0, 5) : n; };
const TIPO_AUS = { libre: 'Sin concretar', vacaciones: 'Vacaciones', baja: 'Baja', permiso: 'Permiso', falta: 'Falta' };
const color = (id) => (tipo(id) || {}).color || '#5b6b75';
const sobre = (c) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b > .19 ? '#14242d' : '#fff'; };
const estilo = (id) => { const c = color(id); return `--c:${c};--t:${sobre(c)}`; };

async function cargar() {
  S = await api(`estado${semana ? `?semana=${semana}` : ''}`); semana = S.semana;
  if (vista === 'horas') { mesF = mesF || S.hoy.slice(0, 7); horasMes = await api(`horas?mes=${mesF}`); }
  $('#acceso').hidden = true; $('#app').hidden = false; pintar();
}
async function refrescar() {
  if (!token) return;
  // No se repinta mientras alguien escribe en Ajustes: perdería lo que lleva escrito
  if (vista === 'ajustes' && $('#ajustes') && $('#ajustes').dataset.tocado) { pendiente = true; return; }
  try { await cargar(); } catch (e) { if (!e.status) decir(e.message, true); }
}
async function hacer(ruta, cuerpo, ok) {
  if (ocupado) return; ocupado = true; document.body.style.cursor = 'progress';
  try { const r = await api(ruta, cuerpo); if (dlg.open) dlg.close(); await cargar(); if (ok) decir(typeof ok === 'function' ? ok(r) : ok); return r || true; }
  catch (e) { if (e.huecos) preguntarHuecos(e.huecos); else decir(e.message, true); }
  finally { ocupado = false; document.body.style.cursor = ''; }
}

// ------------------------------------------------------------------ pintar
const VISTAS = { cuadrante: 'Cuadrante', muelles: 'Muelles', incidencias: 'Bajas y ausencias', cambios: 'Cambios', horas: 'Horas', equipo: 'Equipo', ajustes: 'Ajustes' };
function pintar() {
  $('#empresa').textContent = S.empresa;
  const n = { incidencias: S.ofertas.filter((o) => ['aceptada', 'sincandidatos'].includes(o.estado)).length + S.ausencias.filter((a) => a.estado === 'pendiente' || (a.nueva && a.estado === 'aprobada' && a.hasta >= S.hoy)).length,
    cambios: S.cambios.filter((c) => c.estado === 'responsable').length };
  $('#nav').innerHTML = Object.entries(VISTAS).map(([k, v]) => `<button data-a="vista" data-v="${k}" ${k === vista ? 'aria-current="page"' : ''}>${v}${n[k] ? `<b>${n[k]}</b>` : ''}</button>`).join('');
  const l = $('.linea'), sx = l ? [l.scrollLeft, l.scrollTop] : null;
  zona.innerHTML = PINTA[vista]();
  if (sx && $('.linea')) [$('.linea').scrollLeft, $('.linea').scrollTop] = sx;
}

const TOTAL = 7 * 1440 + 360; // la semana más 6 h, para ver acabar la noche del domingo
const abs = (t) => { const a = (nDia(t.fecha) - nDia(semana)) * 1440 + aMin(t.inicio); let b = (nDia(t.fecha) - nDia(semana)) * 1440 + aMin(t.fin); if (b <= a) b += 1440; return [a, b]; };
const pc = (m) => `${(m / TOTAL * 100).toFixed(3)}%`;
function barra(t, conf, fila = 0) {
  const [a, b] = abs(t), x = Math.max(0, a), y = Math.min(TOTAL, b);
  if (y <= x) return '';
  const pend = S.ofertas.some((o) => o.turnoId === t.id && o.estado === 'aceptada'), fuera = a < 0 || a >= 10080;
  const txt = `${E(t.empleadoId).nombre && t.empleadoId ? E(t.empleadoId).nombre : 'Sin asignar'}, ${diaTxt(t.fecha)} de ${t.inicio} a ${t.fin}, ${P(t.puestoId)}${pend ? ', pendiente de aprobar' : ''}`;
  return `<button class="turno ${t.empleadoId ? '' : 'vacio'} ${conf.has(t.id) ? 'conf' : ''} ${fuera ? 'previo' : ''} ${pend ? 'pend' : ''}" ${fuera ? 'disabled' : ''} data-a="turno" data-id="${t.id}" title="${esc(txt)}" aria-label="${esc(txt)}" style="${estilo(t.tipoId)};left:${pc(x)};width:calc(${pc(y - x)} - 2px);top:${.45 + fila * 2.3}rem">${t.inicio.replace(':00', '')}–${t.fin.replace(':00', '')}<small>${esc(PC(t.puestoId))}</small></button>`;
}
const PINTA = {
  muelles() {
    const dias = [...Array(6)].map((_, i) => mas(semana, i)).concat(S.turnos.some((t) => t.fecha === mas(semana, 6)) ? [mas(semana, 6)] : []);
    const otros = S.puestos.filter((p) => !(p.muelles || []).length);
    const filas = [...Array(S.muelles), ...otros].map((o, k) => {
      const ps = (o ? [o] : S.puestos.filter((p) => (p.muelles || []).includes(k + 1))).map((p) => p.id);
      return `<tr><th scope="row"${o ? ' class="otro"' : ''}><b>${o ? esc(o.nombre) : k + 1}</b></th>${!o && S.muellesCerrados.includes(k + 1) ? `<td colspan="${dias.length}" class="gris fino cerrado">Deshabilitado</td>` : ps.length ? dias.map((d) => {
        const ts = S.turnos.filter((t) => t.fecha === d && ps.includes(t.puestoId)).sort((a, b) => (a.inicio < b.inicio ? -1 : 1));
        return `<td>${ts.map((t) => `<button class="ficha" data-a="turno" data-id="${t.id}" style="${estilo(t.tipoId)}"><b>${t.inicio}</b> ${t.empleadoId ? esc(E(t.empleadoId).nombre) : 'Sin asignar'}</button>`).join('') || (S.festivos.includes(d) ? '<span class="gris fino">Festivo</span>' : '')}</td>`;
      }).join('') : `<td colspan="${dias.length}" class="gris fino">Sin puesto asignado. Añádelo en Ajustes, Puestos.</td>`}</tr>`;
    }).join('');
    return `<div class="fila"><button data-a="semana" data-n="-7" aria-label="Semana anterior">‹</button><button data-a="semana" data-n="7" aria-label="Semana siguiente">›</button><h1 class="crece">${rango(semana)}</h1><label class="fila">Camiones previstos esta semana <input id="volumen" type="number" min="0" value="${S.volumen ?? ''}" style="width:6.5rem;margin:0"></label></div>
      ${S.muelles ? `<div class="tabla"><table class="muelles"><tr><th>Muelle</th>${dias.map((d) => `<th>${mayus(diaTxt(d))}</th>`).join('')}</tr>${filas}</table></div>` : '<p class="vacio-txt">Indica en Ajustes cuántos muelles tiene el almacén.</p>'}`;
  },
  cuadrante() {
    const r = S.resumen, malos = S.conflictos.filter((c) => c.nivel === 'bloqueo'), huecos = S.conflictos.filter((c) => c.nivel === 'hueco'), avisos = S.conflictos.filter((c) => c.nivel === 'aviso');
    const conf = new Set(malos.filter((c) => !c.semana).flatMap((c) => c.turnos));
    const dias = [...Array(7)].map((_, i) => mas(semana, i)), pasada = mas(semana, 6) < S.hoy;
    const sinAsignar = S.turnos.filter((t) => !t.empleadoId).sort((a, b) => abs(a)[0] - abs(b)[0]), carriles = [];
    const libres = sinAsignar.map((t) => { const [a, b] = abs(t); let f = carriles.findIndex((x) => x <= a); if (f < 0) f = carriles.push(0) - 1; carriles[f] = b; return barra(t, conf, f); }).join('');
    const columnas = (e) => dias.map((d, i) => {
      const fes = S.festivos.includes(d), aus = e && S.ausencias.some((a) => a.empleadoId === e.id && a.estado === 'aprobada' && a.desde <= d && d <= a.hasta), st = `left:${pc(i * 1440)};width:${pc(1440)}`;
      return aus ? `<span class="dia fuera" style="${st}" title="No trabaja"></span>` : `<button class="dia ${fes ? 'fuera festivo' : i > 4 ? 'finde' : ''}" ${fes ? 'title="Festivo. Pulsa para asignar horas extra"' : ''} style="${st}" ${d < S.hoy ? 'disabled' : ''} data-a="nuevo" data-f="${d}" data-e="${e ? e.id : ''}" aria-label="Añadir turno ${e ? `a ${esc(e.nombre)} ` : ''}el ${diaLargo(d)}"></button>`;
    }).join('');
    const filas = activos().map((e) => {
      const p = r.personas[e.id] || { min: 0, objetivo: 0, extra: 0 }, mal = malos.some((c) => c.empleadoId === e.id && c.semana);
      const rojo = S.conflictos.filter((c) => c.code === 'descanso' && c.empleadoId === e.id).map((c) => { const [a, b] = c.turnos.map((id) => S.turnos.find((t) => t.id === id)); if (!a || !b) return ''; const x = abs(a)[1], y = abs(b)[0]; return `<span class="poco" style="left:${pc(Math.max(0, x))};width:${pc(y - Math.max(0, x))}"></span>`; }).join('');
      return `<div class="quien">${esc(e.nombre)}<small class="${mal ? 'mal' : ''}">${hh(p.min)} de ${Math.round(e.horasSemana * (5 - dias.slice(0, 5).filter((d) => S.festivos.includes(d)).length) / 5 * 10) / 10}${p.extra ? `, ${hh(p.extra)} más` : ''}</small></div><div class="pista">${columnas(e)}${rojo}${S.turnos.filter((t) => t.empleadoId === e.id).map((t) => barra(t, conf)).join('')}</div>`;
    }).join('');
    const nada = !S.empleados.length || !S.cobertura.some((c) => c.minimo.some(Boolean));
    return `<div class="fila"><button data-a="semana" data-n="-7" aria-label="Semana anterior">‹</button><button data-a="semana" data-n="7" aria-label="Semana siguiente">›</button>
      <div class="crece"><h1>${rango(semana)}</h1></div><span class="marca ${S.publicada ? 'ok' : 'ojo'}">${S.publicada ? 'Publicado' : 'Borrador'}</span>${S.rotacion ? '<span class="marca">Rotación activa</span>' : ''}
      ${pasada || nada ? '' : '<button data-a="horario">Horario de la semana</button>'}${S.publicada || pasada ? '' : `${S.turnos.some((t) => t.fecha >= semana && t.fecha <= mas(semana, 6)) ? '<button data-a="vaciar">Vaciar</button><button data-a="generar" data-otra="1">Generar otra propuesta</button><button class="pri" data-a="publicar">Publicar y avisar</button>' : '<button class="pri" data-a="generar">Generar cuadrante</button>'}`}</div>
      ${!S.rotacion && S.empleados.length ? '<div class="fila" style="background:var(--papel);border:1px solid var(--linea);border-radius:6px;padding:.8rem 1rem;margin:.8rem 0"><div class="crece"><b>La rotación semanal está desactivada</b><br>Cada persona se queda en su puesto habitual.</div><button data-a="rotacion" data-v="activar">Activar rotación</button></div>' : ''}
      ${S.fueraDeRotacion ? `<div class="fila" style="background:var(--papel);border:1px solid var(--linea);border-radius:6px;padding:.8rem 1rem;margin:.8rem 0"><div class="crece"><b>Esta semana no sigue la rotación</b><br>${S.fueraDeRotacion === 1 ? 'Una persona está' : `${S.fueraDeRotacion} personas están`} en otro muelle o turno del que les toca.</div><button class="pri" data-a="rehacer">Aplicar la rotación</button></div>` : ''}
      ${nada ? `<div class="vacio-txt pila"><h2>Antes de generar el primer cuadrante</h2><p>1. En Ajustes, define habilidades, puestos y cuántas personas necesitas en cada turno.<br>2. En Equipo, añade a cada persona con sus horas de contrato y habilidades.</p>${S.empleados.length ? '' : '<p>O carga un archivo de configuración con todo ya preparado.</p><label class="boton">Cargar archivo<input type="file" id="importar" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;min-height:0;height:1px"></label>'}<button data-a="vista" data-v="ajustes">Ir a Ajustes</button></div>` : ''}
      <div class="cifras"><span><b>${r.cubiertos} de ${r.cubiertos + r.faltan}</b> turnos cubiertos</span><span><b>${hh(r.min)}</b> planificadas</span><span><b>${hh(r.extra)}</b> por encima de contrato</span><span><b>${r.coste.toLocaleString('es-ES')} €</b> de coste estimado</span></div>
      <div class="cuadro"><div class="linea" tabindex="0" aria-label="Cuadrante de la semana"><div class="cab"><div class="quien">Equipo</div><div class="pista">${dias.map((d, i) => `<span class="dia ${d === S.hoy ? 'hoy' : ''}" style="left:${pc(i * 1440)};width:${pc(1440)}">${mayus(diaTxt(d))}${S.festivos.includes(d) ? ' <span class="gris">Festivo</span>' : ''}</span>`).join('')}</div></div>
      ${sinAsignar.length ? `<div><div class="quien">Sin asignar<small class="mal">${sinAsignar.length} ${sinAsignar.length === 1 ? 'turno' : 'turnos'}</small></div><div class="pista" style="min-height:${carriles.length * 2.3 + .6}rem">${columnas(null)}${libres}</div></div>` : ''}<div>${filas}</div></div>
      <aside class="pila"><div class="fila"><h2 class="crece">Revisión</h2>${[...malos, ...huecos].some((c) => c.solucion) ? '<button class="pri" data-a="resolver-todo">Resolver todo</button>' : ''}</div>
      ${S.conflictos.length ? `<ul class="lista">${[...malos, ...huecos, ...avisos].slice(0, 40).map(conflicto).join('')}</ul>${S.conflictos.length > 40 ? `<p class="gris fino">Y ${S.conflictos.length - 40} más.</p>` : ''}` : S.turnos.length ? '<p class="vacio-txt">Sin conflictos: descansos, horas y cobertura correctos.</p>' : '<p class="vacio-txt">Todavía no hay turnos esta semana.</p>'}</aside></div>`;
  },
  incidencias() {
    const pend = S.ausencias.filter((a) => a.estado === 'pendiente'), vig = S.ausencias.filter((a) => a.estado === 'aprobada' && (a.hasta >= S.hoy || a.tipo === 'libre')).sort((a, b) => !!b.nueva - !!a.nueva || (a.desde < b.desde ? -1 : 1));
    const EST = { abierta: ['ojo', 'Esperando respuesta'], aceptada: ['ok', 'Aceptado'], sincandidatos: ['mal', 'Sin candidatos'], aprobada: ['ok', 'Cubierto'], cancelada: ['', 'Cancelada'], caducada: ['', 'Caducada'] };
    const CAND = { enviada: 'Sin responder', aceptada: 'Acepta', rechazada: 'No puede', cerrada: 'Cerrada' };
    return `<div class="fila"><h1 class="crece">Bajas y ausencias</h1><button class="pri" data-a="ausencia">Registrar ausencia</button></div>
      ${pend.length ? `<h2>Solicitudes por aprobar</h2><ul class="lista">${pend.map((a) => `<li class="fila"><div class="crece"><b>${esc(E(a.empleadoId).nombre)}</b><br>${TIPO_AUS[a.tipo]} del ${corta(a.desde)} al ${corta(a.hasta)}${a.nota ? `. ${esc(a.nota)}` : ''}${a.tipo === 'vacaciones' ? `<br><span class="gris fino">Lleva ${E(a.empleadoId).vacaciones} de ${S.reglas.vacaciones} días aprobados este año</span>` : ''}</div><button data-a="aus" data-id="${a.id}" data-v="rechazar">Rechazar</button><button class="pri" data-a="aus" data-id="${a.id}" data-v="aprobar">Aprobar</button></li>`).join('')}</ul>` : ''}
      <h2>Ausencias en curso, próximas y sin concretar</h2>${vig.length ? `<div class="tabla"><table><tr><th>Persona</th><th>Tipo</th><th>Desde</th><th>Hasta</th><th></th></tr>${vig.map((a) => `<tr><td>${esc(E(a.empleadoId).nombre)}${a.nueva ? ' <span class="marca ojo">Nueva</span>' : ''}</td><td>${a.tipo === 'libre' ? `<select data-motivo="${a.id}" aria-label="Motivo de la ausencia de ${esc(E(a.empleadoId).nombre)}"><option value="">Sin concretar</option>${['vacaciones', 'baja', 'permiso', 'falta'].map((k) => `<option value="${k}">${TIPO_AUS[k]}</option>`).join('')}</select>` : TIPO_AUS[a.tipo]}</td><td>${corta(a.desde)}</td><td>${corta(a.hasta)}</td><td class="n">${a.nueva ? `<button class="mini" data-a="aus" data-id="${a.id}" data-v="vista">Visto</button> ` : ''}<button class="mini" data-a="aus" data-id="${a.id}" data-v="anular">Anular</button></td></tr>`).join('')}</table></div>` : '<p class="vacio-txt">Nadie ausente.</p>'}
      ${S.ofertas.length ? `<h2>Turnos ofrecidos al equipo</h2><ul class="lista">${S.ofertas.map((o) => `<li><div class="fila"><div class="crece"><b>${T(o.turno)}</b><br><span class="gris fino">${esc(o.motivo)}</span></div><span class="marca ${EST[o.estado][0]}">${EST[o.estado][1]}</span></div>
        ${o.estado === 'aceptada' ? `<p style="margin-top:.6rem"><b>${esc(E(o.aceptadaPor).nombre)}</b> lo cubre si lo apruebas.</p>` : ''}
        ${o.detalle && o.estado === 'sincandidatos' ? `<p class="fino gris" style="margin-top:.4rem">${esc(o.detalle)}</p>` : ''}
        ${['abierta', 'aceptada', 'sincandidatos'].includes(o.estado) ? `${o.candidatos.length ? `<table class="fino" style="margin-top:.4rem"><tr><th>Orden de encaje</th><th>Motivo</th><th>Respuesta</th></tr>${o.candidatos.map((c) => `<tr><td>${esc(E(c.empleadoId).nombre)}</td><td>${esc(c.motivos.join('. '))}</td><td>${CAND[c.estado]}</td></tr>`).join('')}</table>` : ''}
        <div class="fila" style="margin-top:.6rem">${o.estado === 'aceptada' ? `<button class="pri" data-a="oferta" data-id="${o.id}" data-v="aprobar">Aprobar</button><button data-a="oferta" data-id="${o.id}" data-v="rechazar">Buscar a otra persona</button>` : `<button data-a="turno" data-id="${o.turnoId}">Asignar a mano</button>`}<button class="enlace" data-a="oferta" data-id="${o.id}" data-v="cancelar">Cancelar oferta</button></div>` : ''}</li>`).join('')}</ul>` : ''}`;
  },
  cambios() {
    const EST = { companero: ['ojo', 'Espera al compañero'], responsable: ['ojo', 'Por aprobar'], aprobado: ['ok', 'Aprobado'], rechazado: ['', 'Rechazado'], anulado: ['', 'Anulado'], caducado: ['', 'Caducado'] };
    const ord = [...S.cambios].sort((a, b) => (b.estado === 'responsable') - (a.estado === 'responsable'));
    return `<h1>Cambios entre compañeros</h1>${ord.length ? `<ul class="lista">${ord.map((c) => `<li><div class="fila"><div class="crece"><b>${esc(E(c.deId).nombre)}</b> ${c.porTurnoId ? 'cambia con' : 'cede a'} <b>${esc(E(c.conId).nombre)}</b><br>${c.estado === 'aprobado' ? '' : `${T(c.turno)}${c.porTurno ? ` por ${T(c.porTurno)}` : ''}`}</div><span class="marca ${EST[c.estado][0]}">${EST[c.estado][1]}</span></div>
      ${c.estado === 'responsable' ? `<p style="margin:.6rem 0"><span class="marca ${c.problema ? 'mal' : 'ok'}">${c.problema ? 'No cumple' : 'Cumple descansos y horas'}</span> ${esc(c.problema || '')}</p><div class="fila"><button class="pri" data-a="cambio" data-id="${c.id}" data-v="aprobar" ${c.problema ? 'disabled' : ''}>Aprobar</button><button data-a="cambio" data-id="${c.id}" data-v="rechazar">Rechazar</button></div>` : ''}</li>`).join('')}</ul>` : '<p class="vacio-txt">Sin solicitudes. Cuando dos personas acuerden un cambio desde su app, llegará aquí ya validado.</p>'}`;
  },
  horas() {
    const h = (m) => (m / 60).toLocaleString('es-ES', { maximumFractionDigits: 2 });
    return `<div class="fila"><h1 class="crece">Horas del mes</h1><input id="mes" type="month" value="${mesF}" aria-label="Mes" style="width:11rem"><button class="pri" data-a="csv">Descargar horas (CSV)</button></div>
      <p class="gris">Horas planificadas en las semanas publicadas. No son horas fichadas: para la nómina, contrástalas con el registro de jornada de la empresa.</p>
      <div class="tabla"><table><tr><th>Persona</th><th class="n">Turnos</th><th class="n">Horas</th><th class="n">Ordinarias</th><th class="n">Extra</th><th class="n">Complem.</th><th class="n">En festivo</th><th class="n">Noche</th><th class="n">Vacaciones</th><th class="n">Baja</th><th class="n">Permiso</th><th class="n">Falta</th><th>Por revisar</th></tr>${horasMes.map((f) => `<tr><td>${esc(E(f.empleadoId).nombre)}</td><td class="n">${f.turnos}</td><td class="n">${h(f.horas)}</td><td class="n">${h(f.ordinarias)}</td><td class="n">${h(f.extra)}</td><td class="n">${h(f.complementarias)}</td><td class="n">${h(f.festivo)}</td><td class="n">${h(f.noche)}</td><td class="n">${f.vacaciones} d</td><td class="n">${f.bajas} d</td><td class="n">${f.permisos} d</td><td class="n">${f.faltas} d</td><td class="fino">${f.revisar.length ? `<span title="${esc(f.revisar.join('\n'))}">${esc(f.revisar[0])}${f.revisar.length > 1 ? ` y ${f.revisar.length - 1} más` : ''}</span>` : ''}</td></tr>`).join('')}</table></div>`;
  },
  equipo() {
    const l = activos();
    return `<div class="fila"><h1 class="crece">Equipo</h1><button class="pri" data-a="persona">Añadir persona</button></div>
      <p class="gris">Cada persona entra en <b>${esc(location.origin)}</b> con su código. No lo compartas: sirve para ver su horario y pedir cambios en su nombre.</p>
      ${l.length ? `<div class="tabla"><table><tr><th>Nombre</th><th>${S.rotacion ? 'Muelle fijo' : 'Puesto habitual'}</th><th>Habilidades</th><th class="n">Contrato</th><th>Código</th><th>Recibe avisos por</th><th></th></tr>${l.map((e) => `<tr><td><b>${esc(e.nombre)}</b>${e.menor ? ' <span class="marca ojo">Menor de 18</span>' : ''}</td><td>${e.puestoHabitual && (!S.rotacion || e.fijo) ? esc(P(e.puestoHabitual)) : ''}${tipo(e.tipoHabitual) && (!S.rotacion || e.fijo) ? `<br><span class="fino gris">${esc(tipo(e.tipoHabitual).nombre)}</span>` : ''}</td><td>${esc(e.habilidades.join(', '))}</td><td class="n">${e.horasSemana} h</td><td><button class="mini" data-a="copiar" data-v="${e.codigo}" title="Copiar el mensaje de acceso">${e.codigo}</button></td><td class="fino">${[e.pushActivo && 'móvil', e.canales.email && 'email', e.canales.whatsapp && 'WhatsApp'].filter(Boolean).join(', ') || '<span class="gris">Solo dentro de la app</span>'}</td><td class="n"><button class="mini" data-a="persona" data-id="${e.id}">Editar</button></td></tr>`).join('')}</table></div>` : '<p class="vacio-txt">Añade a la primera persona. Define antes las habilidades en Ajustes.</p>'}
      ${l.length ? rotacion() : ''}
      ${S.envios.length ? `<h2>Últimos avisos enviados</h2><div class="tabla"><table class="fino"><tr><th>Hora</th><th>Persona</th><th>Aviso</th><th>Móvil</th><th>Email</th><th>WhatsApp</th></tr>${S.envios.slice(0, 15).map((a) => `<tr><td>${corta(fechaTs(a.ts))} ${hora(a.ts)}</td><td>${esc(E(a.empleadoId).nombre)}</td><td>${esc(a.titulo)}</td>${['push', 'email', 'whatsapp'].map((k) => `<td>${esc(a.canales[k] || 'enviando')}</td>`).join('')}</tr>`).join('')}</table></div>` : ''}`;
  },
  ajustes() {
    const r = S.reglas, num = (k, t, a, z, paso = 1) => `<label>${t}<input type="number" name="r_${k}" value="${r[k]}" min="${a}" max="${z}" step="${paso}" required></label>`;
    return `<form id="ajustes" class="pila"><div class="fila"><h1 class="crece">Ajustes</h1><button class="pri">Guardar ajustes</button></div>
      <section><h2>Avisos por correo y WhatsApp</h2><dl class="canales" style="max-width:40rem">${[
    ['Correo que envía los avisos', S.canales.email ? `Listo${S.cuentas.email ? `<br><span class="gris fino">${esc(S.cuentas.email.cuenta)}</span>` : ''}` : '<span class="marca ojo">Sin configurar</span>', 'cuenta-email', 'Configurar'],
    ['WhatsApp que envía los avisos', S.canales.whatsapp ? 'Listo' : '<span class="marca ojo">Sin configurar</span>', 'cuenta-whatsapp', 'Configurar'],
    ['Tus avisos como responsable', [S.responsable?.canales.email && 'Correo', S.responsable?.canales.whatsapp && 'WhatsApp'].filter(Boolean).join(' y ') || '<span class="gris">Desactivados</span>', 'mis-avisos', 'Elegir'],
  ].map(([n, v, a, b]) => `<div><dt>${n}</dt><dd>${v}</dd><dd><button type="button" class="mini" data-a="${a}" aria-label="${b}: ${n}">${b}</button></dd></div>`).join('')}</dl><p class="gris fino">Cada persona del equipo activa los suyos en su app, en «Mis datos».</p></section>
      <label style="max-width:24rem">Nombre de la empresa o centro<input name="empresa" value="${esc(S.empresa)}" maxlength="60"></label>
      <div class="campos" style="max-width:40rem"><label>Número de muelles<input type="number" name="muelles" min="0" max="200" value="${S.muelles}" required></label><label>Muelles deshabilitados<input name="muellesCerrados" value="${S.muellesCerrados.join(', ')}" placeholder="10, 11"></label><label>Festivos (dd/mm/aaaa, separados por comas)<input name="festivos" value="${S.festivos.map((f) => f.split('-').reverse().join('/')).join(', ')}"></label></div>
      <label style="max-width:40rem">Habilidades y carnés, separados por comas<input name="habilidades" value="${esc(S.habilidades.join(', '))}" placeholder="Carretilla, Preparación, ADR"></label>
      <h2>Turnos</h2><div class="tabla"><table class="matriz" id="tTipos"><tr><th>Nombre</th><th>Entrada</th><th>Salida</th><th>Pausa (min)</th><th>Color</th><th></th></tr>${S.tipos.map(filaTipo).join('')}</table></div><button type="button" data-a="mas-tipo">Añadir turno</button>
      <h2>Puestos</h2><p class="gris fino">Marca las habilidades que exige cada puesto. Si añades habilidades, guarda para verlas aquí. Los puestos de refuerzo se cubren después de los demás.</p><div class="tabla"><table id="tPuestos"><tr><th>Puesto</th><th>Muelles</th><th>Refuerzo</th><th>Exige</th><th></th></tr>${S.puestos.map(filaPuesto).join('')}</table></div><button type="button" data-a="mas-puesto">Añadir puesto</button>
      <h2>Personas necesarias</h2>${S.puestos.length && S.tipos.length ? `<div class="tabla"><table class="matriz" id="tCob"><tr><th>Puesto y turno</th>${DIAS.map((d) => `<th>${mayus(d)}</th>`).join('')}</tr>${S.puestos.flatMap((p) => S.tipos.map((t) => { const c = S.cobertura.find((x) => x.puestoId === p.id && x.tipoId === t.id); return `<tr data-p="${esc(p.id)}" data-t="${esc(t.id)}"><td><span class="punto" style="--c:${t.color}"></span> ${esc(p.nombre)}, ${esc(t.nombre.toLowerCase())}</td>${DIAS.map((d, i) => `<td><input type="number" min="0" max="50" value="${c ? c.minimo[i] : 0}" aria-label="${esc(p.nombre)}, ${esc(t.nombre)}, ${DIAS_L[i]}"></td>`).join('')}</tr>`; })).join('')}</table></div>` : '<p class="vacio-txt">Guarda al menos un turno y un puesto para indicar la cobertura.</p>'}
      <h2>Convenio y descansos</h2><p class="gris fino">Los valores iniciales son los mínimos del Estatuto de los Trabajadores. Ajusta los que mejore tu convenio; no se admiten valores menos protectores en descansos, extras y vacaciones.</p>
      <div class="campos">${num('jornadaCompleta', 'Jornada completa (h/semana)', 1, 40, .25)}${num('maxSemana', 'Máximo semanal con extras (h)', 1, 60)}${num('maxDia', 'Máximo diario (h)', 1, 12, .25)}${num('descansoJornadas', 'Descanso entre jornadas (h)', 12, 24)}${num('descansoSemanal', 'Descanso semanal seguido (h)', 36, 96)}${num('horasAnuales', 'Horas anuales del convenio', 1, 1826)}${num('maxExtraAnual', 'Horas extra al año', 0, 80)}${num('semanasNoche', 'Semanas seguidas de noche', 1, 2)}${num('pausaMin', 'Pausa mínima (min)', 15, 120)}${num('recargoExtra', 'Coste de la hora extra (×)', 1, 5, .05)}${num('vacaciones', 'Vacaciones (días naturales)', 30, 60)}${num('candidatosOferta', 'Personas por oferta', 1, 20)}</div>
      <label class="casilla"><input type="checkbox" name="r_pausaPagada" ${r.pausaPagada ? 'checked' : ''}> La pausa cuenta como tiempo de trabajo</label></form>`;
  },
};
const filaTipo = (t) => `<tr data-id="${esc(t.id || '')}"><td><input name="n" value="${esc(t.nombre || '')}" aria-label="Nombre" style="width:9rem;text-align:left" required></td><td><input name="i" type="time" value="${t.inicio || '06:00'}" aria-label="Entrada" style="width:7rem" required></td><td><input name="f" type="time" value="${t.fin || '14:00'}" aria-label="Salida" style="width:7rem" required></td><td><input name="p" type="number" min="0" max="240" value="${t.pausa ?? 15}" aria-label="Pausa en minutos"></td><td><input name="c" type="color" value="${t.color || '#3c8d7a'}" aria-label="Color"></td><td><button type="button" class="mini mal" data-a="quitar-fila">Quitar</button></td></tr>`;
const filaPuesto = (p) => `<tr data-id="${esc(p.id || '')}"><td><input name="n" value="${esc(p.nombre || '')}" aria-label="Nombre del puesto" style="min-width:9rem" required></td><td><input name="m" value="${(p.muelles || []).join(', ')}" aria-label="Números de muelle" placeholder="7, 8" style="width:6rem"></td><td><input type="checkbox" name="r" ${p.refuerzo ? 'checked' : ''} aria-label="Refuerzo: se cubre después de los demás puestos"></td><td><div class="fila">${S.habilidades.map((h) => `<label class="casilla"><input type="checkbox" value="${esc(h)}" ${(p.habilidades || []).includes(h) ? 'checked' : ''}> ${esc(h)}</label>`).join('') || '<span class="gris fino">Sin habilidades definidas</span>'}</div></td><td><button type="button" class="mini mal" data-a="quitar-fila">Quitar</button></td></tr>`;
function conflicto(c) {
  const s = c.solucion, m = { bloqueo: ['mal', 'Conflicto'], hueco: ['ojo', 'Hueco'], aviso: ['', 'Aviso'] }[c.nivel];
  return `<li class="pila"><div><span class="marca ${m[0]}">${m[1]}</span> ${c.empleadoId ? `<b>${esc(E(c.empleadoId).nombre)}.</b> ` : ''}${esc(c.texto)}</div>${c.detalle ? `<p class="fino gris">${esc(c.detalle)}</p>` : ''}
    ${s ? `<div><button class="mini" data-a="resolver" data-id="${esc(c.id)}">${s.accion === 'liberar' ? 'Dejar ese turno libre' : `${c.nivel === 'hueco' ? 'Asignar' : 'Pasar'} a ${esc(E(s.empleadoId).nombre)}`}</button>${s.motivo ? `<p class="fino gris" style="margin-top:.3rem">${esc(s.motivo)}</p>` : ''}</div>` : ''}</li>`;
}

// ------------------------------------------------------------------ diálogos
function abrir(html) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); }
const cerrar = '<button type="button" data-a="cerrar">Cerrar</button>';
function preguntarHuecos(n) { abrir(`<div class="pila"><h2>Quedan ${n} turnos sin cubrir</h2><p>Puedes publicar igualmente: esos turnos quedarán en «Sin asignar» y podrás ofrecerlos al equipo.</p><div class="fila"><button class="pri" data-a="publicar" data-h="1">Publicar con huecos</button>${cerrar}</div></div>`); }
// Franja de un turno: «manana», «tarde» o, si empieza fuera de ellas (p. ej. de noche), su propio tipo
const franjaDe = (tp) => (tp.inicio < tp.entradas[0] || tp.inicio > tp.entradas[1] ? tp.id : deManana(tp) ? 'manana' : 'tarde');
/** Tipo de turno de una franja en un puesto: el que tiene en «Personas necesarias» o, si no, el primero de la franja. */
const tipoEn = (fr, puestoId) => { const ts = S.tipos.filter((x) => franjaDe(x) === fr); return ts.find((x) => S.cobertura.some((c) => c.puestoId === puestoId && c.tipoId === x.id && c.minimo.some(Boolean))) || ts[0]; };
const entradaDe = (tp, puestoId, fecha) => (lunesDe(fecha) === semana && S.horario[`${puestoId}|${tp.id}`]) || tp.inicio;
function campoEntrada(tp, v) {
  if (!tp || franjaDe(tp) === tp.id) return `<input type="time" name="inicio" value="${v}" required>`;
  return `<select name="inicio">${[...new Set([...entradas(tp), v])].sort().map((h) => `<option ${h === v ? 'selected' : ''}>${h}</option>`).join('')}</select>`;
}
/** Al cambiar la franja, el puesto o la entrada, ajusta el resto de horas del formulario. */
function ajustarTurno(f, campo) {
  const c = f.elements, antes = tipo(c.tipoId.value), fr = c.franja.value, habia = c.inicio.value;
  if (campo === 'inicio') { if (antes && habia) c.fin.value = masHoras(habia, antes); return; }
  const tp = tipoEn(fr, c.puestoId.value), era = f.dataset.entrada;
  c.tipoId.value = tp ? tp.id : '';
  const nueva = tp ? entradaDe(tp, c.puestoId.value, c.fecha.value || semana) : habia;
  const v = campo === 'franja' || habia === era ? nueva : habia; // respeta la hora elegida a mano al cambiar de puesto
  $('#entrada').innerHTML = campoEntrada(tp, v); f.dataset.entrada = nueva;
  if (tp && v !== habia) c.fin.value = masHoras(v, tp);
  if (tp && campo === 'franja') c.pausa.value = tp.pausa;
}
function dlgTurno(t) {
  const tp = tipo(t.tipoId), fr = tp ? franjaDe(tp) : '', hay = new Set(S.tipos.map(franjaDe)), rot = (k) => { const e = S.tipos.find((x) => franjaDe(x) === k).entradas; return `${k === 'manana' ? 'Mañana' : 'Tarde'}, entrada de ${e[0]} a ${e[1]}`; };
  const opciones = [...['manana', 'tarde'].filter((k) => hay.has(k)).map((k) => [k, rot(k)]), ...S.tipos.filter((x) => franjaDe(x) === x.id).map((x) => [x.id, x.nombre]), ['', 'A medida']];
  const nuevo = !t.id, pub = !!S.publicada, of = !nuevo && S.ofertas.some((o) => o.turnoId === t.id && ['abierta', 'aceptada', 'sincandidatos'].includes(o.estado));
  abrir(`<form id="fTurno" class="pila" data-id="${t.id || ''}" data-entrada="${tp ? entradaDe(tp, t.puestoId, t.fecha) : ''}"><h2>${nuevo ? 'Nuevo turno' : `Turno del ${diaLargo(t.fecha)}`}</h2>
    <label>Turno<select name="franja">${opciones.map(([k, n]) => `<option value="${esc(k)}" ${k === fr ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
    <div class="campos"><label>Puesto<select name="puestoId">${S.puestos.map((p) => `<option value="${esc(p.id)}" ${p.id === t.puestoId ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></label><label>Día<input type="date" name="fecha" value="${t.fecha}" required></label></div>
    <div class="campos"><label>Entrada<span id="entrada">${campoEntrada(tp, t.inicio)}</span></label><label>Salida<input type="time" name="fin" value="${t.fin}" required></label><label>Pausa (min)<input type="number" name="pausa" min="0" max="240" value="${t.pausa}"></label></div>
    <label>Persona<select name="empleadoId"><option value="">Sin asignar</option>${activos().map((e) => `<option value="${e.id}" ${e.id === t.empleadoId ? 'selected' : ''}>${esc(e.nombre)}</option>`).join('')}</select></label>
    <div class="fila"><button class="pri">Guardar turno</button>${!nuevo && pub && !t.empleadoId && !of ? `<button type="button" data-a="ofertar" data-id="${t.id}">Ofrecer al equipo</button>` : ''}<input type="hidden" name="tipoId" value="${esc(t.tipoId || '')}">${nuevo ? '' : `<button type="button" class="mal" data-a="borrar-turno" data-id="${t.id}">Eliminar</button>`}${cerrar}</div>
    <div id="cands" class="fino gris">Buscando quién encaja…</div></form>`);
  verCandidatos();
}
async function verCandidatos() {
  const f = $('#fTurno'), c = $('#cands'); if (!f) return;
  const d = Object.fromEntries(new FormData(f)), q = new URLSearchParams({ fecha: d.fecha, inicio: d.inicio, fin: d.fin, pausa: d.pausa, puesto: d.puestoId });
  const o = f.dataset.id && S.turnos.find((t) => t.id === f.dataset.id), igual = o && ['fecha', 'inicio', 'fin', 'puestoId'].every((k) => o[k] === d[k]);
  try {
    const r = await api(`candidatos?${igual ? `turno=${o.id}` : q}`); if (!$('#cands')) return;
    c.className = '';
    c.innerHTML = `<h3 style="margin:.4rem 0 .5rem">${r.aptos.length ? 'Quién encaja mejor' : 'Nadie disponible cumple las reglas'}</h3>${r.aptos.slice(0, 6).map((a) => `<button type="button" class="opcion" data-a="elegir" data-id="${a.empleadoId}"><span class="crece"><b>${esc(E(a.empleadoId).nombre)}</b><span class="fino gris">${esc(a.motivos.join('. '))}</span></span></button>`).join('')}
      ${r.descartados.length ? `<details style="margin-top:.7rem"><summary>Quién no puede y por qué (${r.descartados.length})</summary><ul class="fino" style="padding-left:1.1rem">${r.descartados.map((x) => `<li><b>${esc(E(x.empleadoId).nombre)}</b>: ${esc(x.motivo)}</li>`).join('')}</ul></details>` : ''}`;
  } catch (e) { if (c) c.textContent = e.message; }
}
const plaza = (k, horas = {}) => { const [p, t] = k.split('|'), tp = tipo(t); if (p === 'reserva') return 'Sin puesto fijo'; const h = horas[`${p}|${t}`]; return `${P(p)}, ${!tp ? '' : h ? `${deManana(tp) ? 'mañana' : 'tarde'} ${h}` : tp.nombre.toLowerCase()}`; };
function rotacion() {
  const r = S.rotacion;
  if (!r) return `<h2>Rotación semanal</h2><p>Cada semana, cada persona cambia de turno (mañana o tarde) y de muelle. Se parte de la última semana publicada.</p><button data-a="rotacion" data-v="activar">Activar rotación</button>`;
  return `<div class="fila" style="margin-top:2rem"><h2 class="crece">Rotación semanal</h2><button data-a="semana" data-n="-7" aria-label="Semana anterior">‹</button><button data-a="semana" data-n="7" aria-label="Semana siguiente">›</button><button data-a="rotacion" data-v="desactivar">Desactivar rotación</button></div>
      <p class="gris">Para cambiar el punto de partida, elige otra plaza en la primera columna: las dos personas se la intercambian y la rotación sigue desde ahí. Los borradores se actualizan solos. Las semanas publicadas o cambiadas a mano, no: ábrelas en Cuadrante y pulsa «Aplicar la rotación».</p>
      <div class="tabla"><table class="fino"><tr><th>Persona</th>${r.semanas.map((s) => `<th>${rango(s)}</th>`).join('')}</tr>${r.filas.map((f) => `<tr><td><b>${esc(E(f.empleadoId).nombre)}</b></td>${f.plazas.map((k, i) => `<td>${i || f.fijo ? `${esc(plaza(k, r.horas[i]))}${f.fijo && !i ? ' <span class="marca">Fijo</span>' : ''}` : `<select data-rot="${f.empleadoId}" aria-label="Plaza de ${esc(E(f.empleadoId).nombre)}" style="min-width:14rem">${r.anillo.map((x) => `<option value="${esc(x)}" ${x === k ? 'selected' : ''}>${esc(plaza(x, r.horas[0]))}</option>`).join('')}</select>`}</td>`).join('')}</tr>`).join('')}</table></div>`;
}
function dlgPersona(e) {
  const n = !e; e = e || { nombre: '', horasSemana: S.reglas.jornadaCompleta, habilidades: [], noDisponible: {} };
  abrir(`<form id="fPersona" class="pila" data-id="${e.id || ''}"><h2>${n ? 'Añadir persona' : esc(e.nombre)}</h2>
    <div class="campos"><label>Nombre y apellidos<input name="nombre" value="${esc(e.nombre)}" required maxlength="80"></label><label>Código de nómina (opcional)<input name="numero" value="${esc(e.numero || '')}" maxlength="20"></label></div>
    <div class="campos"><label>Contrato (h/semana)<input type="number" name="horasSemana" min="1" max="${S.reglas.jornadaCompleta}" step="0.25" value="${e.horasSemana}" required></label><label>Complementarias pactadas (h/semana)<input type="number" name="complementarias" min="0" max="30" step="0.25" value="${e.complementarias || 0}"></label><label>Coste por hora (€)<input type="number" name="costeHora" min="0" max="500" step="0.01" value="${e.costeHora || ''}"></label></div>
    <div class="campos"><label>Email (opcional)<input type="email" name="email" value="${esc(e.email || '')}"></label><label>Móvil (opcional)<input type="tel" name="telefono" value="${esc(e.telefono || '')}"></label></div>
    <div class="campos"><label>Puesto habitual<select name="puestoHabitual"><option value="">Sin fijar</option>${S.puestos.map((p) => `<option value="${esc(p.id)}" ${p.id === e.puestoHabitual ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></label><label>Turno habitual<select name="tipoHabitual"><option value="">Sin fijar</option>${S.tipos.map((t) => `<option value="${esc(t.id)}" ${t.id === e.tipoHabitual ? 'selected' : ''}>${esc(t.nombre)}</option>`).join('')}</select></label></div>
    <label class="casilla"><input type="checkbox" name="fijo" ${e.fijo ? 'checked' : ''}> Muelle fijo: no entra en la rotación</label><p class="fino gris">Trabaja siempre en su puesto habitual. Con el turno habitual «Sin fijar», alterna mañana y tarde cada semana.</p>
    <div><h3>Habilidades</h3><div class="fila">${S.habilidades.map((h) => `<label class="casilla"><input type="checkbox" name="hab" value="${esc(h)}" ${e.habilidades.includes(h) ? 'checked' : ''}> ${esc(h)}</label>`).join('') || '<span class="gris fino">Defínelas en Ajustes</span>'}</div></div>
    <div><h3>No puede trabajar</h3><div class="tabla"><table class="matriz"><tr><th></th>${DIAS.map((d) => `<th>${mayus(d)}</th>`).join('')}</tr>${S.tipos.map((t) => `<tr><td>${esc(t.nombre)}</td>${DIAS.map((d, i) => `<td><input type="checkbox" name="nd" value="${i}|${esc(t.id)}" ${((e.noDisponible || {})[i] || []).includes(t.id) ? 'checked' : ''} aria-label="No puede ${DIAS_L[i]}, ${esc(t.nombre)}"></td>`).join('')}</tr>`).join('')}</table></div></div>
    <label class="casilla"><input type="checkbox" name="menor" ${e.menor ? 'checked' : ''}> Es menor de 18 años (sin noches ni horas extra)</label><label class="casilla"><input type="checkbox" name="nocheVoluntaria" ${e.nocheVoluntaria ? 'checked' : ''}> Turno fijo de noche voluntario</label>
    <div class="fila"><button class="pri">Guardar</button>${n ? '' : `<button type="button" data-a="nuevo-codigo" data-id="${e.id}">Cambiar código</button><button type="button" class="mal" data-a="desactivar" data-id="${e.id}">Quitar del equipo</button>`}${cerrar}</div></form>`);
}
const masHoras = (h, tp) => { const m = (aMin(h) + aMin(tp.fin) - aMin(tp.inicio) + 2880) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const entradas = (tp) => { const o = []; for (let m = aMin(tp.entradas[0]); m <= aMin(tp.entradas[1]); m += 30) o.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`); return o.includes(tp.inicio) ? o : [tp.inicio, ...o].sort(); };
const deManana = (tp) => tp.inicio < '12:00';
function dlgHorario() {
  const usada = S.cobertura.filter((c) => c.minimo.some(Boolean) && tipo(c.tipoId)), dias = [0, 1, 2, 3, 4].map((i) => mas(semana, i));
  const op = (tp, v) => entradas(tp).map((h) => `<option value="${h}" ${h === v ? 'selected' : ''}>${h} a ${masHoras(h, tp)}</option>`).join('');
  const celda = (p, man) => usada.filter((c) => c.puestoId === p.id && deManana(tipo(c.tipoId)) === man).map((c) => { const k = `${c.puestoId}|${c.tipoId}`; return `<select data-h="${esc(k)}" aria-label="${esc(p.nombre)}, ${man ? 'mañana' : 'tarde'}">${op(tipo(c.tipoId), S.horario[k] || tipo(c.tipoId).inicio)}</select>`; }).join('');
  const todos = (man) => { const c = usada.find((x) => deManana(tipo(x.tipoId)) === man); return c ? `<select data-todos="${man ? 1 : 0}" aria-label="Todos los puestos, ${man ? 'mañana' : 'tarde'}"><option value="">Cambiar todos</option>${entradas(tipo(c.tipoId)).map((h) => `<option value="${h}">${h} a ${masHoras(h, tipo(c.tipoId))}</option>`).join('')}</select>` : ''; };
  const libres = dias.map((d) => S.festivos.includes(d) ? null : activos().filter((e) => !S.ausencias.some((a) => a.empleadoId === e.id && a.estado === 'aprobada' && a.desde <= d && d <= a.hasta)).length);
  abrir(`<form id="fHorario" class="pila"><h2>Horario del ${rango(semana)}</h2>
    <label style="max-width:16rem">Camiones previstos<input type="number" name="cantidad" min="0" value="${S.volumen ?? ''}"></label>
    <div><h3>Personas disponibles</h3><div class="tabla"><table class="matriz"><tr>${dias.map((d) => `<th>${mayus(diaTxt(d))}</th>`).join('')}</tr><tr>${dias.map((d, i) => { const n = usada.reduce((s, c) => s + c.minimo[i], 0); return `<td>${libres[i] === null ? '<span class="gris">Festivo</span>' : `<b>${libres[i]}</b> de ${n}${libres[i] < n ? `<br><span class="mal fino">${n - libres[i] === 1 ? 'Falta' : 'Faltan'} ${n - libres[i]}</span>` : ''}`}</td>`; }).join('')}</tr></table></div></div>
    <div class="tabla"><table class="horario"><tr><th>Puesto</th><th>Mañana</th><th>Tarde</th></tr><tr><th scope="row">Todos</th><td>${todos(true)}</td><td>${todos(false)}</td></tr>${S.puestos.filter((p) => usada.some((c) => c.puestoId === p.id)).map((p) => `<tr><th scope="row">${esc(p.nombre)}</th><td>${celda(p, true)}</td><td>${celda(p, false)}</td></tr>`).join('')}</table></div>
    <div><h3>Personas a cada hora</h3><div id="porHora"></div></div>
    ${S.publicada ? '<p>Esta semana está publicada. Si cambias alguna hora, vuelve a borrador y el equipo deja de verla hasta que la publiques de nuevo.</p>' : ''}
    <div class="fila"><button class="pri">Guardar horario</button><button type="button" data-a="horario-habitual">Volver al habitual</button>${cerrar}</div></form>`);
  porHora();
}
/** Cuántas personas coinciden en cada hora con las entradas elegidas, para compararlo con la llegada de camiones. */
function porHora() {
  const n = Array(24).fill(0);
  for (const s of $$('#fHorario [data-h]')) { const [p, k] = s.dataset.h.split('|'), c = S.cobertura.find((x) => x.puestoId === p && x.tipoId === k), a = aMin(s.value); let b = aMin(masHoras(s.value, tipo(k))); if (b <= a) b += 1440; for (let h = 0; h < 24; h++) if (a < (h + 1) * 60 && b > h * 60) n[h] += Math.max(...c.minimo); }
  const de = n.findIndex(Boolean), a = 24 - [...n].reverse().findIndex(Boolean), m = Math.max(1, ...n);
  $('#porHora').innerHTML = de < 0 ? '' : `<div class="horas">${n.slice(de, a).map((x, i) => `<span title="De ${de + i}:00 a ${de + i + 1}:00, ${x} personas"><b>${x}</b><i style="height:${(x / m * 3.5).toFixed(2)}rem"></i><small>${de + i}</small></span>`).join('')}</div>`;
}
function dlgAusencia() {
  abrir(`<form id="fAus" class="pila"><h2>Registrar ausencia</h2><label>Persona<select name="empleadoId" required>${activos().map((e) => `<option value="${e.id}">${esc(e.nombre)}</option>`).join('')}</select></label><label>Tipo<select name="tipo"><option value="baja">Baja</option><option value="falta">Falta</option><option value="permiso">Permiso</option><option value="vacaciones">Vacaciones</option><option value="libre">Sin concretar</option></select></label>
    <div class="campos"><label>Desde<input type="date" name="desde" value="${S.hoy}" required></label><label>Hasta<input type="date" name="hasta" value="${S.hoy}" required></label></div><p class="fino gris">Sus turnos de esos días quedan sin asignar. No se avisa a nadie para cubrirlos. Si ya tenía otra ausencia esos días, cuenta la nueva. No anotes diagnósticos ni datos de salud.</p><div class="fila"><button class="pri">Guardar</button>${cerrar}</div></form>`);
}

// ------------------------------------------------------------------ eventos
const A = {
  salir() { token = ''; sessionStorage.removeItem('panel'); location.reload(); },
  async vista(d) { if (dlg.open) dlg.close(); vista = d.v; if (vista === 'horas' || pendiente) { pendiente = false; await cargar(); } else pintar(); scrollTo(0, 0); },
  semana(d) { semana = mas(semana, Number(d.n)); return cargar(); },
  generar: (d) => hacer('generar', { semana, otra: !!d.otra }, () => { const h = S.conflictos.filter((c) => c.nivel === 'hueco').length; return h ? `Cuadrante propuesto. Quedan ${h} turnos sin nadie disponible` : 'Cuadrante propuesto. Todos los turnos cubiertos'; }),
  rotacion: (d) => hacer('rotacion', { semana, accion: d.v }, d.v === 'activar' ? 'Rotación activada' : 'Rotación desactivada. Se usan los puestos habituales'),
  horario: dlgHorario,
  'horario-habitual'() { for (const s of $$('#fHorario [data-h]')) s.value = tipo(s.dataset.h.split('|')[1]).inicio; porHora(); },
  rehacer: () => abrir(`<div class="pila"><h2>¿Aplicar la rotación a esta semana?</h2><p>Se vuelven a repartir los turnos a partir de mañana, también los que cambiaste a mano. Los de festivos se conservan.</p>${S.publicada ? '<p>La semana vuelve a borrador y el equipo deja de verla. Cuando la publiques, cada persona recibirá su nuevo horario.</p>' : ''}<div class="fila"><button class="pri" data-a="rehacer-si">Aplicar la rotación</button>${cerrar}</div></div>`),
  'rehacer-si': () => hacer('rehacer', { semana }, 'Rotación aplicada. Revisa la semana y publícala'),
  vaciar: () => hacer('vaciar', { semana }, 'Borrador vaciado'),
  publicar: (d) => hacer('publicar', { semana, conHuecos: !!d.h }, 'Publicado. El equipo ya tiene su horario'),
  resolver: (d) => hacer('resolver', { semana, id: d.id }, 'Resuelto'),
  'resolver-todo': () => hacer('resolver', { semana, todo: true }, (r) => { const q = S.conflictos.filter((c) => c.nivel !== 'aviso').length; return `${r.resueltos} ${r.resueltos === 1 ? 'cambio aplicado' : 'cambios aplicados'}${q ? `. Quedan ${q} sin solución automática` : ''}`; }),
  turno(d) { const t = S.turnos.find((x) => x.id === d.id) || (S.ofertas.find((o) => o.turnoId === d.id) || {}).turno; if (t) dlgTurno(t); },
  nuevo(d) { const t = S.tipos[0]; if (!t || !S.puestos.length) return decir('Define antes un turno y un puesto en Ajustes', true); 
    // Parte de la plaza que le toca a esa persona en la rotación
    const fila = S.rotacion && S.rotacion.filas.find((x) => x.empleadoId === d.e), [p, k] = ((fila && fila.plazas[0]) || '').split('|'), ok = S.puestos.some((x) => x.id === p) && tipo(k);
    const puestoId = ok ? p : S.puestos[0].id, tp = ok || t, inicio = entradaDe(tp, puestoId, d.f);
    dlgTurno({ fecha: d.f, inicio, fin: masHoras(inicio, tp), pausa: tp.pausa, tipoId: tp.id, puestoId, empleadoId: d.e || null }); },
  elegir(d) { $('#fTurno').elements.empleadoId.value = d.id; $('#fTurno').requestSubmit(); },
  ofertar: (d) => hacer('ofertas', { turnoId: d.id }, 'Oferta enviada'),
  'borrar-turno': (d) => hacer('turnos', { id: d.id, borrar: true }, 'Turno eliminado'),
  ausencia: dlgAusencia, aus: (d) => hacer(`ausencias/${d.id}`, { accion: d.v }, { aprobar: 'Ausencia aprobada', rechazar: 'Solicitud rechazada', anular: 'Ausencia anulada', vista: 'Marcada como vista' }[d.v]),
  oferta: (d) => hacer(`ofertas/${d.id}`, { accion: d.v }, { aprobar: 'Turno cubierto y confirmado', rechazar: 'Buscando a otra persona', cancelar: 'Oferta cancelada' }[d.v]),
  cambio: (d) => hacer(`cambios/${d.id}`, { accion: d.v }, d.v === 'aprobar' ? 'Cambio aprobado' : 'Cambio rechazado'),
  async csv() {
    const r = await fetch(`/api/panel/horas.csv?mes=${mesF}`, { headers: { Authorization: `Bearer ${token}` } }); if (!r.ok) return decir('No se ha podido descargar', true);
    const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = `horas-${mesF}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  persona: (d) => dlgPersona(d.id && E(d.id)),
  async copiar(d) { try { await navigator.clipboard.writeText(`Tu app de turnos: ${location.origin}\nTu código personal: ${d.v}`); decir('Mensaje de acceso copiado'); } catch { decir(`Código: ${d.v}`); } },
  'nuevo-codigo': (d) => hacer(`empleados/${d.id}`, { accion: 'codigo' }, 'Código cambiado. El anterior ya no sirve'),
  'mis-avisos'() {
    abrir(`<form id="fMisAvisos" class="pila"><h2>Tus avisos como responsable</h2><p>Te avisamos cuando alguien comunica una ausencia o pide días, y cuando un cambio o un turno aceptado espera tu aprobación.</p><label>Tu nombre<input name="nombre" maxlength="80" value="${esc(S.responsable?.nombre || '')}"></label>${camposCanales(S.responsable || { canales: {} }, S.canales)}<div class="fila"><button class="pri">Guardar</button>${cerrar}</div></form>`);
  },
  'cuenta-email'() {
    const c = S.cuentas.email;
    abrir(`<form id="fCuenta" data-canal="email" class="pila"><h2>Correo que envía los avisos</h2><p>Usa una cuenta de Gmail solo para esto, no la tuya personal. Necesita la verificación en dos pasos y una <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener">contraseña de aplicación</a> de 16 letras.</p>
      <label>Cuenta de correo<input type="email" name="cuenta" required maxlength="120" autocomplete="off" value="${esc(c?.cuenta || '')}"></label><label>Contraseña de aplicación<input type="password" name="clave" required maxlength="200" autocomplete="new-password"></label>
      <details ${c && c.servidor !== 'smtp.gmail.com' ? 'open' : ''}><summary>No es de Gmail</summary><div class="campos"><label>Servidor de salida (SMTP)<input name="servidor" maxlength="120" placeholder="smtp.empresa.es" value="${esc(c && c.servidor !== 'smtp.gmail.com' ? c.servidor : '')}"></label><label>Puerto<input type="number" name="puerto" min="1" max="65535" value="${c?.puerto || 587}"></label></div></details>
      <p class="gris fino">Enviaremos un correo de prueba a ${S.responsable?.email ? esc(S.responsable.email) : 'esa misma cuenta'}. Solo se guarda si funciona.</p><div class="fila"><button class="pri">Probar y guardar</button>${c ? '<button type="button" class="mal" data-a="quitar-cuenta" data-c="email">Quitar</button>' : ''}${cerrar}</div></form>`);
  },
  'cuenta-whatsapp'() {
    const c = S.cuentas.whatsapp;
    abrir(`<form id="fCuenta" data-canal="whatsapp" class="pila"><h2>WhatsApp que envía los avisos</h2><p>Hace falta una cuenta de WhatsApp Business Platform de la empresa, con un número propio y una plantilla aprobada. Meta cobra cada mensaje. Los tres datos salen de <a href="https://developers.facebook.com/apps" target="_blank" rel="noopener">la app de la empresa en Meta</a>.</p>
      <div class="campos"><label>Identificador del número<input name="numero" required inputmode="numeric" maxlength="30" autocomplete="off" value="${esc(c?.numero || '')}"></label><label>Nombre de la plantilla<input name="plantilla" required maxlength="120" autocomplete="off" value="${esc(c?.plantilla || 'aviso_turno')}"></label><label>Idioma<input name="idioma" required maxlength="10" value="${esc(c?.idioma || 'es')}"></label></div>
      <label>Clave de acceso permanente<input type="password" name="token" required maxlength="1000" autocomplete="new-password"></label><label>Móvil que recibirá la prueba<input type="tel" name="prueba" required maxlength="20" value="${esc(S.responsable?.telefono || '')}"></label>
      <details><summary>Texto de la plantilla</summary><p>Categoría «Utilidad», idioma español:</p><p><b>Hola, {{1}}. Aviso de turnos: {{2}} Consulta los detalles en la app.</b></p></details>
      <p class="gris fino">Solo se guarda si la prueba funciona.</p><div class="fila"><button class="pri">Probar y guardar</button>${c ? '<button type="button" class="mal" data-a="quitar-cuenta" data-c="whatsapp">Quitar</button>' : ''}${cerrar}</div></form>`);
  },
  'quitar-cuenta': (d) => hacer(`cuentas/${d.c}`, { quitar: true }, 'Cuenta quitada. Los avisos siguen saliendo en la app'),
  desactivar(d) { const e = E(d.id); abrir(`<div class="pila"><h2>¿Quitar a ${esc(e.nombre)} del equipo?</h2><p>Sus turnos futuros quedan libres y se borran su email y su teléfono. Sus turnos pasados se conservan para el resumen de horas.</p><div class="fila"><button class="pri" data-a="desactivar-si" data-id="${e.id}">Quitar del equipo</button>${cerrar}</div></div>`); },
  'desactivar-si': (d) => hacer(`empleados/${d.id}`, { accion: 'desactivar' }, 'Ya no está en el equipo'),
  cerrar: () => dlg.close(),
  'mas-tipo': () => { $('#tTipos tbody').insertAdjacentHTML('beforeend', filaTipo({})); tocar(); }, 'mas-puesto': () => { const t = $('#tPuestos'); (t.tBodies[0] || t).insertAdjacentHTML('beforeend', filaPuesto({})); tocar(); },
  'quitar-fila': (_, b) => { b.closest('tr').remove(); tocar(); },
};
const tocar = () => { const f = $('#ajustes'); if (f) f.dataset.tocado = '1'; };
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-a]'); if (!b || b.disabled) return;
  try { await A[b.dataset.a](b.dataset, b); } catch (e) { decir(e.message, true); }
});
document.addEventListener('input', (ev) => { if (ev.target.closest('#ajustes')) tocar(); });
document.addEventListener('change', async (ev) => {
  const x = ev.target, f = x.closest('#fTurno');
  if (x.name === 'desde' && x.form.elements.hasta && x.value > x.form.elements.hasta.value) x.form.elements.hasta.value = x.value;
  if (x.id === 'mes' && x.value) { mesF = x.value; try { await cargar(); } catch (e) { decir(e.message, true); } }
  if (x.dataset.todos && x.value) { for (const s of $$('#fHorario [data-h]')) if (deManana(tipo(s.dataset.h.split('|')[1])) === (x.dataset.todos === '1') && [...s.options].some((o) => o.value === x.value)) s.value = x.value; x.value = ''; }
  if (x.closest('#fHorario') && x.tagName === 'SELECT') porHora();
  if (x.dataset.motivo && x.value) hacer(`motivo/${x.dataset.motivo}`, { tipo: x.value }, 'Motivo guardado');
  if (x.dataset.rot) hacer('rotacion', { semana, empleadoId: x.dataset.rot, plaza: x.value }, 'Rotación actualizada');
  if (x.id === 'volumen') hacer('volumen', { semana, cantidad: x.value }, 'Cantidad guardada');
  if (x.id === 'importar' && x.files[0]) { try { await hacer('importar', JSON.parse(await x.files[0].text()), (r) => `Cargadas ${r.empleados} personas y ${r.turnos} turnos. Revisa y publica`); } catch { decir('El archivo no es una configuración válida', true); } x.value = ''; }
  if (f) {
    if (['franja', 'puestoId', 'inicio'].includes(x.name)) ajustarTurno(f, x.name);
    if (x.name !== 'empleadoId') verCandidatos();
  }
});
document.addEventListener('submit', async (ev) => {
  ev.preventDefault(); const f = ev.target, d = Object.fromEntries(new FormData(f));
  if (f.closest('#acceso')) {
    try { const r = await fetch('/api/panel/entrar', { method: 'POST', body: JSON.stringify({ pin: $('#pin').value }) }), j = await r.json(); if (!r.ok) throw new Error(j.error); token = j.token; sessionStorage.setItem('panel', token); $('#pin').value = ''; await cargar(); } catch (e) { decir(e.message, true); }
  } else if (f.id === 'fTurno') hacer('turnos', { ...d, id: f.dataset.id || undefined }, 'Turno guardado');
  else if (f.id === 'fMisAvisos') hacer('responsable', d, 'Preferencias guardadas');
  else if (f.id === 'fCuenta') { const b = $('button.pri', f); b.disabled = true; b.textContent = 'Enviando la prueba…'; if (!await hacer(`cuentas/${f.dataset.canal}`, d, (r) => `Cuenta guardada. Prueba enviada a ${r.destino}`)) { b.disabled = false; b.textContent = 'Probar y guardar'; } }
  else if (f.id === 'fHorario') hacer('horario', { semana, cantidad: d.cantidad, horas: Object.fromEntries($$('[data-h]', f).map((s) => [s.dataset.h, s.value])) }, (r) => (r.retirada ? 'Horario guardado. Revisa la semana y publícala de nuevo' : 'Horario guardado'));
  else if (f.id === 'fAus') hacer('ausencias', d, (r) => (r.ajustadas.length ? `Ausencia registrada. Sustituye en esos días a: ${r.ajustadas.map((x) => `${TIPO_AUS[x.tipo].toLowerCase()} del ${corta(x.desde)} al ${corta(x.hasta)}`).join(', ')}` : r.liberados ? `Ausencia registrada. ${r.liberados} ${r.liberados === 1 ? 'turno queda' : 'turnos quedan'} sin asignar` : 'Ausencia registrada. No tenía turnos esos días'));

  else if (f.id === 'fPersona') {
    const nd = {}; for (const v of new FormData(f).getAll('nd')) { const i = v.indexOf('|'); (nd[v.slice(0, i)] = nd[v.slice(0, i)] || []).push(v.slice(i + 1)); }
    hacer(f.dataset.id ? `empleados/${f.dataset.id}` : 'empleados', { ...d, habilidades: new FormData(f).getAll('hab'), menor: !!d.menor, fijo: !!d.fijo, nocheVoluntaria: !!d.nocheVoluntaria, noDisponible: nd }, 'Guardado');
  } else if (f.id === 'ajustes') {
    const reglas = {}; for (const i of $$('[name^=r_]', f)) reglas[i.name.slice(2)] = i.type === 'checkbox' ? i.checked : Number(i.value);
    const v = (tr, n) => $(`[name=${n}]`, tr).value;
    const c = { empresa: d.empresa, muelles: d.muelles, muellesCerrados: d.muellesCerrados.split(/[\s,;]+/).filter(Boolean), festivos: d.festivos.split(/[,;\s]+/).filter(Boolean).map((x) => { const [a, m, y] = x.split('/'); return `${y}-${pad(m)}-${pad(a)}`; }), habilidades: d.habilidades.split(','), reglas,
      tipos: $$('#tTipos tr[data-id]').map((tr) => ({ id: tr.dataset.id, nombre: v(tr, 'n'), inicio: v(tr, 'i'), fin: v(tr, 'f'), pausa: v(tr, 'p'), color: v(tr, 'c') })),
      puestos: $$('#tPuestos tr[data-id]').map((tr) => ({ id: tr.dataset.id, nombre: v(tr, 'n'), muelles: v(tr, 'm').split(/[\s,;-]+/).filter(Boolean), refuerzo: $('input[name=r]', tr).checked, habilidades: $$('input:checked:not([name=r])', tr).map((x) => x.value) })) };
    if ($('#tCob')) c.cobertura = $$('#tCob tr[data-p]').map((tr) => ({ puestoId: tr.dataset.p, tipoId: tr.dataset.t, minimo: $$('input', tr).map((i) => Number(i.value)) }));
    // Quitar un puesto, un turno o una cifra por descuido deja muelles sin planificar: se confirma antes
    const plazas = (cob, ps, ts) => cob.filter((x) => ps.some((y) => y.id === x.puestoId) && ts.some((y) => y.id === x.tipoId)).reduce((n, x) => n + x.minimo.reduce((m, y) => m + y, 0), 0);
    const antes = plazas(S.cobertura, S.puestos, S.tipos), ahora = plazas(c.cobertura || S.cobertura, c.puestos, c.tipos), fuera = [...S.puestos.filter((x) => !c.puestos.some((y) => y.id === x.id)), ...S.tipos.filter((x) => !c.tipos.some((y) => y.id === x.id))].map((x) => x.nombre);
    if ((ahora < antes || fuera.length) && !confirm(`${fuera.length ? `Vas a quitar: ${fuera.join(', ')}.\n` : ''}Los turnos de una semana normal pasan de ${antes} a ${ahora}. ¿Guardar los cambios?`)) return;
    delete f.dataset.tocado; if (!await hacer('ajustes', c, 'Ajustes guardados')) tocar();
  }
});
dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); });
if (token) refrescar(); else { $('#acceso').hidden = false; }
escuchar(refrescar); setInterval(refrescar, 60000);
// La rueda del ratón desplaza la página; no debe cambiar la cifra de la casilla activa
document.addEventListener('wheel', () => { const x = document.activeElement; if (x && x.type === 'number') x.blur(); }, { passive: true });
