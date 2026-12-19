import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import {createHash} from 'node:crypto';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const projectDir = import.meta.dirname;
          const distDir = path.resolve(projectDir, 'dist');
          const srcAssets = path.resolve(projectDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
            const files = ['/', '/index.html', '/preview-data/quran.json', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/assets/aistudio/Screenshot_________________Gallery_0812a60d.jpg', ...fs.readdirSync(path.join(distDir,'assets')).filter(f=>fs.statSync(path.join(distDir,'assets',f)).isFile()).map(f=>'/assets/'+f), ...fs.readdirSync(path.join(distAssets,'images')).map(f=>'/src/assets/images/'+f)];
            const version=createHash('sha256').update(JSON.stringify(files)+fs.readFileSync(path.join(distDir,'index.html'),'utf8')+fs.readFileSync(path.join(distDir,'manifest.webmanifest'),'utf8')+fs.readFileSync(path.join(projectDir,'vite.config.ts'),'utf8')).digest('hex').slice(0,12);
            fs.writeFileSync(path.join(distDir,'sw.js'), `const CACHE='noon-shell-${version}', ASSETS=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('noon-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('notificationclick',e=>{e.notification.close();const url=new URL(e.notification.data?.url||'/',self.location.origin);if(url.origin!==self.location.origin)return;e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async clients=>{for(const client of clients){if('focus' in client){await client.navigate(url.href);return client.focus();}}return self.clients.openWindow(url.href);}));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;if(u.pathname.startsWith('/bayan-data/')){e.respondWith(caches.open('bayan-corpus-2005-2026-v1').then(async c=>{const hit=await c.match(u.pathname);if(hit){const range=e.request.headers.get('range');if(!range)return hit;const m=/^bytes=(\\d+)-(\\d*)$/.exec(range);if(m){const b=await hit.blob();const start=Number(m[1]),end=Math.min(m[2]?Number(m[2]):b.size-1,b.size-1);if(start>=b.size||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+b.size}});return new Response(b.slice(start,end+1),{status:206,headers:{'Content-Type':hit.headers.get('content-type')||'application/pdf','Content-Range':'bytes '+start+'-'+end+'/'+b.size,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});}return hit;}const res=await fetch(e.request);if(res.ok&&res.status===200)await c.put(u.pathname,res.clone()).catch(()=>{});return res;}));return;}if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('/index.html')));return;}if(ASSETS.includes(u.pathname))e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));});`);
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      allowedHosts: ['.southcentralus.adcproxy.io'],
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
