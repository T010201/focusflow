FocusFlow - Full package (client + server)
Features:
- Theme toggle (light/dark) saved locally and synced in real-time across devices via WebSocket
- PWA support (installable)
- Push notifications via Web Push (server) and Service Worker (client)
- Alarm sound (plays when notification received and client is open)
- Auto-push scheduling on server per subscription (demo)

Quick start (development):
1) Generate VAPID keys for push (server):
   cd server
   npm install
   npx web-push generate-vapid-keys --json > vapid.json
2) Install server deps and start server:
   cd server
   npm install
   node index.js
   (Server listens on http://localhost:4000)
3) Start client:
   cd client
   npm install
   npm run dev
   (Client runs at http://localhost:5173)
4) In browser open http://localhost:5173, allow notifications and subscribe push, try theme sync between devices (use same username or leave blank to broadcast).

Notes:
- For production use HTTPS and persistent DB for subscriptions; this is a demo.
- iOS has limited web push support; Android/Chrome works best.
