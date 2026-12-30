// Bump CACHE whenever application assets change.
var CACHE = "pn-v16";
var SHELL = ["./", "index.html", "style.css", "app.js", "config.js", "content.csv", "scenarios.csv", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"];
var assets = new Set(SHELL.map(function (p) { return new URL(p, self.registration.scope).href; }));
var content = new Set(["content.csv", "scenarios.csv"].map(function (p) { return new URL(p, self.registration.scope).href; }));
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(SHELL.map(function (p) { return new Request(new URL(p, self.registration.scope), { cache: "reload" }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (n) { return /^pn-v\d+$/.test(n) && n !== CACHE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  var font = u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com";
  if (r.method !== "GET" || (!font && !assets.has(u.href))) return;
  e.respondWith(caches.open(CACHE).then(async function (c) {
    var hit = await c.match(r);
    // Versioned shell and fonts don't need a network request on a cache hit.
    // CSVs stay network-first, so edits are visible on reload even without a SW bump.
    if (hit && !content.has(u.href)) return hit;
    try {
      var res = await fetch(r, content.has(u.href) ? { cache: "no-cache" } : undefined);
      if ((res.ok && !res.redirected) || (font && res.type === "opaque")) {
        try { await c.put(r, res.clone()); } catch (err) {}
      }
      return res.ok || res.type === "opaque" || !hit ? res : hit;
    } catch (err) {
      return hit || (r.mode === "navigate" ? await c.match(new URL("index.html", self.registration.scope).href) : null) || Response.error();
    }
  }));
});
