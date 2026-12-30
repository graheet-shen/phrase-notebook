(function () {
"use strict";
var PK = "pn.progress.v1", CK = "pn.content.v1", GOAL = 15, ROUND = 15;
var DN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
var CFG = (typeof window !== "undefined" && window.CFG) || {};
var D = { v: 1, weeks: {}, log: {}, notes: [], items: {}, nid: 1 };
var CATS = [["Weather & nature", "🌦️", "#E5EBFB"], ["Animals", "🐾", "#FFE9D4"], ["Food & cooking", "🍳", "#FFF2C8"], ["Colours", "🎨", "#FEE3EC"], ["Numbers", "🔢", "#DEF1EF"], ["Everyday", "💬", "#EBE1F8"]], NC = "", DI = 0, DD = "";
var ready = false, C = [], SC = [], phraseById = new Map(), categoryPools = new Map(), categoryList = [], scenarioById = new Map(), PS = "", V = "home", R = null, SRC = "", tA = 0, tS = 0, tL = 0, tI = null;

function $(s) { return document.querySelector(s); }
function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function pad(n) { return String(n).padStart(2, "0"); }
function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function fmt(d) { return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }); }
function shuf(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function byId(id) { return phraseById.get(id) || null; }
function indexContent() {
  phraseById = new Map(); categoryPools = new Map(); scenarioById = new Map(); categoryList = CATS.slice();
  CATS.forEach(function (c) { categoryPools.set(c[0], []); });
  C.forEach(function (p) {
    phraseById.set(p.id, p);
    var n = p.category || "Everyday";
    if (!categoryPools.has(n)) { categoryPools.set(n, []); categoryList.push([n, "📚", "#EEF3E4"]); }
    categoryPools.get(n).push(p);
  });
  SC.forEach(function (sc) { scenarioById.set(sc.id, sc); });
}

/* ---- content: Google Sheet CSV, last valid copy, bundled file ---- */
function parseCSV(t) {
  var rows = [], r = [], f = "", q = false, i, c;
  for (i = 0; i < t.length; i++) {
    c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { r.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; r.push(f); f = ""; rows.push(r); r = []; }
    else f += c;
  }
  if (f !== "" || r.length) { r.push(f); rows.push(r); }
  return rows;
}
function toContent(t) {
  var rows = parseCSV(String(t).replace(/^\uFEFF/, "")).filter(function (r) { return r.join("").trim(); });
  if (rows.length < 2) return null;
  var h = rows[0].map(function (x) { return x.trim().toLowerCase(); });
  var need = ["id", "phrase", "meaning", "emoji", "sentence"], ix = {}, k, seen = {}, out = [];
  for (k = 0; k < need.length; k++) { ix[need[k]] = h.indexOf(need[k]); if (ix[need[k]] < 0) return null; }
  ix.category = h.indexOf("category"); ix.origin = h.indexOf("origin"); ix.puppets = h.indexOf("puppets");
  for (var j = 1; j < rows.length; j++) {
    var o = {};
    need.forEach(function (n) { o[n] = (rows[j][ix[n]] || "").trim(); });
    o.category = ix.category < 0 ? "" : (rows[j][ix.category] || "").trim();
    o.origin = ix.origin < 0 ? "" : (rows[j][ix.origin] || "").trim();
    o.puppets = ix.puppets < 0 ? "" : (rows[j][ix.puppets] || "").trim();
    if (!/^p\d{3,}$/.test(o.id) || seen[o.id] || !o.phrase || !o.meaning || o.sentence.indexOf("___") < 0) return null;
    seen[o.id] = 1; out.push(o);
  }
  return out.length >= 4 ? out : null;
}
function toScenarios(t) {
  var rows = parseCSV(String(t).replace(/^\uFEFF/, "")).filter(function (r) { return r.join("").trim(); });
  if (rows.length < 2) return null;
  var h = rows[0].map(function (x) { return x.trim().toLowerCase(); }), need = ["id", "name", "emoji", "intro", "phrase_id", "sentence"], ix = {}, map = {}, out = [], k;
  for (k = 0; k < need.length; k++) { ix[need[k]] = h.indexOf(need[k]); if (ix[need[k]] < 0) return null; }
  for (var j = 1; j < rows.length; j++) {
    var o = {};
    need.forEach(function (n) { o[n] = (rows[j][ix[n]] || "").trim(); });
    if (!/^s\d{2,}$/.test(o.id) || !/^p\d{3,}$/.test(o.phrase_id) || o.sentence.indexOf("___") < 0) return null;
    var sc = map[o.id];
    if (!sc) { sc = map[o.id] = { id: o.id, name: "", emoji: "", intro: "", scenes: [], seen: {} }; out.push(sc); }
    sc.name = sc.name || o.name; sc.emoji = sc.emoji || o.emoji; sc.intro = sc.intro || o.intro;
    if (sc.seen[o.phrase_id]) return null;
    sc.seen[o.phrase_id] = 1; sc.scenes.push({ pid: o.phrase_id, sentence: o.sentence });
  }
  for (k = 0; k < out.length; k++) if (!out[k].name || out[k].scenes.length < 4) return null;
  return out.length ? out : null;
}
function loadSet(url, key, file, parse) {
  function bundled() { return fetch(file).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { return { data: parse(t) || [], src: "bundled" }; }).catch(function () { return { data: [], src: "unavailable" }; }); }
  function saved() {
    try { var d = parse(localStorage.getItem(key) || ""); if (d) return { data: d, src: "saved" }; } catch (e) {}
    return null;
  }
  if (!url) return Promise.resolve(saved()).then(function (x) { return x || bundled(); });
  return fetch(url, { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.text(); })
    .then(function (t) { var d = parse(t); if (!d) throw 0; try { localStorage.setItem(key, t); } catch (e) {} return { data: d, src: "sheet" }; })
    .catch(function () { return saved() || bundled(); });
}

