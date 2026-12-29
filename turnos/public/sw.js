/* Recibe los avisos push. No guarda nada en caché: el horario siempre se pide al servidor. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* aviso sin datos */ }
  e.waitUntil(self.registration.showNotification(d.title || 'Mis turnos', { body: d.body || 'Hay novedades en tu cuadrante', tag: d.tag, icon: '/icono-192.png', badge: '/icono-192.png', data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const url = e.notification.data.url;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) => { const c = cs.find((x) => new URL(x.url).pathname === '/'); return c ? c.navigate(url).then((w) => (w || c).focus()).catch(() => c.focus()) : self.clients.openWindow(url); }));
});
