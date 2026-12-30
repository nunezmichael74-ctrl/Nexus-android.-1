'use strict';
/*
 * Rotación semanal. Las plazas (puesto + turno) forman un anillo y cada persona avanza una por semana.
 * El anillo alterna mañana y tarde y cambia de puesto en cada paso. Con plazas impares, una persona
 * por semana repite mañana (o tarde), y con el tiempo todas pasan por todas las plazas.
 * Quien tiene puesto fijo queda fuera del anillo. Si su turno no está fijado, alterna mañana y tarde en
 * su puesto, y el anillo lleva «=id»: la plaza que esa persona deja libre esa semana.
 * Las semanas se dan como número de día de su lunes. Una plaza es «puesto|turno|n» o «reserva||n».
 */
const deManana = (tipo) => tipo.inicio < '12:00';
const mod = (a, n) => ((a % n) + n) % n;
const semanasDesde = (rot, lunes) => Math.round((lunes - rot.desde) / 7);

/** Plaza real de un elemento del anillo en la semana w. */
const real = (rot, x, w) => (x[0] === '=' ? rot.fijos[x.slice(1)][mod(w + 1, 2)] : x);
const anilloDe = (rot, lunes) => rot.anillo.map((x) => real(rot, x, semanasDesde(rot, lunes)));

/** Plaza de cada persona esa semana: Map id -> «puesto|turno|n». */
function plazas(rot, lunes) {
  const n = rot.anillo.length, w = semanasDesde(rot, lunes), out = new Map(Object.entries(rot.quien).map(([id, i]) => [id, real(rot, rot.anillo[mod(i + w, n)], w)]));
  for (const [id, ks] of Object.entries(rot.fijos || {})) out.set(id, ks.length ? ks[mod(w, ks.length)] : 'reserva||0');
  return out;
}

/** Crea la rotación en la semana `lunes`. `preferida(empleado)` devuelve sus plazas preferidas, por orden. */
function crear(estado, lunes, preferida) {
  const usados = estado.puestos.filter((p) => estado.cobertura.some((c) => c.puestoId === p.id && c.minimo.some(Boolean)));
  // Quien no tiene la habilidad de ningún puesto no ocupa plaza
  const gente = estado.empleados.filter((e) => e.activo !== false && usados.some((p) => (p.habilidades || []).every((h) => (e.habilidades || []).includes(h))));
  const manana = new Map(estado.tipos.map((t) => [t.id, deManana(t)])), franja = (k) => manana.get(k.split('|')[1]);
  const pref = new Map(gente.map((e) => [e.id, preferida(e)]));
  let todas = [];
  for (const c of estado.cobertura) if (manana.has(c.tipoId) && estado.puestos.some((p) => p.id === c.puestoId))
    for (let k = 0; k < Math.max(0, ...c.minimo); k++) todas.push(`${c.puestoId}|${c.tipoId}|${k}`);

  // 1) Puestos fijos
  const fijos = {}, huecoDe = new Map(); // plaza -> «=id» que la sustituye en el anillo
  for (const e of gente) if (e.fijo && e.puestoHabitual) {
    const suyas = todas.filter((k) => !huecoDe.has(k) && k.startsWith(`${e.puestoHabitual}|${e.tipoHabitual ? `${e.tipoHabitual}|` : ''}`));
    const m = suyas.find((k) => franja(k)), t = suyas.find((k) => !franja(k)), antes = (pref.get(e.id)[0] || '');
    if (!e.tipoHabitual && m && t) {
      fijos[e.id] = antes && franja(antes) === false ? [t, m] : [m, t];
      todas = todas.filter((k) => k !== m); huecoDe.set(t, `=${e.id}`);
      continue;
    }
    // Segunda persona fija en el mismo puesto: hace el turno contrario a la primera
    const otra = !e.tipoHabitual && !suyas.length && [...huecoDe].find(([k]) => todas.includes(k) && k.startsWith(`${e.puestoHabitual}|`));
    if (otra) { fijos[e.id] = [...fijos[otra[1].slice(1)]].reverse(); todas = todas.filter((k) => k !== otra[0]); continue; }
    fijos[e.id] = suyas.slice(0, 1); todas = todas.filter((k) => k !== suyas[0]);
  }

  // 2) Anillo. Se desfasan las tardes media vuelta: así el paso siguiente nunca es el mismo muelle en el otro turno
  const rotan = gente.filter((e) => !fijos[e.id]), a = todas.filter(franja), b = todas.filter((k) => !franja(k)), giro = Math.floor(b.length / 2);
  const tardes = [...b.slice(giro), ...b.slice(0, giro)], an = [];
  for (let i = 0; i < Math.max(a.length, tardes.length); i++) { if (a[i]) an.push(a[i]); if (tardes[i]) an.push(huecoDe.get(tardes[i]) || tardes[i]); }
  for (let k = 0; an.length < rotan.length; k++) an.push(`reserva||${k}`);
  const rot = { desde: lunes, anillo: an, quien: {}, fijos }, ya = anilloDe(rot, lunes), libres = new Set(ya);

  // 3) Punto de partida de cada persona
  const refuerzo = new Set(estado.puestos.filter((p) => p.refuerzo).map((p) => p.id));
  const dar = (e, k) => { rot.quien[e.id] = ya.indexOf(k); libres.delete(k); };
  for (let v = 0; v < Math.max(0, ...rotan.map((e) => pref.get(e.id).length)); v++) for (const e of rotan) {
    const p = pref.get(e.id)[v]; if (rot.quien[e.id] !== undefined || !p) continue;
    const k = libres.has(p) ? p : [...libres].find((x) => x.startsWith(p.slice(0, p.lastIndexOf('|') + 1)));
    if (k) dar(e, k);
  }
  // El resto ocupa lo que queda: si puede, en el mismo turno que hacía; primero muelles, después refuerzo y reserva
  const nivel = (k) => (k.startsWith('reserva|') ? 2 : refuerzo.has(k.split('|')[0]) ? 1 : 0);
  for (const e of rotan) if (rot.quien[e.id] === undefined) {
    const p = pref.get(e.id)[0], otro = (k) => (p && franja(p) !== undefined && franja(k) !== franja(p) ? 1 : 0);
    dar(e, [...libres].sort((x, y) => otro(x) - otro(y) || nivel(x) - nivel(y))[0]);
  }
  return rot;
}

/** Pone a una persona en una plaza esa semana; quien la tuviera pasa a la suya. */
function mover(rot, id, plaza, lunes) {
  const n = rot.anillo.length, i = anilloDe(rot, lunes).indexOf(plaza);
  if (i < 0 || rot.quien[id] === undefined) return false;
  const destino = mod(i - semanasDesde(rot, lunes), n), otro = Object.keys(rot.quien).find((x) => mod(rot.quien[x], n) === destino);
  if (otro) rot.quien[otro] = rot.quien[id];
  rot.quien[id] = destino;
  return true;
}

/** Lo que define la rotación sin contar en qué punto está: sirve para saber si hay que rehacerla. */
const forma = (rot) => JSON.stringify([rot.anillo, Object.keys(rot.quien).sort(), Object.entries(rot.fijos || {}).map(([id, k]) => [id, ...[...k].sort()]).sort()]);

module.exports = { plazas, crear, mover, forma, anilloDe, deManana };