/* ---- progress (local only) ---- */
function loadP() { try { var r = JSON.parse(localStorage.getItem(PK)); if (r && r.v === 1) D = Object.assign(D, r); } catch (e) {} }
function saveP() { try { localStorage.setItem(PK, JSON.stringify(D)); } catch (e) {} }
var now = new Date(), mon = new Date(now);
mon.setDate(now.getDate() - (now.getDay() + 6) % 7);
var WK = iso(mon), TD = (now.getDay() + 6) % 7;
function dayOf(i) { var d = new Date(mon); d.setDate(mon.getDate() + i); return d; }
function secOf(i) { return D.log[iso(dayOf(i))] || 0; }
function total() { var n = 0; for (var i = 0; i < 7; i++) n += secOf(i); return Math.floor(n / 60); }
function msg(t) { var e = $("#toast"); e.textContent = t; e.classList.add("show"); setTimeout(function () { e.classList.remove("show"); }, 3200); }

/* ---- timer ---- */
function tSecs() { return tA + (tS ? (Date.now() - tS) / 1000 : 0); }
function tf() { var s = Math.floor(tSecs()); return pad(Math.floor(s / 60)) + ":" + pad(s % 60); }
function tFlush() {
  if (!tS) return;
  var n = Date.now(), k = iso(new Date(n)), x = (n - tL) / 1000; tL = n;
  if (x > 0 && x < 3600) { D.log[k] = Math.round(((D.log[k] || 0) + x) * 10) / 10; saveP(); }
}
function tRun(on) {
  if (on && !tS && !document.hidden) { tS = tL = Date.now(); tI = setInterval(function () { var o = $("#tm"), value = tf(); if (o && o.textContent !== value) o.textContent = value; if (Date.now() - tL >= 10000) tFlush(); }, 1000); }
  else if (!on && tS) { tFlush(); tA = tSecs(); tS = 0; clearInterval(tI); tI = null; }
}
function tReset() { tRun(false); tA = 0; }

