'use strict';
/*
 * Rotación semanal. Las plazas (puesto + turno) forman un anillo y cada persona avanza una por semana.
 * El anillo alterna mañana y tarde y cambia de puesto en cada paso. Con plazas impares, una persona
 * por semana repite mañana (o tarde), y con el tiempo todas pasan por todas las plazas.
 * Las semanas se dan como número de día de su lunes. Una plaza es «puesto|turno|n» o «reserva||n».
 */
const deManana = (tipo) => tipo.inicio < '12:00';
const mod = (a, n) => ((a % n) + n) % n;

function anillo(estado, personas) {
  const grupo = [[], []];
  for (const c of estado.cobertura) {
    const tipo = estado.tipos.find((t) => t.id === c.tipoId);
    if (tipo && estado.puestos.some((p) => p.id === c.puestoId))
      for (let k = 0; k < Math.max(0, ...c.minimo); k++) grupo[deManana(tipo) ? 0 : 1].push(`${c.puestoId}|${c.tipoId}|${k}`);
  }
  // Se desfasan las tardes media vuelta: así el paso siguiente nunca es el mismo muelle en el otro turno
  const [a, b] = grupo, giro = Math.floor(b.length / 2), tardes = [...b.slice(giro), ...b.slice(0, giro)], out = [];
  for (let i = 0; i < Math.max(a.length, tardes.length); i++) { if (a[i]) out.push(a[i]); if (tardes[i]) out.push(tardes[i]); }
  for (let k = 0; out.length < personas; k++) out.push(`reserva||${k}`);
  return out;
}

/** Plaza de cada persona esa semana: Map id -> «puesto|turno|n». */
function plazas(rot, lunes) {
  const n = rot.anillo.length, w = Math.round((lunes - rot.desde) / 7);
  return new Map(Object.entries(rot.quien).map(([id, i]) => [id, rot.anillo[mod(i + w, n)]]));
}

/** Crea la rotación en la semana `lunes`. `preferida(empleado)` devuelve sus plazas preferidas, por orden. */
function crear(estado, lunes, preferida) {
  const usados = estado.puestos.filter((p) => estado.cobertura.some((c) => c.puestoId === p.id && c.minimo.some(Boolean)));
  // Quien no tiene la habilidad de ningún puesto no ocupa plaza
  const gente = estado.empleados.filter((e) => e.activo !== false && usados.some((p) => (p.habilidades || []).every((h) => (e.habilidades || []).includes(h)))), an = anillo(estado, gente.length), libres = new Set(an), quien = {};
  const refuerzo = new Set(estado.puestos.filter((p) => p.refuerzo).map((p) => p.id));
  const pref = new Map(gente.map((e) => [e.id, preferida(e)]));
  const dar = (e, k) => { quien[e.id] = an.indexOf(k); libres.delete(k); };
  for (let v = 0; v < Math.max(0, ...[...pref.values()].map((p) => p.length)); v++) for (const e of gente) {
    const p = pref.get(e.id)[v]; if (quien[e.id] !== undefined || !p) continue;
    const k = libres.has(p) ? p : [...libres].find((x) => x.startsWith(p.slice(0, p.lastIndexOf('|') + 1)));
    if (k) dar(e, k);
  }
  // El resto ocupa lo que queda: primero muelles, después refuerzo y reserva
  const nivel = (k) => (k.startsWith('reserva|') ? 2 : refuerzo.has(k.split('|')[0]) ? 1 : 0);
  for (const e of gente) if (quien[e.id] === undefined) dar(e, [...libres].sort((x, y) => nivel(x) - nivel(y))[0]);
  return { desde: lunes, anillo: an, quien };
}

/** Pone a una persona en una plaza esa semana; quien la tuviera pasa a la suya. */
function mover(rot, id, plaza, lunes) {
  const n = rot.anillo.length, w = Math.round((lunes - rot.desde) / 7), i = rot.anillo.indexOf(plaza);
  if (i < 0 || rot.quien[id] === undefined) return false;
  const destino = mod(i - w, n), otro = Object.keys(rot.quien).find((x) => mod(rot.quien[x], n) === destino);
  if (otro) rot.quien[otro] = rot.quien[id];
  rot.quien[id] = destino;
  return true;
}

module.exports = { plazas, crear, mover, deManana };
