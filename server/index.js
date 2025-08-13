import express from 'express';
import webpush from 'web-push';
import bodyParser from 'body-parser';
import cors from 'cors';
import fs from 'fs';
const app = express();
app.use(cors());
app.use(bodyParser.json());
// load VAPID keys from file (create them with web-push generate-vapid-keys)
let vapid = { publicKey: '', privateKey: '' };
try { vapid = JSON.parse(fs.readFileSync('./vapid.json','utf8')); } catch(e){ console.log('vapid.json missing, generate with web-push'); }
if(vapid.publicKey) {
  webpush.setVapidDetails('mailto:you@example.com', vapid.publicKey, vapid.privateKey);
}
const SUBS_FILE = './subs.json';
function loadSubs(){ try{ return JSON.parse(fs.readFileSync(SUBS_FILE,'utf8')); }catch(e){ return []; } }
function saveSubs(s){ fs.writeFileSync(SUBS_FILE, JSON.stringify(s,null,2)); }
app.get('/vapidPublicKey', (req,res)=>{ res.json({ publicKey: vapid.publicKey }); });
app.post('/subscribe', (req,res)=>{
  const sub = req.body;
  const subs = loadSubs();
  // avoid duplicates
  if(!subs.find(s=>JSON.stringify(s)==JSON.stringify(sub))) subs.push(sub);
  saveSubs(subs);
  res.json({ success: true });
});
app.post('/trigger', async (req,res)=>{
  const { title='FocusFlow', body='Time is up' } = req.body||{};
  const subs = loadSubs();
  const payload = JSON.stringify({ title, body });
  const results = [];
  for(const s of subs){
    try{ await webpush.sendNotification(s, payload); results.push({ok:true}); }catch(e){ results.push({ok:false, error:e.message}); }
  }
  res.json({ sent: results.length, results });
});
const PORT = process.env.PORT || 4000;
app.listen(PORT, ()=> console.log('Push server listening on', PORT));