/* ---- practice ---- */
function startRound() {
  var sc = C.map(function (p) { var it = D.items[p.id]; return { p: p, s: (it && it.a ? it.c / it.a : 0.4) + Math.random() * 0.6 }; });
  sc.sort(function (a, b) { return a.s - b.s; });
  var gp = {}, ks = [], qs = [], k = 0, want = Math.min(ROUND, C.length);
  sc.forEach(function (x) { var c = x.p.category || "Everyday"; if (!gp[c]) { gp[c] = []; ks.push(c); } gp[c].push(x.p); });
  ks = shuf(ks);
  while (qs.length < want) { var l = gp[ks[k % ks.length]]; if (l.length) qs.push(l.shift()); k++; }
  qs = shuf(qs);
  R = { q: qs, i: 0, sc: 0, a: null, end: false, m: 1, o: [], pool: C, label: "", intro: "", sid: "" };
  setOpts(); tReset(); tRun(true);
}
function startScenario(id) {
  var x = scenarioById.get(id);
  if (!x) return;
  var sc = x.scenes.map(function (e) { var p = byId(e.pid); return p ? { id: p.id, phrase: p.phrase, meaning: p.meaning, emoji: p.emoji, sentence: e.sentence, category: p.category } : null; }).filter(Boolean);
  if (sc.length < 4) return;
  R = { q: shuf(sc), i: 0, sc: 0, a: null, end: false, m: 1, o: [], pool: sc, label: x.name, intro: x.intro, sid: x.id };
  setOpts(); tReset(); tRun(true);
}
function startTopic(name) {
  var pool = inCat(name);
  if (pool.length < 4) return;
  var sc = pool.map(function (p) { var it = D.items[p.id]; return { p: p, s: (it && it.a ? it.c / it.a : 0.4) + Math.random() * 0.6 }; });
  sc.sort(function (a, b) { return a.s - b.s; });
  var all = sc.map(function (x) { return x.p; }), q = shuf(all.slice(0, Math.min(ROUND, all.length)));
  if (q.length < ROUND) q = q.concat(shuf(all.slice(0, ROUND - q.length)));
  for (var z = 1; z < q.length - 1; z++) if (q[z].id === q[z - 1].id) { var tmp = q[z]; q[z] = q[z + 1]; q[z + 1] = tmp; }
  R = { q: q, i: 0, sc: 0, a: null, end: false, m: 1, o: [], pool: pool, label: name, intro: "", sid: "", topic: name };
  setOpts(); tReset(); tRun(true);
}
function setOpts() {
  // Sample three distinct distractors without copying or shuffling the full pool.
  var q = R.q[R.i], pool = R.pool, excluded = pool.indexOf(q), remaining = pool.length - 1;
  var swaps = Object.create(null), others = [];
  for (var i = 0; i < 3; i++) {
    var j = Math.floor(Math.random() * remaining);
    var pick = swaps[j] === undefined ? j : swaps[j];
    remaining--;
    swaps[j] = swaps[remaining] === undefined ? remaining : swaps[remaining];
    others.push(pool[pick >= excluded ? pick + 1 : pick]);
  }
  R.o = shuf([q].concat(others)).map(function (p) { return p.id; }); R.a = null;
}
function answer(id) {
  if (!R || R.a !== null) return;
  var q = R.q[R.i], ok = id === q.id, it = D.items[q.id] || (D.items[q.id] = { a: 0, c: 0 });
  R.a = id; it.a++; if (ok) { it.c++; R.sc++; } saveP();
}
function nextQ() {
  R.i++;
  if (R.i >= R.q.length) { R.end = true; tRun(false); R.m = Math.max(1, Math.round(tSecs() / 60)); } else setOpts();
}

