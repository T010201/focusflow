Server setup:
1. In server folder run: npm install
2. Generate VAPID keys (install web-push globally or use npx):
   npx web-push generate-vapid-keys --json > vapid.json
3. Start server: node index.js
4. The server exposes /vapidPublicKey, /subscribe and /trigger endpoints.
   Client will POST subscription to /subscribe. To send push to all: POST /trigger {title, body}.
