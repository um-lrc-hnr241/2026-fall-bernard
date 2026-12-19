/* Team Bernard site script.
   Content lives in data.js (members + builds) and journals.js.
   You should not need to edit this file to add content. */
(function () {
  "use strict";
  var S = window.SITE || { members: [], builds: [], slots: [] };
  var J = window.JOURNALS || { topics: [], entries: [] };

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function titles(html) { return html.replace(/Art and Agency/g, "<em>Art and Agency</em>").replace(/Paradise Lost/g, "<em>Paradise Lost</em>").replace(/Westworld/g, "<em>Westworld</em>").replace(/Memento/g, "<em>Memento</em>").replace(/Bhagavad Gita/g, "<em>Bhagavad Gita</em>"); }
  function param(name) { return new URLSearchParams(location.search).get(name) || ""; }
  var TEAM = { id: "team", name: S.team || "Team Bernard", quality: "", qualityNote: "" };
  function member(id) { return id === "team" ? TEAM : S.members.filter(function (m) { return m.id === id; })[0]; }
  function shared(b) { return b.member === "team"; }
  function build(id, n) {
    var own = S.builds.filter(function (b) { return b.member === id && b.n === n; })[0];
    return own || S.builds.filter(function (b) { return shared(b) && b.n === n; })[0];
  }
  function posted(id) { return S.slots.map(function (s) { return build(id, s.n); }).filter(Boolean); }
  function byline(b) { return shared(b) ? "the whole team" : member(b.member).name; }
  function slotName(n) { var s = S.slots.filter(function (x) { return x.n === n; })[0]; return s ? s.name : "Build " + n; }
  function buildUrl(b, extra) { return "build.html?m=" + b.member + "&n=" + b.n + (extra || ""); }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function mark(html, q) {
    if (!q) return html;
    var re = new RegExp("(" + reEsc(esc(q)) + ")", "gi");
    return html.split(/(<[^>]+>)/).map(function (part) { return part.charAt(0) === "<" ? part : part.replace(re, "<mark>$1</mark>"); }).join("");
  }
  function para(text, q) {
    if (text.indexOf("?? ") === 0) return '<p class="subq">' + mark(titles(esc(text.slice(3))), q) + "</p>";
    if (text.indexOf("!img ") === 0) { var im = text.slice(5).split("|"); return '<figure class="essay-fig"><img src="' + esc(im[0]) + '" alt="' + esc(im[1] || "Illustration") + '" loading="lazy">' + (im[1] ? "<figcaption>" + esc(im[1]) + "</figcaption>" : "") + "</figure>"; }
    if (text.indexOf("## ") === 0) return '<h3 class="essay-head">' + mark(titles(esc(text.slice(3))), q) + "</h3>";
    if (text.indexOf("> ") === 0) return "<blockquote>" + mark(titles(esc(text.slice(2))), q) + "</blockquote>";
    if (/^[“"]/.test(text) && text.length > 300) return "<blockquote>" + mark(titles(esc(text)), q) + "</blockquote>";
    return "<p>" + mark(titles(esc(text)), q) + "</p>";
  }
  function snippet(text, q, len) {
    len = len || 220;
    var i = text.toLowerCase().indexOf(q.toLowerCase());
    var start = Math.max(0, i - 80), s = text.slice(start, start + len);
    return (start > 0 ? "…" : "") + mark(esc(s), q) + (start + len < text.length ? "…" : "");
  }
  function matches(text, q) { return text.toLowerCase().indexOf(q.toLowerCase()) !== -1; }

  /* ---------- shared chrome ---------- */
  function chrome() {
    var btn = $(".menu-btn"), nav = $(".nav");
    if (btn && nav) btn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    var page = document.body.getAttribute("data-page");
    $all(".nav a").forEach(function (a) { if (a.getAttribute("data-nav") === page) a.setAttribute("aria-current", "page"); });
    var q = param("q");
    $all('.search-form input[name="q"]').forEach(function (i) { if (q && page === "search") i.value = q; });
    var top = $(".to-top");
    if (top) window.addEventListener("scroll", function () { top.classList.toggle("show", window.scrollY > 900); }, { passive: true });
    var yr = $("#year"); if (yr) yr.textContent = new Date().getFullYear();
  }

  /* ---------- the maze ---------- */
  function hash(n) { var x = Math.sin(n * 91.7 + 13.1) * 10000; return x - Math.floor(x); }
  function polar(r, deg) { var a = (deg - 90) * Math.PI / 180; return [250 + r * Math.cos(a), 250 + r * Math.sin(a)]; }
  function arc(r, a1, a2) {
    var p1 = polar(r, a1), p2 = polar(r, a2), large = (a2 - a1) > 180 ? 1 : 0;
    return "M" + p1[0].toFixed(1) + " " + p1[1].toFixed(1) + " A" + r + " " + r + " 0 " + large + " 1 " + p2[0].toFixed(1) + " " + p2[1].toFixed(1);
  }
  function drawMaze(holder, opts) {
    opts = opts || {};
    var slots = S.slots.slice().sort(function (a, b) { return a.n - b.n; });
    var N = slots.length, R = 232, core = 46, step = (R - core - 14) / N;
    var svg = '<svg class="maze-svg" viewBox="0 0 500 500" role="group" aria-label="Maze of builds. The outer ring is Build 1 and each ring inward is the next build.">' +
      '<defs><radialGradient id="coreGlow"><stop offset="0" stop-color="#f0d49a" stop-opacity="0.9"/><stop offset="0.5" stop-color="#c9a45f" stop-opacity="0.25"/><stop offset="1" stop-color="#c9a45f" stop-opacity="0"/></radialGradient></defs>';
    slots.forEach(function (slot, i) {
      var r = R - i * step;
      var g1 = Math.round(hash(i + 1) * 300), gw = 22;           // entrance gap
      var g2 = (g1 + 140 + Math.round(hash(i + 7) * 80)) % 360;  // second gap
      var gaps = [g1, g2].sort(function (a, b) { return a - b; });
      var segs = [[gaps[0] + gw, gaps[1]], [gaps[1] + gw, gaps[0] + 360]];
      var team = S.builds.some(function (b) { return b.n === slot.n; });
      var mine = opts.member ? !!build(opts.member, slot.n) : team;
      var cls = "ring" + (team ? " reached" : "") + (mine ? " mine" : "");
      var d = segs.map(function (s) { return arc(r, s[0], s[1]); }).join(" ");
      var href = opts.link ? opts.link(slot.n) : "#build-" + slot.n;
      svg += '<a href="' + href + '" data-n="' + slot.n + '" aria-label="' + esc(slot.name) + (team ? "" : ", not posted yet") + '"><g class="' + cls + '"><path d="' + d + '"/></g></a>';
      if (i < N - 1) { // a short wall joining this ring to the next
        var wa = (gaps[1] + 60 + Math.round(hash(i + 3) * 60)) % 360, p1 = polar(r - 4, wa), p2 = polar(r - step + 4, wa);
        svg += '<line x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) + '" x2="' + p2[0].toFixed(1) + '" y2="' + p2[1].toFixed(1) + '" stroke="#24323c" stroke-width="5" stroke-linecap="round"/>';
      }
    });
    svg += '<circle class="core-glow" cx="250" cy="250" r="' + (core + 26) + '"/><circle class="core" cx="250" cy="250" r="' + (core - 6) + '"/>';
    svg += '<text x="250" y="255" text-anchor="middle">center</text></svg>';
    holder.innerHTML = svg;
    return holder.querySelector("svg");
  }
  function readout(el, n, memberId) {
    var list = S.builds.filter(function (b) { return b.n === n; });
    var html = "<h3>" + esc(slotName(n)) + "</h3>";
    if (!list.length) {
      html += '<p class="who">Nobody has posted this build yet.</p>';
    } else {
      html += '<p class="who">' + (list.some(shared) ? "Written together by the whole team" : "Posted by " + list.map(function (b) { return esc(member(b.member).name); }).join(", ")) + "</p>";
      list.forEach(function (b) {
        html += '<p><a href="' + buildUrl(b) + '">' + titles(esc(b.title)) + "</a>, by " + esc(byline(b)) + '<br><span class="muted">' + titles(esc(b.summary)) + "</span></p>";
      });
    }
    el.innerHTML = html;
  }

  /* ---------- pages ---------- */
  var order = {}; S.members.forEach(function (m, i) { order[m.id] = i; });
  J.entries.sort(function (a, b) { return order[a.member] - order[b.member]; });
  var pages = {};

  pages.home = function () {
    var roster = $("#roster");
    if (roster) roster.innerHTML = S.members.map(function (m) {
      var c = posted(m.id).length;
      return '<li><a href="member.html?id=' + m.id + '"><span class="r-name">' + esc(m.name) + '</span><span class="r-quality">Writing on <b>' + esc(m.quality.toLowerCase()) + '</b></span><span class="r-count">' + (c ? plural(c, "build") + " posted" : "Builds coming soon") + "</span></a></li>";
    }).join("");
    var holder = $("#maze");
    if (holder) {
      drawMaze(holder, { link: function (n) { return "builds.html?ring=" + n; } });
      var out = $("#maze-readout");
      $all("a[data-n]", holder).forEach(function (a) {
        var n = +a.getAttribute("data-n");
        a.addEventListener("mouseenter", function () { readout(out, n); });
        a.addEventListener("focus", function () { readout(out, n); });
      });
    }
    $all("[data-try]").forEach(function (b) {
      b.addEventListener("click", function () { location.href = "search.html?q=" + encodeURIComponent(b.getAttribute("data-try")); });
    });
    var stats = $("#stat-line");
    if (stats) stats.textContent = plural(S.members.length, "member") + ", " + plural(S.builds.length, "build") + " and " + plural(J.entries.length, "journal entry").replace("entrys", "entries") + " so far.";
  };

  pages.builds = function () {
    var state = { m: param("m"), q: param("q"), ring: +param("ring") || 0 };
    var chips = $("#member-chips"), list = $("#build-list"), input = $("#build-filter"), count = $("#build-count");
    chips.innerHTML = '<button class="chip" data-m="">Everyone</button>' + S.members.map(function (m) { return '<button class="chip" data-m="' + m.id + '">' + esc(m.name) + "</button>"; }).join("");
    input.value = state.q;
    var holder = $("#maze"), out = $("#maze-readout");

    function sync() {
      var p = new URLSearchParams();
      if (state.m) p.set("m", state.m); if (state.q) p.set("q", state.q); if (state.ring) p.set("ring", state.ring);
      history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
    }
    function renderMaze() {
      drawMaze(holder, { member: state.m || null, link: function (n) { return "#build-" + n; } });
      $all("a[data-n]", holder).forEach(function (a) {
        var n = +a.getAttribute("data-n");
        if (n === state.ring) $(".ring", a).classList.add("active");
        a.addEventListener("click", function (e) {
          e.preventDefault(); state.ring = n; sync(); renderMaze(); readout(out, n);
          var rows = $all('.build-row[data-n="' + n + '"]');
          rows.forEach(function (r) { r.classList.remove("flash"); void r.offsetWidth; r.classList.add("flash"); });
          if (rows[0]) rows[0].scrollIntoView({ behavior: "smooth", block: "center" });
        });
      });
    }
    function render() {
      $all(".chip", chips).forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-m") === state.m ? "true" : "false"); });
      var q = state.q.trim(), shown = 0, html = "";
      S.members.filter(function (m) { return !state.m || m.id === state.m; }).forEach(function (m) {
        var rows = "";
        S.slots.forEach(function (slot) {
          var b = build(m.id, slot.n);
          if (q) {
            if (!b) return;
            var hay = [b.title, b.summary].concat(b.paragraphs, b.bibliography || [], (b.contributions || []).map(function (c) { return c.text; })).join(" ");
            if (!matches(hay, q)) return;
          }
          shown += b ? 1 : 0;
          if (b) {
            var hit = q ? b.paragraphs.map(function (p, i) { return matches(p, q) ? i : -1; }).filter(function (i) { return i >= 0; }) : [];
            rows += '<div class="build-row" id="' + (m.id + "-" + slot.n) + '" data-n="' + slot.n + '"><div class="num">' + esc(slot.name) + (shared(b) ? '<br><span class="tag">Group build</span>' : "") + "</div><div><h4><a href=\"" + buildUrl(b, q ? "&q=" + encodeURIComponent(q) + (hit.length ? "#p" + (hit[0] + 1) : "") : "") + '">' + titles(esc(b.title)) + "</a></h4><p>" + mark(titles(esc(b.summary)), q) + "</p>" +
              (q && hit.length ? '<p class="muted">' + snippet(b.paragraphs[hit[0]], q) + "</p>" : "") + "</div></div>";
          } else {
            rows += '<div class="build-row pending" data-n="' + slot.n + '"><div class="num">' + esc(slot.name) + "</div><div><h4>Not posted yet</h4></div></div>";
          }
        });
        if (rows) html += '<section class="build-group"><h3><a href="member.html?id=' + m.id + '" style="color:inherit;text-decoration:none">' + esc(m.name) + "</a></h3>" + rows + "</section>";
      });
      list.innerHTML = html || '<p class="empty">No builds match “' + esc(q) + '”. Try a shorter word, or clear the search to see every build.</p>';
      count.textContent = plural(shown, "build") + " shown";
      renderMaze();
      if (state.ring) readout(out, state.ring);
    }
    chips.addEventListener("click", function (e) { var c = e.target.closest(".chip"); if (!c) return; state.m = c.getAttribute("data-m"); sync(); render(); });
    input.addEventListener("input", function () { state.q = input.value; sync(); render(); });
    render();
    if (state.ring) { var r = $('.build-row[data-n="' + state.ring + '"]'); if (r) setTimeout(function () { r.scrollIntoView({ block: "center" }); r.classList.add("flash"); }, 50); }
  };

  pages.build = function () {
    var id = param("m"), n = +param("n"), q = param("q"), b = S.builds.filter(function (x) { return x.member === id && x.n === n; })[0], m = member(id), root = $("#reader");
    if (!b || !m) {
      root.innerHTML = '<div class="prose"><h1>Build not found</h1><p>This link doesn’t match a posted build. <a href="builds.html">See all builds</a> instead.</p></div>';
      return;
    }
    document.title = b.title + " | " + m.name + " | Team Bernard";
    var mine = S.builds.filter(function (x) { return x.member === id; }).sort(function (a, c) { return a.n - c.n; }), idx = mine.indexOf(b), prev = mine[idx - 1], next = mine[idx + 1];
    var others = S.builds.filter(function (x) { return x.n === n && x.member !== id; });
    var words = b.paragraphs.filter(function (t) { return t.indexOf("!img ") !== 0; }).join(" ").split(/\s+/).length;
    root.innerHTML =
      '<header><nav class="crumbs" aria-label="Breadcrumb"><a href="builds.html">Builds</a> / ' + (id === "team" ? '<a href="about.html">' + esc(m.name) + "</a>" : '<a href="member.html?id=' + id + '">' + esc(m.name) + "</a>") + " / " + esc(slotName(n)) + "</nav>" +
      "<h1>" + titles(esc(b.title)) + '</h1><p class="byline">' + (id === "team" ? "Group build by the whole team" : esc(m.name)) + ", " + esc(slotName(n)) + ", about " + Math.max(1, Math.round(words / 230)) + " min read</p>" +
      '<p class="muted">' + titles(esc(b.summary)) + "</p>" +
      '<div class="tools"><button type="button" id="copy-link">Copy link</button><button type="button" id="size-up" aria-label="Larger text">Larger text</button><button type="button" id="size-down" aria-label="Smaller text">Smaller text</button>' + (q ? '<a class="btn ghost" href="' + buildUrl(b) + '">Clear highlights</a>' : "") + "</div></header>" +
      '<article class="essay" id="essay">' + b.paragraphs.map(function (p, i) { return para(p, q).replace(/^<(p|blockquote)>/, '<$1 id="p' + (i + 1) + '">'); }).join("") + "</article>" +
      (b.contributions ? '<section class="contribs" id="contributions"><h2>Individual contributions</h2><p class="muted">Each member’s own paragraph, written before we combined them into the essay above.</p>' + b.contributions.map(function (c) { var cm = member(c.member); return '<div class="contrib" id="contrib-' + c.member + '"><h3><a href="member.html?id=' + c.member + '">' + esc(cm.name) + '</a> <span class="muted">on ' + esc(cm.quality.toLowerCase()) + "</span></h3>" + para(c.text, q) + "</div>"; }).join("") + "</section>" : "") +
      (b.bibliography ? '<details class="biblio"' + (q && matches(b.bibliography.join(" "), q) ? " open" : "") + '><summary>Bibliography (' + b.bibliography.length + " sources)</summary><ul>" + b.bibliography.map(function (e) { return "<li>" + mark(esc(e), q) + "</li>"; }).join("") + "</ul></details>" : "") +
      '<nav class="pager" aria-label="More builds by ' + esc(m.name) + '">' +
      (prev ? '<a class="prev" href="' + buildUrl(prev) + '"><small>Previous build</small>' + titles(esc(prev.title)) + "</a>" : "") +
      (next ? '<a class="next" href="' + buildUrl(next) + '"><small>Next build</small>' + titles(esc(next.title)) + "</a>" : (id === "team" ? '<a class="next" href="builds.html"><small>Done reading</small>Back to all builds</a>' : '<a class="next" href="member.html?id=' + id + '"><small>Done reading</small>Back to ' + esc(m.name) + "’s page</a>")) + "</nav>" +
      (others.length ? '<section class="prose" style="margin-top:3rem"><h2 style="font-size:1.6rem">Other takes on ' + esc(slotName(n)) + "</h2><ul>" + others.map(function (o) { return '<li><a href="' + buildUrl(o) + '">' + titles(esc(o.title)) + "</a>, by " + esc(byline(o)) + "</li>"; }).join("") + "</ul></section>" : "");
    var size = 1.2, essay = $("#essay");
    $("#size-up").onclick = function () { size = Math.min(1.6, size + 0.1); essay.style.fontSize = size + "rem"; };
    $("#size-down").onclick = function () { size = Math.max(1, size - 0.1); essay.style.fontSize = size + "rem"; };
    $("#copy-link").onclick = function () {
      var btn = this;
      (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(function () { btn.textContent = "Link copied"; }, function () { btn.textContent = "Copy failed. Use the address bar"; });
    };
    if (location.hash) { var t = $(location.hash); if (t) setTimeout(function () { t.scrollIntoView({ block: "center" }); }, 30); }
  };

  function entryHtml(e, q, showTopic) {
    var m = member(e.member), t = J.topics.filter(function (x) { return x.id === e.topic; })[0];
    return '<article class="entry"><div class="who"><a href="member.html?id=' + e.member + '#journal">' + esc(m.name) + "</a>" +
      (showTopic ? '<a class="muted" style="font-family:inherit;font-size:.95rem" href="journals.html?topic=' + e.topic + '">' + esc(t.label) + "</a>" : "") +
      '</div><p class="q">' + mark(esc(e.prompt), q) + "</p>" + e.text.map(function (p) { return para(p, q); }).join("") + "</article>";
  }

  pages.journals = function () {
    var state = { topic: param("topic") || (J.topics[0] && J.topics[0].id), m: param("m"), q: param("q") };
    var nav = $("#topic-nav"), body = $("#journal-body"), chips = $("#member-chips"), input = $("#journal-filter"), count = $("#journal-count");
    var used = J.topics.filter(function (t) { return J.entries.some(function (e) { return e.topic === t.id; }); });
    nav.innerHTML = '<ol>' + used.map(function (t) { return '<li><button type="button" data-t="' + t.id + '">' + esc(t.label) + "</button></li>"; }).join("") + "</ol>";
    chips.innerHTML = '<button class="chip" data-m="">Everyone</button>' + S.members.map(function (m) { return '<button class="chip" data-m="' + m.id + '">' + esc(m.name) + "</button>"; }).join("");
    input.value = state.q;
    function sync() {
      var p = new URLSearchParams();
      if (state.topic) p.set("topic", state.topic); if (state.m) p.set("m", state.m); if (state.q) p.set("q", state.q);
      history.replaceState(null, "", location.pathname + "?" + p);
    }
    function render() {
      $all(".chip", chips).forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-m") === state.m ? "true" : "false"); });
      var q = state.q.trim();
      $all("button", nav).forEach(function (b) { b.setAttribute("aria-current", !q && b.getAttribute("data-t") === state.topic ? "true" : "false"); });
      var list = J.entries.filter(function (e) { return !state.m || e.member === state.m; });
      var html;
      if (q) {
        list = list.filter(function (e) { return matches(e.prompt + " " + e.text.join(" "), q); });
        html = '<h2 class="topic-title">Entries mentioning “' + esc(q) + "”</h2>" + (list.length ? list.map(function (e) { return entryHtml(e, q, true); }).join("") : '<p class="empty">No journal entries mention “' + esc(q) + '”. Try another word, or pick a prompt from the list.</p>');
      } else {
        var t = J.topics.filter(function (x) { return x.id === state.topic; })[0] || used[0];
        list = list.filter(function (e) { return e.topic === t.id; });
        var i = used.indexOf(t), nxt = used[i + 1];
        html = '<h2 class="topic-title">' + esc(t.label) + "</h2>" + (list.length ? list.map(function (e) { return entryHtml(e, "", false); }).join("") : '<p class="empty">No entry on this prompt from this member yet. Choose “Everyone” to see the rest of the team.</p>') +
          (nxt ? '<div class="actions"><button class="btn ghost" type="button" data-t="' + nxt.id + '">Next prompt: ' + esc(nxt.label) + "</button></div>" : "");
      }
      body.innerHTML = html;
      count.textContent = plural(list.length, "entry").replace("entrys", "entries") + " shown";
    }
    function pick(t) { state.topic = t; state.q = ""; input.value = ""; sync(); render(); $("#journal-top").scrollIntoView({ behavior: "smooth" }); }
    nav.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) pick(b.getAttribute("data-t")); });
    body.addEventListener("click", function (e) { var b = e.target.closest("button[data-t]"); if (b) pick(b.getAttribute("data-t")); });
    chips.addEventListener("click", function (e) { var c = e.target.closest(".chip"); if (!c) return; state.m = c.getAttribute("data-m"); sync(); render(); });
    input.addEventListener("input", function () { state.q = input.value; sync(); render(); });
    render();
  };

  pages.member = function () {
    var id = param("id"), m = member(id), root = $("#member");
    if (!m) { root.innerHTML = '<div class="wrap page-head"><h1>Member not found</h1><p><a href="about.html">Meet the team</a> instead.</p></div>'; return; }
    document.title = m.name + " | Team Bernard";
    var bs = posted(id), entries = J.entries.filter(function (e) { return e.member === id; });
    var first = entries.filter(function (e) { return e.topic === "consciousness"; })[0];
    var html = '<header class="page-head"><div class="wrap"><nav class="crumbs"><a href="about.html">Team</a> / ' + esc(m.name) + "</nav><h1>" + esc(m.name) + "</h1>" +
      "<p>Writing on <b style=\"color:var(--brass);font-weight:500\">" + esc(m.quality.toLowerCase()) + "</b>: " + esc(m.qualityNote) + ".</p>" +
            '<div class="actions"><a class="btn" href="#argument">How the argument changed</a><a class="btn ghost" href="#builds">' + (bs.length ? "Read builds" : "Builds") + '</a>' + (m.image ? '<a class="btn ghost" href="#image">See image</a>' : "") + '<a class="btn ghost" href="#journal">Read journal</a></div></div></header>';
    if (m.image) {
      html += '<section class="section member-visual" id="image"><div class="wrap split"><figure><a class="frame zoom" href="' + esc(m.image.src) + '" target="_self" title="Open full size"><img src="' + esc(m.image.src) + '" alt="' + esc(m.image.alt) + '"></a><figcaption>Select the image to open it full size.</figcaption></figure>' +
        '<div class="prose"><h2>Picturing ' + esc(m.quality.toLowerCase()) + "</h2>" + m.image.caption.split(/\n+/).map(function (p) { return "<p>" + titles(esc(p)) + "</p>"; }).join("") + '<p class="muted" style="font-size:.95rem">Image and explanation by ' + esc(m.name) + ".</p></div></div></section>";
    }
    html += arcHtml(m);
    html += '<section class="section" id="builds"><div class="wrap maze-layout"><div id="maze"></div><div><h2>Builds</h2>';
    html += bs.length ? bs.map(function (b) { return '<div class="build-row" data-n="' + b.n + '"><div class="num">' + esc(slotName(b.n)) + (shared(b) ? '<br><span class="tag">Group build</span>' : "") + '</div><div><h4><a href="' + buildUrl(b) + '">' + titles(esc(b.title)) + "</a></h4><p>" + titles(esc(b.summary)) + "</p></div></div>"; }).join("")
      : '<p class="empty">No builds posted yet. They will appear here as soon as they are added to <code>data.js</code>.</p>';
    html += "</div></div></section>";
    html += '<section class="section" id="journal"><div class="wrap"><div class="section-head"><h2>Journal</h2><span class="muted">' + plural(entries.length, "entry").replace("entrys", "entries") + "</span></div>" +
      (first ? '<p class="prose" style="font-size:1.3rem">' + esc(first.text[0]) + "</p>" : "") +
      entries.map(function (e) { var t = J.topics.filter(function (x) { return x.id === e.topic; })[0]; return '<details class="entry"><summary style="cursor:pointer"><span class="q" style="font-style:normal;color:var(--bone)">' + esc(t.label) + '</span><br><span class="q">' + esc(e.prompt) + "</span></summary>" + e.text.map(function (p) { return para(p); }).join("") + '<p><a href="journals.html?topic=' + e.topic + '">Compare with the team</a></p></details>'; }).join("") +
      "</div></section>";
    root.innerHTML = html;
    drawMaze($("#maze"), { member: id, link: function (n) { var b = build(id, n); return b ? buildUrl(b) : "builds.html?ring=" + n; } });
    wireArc(m);
  };

  pages.about = function () {
    var holder = $("#members-list");
    if (!holder) return;
    holder.innerHTML = S.members.map(function (m) {
      var e = J.entries.filter(function (x) { return x.member === m.id && x.topic === "consciousness"; })[0];
      var said = e ? e.text[0].replace(/^\?\? /, "").split(/(?<=\.)\s/).slice(0, 2).join(" ") : "";
      var c = posted(m.id).length;
      return '<div class="member-block"><div>' + (m.image ? '<a class="thumb" href="member.html?id=' + m.id + '#image"><img src="' + esc(m.image.src) + '" alt="' + esc(m.name) + '’s image for ' + esc(m.quality.toLowerCase()) + '" loading="lazy"></a>' : "") + '<h3><a href="member.html?id=' + m.id + '">' + esc(m.name) + '</a></h3><p class="muted">Writing on ' + esc(m.quality.toLowerCase()) + "</p></div><div>" +
        (said ? '<p class="said">' + esc(said) + '</p><p class="muted" style="font-size:.95rem">From the first journal entry: how I used to understand consciousness.</p>' : "") +
        '<p><a href="member.html?id=' + m.id + '">' + (c ? "Read " + plural(c, "build") + " and journal" : "Read journal") + "</a></p></div></div>";
    }).join("");
  };

  pages.readings = function () {
    var R = window.READINGS || [], list = $("#readings-list"), input = $("#readings-filter"), jump = $("#readings-jump"), count = $("#readings-count");
    var topicLabel = {}; J.topics.forEach(function (t) { topicLabel[t.id] = t.label; });
    function usedIn(r) {
      var re = new RegExp(r.keywords.map(reEsc).join("|"), "i");
      return S.builds.filter(function (b) { return re.test(b.paragraphs.join(" ") + (b.contributions || []).map(function (c) { return c.text; }).join(" ")); });
    }
    jump.innerHTML = R.map(function (r) { return '<a href="#r-' + r.id + '">' + esc(r.name) + "</a>"; }).join("");
    function card(r, q) {
      var bs = usedIn(r), js = r.journals.filter(function (id) { return topicLabel[id] && J.entries.some(function (e) { return e.topic === id; }); });
      var used = bs.length > 12 ? '<p class="muted">Cited in every one of our builds. <a href="builds.html?q=' + encodeURIComponent(r.keywords[0]) + '">See them all</a></p>'
        : bs.length ? '<p class="used">' + bs.map(function (b) { return '<a href="' + buildUrl(b) + '">' + esc(byline(b) === "the whole team" ? "Team" : byline(b).split(" ")[0]) + ", Build " + b.n + "</a>"; }).join("") + "</p>" : "";
      var jl = js.length ? '<p class="used">' + js.map(function (id) { return '<a href="journals.html?topic=' + id + '">' + esc(topicLabel[id]) + "</a>"; }).join("") + "</p>" : "";
      return '<article class="reading" id="r-' + r.id + '"><header><h2>' + mark(esc(r.name), q) + (r.team ? ' <span class="tag">Our team reading</span>' : "") + '</h2><p class="cite">' + mark(esc(r.author), q) + ", <em>" + mark(esc(r.title), q) + "</em></p></header>" +
        '<p class="r-summary">' + mark(titles(esc(r.summary)), q) + "</p>" +
        (r.terms.length ? '<dl class="terms">' + r.terms.map(function (t) { return "<dt>" + mark(esc(t[0]), q) + "</dt><dd>" + mark(esc(t[1]), q) + "</dd>"; }).join("") + "</dl>" : "") +
        ((used || jl) ? '<div class="where">' + (used ? "<h3>In our builds</h3>" + used : "") + (jl ? "<h3>In our journals</h3>" + jl : "") + "</div>" : "") + "</article>";
    }
    function render() {
      var q = input.value.trim();
      var shown = R.filter(function (r) { return !q || matches([r.name, r.author, r.title, r.summary].concat(r.terms.map(function (t) { return t.join(" "); })).join(" "), q); });
      list.innerHTML = shown.length ? shown.map(function (r) { return card(r, q); }).join("") : '<p class="empty">No reading mentions “' + esc(q) + '”. Try an author’s name or a term like “index”.</p>';
      count.textContent = shown.length + " of " + R.length + " readings";
    }
    input.value = param("q"); input.addEventListener("input", render); render();
    if (location.hash) { var t = $(location.hash); if (t) setTimeout(function () { t.scrollIntoView(); }, 30); }
  };

  function arcHtml(m) {
    if (!m.arc) return "";
    var steps = S.slots.map(function (s) { return { n: s.n, b: build(m.id, s.n), text: m.arc[String(s.n)] }; }).filter(function (x) { return x.text; });
    if (!steps.length) return "";
    return '<section class="section arc-section" id="argument"><div class="wrap"><div class="section-head"><h2>How the argument changed</h2><span class="muted">Select a build to see where the thinking went</span></div>' +
      '<div class="arc" data-member="' + m.id + '"><div class="arc-steps" role="tablist" style="--n:' + steps.length + '">' + steps.map(function (x, i) {
        return '<button type="button" role="tab" class="arc-step" data-i="' + i + '" aria-selected="' + (i === 0) + '"><span class="arc-n">' + x.n + '</span><span class="arc-label">' + esc(slotName(x.n)) + (x.b && shared(x.b) ? "<small>Group</small>" : "") + "</span></button>";
      }).join("") + '</div><div class="arc-panel" role="tabpanel" aria-live="polite"></div></div></div></section>';
  }
  function wireArc(m) {
    var root = $(".arc"); if (!root) return;
    var steps = S.slots.map(function (s) { return { n: s.n, b: build(m.id, s.n), text: m.arc[String(s.n)] }; }).filter(function (x) { return x.text; });
    var panel = $(".arc-panel", root), btns = $all(".arc-step", root);
    function show(i) {
      btns.forEach(function (b, j) { b.setAttribute("aria-selected", j === i ? "true" : "false"); b.classList.toggle("past", j < i); });
      var x = steps[i];
      panel.innerHTML = '<p class="arc-kicker">' + esc(slotName(x.n)) + (x.b ? ": " + titles(esc(x.b.title)) : "") + '</p><p class="arc-text">' + titles(esc(x.text)) + "</p>" +
        '<div class="arc-nav">' + (i > 0 ? '<button type="button" class="linkish" data-go="' + (i - 1) + '">Previous build</button>' : "") +
        (x.b ? '<a href="' + buildUrl(x.b) + '">Read ' + esc(slotName(x.n)) + "</a>" : "") +
        (i < steps.length - 1 ? '<button type="button" class="linkish" data-go="' + (i + 1) + '">Next build</button>' : "") + "</div>";
    }
    root.addEventListener("click", function (e) {
      var b = e.target.closest(".arc-step"); if (b) return show(+b.getAttribute("data-i"));
      var g = e.target.closest("[data-go]"); if (g) show(+g.getAttribute("data-go"));
    });
    root.addEventListener("keydown", function (e) {
      var cur = btns.findIndex(function (b) { return b.getAttribute("aria-selected") === "true"; });
      if (e.key === "ArrowRight" && cur < btns.length - 1) { show(cur + 1); btns[cur + 1].focus(); }
      if (e.key === "ArrowLeft" && cur > 0) { show(cur - 1); btns[cur - 1].focus(); }
    });
    show(0);
  }

  pages.search = function () {
    var q = param("q").trim(), out = $("#results"), head = $("#results-head");
    var input = $("#search-page-input"); if (input) input.value = q;
    if (!q) { head.textContent = "Search the site"; out.innerHTML = '<p class="empty">Type a word or name, like “Gell”, “maze” or “free will”, and press Enter.</p>'; return; }
    var res = [];
    S.members.forEach(function (m) { if (matches(m.name + " " + m.quality, q)) res.push({ kind: "Member", title: m.name, url: "member.html?id=" + m.id, text: "Writing on " + m.quality.toLowerCase() + ": " + m.qualityNote }); });
    S.builds.forEach(function (b) {
      var hits = b.paragraphs.map(function (p, i) { return matches(p, q) ? i : -1; }).filter(function (i) { return i >= 0; });
      var ch = (b.contributions || []).filter(function (c) { return matches(c.text, q); });
      if (!hits.length && ch.length) { res.push({ kind: slotName(b.n) + " by the whole team, " + member(ch[0].member).name + "’s contribution", title: b.title, url: buildUrl(b, "&q=" + encodeURIComponent(q) + "#contrib-" + ch[0].member), html: snippet(ch[0].text, q), score: 5 }); return; }
      if (hits.length || matches(b.title + b.summary + (b.bibliography || []).join(" "), q)) res.push({ kind: slotName(b.n) + " by " + byline(b) + (hits.length ? ", " + plural(hits.length, "paragraph") + " match" : ""), title: b.title, url: buildUrl(b, "&q=" + encodeURIComponent(q) + (hits.length ? "#p" + (hits[0] + 1) : "")), html: hits.length ? snippet(b.paragraphs[hits[0]], q) : mark(esc(b.summary), q), score: hits.length + 5 });
    });
    J.entries.forEach(function (e) {
      var all = e.prompt + " " + e.text.join(" ");
      if (!matches(all, q)) return;
      var t = J.topics.filter(function (x) { return x.id === e.topic; })[0];
      var p = e.text.filter(function (x) { return matches(x, q); })[0] || e.prompt;
      res.push({ kind: "Journal entry by " + member(e.member).name, title: t.label, url: "journals.html?topic=" + e.topic + "&q=" + encodeURIComponent(q) + "&m=" + e.member, html: snippet(p.replace(/^(> |\?\? )/, ""), q), score: 1 });
    });
    (window.READINGS || []).forEach(function (r) {
      var hay = [r.name, r.author, r.title, r.summary].concat(r.terms.map(function (t) { return t.join(": "); })).join(" ");
      if (!matches(hay, q)) return;
      var t = r.terms.filter(function (x) { return matches(x.join(" "), q); })[0];
      res.push({ kind: "Reading", title: r.name + ": " + r.title, url: "readings.html#r-" + r.id, html: t ? "<b>" + mark(esc(t[0]), q) + "</b>: " + mark(esc(t[1]), q) : snippet(r.summary, q), score: 8 });
    });
    res.sort(function (a, b) { return (b.score || 10) - (a.score || 10); });
    head.textContent = plural(res.length, "result") + " for “" + q + "”";
    out.innerHTML = res.length ? '<ul class="results">' + res.map(function (r) { return '<li><div class="kind">' + esc(r.kind) + '</div><a class="title" href="' + r.url + '">' + titles(esc(r.title)) + "</a><p>" + (r.html || esc(r.text)) + "</p></li>"; }).join("") + "</ul>"
      : '<p class="empty">Nothing on the site mentions “' + esc(q) + '”. Check the spelling, try a shorter word, or browse the <a href="builds.html">builds</a> and <a href="journals.html">journals</a>.</p>';
  };

  document.addEventListener("DOMContentLoaded", function () {
    chrome();
    var p = document.body.getAttribute("data-page");
    if (pages[p]) pages[p]();
  });
})();
