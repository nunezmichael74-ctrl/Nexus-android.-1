'use strict';
/*
 * Envío de avisos: push web, email (SMTP) y WhatsApp (Cloud API oficial de Meta).
 * El email y WhatsApp personales solo se usan si el propio empleado los activa en su app.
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

  const smtp = process.env.SMTP_URL ? require('nodemailer').createTransport(process.env.SMTP_URL) : null;
  const wa = process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID && process.env.WHATSAPP_TEMPLATE;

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
    try {
      const enlace = process.env.PUBLIC_URL ? `\n\nAbrir la app: ${process.env.PUBLIC_URL}` : '';
      await smtp.sendMail({ from: process.env.EMAIL_FROM || 'turnos@example.invalid', to: e.email, subject: `${empresa}: ${a.titulo}`, text: `Hola, ${e.nombre.split(' ')[0]}:\n\n${a.texto}${enlace}` });
      return 'enviado';
    } catch (err) { console.warn('email:', err.message); return 'error'; }
  }
  // Meta exige una plantilla aprobada para escribir primero. La plantilla lleva dos variables:
  // {{1}} = nombre del empleado y {{2}} = texto del aviso.
  async function whatsapp(e, a) {
    if (!e.canales.whatsapp) return 'sin activar';
    if (!wa) return 'sin configurar';
    const tel = String(e.telefono || '').replace(/\D/g, '');
    if (tel.length < 9) return 'sin teléfono';
    try {
      const res = await fetch(`${process.env.WHATSAPP_API || 'https://graph.facebook.com/v24.0'}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
        method: 'POST', signal: AbortSignal.timeout(10000),
        headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', to: tel.length === 9 ? '34' + tel : tel, type: 'template',
          template: { name: process.env.WHATSAPP_TEMPLATE, language: { code: process.env.WHATSAPP_LANG || 'es' },
            components: [{ type: 'body', parameters: [e.nombre.split(' ')[0], `${a.titulo}. ${a.texto}`].map((text) => ({ type: 'text', text: text.replace(/\s+/g, ' ').slice(0, 900) })) }] } }),
      });
      if (!res.ok) { console.warn('whatsapp:', res.status); return 'error'; }
      return 'enviado';
    } catch (err) { console.warn('whatsapp:', err.message); return 'error'; }
  }
  return {
    clavePublica: vapid.publicKey,
    disponibles: { push: true, email: !!smtp, whatsapp: !!wa },
    async enviar(e, a, empresa) {
      const [p, m, w] = await Promise.all([push(e, a), email(e, a, empresa), whatsapp(e, a)]);
      return { push: p, email: m, whatsapp: w };
    },
  };
};
module.exports.suscripcionValida = suscripcionValida;
