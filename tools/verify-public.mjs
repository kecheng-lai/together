// Read-only production checks. Never print mailbox data, cookies or API bodies.
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';

const site = 'https://together-2027.sail-with-earth.workers.dev/';
const root = new URL('../public/', import.meta.url);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const html = (await readFile(new URL('index.html', root), 'utf8'))
  .replace('data-mode="node"', 'data-mode="cloudflare"')
  .replace('<div class="entry">', '<div class="entry" hidden>');
const entry = html.match(/src="(main\.mjs\?v=[\w.-]+)"/)?.[1];
if (!entry) throw Error('Missing release ID');

async function get(path, expected = 200) {
  const res = await fetch(new URL(path, site), { redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { 'Cache-Control':'no-cache', 'User-Agent':'Together-Release/1.0' } });
  if (res.status !== expected) throw Error(path + ' HTTP ' + res.status);
  return res;
}

async function check() {
  const page = await (await get('')).text();
  if (page !== html) throw Error('Cloudflare HTML differs from the public build');
  const files = [entry,'guides.css','voices.webp','duet.mjs','guides.mjs','dialogue.mjs','observatory.mjs',
      'station-lines.mjs','logbook.mjs','sonnet.mjs','airtime.mjs','night-shift.mjs','tour.mjs',
      'dial.mjs','time.mjs','timeline-input.mjs','camera.mjs','lunar-camera.mjs','window/station.js','lanterns.mjs','city-labels.mjs','scene.mjs','passage.mjs','globe.mjs','rendering/earth.mjs','canvas-earth.mjs','clouds.webp','surface.mjs','mailbox.mjs','sky-posts.mjs','location.mjs','mail.css','places/0.bin',
      'motion-v4/controls.js','motion-v4/show.js','motion-v4/arms.js','motion-v4/cast.js',
      ...['badge','uniform','chat-back','chat-face','chat-glasses','chat-hair','chat-star','work-back','work-face','work-hair'].map(key=>'motion-v4/'+key+'.webp'),
      'motion-v4/demo.mp4','window/opening.mjs','window/start.jpg','window/opening.mp4','sound.mjs','window/contact.mp3','window/contact.mjs','window/pair.webp','window/inspect.webp',
      'motion-v5/pencil.js','motion-v5/portrait.js','motion-v5/hands.js','motion-v5/scene.js',
      'motion-v5/controls.js','motion-v5/poses.webp',
      ...['chat-back','chat-face','chat-hair','chat-star','chat-glasses','work-back','work-face',
        'work-hair'].map(key=>'motion-v5/heads/'+key+'.png')];
  // Include external glTF buffers and map fragments. Bound request concurrency.
  const assets = [...files,'credits.txt','moon.mjs',...(await readdir(new URL('museum/',root),{recursive:true}))
    .filter(file=>/\.(bin|jpg|webp|mjs|css|gltf|txt)$/.test(file))
    .map(file=>'museum/'+file.replaceAll('\\','/'))]
  for (let i=0;i<assets.length;i+=4) {
    await Promise.all(assets.slice(i,i+4).map(async path=>{
      const local=await readFile(new URL(path,root))
      const live=await (await get(path)).arrayBuffer()
      if(hash(local)!==hash(new Uint8Array(live)))throw Error('Asset mismatch '+path)
    }))
  }
  // Workers Static Assets canonicalises .html pages to the extensionless path.
  const demo = await (await get('motion-v4')).text();
  if (demo !== await readFile(new URL('motion-v4.html', root), 'utf8'))
    throw Error('Cloudflare motion demo differs from the public build');
  const stage = await (await get('motion-v5')).text();
  if (stage !== await readFile(new URL('motion-v5.html', root), 'utf8'))
    throw Error('Cloudflare v5 stage differs from the public build');
  const contracts = {
    time: data => Number.isFinite(data.now) && data.target === Date.parse('2026-12-31T16:00:00Z'),
    lights: data => Array.isArray(data.events) && Array.isArray(data.places) && Array.isArray(data.stories),
    presence: data => Array.isArray(data.places),
    'mail?box=sky': data => Array.isArray(data.items) && Number.isInteger(data.unread) && Number.isInteger(data.total),
  };
  for (const [path, valid] of Object.entries(contracts)) {
    const res = await get('api/' + path);
    if (!res.headers.get('cache-control')?.includes('no-store') || !valid(await res.json()))
      throw Error('Invalid public contract ' + path);
  }
  for (const path of ['identify','letter']) await get('api/' + path,404);
  console.log('Cloudflare public release verified', site, entry);
}

for (let attempt = 1; ; attempt++) {
  try { await check(); break; }
  catch (error) {
    if (attempt >= 7) throw error;
    console.warn('Rechecking after propagation delay', error.message);
    await pause(5000 * attempt);
  }
}
