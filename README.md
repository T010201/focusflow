
FocusFlow Ultimate - full upgrade with server push demo.

Quick start (client):
1. Open this folder in VS Code.
2. Run `npm install` (in project root) to install client deps.
3. Run `npm run dev` to start Vite dev server.
4. Open http://localhost:5173/

Server (push) quick start:
1. cd server
2. npm install
3. Generate VAPID keys: `npx web-push generate-vapid-keys --json > vapid.json`
4. Start server: `node index.js`
5. Server listens by default on http://localhost:4000

Client push flow:
- Open client in browser. Allow notifications. Click Subscribe Push.
- Subscribe sends subscription to server (/subscribe).
- Use server /trigger to send push to all subscribers.

Notes:
- For production, serve client over HTTPS and host server publicly. VAPID keys needed.
- iOS Safari has limited support for web push; Android Chrome/Edge support push in PWA.
