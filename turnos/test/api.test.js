'use strict';
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'), fs = require('fs'), path = require('path'), http = require('http'), https = require('https'), net = require('net'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const ece = require('http_ece');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'turnos-'));
Object.assign(process.env, { DATA_DIR: dir, PLANTILLA: 'vacia', ADMIN_PIN: '987654', PUSH_ALLOW_ANY: '1', NODE_TLS_REJECT_UNAUTHORIZED: '0', TZ: 'Europe/Madrid', EMAIL_FROM: 'turnos@ejemplo.es', WHATSAPP_TOKEN: 'tok', WHATSAPP_PHONE_ID: '555', WHATSAPP_TEMPLATE: 'aviso_turno' });
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=localhost', '-days', '1', '-keyout', path.join(dir, 'k.pem'), '-out', path.join(dir, 'c.pem')], { stdio: 'ignore' });

const pushes = [], correos = [], whats = [];
const cuerpo = (req, fn) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => fn(Buffer.concat(c))); };
const sPush = https.createServer({ key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem')) }, (req, res) => cuerpo(req, (b) => { pushes.push(b); res.writeHead(201).end(); }));
const sWa = http.createServer((req, res) => cuerpo(req, (b) => { whats.push({ url: req.url, auth: req.headers.authorization, b: JSON.parse(b) }); res.writeHead(200).end('{}'); }));
const sSmtp = net.createServer((s) => { // SMTP mínimo
  let datos = false, buf = ''; s.write('220 x\r\n');
  s.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\r\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 2);
    if (datos) { if (l === '.') { datos = false; s.write('250 ok\r\n'); } else correos[correos.length - 1] += l + '\n'; } else if (/^DATA/i.test(l)) { datos = true; correos.push(''); s.write('354 go\r\n'); } else if (/^QUIT/i.test(l)) s.end('221 bye\r\n'); else s.write('250 ok\r\n'); } });
  s.on('error', () => {});
});
const escucha = (s) => new Promise((ok) => s.listen(0, '127.0.0.1', () => ok(s.address().port)));
const espera = async (fn) => { for (let i = 0; i < 80; i++) { if (fn()) return; await new Promise((r) => setTimeout(r, 25)); } assert.fail('No llegó a tiempo'); };

const M = require('../lib/motor'), F = require('../lib/fichaje');
let app, url, token, pPush;
const pide = async (ruta, body, cred = token) => { const r = await fetch(`${url}/api/${ruta}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${cred}` }, body: body && JSON.stringify(body) }); const txt = await r.text(); let d; try { d = JSON.parse(txt); } catch { d = txt; } return { s: r.status, d }; };
const ok = async (...a) => { const r = await pide(...a); assert.equal(r.s, 200, JSON.stringify(r.d)); return r.d; };
const hoy = F.fechaLocal(Date.now()), sem = M.sumaDias(M.lunesDe(hoy), 7), f = (d) => M.sumaDias(sem, d);
const est = (s = sem) => ok(`panel/estado?semana=${s}`);
let P = {}; // nombre -> empleado

test.before(async () => {
  pPush = await escucha(sPush); process.env.WHATSAPP_API = `http://127.0.0.1:${await escucha(sWa)}`; process.env.SMTP_URL = `smtp://127.0.0.1:${await escucha(sSmtp)}?ignoreTLS=true`;
  app = require('../server'); url = `http://127.0.0.1:${await escucha(app.server)}`;
});
test.after(() => { for (const s of [app.server, sPush, sWa]) { s.closeAllConnections(); s.close(); } sSmtp.close(); });

test('acceso: PIN, bloqueo tras 6 fallos y rutas protegidas', async () => {
  assert.equal((await pide('panel/estado', null, 'x')).s, 401);
  assert.equal((await pide('yo/estado', null, 'AAAAAAAAAA')).s, 401);
  assert.equal((await pide('panel/entrar', { pin: '1' })).s, 401);
  token = (await ok('panel/entrar', { pin: '987654' })).token;
  for (let i = 0; i < 6; i++) await pide('panel/entrar', { pin: 'no' });
  assert.equal((await pide('panel/entrar', { pin: '987654' })).s, 429);
  assert.equal((await fetch(`${url}/..%2fserver.js`)).status, 404);
  assert.equal((await fetch(`${url}/%2e%2e/data/estado.json`)).status, 404);
  for (const p of ['/', '/panel', '/sw.js', '/app.webmanifest']) assert.equal((await fetch(url + p)).status, 200);
});

