self.addEventListener('push', function(event) {
  let data = {};
  try { data = event.data.json(); } catch(e) { data = { title: 'FocusFlow', body: 'Time is up' }; }
  const title = data.title || 'FocusFlow';
  const options = { body: data.body || '', tag: 'focusflow' };
  event.waitUntil(self.registration.showNotification(title, options));
});