/* ---- screens ---- */
function home() {
  var t = total(), p = Math.min(100, Math.round(t / GOAL * 100)), d = "";
  for (var i = 0; i < 7; i++) {
    var x = secOf(i), on = x >= 30, m = Math.floor(x / 60);
    d += '<div class="wd' + (on ? " on" : "") + (i === TD ? " td" : "") + '" role="listitem" aria-label="' + DN[i] + ": " + m + " min" + (on ? ", practised" : "") + '"><span class="dot">' + (on ? "✓" : "") + "</span><b>" + DN[i] + "</b><small>" + m + "m</small></div>";
  }
  return '<p class="lab">This week</p><h1>Namaste!</h1><p class="sub">' + (t >= 12 ? "Goal reached. Well done!" : "Aim for 12 to 15 minutes this week.") + "</p>" +
    '<section class="card idiom"><p class="lab">Good to know</p><h2 style="margin-top:0"><span aria-hidden="true">💡</span> What are idioms?</h2>' +
    '<p class="tx"><b>Idioms</b> are short phrases whose meaning is <i>different from their words</i>. <span class="hl">hit the sack</span> is not about hitting a bag. It means <b>going to bed</b> <span aria-hidden="true">😴</span>. People use idioms every day, so learning them makes your English sound <b>natural</b>.</p>' +
    '<p class="tx"><span aria-hidden="true">🌍</span> <b>Where do they come from?</b> Many idioms come from everyday life: <span aria-hidden="true">⚽</span> sports, <span aria-hidden="true">⛵</span> sailing, <span aria-hidden="true">🌾</span> farming, <span aria-hidden="true">🍳</span> cooking, old customs and stories. Over time people used the words in a <b>new way</b> and the new meaning stayed. Every language has them. Hindi has <i>“naak kat jaana”</i>, which means <b>to lose respect</b>, not to lose a nose!</p>' +
    '<p class="tx" style="margin-bottom:8px"><span aria-hidden="true">🎯</span> <b>What can you do here?</b></p>' +
    '<ul class="do"><li>Play rounds of <b>15 scenes</b> and match each phrase to a scene <span aria-hidden="true">🎮</span></li><li>Watch your weekly practice time grow <b>on its own</b> <span aria-hidden="true">⏱️</span></li><li>Read each phrase’s <b>meaning and example</b> in Notes <span aria-hidden="true">📖</span></li></ul>' +
    '<button class="dark wide" data-go="notes">Explore phrases in Notes <span aria-hidden="true">→</span></button></section>' +
    '<section class="card"><p class="lab">Practice time</p><p class="big">' + t + "<span> / " + GOAL + ' min</span></p>' +
    '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + GOAL + '" aria-valuenow="' + Math.min(t, GOAL) + '"><i style="width:' + p + '%"></i></div>' +
    '<button class="pri" data-go="practice">Start practice</button></section>' +
    '<h2>Your week</h2><section class="card"><div class="wk" role="list">' + d + '</div><p class="sub" style="margin:14px 0 0">Your practice time is saved automatically while the timer runs.</p></section>' +
    "";
}
function sceneHTML(q, filled) {
  var s = esc(q.sentence).replace("___", '<span class="blank">' + (filled ? esc(q.phrase) : "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;") + "</span>");
  return '<div class="scene"><div class="em" aria-hidden="true">' + esc(q.emoji) + '</div><p class="cap">' + s + "</p></div>";
}
function practice() {
  var h = '<div class="hd"><span class="pill">' + (R && R.label ? esc(R.label) : "Practice") + "</span>" + (R && !R.end ? '<output id="tm" aria-label="Round timer">' + tf() + "</output>" : "") + "</div>";
  if (!R) {
    if (PS === "topic") {
      var t2 = "";
      cats().forEach(function (c, k) {
        var n = inCat(c[0]).length;
        if (n >= 4) t2 += '<button class="tile" data-act="topic" data-i="' + k + '"><span class="te" aria-hidden="true">' + c[1] + "</span><b>" + esc(c[0]) + "</b><small>" + ROUND + " scenes</small></button>";
      });
      return h + '<button class="sec" data-act="menu">← Back</button><p class="lab" style="margin-top:16px">Topic practice</p><h1>Pick a topic</h1><p class="sub">Every round uses phrases from one topic in Notes.</p><div class="tiles">' + t2 + "</div>";
    }
    if (PS === "pick") {
      var t = "";
      SC.forEach(function (x) {
        var n = x.scenes.filter(function (e) { return byId(e.pid); }).length;
        if (n >= 4) t += '<button class="tile" data-act="scen" data-id="' + x.id + '"><span class="te" aria-hidden="true">' + esc(x.emoji) + "</span><b>" + esc(x.name) + "</b><small>" + n + " scenes</small></button>";
      });
      return h + '<button class="sec" data-act="menu">← Back</button><p class="lab" style="margin-top:16px">Scenario practice</p><h1>Pick a scenario</h1><p class="sub">Each round mixes phrases from different topics that fit the situation.</p><div class="tiles">' + t + "</div>";
    }
    return h + '<section class="card"><p class="lab">Normal practice</p><h2 style="margin-top:0">Mixed round</h2><p class="sub">' + Math.min(ROUND, C.length) + " scenes with phrases from every topic. Read the scene and pick the phrase that fits the blank.</p>" + '<button class="pri" data-act="start">Start a round</button></section>' +
      '<section class="card"><p class="lab">Topic practice</p><h2 style="margin-top:0">Pick a topic</h2><p class="sub">Practise one topic from Notes, like animals, food or colours.</p><button class="pri" data-act="topics">Choose a topic</button></section>' +
      '<section class="card"><p class="lab">Scenario practice</p><h2 style="margin-top:0">Pick a situation</h2><p class="sub">Ten scenarios, like an interrogation, a debate or a film talk. Each one mixes phrases from different topics.</p><button class="pri" data-act="pick">Choose a scenario</button></section>';
  }
  if (R.end) return h + '<section class="card"><p class="lab">Round done</p><p class="big">' + R.sc + "<span> / " + R.q.length + ' right</span></p><p class="sub">This round took about ' + R.m + ' min. It is saved automatically.</p><button class="pri" data-go="home">See my week</button></section><p class="foot"><button class="lnk" data-act="again">Play again</button><button class="lnk" data-act="menu">Choose another practice</button></p>';
  var q = R.q[R.i], o = "";
  R.o.forEach(function (id) {
    var p = byId(id), c = "opt";
    if (R.a !== null) { if (id === q.id) c += " right"; else if (id === R.a) c += " wrong"; }
    o += '<button class="' + c + '" data-act="ans" data-id="' + id + '"' + (R.a !== null ? " disabled" : "") + ">" + esc(p.phrase) + "</button>";
  });
  var fb = R.a === null ? "" : (R.a === q.id ? "Yes! " : "Not quite. ") + "<b>" + esc(q.phrase) + "</b> means: " + esc(q.meaning) + ".";
  return h + (R.intro ? '<p class="sub" style="margin:0 0 6px">' + esc(R.intro) + "</p>" : "") + '<p class="lab">Scene ' + (R.i + 1) + " of " + R.q.length + " · score " + R.sc + "</p>" + sceneHTML(q, R.a !== null) + "<div>" + o + '</div><div class="fb" aria-live="polite">' + fb + "</div>" +
    (R.a !== null ? '<button class="pri" data-act="next">' + (R.i + 1 < R.q.length ? "Next scene" : "See result") + "</button>" : "");
}
function cats() { return categoryList; }
function inCat(n) { return categoryPools.get(n) || []; }
function puppets(p) {
  var arr = p.puppets ? p.puppets.split(/\s+/).filter(Boolean) : (typeof Intl !== "undefined" && Intl.Segmenter ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(p.emoji), function (x) { return x.segment; }) : []);
  var out = "", rot = [-6, 4, -3];
  arr.slice(0, 3).forEach(function (e, k) { out += '<div class="pup" style="--r:' + rot[k] + "deg;--d:" + k + '"><span class="pe">' + esc(e) + '</span><i class="stick"></i></div>'; });
  return out;
}
function mv(d) {
  if (V !== "notes" || !NC) return;
  var j = DI + d;
  if (j < 0 || j >= inCat(NC).length) return;
  DI = j; DD = d > 0 ? "n" : "p"; render(); window.scrollTo(0, 0);
}
function notes() {
  var g = "";
  if (!NC) {
    cats().forEach(function (c, k) {
      var n = inCat(c[0]).length;
      if (n) g += '<button class="tile" style="background:' + c[2] + '" data-act="cat" data-i="' + k + '"><span class="te" aria-hidden="true">' + c[1] + "</span><b>" + esc(c[0]) + "</b><small>" + n + " phrases</small></button>";
    });
    return '<p class="lab">Notes</p><h1>Phrase guide</h1><p class="sub">Pick a topic to see its phrases.</p><div class="tiles">' + g + "</div>";
  }
  var list = inCat(NC), n = list.length;
  if (DI >= n) DI = n - 1;
  var p = list[DI];
  return '<button class="sec" data-act="cat" data-i="-1">← All topics</button><p class="lab" style="margin-top:16px">Notes</p><h1>' + esc(NC) + "</h1>" +
    '<p class="sub">Swipe right for the next phrase and left for the previous one. You can also use the buttons or the arrow keys.</p>' +
    '<article class="pcard in-' + (DD || "n") + '" id="pc"><p class="lab">Phrase ' + (DI + 1) + " of " + n + '</p><h2 class="pt">' + esc(p.phrase) + "</h2>" +
    '<p class="lab">Meaning</p><p class="tx">' + esc(p.meaning) + ".</p>" +
    '<p class="lab">Example</p><p class="tx">' + esc(p.sentence.replace("___", p.phrase)) + "</p>" +
    (p.origin ? '<p class="lab">Where it comes from</p><p class="tx">' + esc(p.origin) + "</p>" : "") + "</article>" +
    '<div class="stage" aria-hidden="true">' + puppets(p) + '<div class="ledge"></div></div>' +
    '<div class="nav2"><button class="sec" data-act="pv"' + (DI === 0 ? " disabled" : "") + '>← Previous</button><button class="pri" data-act="nx"' + (DI >= n - 1 ? " disabled" : "") + ">Next →</button></div>";
}
function render() {
  var app = $("#app");
  app.classList.toggle("practice-view", V === "practice");
  app.innerHTML = !C.length ? (ready ? '<p class="sub">The notebook could not load. Check your connection and reload.</p><button class="pri" data-act="reload">Try again</button>' : '<p class="sub">Loading your notebook…</p>') : V === "practice" ? practice() : V === "notes" ? notes() : home();
  document.querySelectorAll("#nav button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-go") === V); });
}