test('ajustes: no se puede configurar por debajo del mínimo legal', async () => {
  await ok('panel/ajustes', { empresa: 'Test', habilidades: ['C'], tipos: [{ id: 'M', nombre: 'Mañana', inicio: '06:00', fin: '14:00', pausa: 15 }], puestos: [{ id: 'p', nombre: 'Picking', habilidades: [] }], cobertura: [{ puestoId: 'p', tipoId: 'M', minimo: [1, 1, 1, 1, 1, 0, 0] }] });
  assert.equal((await pide('panel/ajustes', { empresa: 'Otra', reglas: { descansoJornadas: 8 } })).s, 400);
  assert.equal((await est()).empresa, 'Test'); // la acción fallida no deja nada a medias
  for (const nombre of ['Ana', 'Bea', 'Ciro']) await ok('panel/empleados', { nombre, horasSemana: 40, costeHora: 12, email: `${nombre.toLowerCase()}@ejemplo.es`, telefono: '600 111 222' });
  assert.equal((await pide('panel/empleados', { nombre: 'X', horasSemana: 40, email: 'a@b.c, otro@x.es' })).s, 400);
  for (const e of (await est()).empleados) P[e.nombre] = e;
});

const movil = () => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); const auth = crypto.randomBytes(16); return { e, auth, sub: { endpoint: `https://127.0.0.1:${pPush}/x`, keys: { p256dh: e.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } } }; };
const abre = (m, b) => JSON.parse(ece.decrypt(b, { version: 'aes128gcm', privateKey: m.e, authSecret: m.auth }));

test('generar y publicar: bloquea conflictos y avisa por push, email y WhatsApp solo a quien lo activó', async () => {
  const m = movil();
  await ok('panel/generar', { semana: sem });
  let s = await est(); assert.equal(s.turnos.length, 5); assert.equal(s.resumen.faltan, 0);
  assert.equal((await ok('yo/estado', null, P.Ana.codigo)).turnos.length, 0); // el borrador no se ve
  // Fuerza un conflicto a mano: en borrador se admite, pero impide publicar
  await ok('panel/turnos', { fecha: f(0), inicio: '14:00', fin: '22:00', pausa: 15, puestoId: 'p', empleadoId: s.turnos.find((t) => t.fecha === f(1)).empleadoId });
  s = await est(); assert.ok(s.conflictos.some((c) => c.nivel === 'bloqueo'));
  assert.equal((await pide('panel/publicar', { semana: sem })).s, 409);
  await ok('panel/resolver', { semana: sem, todo: true });
  s = await est(); assert.ok(!s.conflictos.some((c) => c.nivel !== 'aviso'));
  // Deja a Ana con el lunes de mañana y a Bea con el resto, para tener un caso conocido
  await ok('panel/vaciar', { semana: sem });
  for (let d = 0; d < 5; d++) await ok('panel/turnos', { fecha: f(d), inicio: '06:00', fin: '14:00', pausa: 15, puestoId: 'p', empleadoId: d ? P.Bea.id : P.Ana.id });
  await ok('yo/push', { suscripcion: m.sub }, P.Ana.codigo); await espera(() => pushes.length === 1); pushes.length = 0;
  await ok('yo/canales', { email: true, whatsapp: true }, P.Ana.codigo);
  await ok('panel/publicar', { semana: sem });
  await espera(() => pushes.length && correos.length && whats.length && /ejemplo/.test(correos[0]));
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(pushes.length + correos.length + whats.length, 3); // Bea no activó nada
  assert.match(abre(m, pushes[0]).body, /lun .*06:00–14:00, Picking/);
  assert.match(correos[0], /To: ana@ejemplo\.es/);
  assert.equal(whats[0].b.to, '34600111222'); assert.equal(whats[0].b.template.components[0].parameters[0].text, 'Ana');
  const y = await ok('yo/estado', null, P.Ana.codigo);
  assert.equal(y.turnos.length, 1); assert.equal(y.equipo.length, 4);
  assert.ok(!JSON.stringify(y).includes(P.Bea.codigo) && !JSON.stringify(y).includes('costeHora'));
  assert.equal((await pide('yo/push', { suscripcion: { endpoint: 'http://interno/x', keys: m.sub.keys } }, P.Ana.codigo)).s, 400);
});

