const CACHE = 'daman-v51';
const FILES = ['./','./index.html','./manifest.json','./config.json','./icon-192.png','./icon-512.png','./icon-maskable-192.png','./icon-maskable-512.png','./apple-touch-icon.png','./logo-daman.png','./items.json'];

/* كل ملف لوحده: لو ملف واحد ناقص، التثبيت مايفشلش كله */
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(FILES.map(u => c.add(new Request(u, {cache:'reload'})).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function offlinePage(){
  return new Response(
    '<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>حسابات ضمان</title>'+
    '<body style="font-family:system-ui,Tahoma,Arial;padding:28px;text-align:center;background:#eef1f5;color:#111827">'+
    '<h2 style="color:#0f7b3e">مفيش نت</h2>'+
    '<p>افتح البرنامج والنت شغال مرة واحدة، وبعد كده هيفتح من غير نت.</p>'+
    '<p><button onclick="location.reload()" style="padding:12px 22px;border:0;border-radius:12px;background:#0f7b3e;color:#fff;font-size:16px">جرب تاني</button></p>'+
    '</body></html>',
    {headers:{'Content-Type':'text/html;charset=utf-8'}}
  );
}

/* الصفحة نفسها: نحاول النت بسرعة، ولو مفيش نت نرجّع النسخة المحفوظة فورًا */
async function handleNavigate(req){
  try{
    const ctrl = new AbortController();
    const timer = setTimeout(() => { try{ ctrl.abort(); }catch(_){} }, 4000);
    const resp = await fetch(req, {signal: ctrl.signal});
    clearTimeout(timer);
    if (resp && resp.ok){
      const copy = resp.clone();
      caches.open(CACHE).then(c => c.put('./index.html', copy)).catch(() => {});
      return resp;
    }
    throw new Error('bad response');
  }catch(err){
    const c = await caches.open(CACHE);
    const hit = (await c.match('./index.html')) || (await c.match('./')) || (await c.match(req));
    return hit || offlinePage();
  }
}

/* باقي الملفات: من الكاش الأول، ولو مش موجودة نجيبها ونحفظها */
async function handleAsset(req){
  const c = await caches.open(CACHE);
  let key = req.url;
  try{ const u = new URL(req.url); key = u.origin + u.pathname; }catch(_){}
  const hit = await c.match(key);
  if (hit) return hit;
  try{
    const resp = await fetch(req);
    if (resp && resp.ok && resp.type === 'basic'){ c.put(key, resp.clone()).catch(() => {}); }
    return resp;
  }catch(err){
    return new Response('', {status: 504, statusText: 'offline'});
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let u;
  try{ u = new URL(req.url); }catch(_){ return; }
  if (u.origin !== location.origin) return;
  if (req.mode === 'navigate'){ e.respondWith(handleNavigate(req)); return; }
  e.respondWith(handleAsset(req));
});
