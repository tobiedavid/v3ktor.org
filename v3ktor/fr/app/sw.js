/* The V3KTOR instrument (French) on v3ktor.org — offline cache. Built by tools/v3ktor/sync.js. Its cache names start with instrumentfr-, and it
   clears only those: never another tool's offline copy (V3KTOR's own sw.js clears every cache on its site, which is right on v3ktor.app
   and wrong here). A new app version changes CACHE, so phones pick it up on the next open with a connection.
   Copyright (C) 2026  Tobie David · SPDX-License-Identifier: AGPL-3.0-or-later · https://github.com/tobiedavid/V3KTOR */
const CACHE='instrumentfr-1.3.1+e837829-6566335c';
const SHELL=["./","index.html","manifest.webmanifest","/v3ktor/icons/icon-180.png","/v3ktor/icons/icon-192.png","/v3ktor/icons/icon-512-maskable.png","/v3ktor/icons/icon-512.png","/v3ktor/icons/icon-64.png","/v3ktor/fonts/bebas-neue-latin-400-normal.woff2","/v3ktor/fonts/cormorant-garamond-latin-300-italic.woff2","/v3ktor/fonts/cormorant-garamond-latin-300-normal.woff2","/v3ktor/fonts/cormorant-garamond-latin-400-italic.woff2","/v3ktor/fonts/cormorant-garamond-latin-400-normal.woff2","/v3ktor/fonts/jetbrains-mono-greek-300-normal.woff2","/v3ktor/fonts/jetbrains-mono-greek-400-normal.woff2","/v3ktor/fonts/jetbrains-mono-greek-700-normal.woff2","/v3ktor/fonts/jetbrains-mono-latin-300-normal.woff2","/v3ktor/fonts/jetbrains-mono-latin-400-normal.woff2","/v3ktor/fonts/jetbrains-mono-latin-500-normal.woff2","/v3ktor/fonts/jetbrains-mono-latin-700-normal.woff2"];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('instrumentfr-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET' || new URL(r.url).origin!==location.origin) return;
  if(r.mode==='navigate'){ /* the page: network first so updates arrive — on a weak signal, the cached copy after 3 seconds; offline, the cache right away */
    const net=fetch(r).then(res=>{ if(res.ok){ const cp=res.clone(); caches.open(CACHE).then(c=>c.put('index.html',cp)); } return res; });
    const slow=new Promise(ok=>setTimeout(ok,3000)).then(()=>caches.match('index.html'));
    e.respondWith(Promise.race([net.catch(()=>caches.match('index.html')), slow.then(c=>c||net)]));
    return; }
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r)));
});