test('publicado: no admite asignaciones que incumplan', async () => {
  const r = await pide('panel/turnos', { fecha: f(0), inicio: '14:00', fin: '22:00', pausa: 15, puestoId: 'p', empleadoId: P.Bea.id });
  assert.equal(r.s, 409); assert.match(r.d.error, /descanso/);
  assert.equal((await est()).turnos.length, 5); // no queda un turno fantasma
});

test('baja: libera, ofrece, el primero que acepta se lo queda y el responsable aprueba', async () => {
  await ok('yo/ausencias', { tipo: 'baja', desde: f(0), hasta: f(0) }, P.Ana.codigo);
  let o = (await est()).ofertas[0]; assert.equal(o.estado, 'abierta');
  assert.deepEqual(o.candidatos.map((c) => c.empleadoId), [P.Ciro.id, P.Bea.id]); // Ciro no tiene horas: va primero
  await ok(`yo/ofertas/${o.id}`, { respuesta: 'aceptar' }, P.Bea.codigo);
  assert.equal((await pide(`yo/ofertas/${o.id}`, { respuesta: 'aceptar' }, P.Ciro.codigo)).s, 409); // llega tarde
  assert.equal((await pide(`yo/ofertas/${o.id}`, { respuesta: 'aceptar' }, P.Ana.codigo)).s, 404);
  await ok(`panel/ofertas/${o.id}`, { accion: 'rechazar' }); // el responsable prefiere a otra persona
  o = (await est()).ofertas[0]; assert.equal(o.estado, 'abierta'); assert.equal(o.turno.empleadoId, null);
  await ok(`yo/ofertas/${o.id}`, { respuesta: 'aceptar' }, P.Ciro.codigo);
  await ok(`panel/ofertas/${o.id}`, { accion: 'aprobar' });
  const s = await est(); assert.equal(s.ofertas[0].estado, 'aprobada'); assert.equal(s.turnos.find((t) => t.fecha === f(0)).empleadoId, P.Ciro.id);
});

test('cambio entre compañeros: valida, acepta el otro y aprueba el responsable', async () => {
  const mio = (await ok('yo/estado', null, P.Bea.codigo)).turnos.find((t) => t.fecha === f(1));
  const { opciones } = await ok(`yo/cambios?turno=${mio.id}`, null, P.Bea.codigo);
  const ciro = opciones.find((x) => x.empleadoId === P.Ciro.id); assert.ok(ciro.cede);
  assert.equal((await pide(`yo/cambios?turno=${mio.id}`, null, P.Ciro.codigo)).s, 409); // no es su turno
  await ok('yo/cambios', { turnoId: mio.id, conId: P.Ciro.id, porTurnoId: ciro.por[0].id }, P.Bea.codigo);
  const c = (await est()).cambios[0];
  assert.equal((await pide(`panel/cambios/${c.id}`, { accion: 'aprobar' })).s, 409); // aún falta el compañero
  assert.equal((await pide(`yo/cambios/${c.id}`, { accion: 'aceptar' }, P.Bea.codigo)).s, 409);
  await ok(`yo/cambios/${c.id}`, { accion: 'aceptar' }, P.Ciro.codigo);
  await ok(`panel/cambios/${c.id}`, { accion: 'aprobar' });
  const s = await est(); assert.equal(s.turnos.find((t) => t.id === mio.id).empleadoId, P.Ciro.id); assert.equal(s.turnos.find((t) => t.fecha === f(0)).empleadoId, P.Bea.id);
});

