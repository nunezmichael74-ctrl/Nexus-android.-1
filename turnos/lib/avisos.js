'use strict';
/*
 * Envío de avisos: push web, email (SMTP) y WhatsApp (Cloud API oficial de Meta).
 * El email y WhatsApp personales solo se usan si el propio empleado los activa en su app.
 * Las cuentas que envían se guardan desde el panel en canales.json, o llegan por variables de entorno.
 */
const fs = require('fs');
const path = require('path');
const webpush = require('web-push');

// Solo se llama a servicios push conocidos (evita que el servidor visite URLs arbitrarias).
const HOSTS = [/(^|\.)push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
function suscripcionValida(sub) {
  try {
    if (!sub || typeof sub.endpoint !== 'string' || !sub.keys || !sub.keys.p256dh || !sub.keys.auth || JSON.stringify(sub).length > 2000) return false;
    const u = new URL(sub.endpoint);
    return u.protocol === 'https:' && (!!process.env.PUSH_ALLOW_ANY || HOSTS.some((re) => re.test(u.hostname)));
  } catch { return false; }
}

module.exports = function canales(dir) {
  const fichero = path.join(dir, 'vapid.json');
  let vapid;
  if (fs.existsSync(fichero)) vapid = JSON.parse(fs.readFileSync(fichero, 'utf8'));
  else { vapid = webpush.generateVAPIDKeys(); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(fichero, JSON.stringify(vapid), { mode: 0o600 }); }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || process.env.PUBLIC_URL || 'mailto:turnos@example.invalid', vapid.publicKey, vapid.privateKey);

  const fCuentas = path.join(dir, 'canales.json'), E = process.env;
  let cuentas = fs.existsSync(fCuentas) ? JSON.parse(fs.readFileSync(fCuentas, 'utf8')) : {};
  const transporte = (c) => require('nodemailer').createTransport({ host: c.servidor, port: c.puerto, secure: c.puerto === 465, requireTLS: c.puerto !== 465 && !E.SMTP_SIN_TLS,
    auth: { user: c.cuenta, pass: c.clave }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000 });
  let smtp, wa;
  function preparar() {
    smtp = cuentas.email ? { t: transporte(cuentas.email), de: cuentas.email.cuenta } : E.SMTP_URL ? { t: require('nodemailer').createTransport(E.SMTP_URL), de: E.EMAIL_FROM || 'turnos@example.invalid' } : null;
    wa = cuentas.whatsapp || (E.WHATSAPP_TOKEN && E.WHATSAPP_PHONE_ID && E.WHATSAPP_TEMPLATE ? { token: E.WHATSAPP_TOKEN, numero: E.WHATSAPP_PHONE_ID, plantilla: E.WHATSAPP_TEMPLATE, idioma: E.WHATSAPP_LANG || 'es' } : null);
  }
  preparar();
  let cola = Promise.resolve(); // los correos salen de uno en uno: Gmail corta muchas conexiones a la vez

  async function push(e, a) {
    if (!e.push) return 'sin activar';
    try {
      await webpush.sendNotification(e.push, JSON.stringify({ title: a.titulo, body: a.texto, url: a.url || '/', tag: a.id }), { TTL: 86400, urgency: 'high', timeout: 10000 });
      return 'enviado';
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) { e.push = null; return 'caducado'; }
      console.warn('push:', err.statusCode || err.message); return 'error';
    }
  }
  async function email(e, a, empresa) {
    if (!e.canales.email) return 'sin activar';
    if (!smtp) return 'sin configurar';
    if (!e.email) return 'sin dirección';
    const envio = cola.then(() => mandarEmail(smtp, e, a, empresa)); cola = envio.catch(() => {});
    try { await envio; return 'enviado'; } catch (err) { console.warn('email:', err.code || err.message); return 'error'; }
  }
  const mandarEmail = (s, e, a, empresa) => s.t.sendMail({ from: /</.test(s.de) ? s.de : { name: empresa, address: s.de }, to: e.email, subject: `${empresa}: ${a.titulo}`,
    text: `Hola, ${e.nombre.split(' ')[0]}:\n\n${a.texto}${E.PUBLIC_URL ? `\n\nAbrir la app: ${E.PUBLIC_URL}${a.url || ''}` : ''}` });
  // Meta exige una plantilla aprobada para escribir primero. La plantilla lleva dos variables:
  // {{1}} = nombre del empleado y {{2}} = texto del aviso.
  async function whatsapp(e, a) {
    if (!e.canales.whatsapp) return 'sin activar';
    if (!wa) return 'sin configurar';
    if (numeroWa(e.telefono).length < 9) return 'sin teléfono';
    try { await mandarWhatsapp(wa, e, a); return 'enviado'; } catch (err) { console.warn('whatsapp:', err.code || err.message); return 'error'; }
  }
  const numeroWa = (t) => { const n = String(t || '').replace(/\D/g, '').replace(/^00/, ''); return n.length === 9 ? '34' + n : n; };
  async function mandarWhatsapp(w, e, a) {
    const res = await fetch(`${E.WHATSAPP_API || 'https://graph.facebook.com/v24.0'}/${w.numero}/messages`, {
      method: 'POST', signal: AbortSignal.timeout(10000),
      headers: { Authorization: `Bearer ${w.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: numeroWa(e.telefono), type: 'template',
        template: { name: w.plantilla, language: { code: w.idioma },
          components: [{ type: 'body', parameters: [e.nombre.split(' ')[0], `${a.titulo}. ${a.texto}`].map((text) => ({ type: 'text', text: text.replace(/\s+/g, ' ').slice(0, 900) })) }] } }),
    });
    if (!res.ok) { const d = await res.json().catch(() => ({})); throw Object.assign(new Error(`HTTP ${res.status}`), { code: (d.error && d.error.code) || res.status }); }
  }
  /** Causa de un fallo al probar una cuenta, en palabras del responsable. */
  function causa(canal, err) {
    if (canal === 'email') return err.code === 'EAUTH' ? 'El correo no acepta la contraseña. En Gmail no sirve la normal: crea una «contraseña de aplicación» y cópiala entera'
      : ['ETIMEDOUT', 'ESOCKET', 'ECONNECTION', 'EDNS', 'ECONNREFUSED', 'ENOTFOUND', 'ETLS'].includes(err.code) ? 'No se puede conectar con el servidor de correo. Comprueba el servidor y el puerto (587)' : 'El servidor de correo ha rechazado la prueba. Comprueba las direcciones';
    return { 190: 'La clave de acceso de Meta no es válida o ha caducado', 100: 'Meta no reconoce el identificador del número', 132000: 'La plantilla debe tener dos variables: {{1}} y {{2}}', 132001: 'No existe esa plantilla aprobada en ese idioma', 131030: 'Ese móvil no está autorizado en el número de pruebas de Meta', 131042: 'Falta el método de pago en la cuenta de WhatsApp' }[err.code] || `WhatsApp ha rechazado la prueba (código ${err.code || 'sin conexión'})`;
  }
  return {
    clavePublica: vapid.publicKey,
    get disponibles() { return { push: true, email: !!smtp, whatsapp: !!wa }; },
    /** Para el panel: nunca incluye la contraseña ni la clave. */
    get cuentas() { const c = cuentas.email, w = cuentas.whatsapp; return { email: c ? { cuenta: c.cuenta, servidor: c.servidor, puerto: c.puerto } : null, whatsapp: w ? { numero: w.numero, plantilla: w.plantilla, idioma: w.idioma } : null }; },
    /** Prueba la cuenta con un envío real y solo la guarda si funciona. Con `cuenta` nula, la quita. */
    async configurar(canal, cuenta, destino, empresa) {
      if (cuenta) {
        const a = { titulo: 'Prueba de avisos', texto: 'Los avisos de turnos ya funcionan por este medio.', url: '/panel' };
        try { if (canal === 'email') await mandarEmail({ t: transporte(cuenta), de: cuenta.cuenta }, destino, a, empresa); else await mandarWhatsapp(cuenta, destino, a); }
        catch (err) { console.warn(`prueba ${canal}:`, err.code || err.message); return causa(canal, err); }
      }
      cuentas = { ...cuentas, [canal]: cuenta || undefined };
      fs.writeFileSync(fCuentas + '.tmp', JSON.stringify(cuentas), { mode: 0o600 }); fs.renameSync(fCuentas + '.tmp', fCuentas); preparar();
      return null;
    },
    async enviar(e, a, empresa) {
      const [p, m, w] = await Promise.all([push(e, a), email(e, a, empresa), whatsapp(e, a)]);
      return { push: p, email: m, whatsapp: w };
    },
  };
};
module.exports.suscripcionValida = suscripcionValida;
