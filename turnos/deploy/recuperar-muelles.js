// Muestra las personas necesarias por puesto y recupera los turnos de mañana o de tarde que falten respecto a la
// plantilla de 14 muelles, con su horario original. No cambia los que ya tienen personas. Se puede repetir.
// Uso, en turnos/deploy: docker compose exec -T turnos node - < recuperar-muelles.js
const P = require('./plantillas/almacen-14-muelles.json');
(async () => {
  const api = async (ruta, cuerpo, token) => {
    const r = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/panel/${ruta}`, { method: cuerpo ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token || ''}` }, body: cuerpo && JSON.stringify(cuerpo) });
    const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
  };
  const { token } = await api('entrar', { pin: process.env.ADMIN_PIN });
  const suma = (c) => c.minimo.reduce((a, b) => a + b, 0);
  const ver = (s, titulo) => {
    console.log(`\n${titulo}`); let total = 0;
    for (const p of s.puestos) {
      const cs = s.cobertura.filter((c) => c.puestoId === p.id && suma(c)); total += cs.reduce((a, c) => a + suma(c), 0);
      console.log(`  ${p.nombre}: ${cs.map((c) => `${(s.tipos.find((t) => t.id === c.tipoId) || {}).nombre} [${c.minimo.join(' ')}]`).join(', ') || 'NADIE'}`);
    }
    console.log(`  TOTAL: ${total} turnos por semana`);
  };
  let s = await api('estado', null, token); ver(s, 'ANTES');
  const manana = (t) => t.inicio < '12:00', deP = (id) => P.tipos.find((t) => t.id === id);
  const conGente = (c) => s.cobertura.some((x) => x.puestoId === c.puestoId && suma(x) && s.tipos.some((t) => t.id === x.tipoId && manana(t) === manana(deP(c.tipoId))));
  const faltan = P.cobertura.filter((c) => !conGente(c));
  if (!faltan.length) return console.log('\nNO FALTA NINGÚN TURNO: no se ha cambiado nada');
  const puestos = P.puestos.filter((p) => faltan.some((c) => c.puestoId === p.id) && !s.puestos.some((x) => x.id === p.id)).map((p) => ({ ...p, habilidades: p.habilidades.filter((h) => s.habilidades.includes(h)) }));
  const tipos = P.tipos.filter((t) => faltan.some((c) => c.tipoId === t.id) && !s.tipos.some((x) => x.id === t.id));
  await api('ajustes', {
    tipos: [...s.tipos, ...tipos].sort((x, y) => (x.inicio < y.inicio ? -1 : 1)), puestos: [...s.puestos, ...puestos],
    cobertura: [...s.cobertura.filter((c) => !faltan.some((x) => x.puestoId === c.puestoId && x.tipoId === c.tipoId)), ...faltan],
  }, token);
  s = await api('estado', null, token); ver(s, 'DESPUÉS');
  console.log(`\nRECUPERADO: ${faltan.map((c) => `${s.puestos.find((p) => p.id === c.puestoId).nombre} (${s.tipos.find((t) => t.id === c.tipoId).nombre.toLowerCase()})`).join(', ')}`);
})().catch((e) => { console.log(`\nNO SE HA PODIDO: ${e.message}`); process.exit(1); });