test('vacaciones: solicitud, aprobación y el cuadrante las respeta', async () => {
  const l2 = M.sumaDias(sem, 7);
  await ok('yo/ausencias', { tipo: 'vacaciones', desde: l2, hasta: M.sumaDias(l2, 6) }, P.Bea.codigo);
  const a = (await est()).ausencias.find((x) => x.estado === 'pendiente');
  await ok(`panel/ausencias/${a.id}`, { accion: 'aprobar' });
  assert.equal((await pide('panel/ausencias', { empleadoId: P.Bea.id, tipo: 'permiso', desde: l2, hasta: l2 })).s, 409);
  await ok('panel/generar', { semana: l2 });
  const s = await est(l2); assert.equal(s.resumen.faltan, 0); assert.ok(!s.turnos.filter((t) => t.fecha >= l2).some((t) => t.empleadoId === P.Bea.id));
});

test('fichaje: orden correcto, corrección con rastro y horas para nómina', async () => {
  const c = P.Ana.codigo;
  assert.equal((await pide('yo/fichar', { tipo: 'salida' }, c)).s, 409);
  await ok('yo/fichar', { tipo: 'entrada' }, c);
  assert.equal((await pide('yo/fichar', { tipo: 'entrada' }, c)).s, 409);
  await ok('yo/fichar', { tipo: 'pausa' }, c); await ok('yo/fichar', { tipo: 'reanudar' }, c); await ok('yo/fichar', { tipo: 'salida' }, c);
  // Mes pasado, semana completa: 5 jornadas de 9 h = 45 h -> 40 ordinarias + 5 extra
  const d = new Date(), mes0 = new Date(d.getFullYear(), d.getMonth() - 1, 8), l = M.lunesDe(F.fechaLocal(+mes0)), ts = (n, h) => { const [y, m, x] = M.sumaDias(l, n).split('-').map(Number); return +new Date(y, m - 1, x, h); };
  assert.equal((await pide('panel/fichajes', { empleadoId: P.Ana.id, entrada: ts(0, 6), salida: ts(0, 15), motivo: '' })).s, 400);
  for (let n = 0; n < 5; n++) await ok('panel/fichajes', { empleadoId: P.Ana.id, entrada: ts(n, 6), salida: ts(n, 15), motivo: 'Fallo del terminal' });
  assert.equal((await pide('panel/fichajes', { empleadoId: P.Ana.id, entrada: ts(0, 10), salida: ts(0, 12), motivo: 'Solapada' })).s, 409);
  const mes = F.fechaLocal(ts(4, 6)).slice(0, 7), fs2 = await ok(`panel/fichajes?mes=${mes}`), n = fs2.nomina.find((x) => x.empleadoId === P.Ana.id);
  if (F.fechaLocal(ts(0, 6)).startsWith(mes)) { assert.equal(n.real, 45 * 60); assert.equal(n.ordinarias, 40 * 60); }
  assert.equal(n.extra, 5 * 60);
  await ok('panel/fichajes', { id: fs2.sesiones[0].id, entrada: fs2.sesiones[0].entrada, salida: fs2.sesiones[0].salida - 3600000, motivo: 'Salió antes' });
  const csv = await ok(`panel/registro.csv?mes=${mes}`); assert.match(csv, /Salió antes \(antes /); assert.match(csv, /;8;/);
  assert.match(await ok(`panel/nomina.csv?mes=${mes}`), /Ana;40;/);
  // El fichero solo crece y se reconstruye igual al reiniciar
  const r2 = new F.Registro(path.join(dir, 'fichajes.jsonl')); assert.deepEqual([...r2.sesiones], [...app.registro.sesiones]);
});

test('quitar a alguien del equipo: anula su código, libera turnos y conserva sus fichajes', async () => {
  await ok(`panel/empleados/${P.Bea.id}`, { accion: 'desactivar' });
  assert.equal((await pide('yo/estado', null, P.Bea.codigo)).s, 401);
  const s = await est(); assert.ok(!s.turnos.some((t) => t.empleadoId === P.Bea.id)); assert.equal(s.empleados.find((e) => e.id === P.Bea.id).email, '');
});