/* ---- export / import ---- */
function exportP() {
  var a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(D)], { type: "application/json" }));
  a.download = "phrase-notebook-progress-" + iso(new Date()) + ".json"; a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
}
function importP(f) {
  var r = new FileReader();
  r.onload = function () {
    try {
      var o = JSON.parse(r.result);
      if (!o || o.v !== 1 || typeof o.weeks !== "object" || !Array.isArray(o.notes)) throw 0;
      D = Object.assign({ v: 1, weeks: {}, log: {}, notes: [], items: {}, nid: 1 }, o); saveP(); msg("Progress restored."); render();
    } catch (e) { msg("That file is not a valid progress file."); }
  };
  r.readAsText(f);
}

function boot() {
  loadP();
  var sx = 0, sy = 0, sd = false;
  document.addEventListener("pointerdown", function (e) { if (e.target.closest && e.target.closest("#pc")) { sx = e.clientX; sy = e.clientY; sd = true; } });
  document.addEventListener("pointerup", function (e) {
    if (!sd) return;
    sd = false;
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) mv(dx > 0 ? 1 : -1);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") mv(1); else if (e.key === "ArrowLeft") mv(-1); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) tRun(false); else if (R && !R.end && V === "practice") tRun(true); });
  window.addEventListener("pagehide", function () { tRun(false); });
  window.addEventListener("pageshow", function () { if (R && !R.end && V === "practice") tRun(true); });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-go],[data-act]"); if (!t) return;
    var g = t.getAttribute("data-go"), a = t.getAttribute("data-act"), id = t.getAttribute("data-id");
    if (g) { if (R && R.end) R = null; if (g !== "practice") tRun(false); else if (R && !R.end) tRun(true); V = g; NC = ""; PS = ""; render(); window.scrollTo(0, 0); return; }
    if (a === "reload") { location.reload(); return; }
    if (a === "start") startRound();
    else if (a === "pick") PS = "pick";
    else if (a === "topics") PS = "topic";
    else if (a === "topic") startTopic(cats()[+t.getAttribute("data-i")][0]);
    else if (a === "scen") startScenario(id);
    else if (a === "menu") { R = null; PS = ""; tReset(); }
    else if (a === "again") { if (R && R.sid) startScenario(R.sid); else if (R && R.topic) startTopic(R.topic); else startRound(); }
    else if (a === "ans") answer(id);
    else if (a === "next") nextQ();
    else if (a === "cat") { var ci = +t.getAttribute("data-i"); NC = ci < 0 ? "" : cats()[ci][0]; DI = 0; DD = ""; window.scrollTo(0, 0); }
    else if (a === "nx") { mv(1); return; }
    else if (a === "pv") { mv(-1); return; }
    else if (a === "exp") { exportP(); return; }
    else if (a === "imp") { $("#fi").click(); return; }
    render();
  });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.id === "fi" && t.files[0]) importP(t.files[0]);
  });
  Promise.all([loadSet(CFG.SHEET_CSV_URL, CK, "content.csv", toContent), loadSet(CFG.SCENARIOS_CSV_URL, "pn.scenarios.v1", "scenarios.csv", toScenarios)])
    .then(function (r) { C = r[0].data; SRC = r[0].src; SC = r[1].data; indexContent(); ready = true; render(); });
  if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(function () {});
}
if (typeof document !== "undefined") boot();
if (typeof module !== "undefined") module.exports = { toContent: toContent, toScenarios: toScenarios, parseCSV: parseCSV };
})();
