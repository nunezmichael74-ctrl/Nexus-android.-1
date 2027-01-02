// Muestra las personas necesarias por puesto y, si falta, recupera «Refuerzo de muelles»: 2 personas de mañana y 1 de
// tarde, de lunes a viernes. No toca los demás puestos. Se puede repetir.
// Uso, en turnos/deploy: docker compose exec -T turnos node - < recuperar-refuerzo.js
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
  const esRefuerzo = (p) => p.refuerzo || /refuerzo/i.test(p.nombre);
  if (!s.puestos.some(esRefuerzo)) {
    await api('ajustes', { puestos: [...s.puestos, { id: 'refuerzo', nombre: 'Refuerzo de muelles', muelles: [], refuerzo: true, habilidades: s.habilidades.filter((h) => h === 'Carretilla') }] }, token);
    s = await api('estado', null, token);
  }
  const p = s.puestos.find(esRefuerzo), nuevas = [];
  for (const [manana, n, id] of [[true, 2, 'M7'], [false, 1, 'T12']]) {
    const deFranja = s.tipos.filter((t) => (t.inicio < '12:00') === manana), t = deFranja.find((x) => x.id === id) || deFranja[0];
    if (!t) throw new Error(`No hay ningún turno de ${manana ? 'mañana' : 'tarde'} en Ajustes`);
    if (!s.cobertura.some((c) => c.puestoId === p.id && deFranja.some((x) => x.id === c.tipoId) && suma(c))) nuevas.push({ puestoId: p.id, tipoId: t.id, minimo: [n, n, n, n, n, 0, 0] });
  }
  if (nuevas.length) {
    await api('ajustes', { cobertura: [...s.cobertura.filter((c) => !nuevas.some((x) => x.puestoId === c.puestoId && x.tipoId === c.tipoId)), ...nuevas] }, token);
    ver(await api('estado', null, token), 'DESPUÉS'); console.log('\nREFUERZO RECUPERADO');
  } else console.log('\nEL REFUERZO YA ESTABA: no se ha cambiado nada');
})().catch((e) => { console.log(`\nNO SE HA PODIDO: ${e.message}`); process.exit(1); });
