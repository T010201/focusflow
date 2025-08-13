import React, { useEffect, useRef, useState } from 'react';

const SERVER = 'http://localhost:4000';

function useWebSocket(user) {
  const wsRef = useRef(null);
  useEffect(() => {
    const ws = new WebSocket((location.protocol === 'https:' ? 'wss' : 'ws') + '://' + (location.hostname || 'localhost') + ':4000');
    wsRef.current = ws;
    ws.addEventListener('open', () => {
      ws.send(JSON.stringify({ type: 'join', user: user || '__broadcast__' }));
    });
    ws.addEventListener('message', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.type === 'theme') {
          window.applyRemoteTheme && window.applyRemoteTheme(data.theme);
        }
      } catch (err) { console.error(err); }
    });
    return () => { try { ws.close(); } catch(e){} };
  }, [user]);
  const sendTheme = (theme) => {
    if (wsRef.current && wsRef.current.readyState === 1) wsRef.current.send(JSON.stringify({ type: 'theme', theme }));
  };
  return { sendTheme };
}

export default function App() {
  const [theme, setTheme] = useState(localStorage.getItem('ff:theme') || 'light');
  const [user, setUser] = useState(localStorage.getItem('ff:user') || '');
  const { sendTheme } = useWebSocket(user);

  const audioRef = useRef(null);

  useEffect(() => {
    audioRef.current = new Audio('/alarm.wav'); audioRef.current.loop = true;
    // handle messages from service worker to play sound
    navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', (ev) => {
      const d = ev.data;
      if (d && d.type === 'push' && d.playSound) {
        try { audioRef.current.volume = 1.0; audioRef.current.play(); } catch(e){}
      }
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('ff:theme', theme);
  }, [theme]);

  // expose applyRemoteTheme for WS messages
  useEffect(() => { window.applyRemoteTheme = (t) => { setTheme(t); }; return () => { window.applyRemoteTheme = null }; }, []);

  async function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    sendTheme(next);
  }

  async function subscribePush() {
    if (!('serviceWorker' in navigator)) return alert('Service Worker not supported');
    const reg = await navigator.serviceWorker.ready;
    // ask permission
    const p = await Notification.requestPermission();
    if (p !== 'granted') return alert('Notification permission not granted');
    // get vapid key
    const resp = await fetch(SERVER + '/vapidPublicKey');
    const j = await resp.json();
    const key = j.publicKey;
    if (!key) return alert('VAPID key not configured on server');
    // subscribe
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
    // send to server
    await fetch(SERVER + '/subscribe', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(sub) });
    alert('Subscribed to push on server');
  }

  return (
    <div style={{ padding: 20, fontFamily: 'Inter, sans-serif' }}>
      <h1>FocusFlow — Minimal Full</h1>
      <div style={{ marginTop: 12 }}>
        <label>Username (for theme sync): <input value={user} onChange={(e)=>{ setUser(e.target.value); localStorage.setItem('ff:user', e.target.value); }} /></label>
      </div>
      <div style={{ marginTop:12 }}>
        <button onClick={toggleTheme}>Toggle Theme (Current: {theme})</button>
        <button onClick={subscribePush} style={{ marginLeft: 8 }}>Subscribe Push</button>
      </div>
      <p style={{ marginTop:12 }}>Install as PWA for better background behavior. Allow notifications.</p>
    </div>
  );
}

// helper
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) { outputArray[i] = rawData.charCodeAt(i); }
  return outputArray;
}
