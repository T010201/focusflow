self.addEventListener('push', function(event) {
  let data = {};
  try { data = event.data.json(); } catch (e) { data = { title: 'FocusFlow', body: 'Сессия окончена!' }; }
  const title = data.title || 'FocusFlow';
  const options = { body: data.body || '', tag: 'focusflow', renotify: true };
  event.waitUntil(self.registration.showNotification(title, options).then(()=>{
    self.clients.matchAll({ includeUncontrolled: true, type: 'window' }).then(cList => {
      cList.forEach(c => c.postMessage({ type: 'push', playSound: true, data }));
    });
  }));
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then(clientList => {
    if (clientList.length > 0) return clientList[0].focus();
    return self.clients.openWindow('/');
  }));
});