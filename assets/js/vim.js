// Vim-style keyboard navigation over the page's own text: no libraries, just the Selection API.
// The page shows one hint line; `?` lists every key and `:` opens a command palette.
(function () {
  var sel = window.getSelection();
  if (!sel || !sel.modify) return;
  var mode = "normal", count = "", pend = "", query = "", help = null, palette = null;
  var data = {};
  try { data = JSON.parse(document.getElementById("folio-data").textContent) || {}; } catch (e) {}

  // Touch screens get the buttons and the palette, not the vim keys.
  var touch = !!(window.matchMedia && matchMedia("(pointer: coarse)").matches);
  document.documentElement.classList.toggle("vim-touch", touch);

  // ---------- chrome ----------
  function ui(cls) {
    var el = document.createElement("div");
    el.className = "vim-ui " + cls;
    document.body.appendChild(el);
    return el;
  }
  var cursor = ui("vim-cursor");
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  var blink = store("folio-blink") !== "0";
  cursor.classList.toggle("blink", blink);
  function fontPx() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--fs")) || 16; }
  cursor.addEventListener("animationend", function () { cursor.classList.remove("flash"); });
  function setFont(px) {
    px = Math.min(24, Math.max(10, px));
    document.documentElement.style.setProperty("--fs", px + "px");
    store("folio-fs", String(px));
    say("font size " + px + "px");
    setTimeout(function () { draw(false); }, 0);
  }
  var status = ui("vim-status");
  var label = document.createElement("span");
  var pending = document.createElement("span");
  pending.className = "vim-pending";
  var input = document.createElement("input");
  input.className = "vim-search";
  input.hidden = true;
  input.setAttribute("aria-label", "Search the page");
  status.append(label, pending, input);

  var toastTimer;
  function paint() {
    label.textContent = mode === "visual"
      ? "-- VISUAL --  y copy  Esc cancel"
      : "-- NORMAL --  hjkl scroll  : commands  / search  ? help";
    pending.textContent = count + pend;
  }
  function say(msg) {
    label.textContent = msg;
    if (touch) status.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { status.classList.remove("on"); paint(); }, 2400);
  }
  paint();

  // ---------- helpers ----------
  function shown(el) { return !!el && el.getClientRects().length > 0; }
  function inPage(n) { return !!n && document.body.contains(n) && !(n.parentElement && n.parentElement.closest(".vim-ui")); }
  function cursorEl() { var n = sel.focusNode; return n && (n.nodeType === 1 ? n : n.parentElement); }

  function textNodes(skipHidden) {
    var out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentElement;
        if (!p || !n.nodeValue.trim() || p.closest(".vim-ui, script, style, noscript, .banner, .sr-only")) return NodeFilter.FILTER_REJECT;
        if (skipHidden && !shown(p)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    for (var n; (n = w.nextNode());) out.push(n);
    return out;
  }

  function ensure() {
    if (sel.rangeCount && inPage(sel.focusNode)) return true;
    var first = textNodes(true)[0];
    if (!first) return false;
    sel.collapse(first, first.nodeValue.search(/\S/));
    return true;
  }

  // Move the cursor (or the selection's free end, in visual mode).
  function put(node, offset) {
    if (!node) return;
    if (mode === "visual" && sel.rangeCount) sel.extend(node, offset);
    else sel.collapse(node, offset);
  }
  function collapseToFocus() { if (sel.rangeCount) sel.collapse(sel.focusNode, sel.focusOffset); }

  function rectAtFocus() {
    var n = sel.focusNode, o = sel.focusOffset, r = document.createRange();
    if (n.nodeType === 3 && n.length) {
      var end = o >= n.length;
      r.setStart(n, end ? n.length - 1 : o);
      r.setEnd(n, end ? n.length : o + 1);
      var b = r.getBoundingClientRect();
      return b.height ? { left: end ? b.right : b.left, top: b.top, width: b.width, height: b.height } : null;
    }
    r.setStart(n, o);
    r.collapse(true);
    var c = r.getBoundingClientRect();
    return c.height ? { left: c.left, top: c.top, width: 8, height: c.height } : null;
  }

  function draw(keepInView) {
    if (!sel.rangeCount || !inPage(sel.focusNode)) { cursor.style.display = "none"; return; }
    var b = rectAtFocus();
    if (!b) { cursor.style.display = "none"; return; }
    if (keepInView) {
      if (b.top < 48) window.scrollBy(0, b.top - 48);
      else if (b.top + b.height > innerHeight - 56) window.scrollBy(0, b.top + b.height - innerHeight + 56);
      b = rectAtFocus() || b;
    }
    var el = cursorEl(), cs = el && getComputedStyle(el), n = sel.focusNode, ch = "";
    if (mode !== "visual" && n.nodeType === 3 && sel.focusOffset < n.length) ch = n.nodeValue.charAt(sel.focusOffset);
    cursor.textContent = ch.trim() ? ch : "";
    if (cs) {
      cursor.style.fontSize = cs.fontSize;
      cursor.style.fontWeight = cs.fontWeight;
      cursor.style.letterSpacing = cs.letterSpacing;
      cursor.style.textTransform = cs.textTransform;
    }
    cursor.style.lineHeight = b.height + "px";
    cursor.style.display = "block";
    cursor.style.left = b.left + scrollX + "px";
    cursor.style.top = b.top + scrollY + "px";
    cursor.style.width = b.width + "px";
    cursor.style.height = b.height + "px";
  }

  function setMode(m) {
    mode = m;
    cursor.classList.toggle("visual", m === "visual");
    paint();
  }

  function cmp(point, node, offset) {   // where (node, offset) sits against a point: -1 before, 0 on, 1 after
    var r = document.createRange();
    r.setStart(point.node, point.offset);
    r.collapse(true);
    return r.comparePoint(node, offset);
  }

  // ---------- movement ----------
  // Selection.modify("line") can jump to the start of the page when no line follows, so up and
  // down probe the screen for the next line of text instead, and keep a goal column like vim.
  var goal = null;
  function rectOf(node, offset) {
    var r = document.createRange();
    if (node.nodeType !== 3 || !node.length) return null;
    var end = offset >= node.length;
    r.setStart(node, end ? node.length - 1 : offset);
    r.setEnd(node, end ? node.length : offset + 1);
    var b = r.getBoundingClientRect();
    return b.height ? b : null;
  }
  function scrollNow(dy) {
    var y0 = scrollY;
    window.scrollTo({ top: y0 + dy, behavior: "instant" });
    return scrollY - y0;
  }
  function stepLine(down) {
    var b = rectAtFocus();
    if (!b) return false;
    if (!goal || goal.node !== sel.focusNode || goal.offset !== sel.focusOffset) goal = { x: b.left + 1, node: null };
    var top = b.top, lh = b.height;
    for (var d = lh * 0.7; d < 360; d += 4) {
      var y = down ? top + lh / 2 + d : top + lh / 2 - d;
      if (y < 4 || y > innerHeight - 4) {
        var moved = scrollNow(down ? y - (innerHeight - 90) : y - 90);
        if (!moved) return false;
        top -= moved;
        y -= moved;
      }
      var p = caretAt(goal.x, y);
      if (!p || p.node.nodeType !== 3 || !inPage(p.node) || !p.node.nodeValue.trim()) continue;
      var r = rectOf(p.node, p.offset);
      if (!r || (down ? r.top < top + lh * 0.5 : r.top > top - lh * 0.5)) continue;
      var x = goal.x;
      put(p.node, p.offset);
      goal = { x: x, node: sel.focusNode, offset: sel.focusOffset };
      return true;
    }
    return false;
  }
  function move(dir, unit, n) {
    if (!ensure()) return;
    var a = document.activeElement;
    if (a && a.tagName === "A") a.blur();
    for (var i = 0; i < n; i++) {
      if (unit === "line") { if (!stepLine(dir === "forward")) break; continue; }
      var pn = sel.focusNode, po = sel.focusOffset;
      sel.modify(mode === "visual" ? "extend" : "move", dir, unit);
      if (!inPage(sel.focusNode)) { put(pn, po); break; }
    }
    draw(true);
  }

  function startOf(el) {
    var n = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: function (t) { return t.nodeValue.trim() ? 1 : 3; } }).nextNode();
    return n && { node: n, offset: n.nodeValue.search(/\S/) };
  }
  // { } jump by paragraph, [[ ]] by heading.
  function hopBlock(selector, back, n) {
    if (!ensure()) return;
    var pts = Array.prototype.filter.call(document.querySelectorAll(selector), shown).map(startOf).filter(Boolean);
    for (var i = 0; i < n; i++) {
      var pick = back
        ? pts.filter(function (p) { return cmp(p, sel.focusNode, sel.focusOffset) === 1; }).pop()
        : pts.filter(function (p) { return cmp(p, sel.focusNode, sel.focusOffset) === -1; })[0];
      if (!pick) break;
      put(pick.node, pick.offset);
    }
    draw(true);
  }

  function top() {
    var first = textNodes(true)[0];
    if (!first) return;
    window.scrollTo(0, 0);
    put(first, first.nodeValue.search(/\S/));
    draw(true);
  }
  function bottom() {
    var all = textNodes(true), last = all[all.length - 1];
    if (!last) return;
    put(last, Math.max(0, last.length - 1));
    draw(true);
  }

  function caretAt(x, y) {
    if (document.caretPositionFromPoint) {
      var p = document.caretPositionFromPoint(x, y);
      return p && { node: p.offsetNode, offset: p.offset };
    }
    var r = document.caretRangeFromPoint && document.caretRangeFromPoint(x, y);
    return r && { node: r.startContainer, offset: r.startOffset };
  }
  function halfPage(dir) {
    if (!ensure()) return;
    var b = rectAtFocus();
    window.scrollBy(0, dir * innerHeight / 2);
    if (!b) return draw(false);
    var p = caretAt(b.left + 1, Math.min(Math.max(b.top + b.height / 2, 8), innerHeight - 8));
    if (p && inPage(p.node)) put(p.node, p.offset);
    draw(false);
  }

  // ---------- links ----------
  function links() {
    return Array.prototype.filter.call(document.querySelectorAll("a[href]"), function (a) { return shown(a) && !a.closest(".vim-ui"); });
  }
  function where(a) {
    var r = document.createRange();
    r.selectNodeContents(a);
    return r.comparePoint(sel.focusNode, sel.focusOffset);
  }
  function goTo(a) {
    var t = document.createTreeWalker(a, NodeFilter.SHOW_TEXT).nextNode();
    put(t || a, 0);
    a.focus({ preventScroll: true });
    draw(true);
  }
  function hop(back) {
    if (!ensure()) return;
    var all = links(), pick;
    if (!all.length) return say("no links");
    if (back) {
      for (var i = all.length - 1; i >= 0; i--) if (where(all[i]) === 1) { pick = all[i]; break; }
      pick = pick || all[all.length - 1];
    } else {
      pick = all.find(function (a) { return where(a) === -1; }) || all[0];
    }
    goTo(pick);
  }
  function linkAtCursor() {
    var el = cursorEl(), a = el && el.closest("a[href]");
    return a || (document.activeElement && document.activeElement.tagName === "A" ? document.activeElement : null);
  }

  // ---------- folding (sections are set up in folio.js) ----------
  function heads() { return Array.prototype.filter.call(document.querySelectorAll(".content h2"), function (h) { return h._set; }); }
  function sectionAtCursor() {
    var h = cursorEl() && cursorEl().closest("h2");
    if (h && h._set) return h;
    var all = heads().filter(function (x) { var p = startOf(x); return p && cmp(p, sel.focusNode, sel.focusOffset) === 1; });
    return all.pop();
  }
  function fold(how) {   // "open", "close" or "toggle"
    if (!ensure()) return;
    var h = sectionAtCursor();
    if (!h) return say("no section here");
    var open = how === "toggle" ? !h._isOpen() : how === "open";
    h._set(open);
    if (!open) { var p = startOf(h); if (p) put(p.node, p.offset); }
    draw(true);
  }
  function foldAll(open) {
    heads().forEach(function (h) { h._set(open); });
    if (!open && ensure()) { var h = sectionAtCursor(); var p = h && startOf(h); if (p) put(p.node, p.offset); }
    draw(true);
  }

  // ---------- clipboard ----------
  function copy(text, what) {
    function fallback() {
      var t = document.createElement("textarea");
      t.value = text;
      t.className = "vim-ui vim-scratch";
      document.body.appendChild(t);
      t.select();
      try { document.execCommand("copy"); say("copied " + what); } catch (e) { say("copy failed"); }
      t.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { say("copied " + what); }, fallback);
    } else fallback();
  }

  // ---------- search ----------
  var origin = null, hits = [], curHit = null;
  function matches(q) {
    var out = [], lq = q.toLowerCase();
    textNodes(false).forEach(function (n) {
      var s = n.nodeValue.toLowerCase(), i = -1;
      while ((i = s.indexOf(lq, i + 1)) !== -1) out.push({ node: n, at: i });
    });
    return out;
  }
  function revealNode(node) {
    var fold = node.parentElement.closest(".fold[hidden]");
    if (!fold) return;
    var h = fold.previousElementSibling;
    while (h && h.tagName !== "H2") h = h.previousElementSibling;
    if (h && h._set) h._set(true);
  }
  function paintHits(all) {
    if (!window.CSS || !CSS.highlights || typeof Highlight === "undefined") return;
    CSS.highlights.delete("vim-hit");
    if (!all || !all.length) return;
    var ranges = all.map(function (m) {
      var r = document.createRange();
      r.setStart(m.node, m.at);
      r.setEnd(m.node, m.at + query.length);
      return r;
    });
    CSS.highlights.set("vim-hit", new Highlight(...ranges));
  }
  function select(m) {
    sel.setBaseAndExtent(m.node, m.at + query.length, m.node, m.at);
    draw(true);
  }
  // Typing in the search box only previews a match. Moving the document selection would pull
  // focus out of the box, so the selection waits for Enter.
  function preview(m) {
    revealNode(m.node);
    var r = document.createRange();
    r.setStart(m.node, m.at);
    r.setEnd(m.node, m.at + query.length);
    if (window.CSS && CSS.highlights && typeof Highlight !== "undefined") CSS.highlights.set("vim-cur", new Highlight(r));
    var b = r.getBoundingClientRect();
    if (b.top < 60 || b.bottom > innerHeight - 60) window.scrollBy(0, b.top - innerHeight / 3);
  }
  // from: {node, offset}; inclusive counts a match that starts exactly there.
  function find(back, from, inclusive, live) {
    if (!query) return say("nothing to repeat, press /");
    hits = matches(query);
    paintHits(hits);
    curHit = null;
    if (!hits.length) return say("no match: " + query);
    ensure();
    var f = from || { node: sel.focusNode, offset: sel.focusOffset };
    // cmp: -1 the hit lies ahead of the cursor, 0 under it, 1 behind it
    var where = hits.map(function (m) { return cmp({ node: m.node, offset: m.at }, f.node, f.offset); });
    var behind = where.filter(function (c) { return c === 1; }).length;
    var atOrBehind = behind + (inclusive ? 0 : where.filter(function (c) { return c === 0; }).length);
    var idx = back ? (behind > 0 ? behind - 1 : hits.length - 1) : (atOrBehind < hits.length ? atOrBehind : 0);
    curHit = hits[idx];
    if (live) preview(curHit);
    else { revealNode(curHit.node); select(curHit); }
    say("/" + query + "  " + (idx + 1) + "/" + hits.length);
  }
  function openSearch() {
    if (!ensure()) return;
    origin = { node: sel.focusNode, offset: sel.focusOffset };
    label.hidden = pending.hidden = true;
    input.hidden = false;
    input.value = "";
    input.focus();
  }
  function clearHighlights() {
    if (window.CSS && CSS.highlights) { CSS.highlights.delete("vim-hit"); CSS.highlights.delete("vim-cur"); }
  }
  function closeSearch(keep) {
    input.hidden = true;
    label.hidden = pending.hidden = false;
    input.blur();
    if (keep && curHit) select(curHit);
    else { query = ""; curHit = null; }
    clearHighlights();
    if (keep && query) paintHits(hits);
    paint();
    draw(true);
  }
  input.addEventListener("keydown", function (e) {
    e.stopPropagation();
    if (e.key === "Escape") closeSearch(false);
    else if (e.key === "Enter") { e.preventDefault(); closeSearch(!!query); }
  });
  input.addEventListener("input", function () {
    query = input.value;
    if (!query) { clearHighlights(); curHit = null; return; }
    find(false, origin, true, true);
  });

  // ---------- command palette ----------
  function openUrl(u) {
    if (/^mailto:/.test(u)) window.location.href = u;
    else window.open(u, "_blank", "noopener");   // with noopener it always returns null, so don't check it
  }
  function goHeading(name) {
    var h = Array.prototype.find.call(document.querySelectorAll(".content h2"), function (x) { return x.childNodes[0].nodeValue.trim() === name; });
    if (touch && h) { h.scrollIntoView(); return; }
    var p = h && startOf(h);
    if (!p) return;
    ensure();
    setMode("normal");
    sel.collapse(p.node, p.offset);
    h.scrollIntoView();
    draw(false);
  }
  function goTop() { if (touch) window.scrollTo(0, 0); else if (ensure()) top(); }
  function goBottom() {
    window.scrollTo(0, document.documentElement.scrollHeight);
    if (!touch && ensure()) bottom();
  }
  function commands() {
    var out = [];
    (data.links || []).forEach(function (l) {
      out.push({ label: "Go to " + l.label, run: function () { openUrl(l.url); } });
      var m = /^mailto:(.+)$/.exec(l.url || "");
      if (m) out.push({ label: "Copy " + l.label.toLowerCase().replace(/ email$/, "") + " email address", run: function () { copy(m[1], m[1]); } });
    });
    if (data.user) out.push({
      label: "Search " + data.user + "'s GitHub",
      ask: "search github.com/" + data.user,
      run: function (q) { openUrl("https://github.com/search?q=" + encodeURIComponent("user:" + data.user + " " + q)); }
    });
    if (data.template) {
      out.push({ label: "Use this template", run: function () { openUrl("https://github.com/" + data.template + "/generate"); } });
      out.push({ label: "Star the template on GitHub", run: function () { openUrl("https://github.com/" + data.template); } });
    }
    (data.sections || []).forEach(function (s) { out.push({ label: "Jump to " + s, run: function () { goHeading(s); } }); });
    if (!touch) out.push({ label: blink ? "Turn cursor blink off" : "Turn cursor blink on", run: function () {
      blink = !blink;
      store("folio-blink", blink ? "1" : "0");
      cursor.classList.toggle("blink", blink);
      say("cursor blink " + (blink ? "on" : "off"));
    } });
    out.push({ label: "Increase font size", run: function () { setFont(fontPx() + 1); } });
    out.push({ label: "Decrease font size", run: function () { setFont(fontPx() - 1); } });
    out.push({ label: "Reset font size", run: function () { setFont(16); } });
    out.push({ label: "Go to top", run: goTop });
    out.push({ label: "Go to bottom", run: goBottom });
    out.push({ label: "Fold all sections", run: function () { foldAll(false); } });
    out.push({ label: "Unfold all sections", run: function () { foldAll(true); } });
    if (!touch) out.push({ label: "Show keyboard help", run: function () { toggleHelp(true); } });
    return out;
  }
  function closePalette() {
    if (!palette) return;
    palette.el.remove();
    palette = null;
  }
  function openPalette() {
    if (palette) return;
    toggleHelp(false);
    var el = ui("vim-palette");
    var box = document.createElement("div");
    var inp = document.createElement("input");
    var list = document.createElement("ul");
    inp.setAttribute("aria-label", "Command");
    inp.placeholder = "type a command";
    box.append(inp, list);
    el.appendChild(box);
    palette = { el: el };
    var all = commands(), shownItems = [], at = 0, asking = null;

    function render() {
      var terms = inp.value.toLowerCase().split(/\s+/).filter(Boolean);
      shownItems = all.filter(function (c) { return terms.every(function (t) { return c.label.toLowerCase().indexOf(t) !== -1; }); });
      at = Math.min(at, Math.max(shownItems.length - 1, 0));
      list.textContent = "";
      shownItems.forEach(function (c, i) {
        var li = document.createElement("li");
        li.textContent = c.label;
        if (i === at) li.className = "on";
        li.addEventListener("mousedown", function (e) { e.preventDefault(); run(c); });
        list.appendChild(li);
      });
      if (!shownItems.length) { var none = document.createElement("li"); none.textContent = "no command"; none.className = "none"; list.appendChild(none); }
      var on = list.querySelector(".on");
      if (on) on.scrollIntoView({ block: "nearest" });
    }
    function run(c) {
      if (c.ask) {
        asking = c;
        inp.value = "";
        inp.placeholder = c.ask + "  (Enter to open)";
        list.textContent = "";
        return;
      }
      closePalette();
      c.run();
    }
    inp.addEventListener("input", function () { if (!asking) { at = 0; render(); } });
    inp.addEventListener("keydown", function (e) {
      e.stopPropagation();
      var k = e.key;
      if (k === "Escape") { closePalette(); return; }
      if (k === "Enter") {
        e.preventDefault();
        if (asking) { var q = inp.value.trim(), c = asking; closePalette(); if (q) c.run(q); return; }
        if (shownItems[at]) run(shownItems[at]);
      } else if (!asking && (k === "ArrowDown" || (k === "Tab" && !e.shiftKey) || (e.ctrlKey && k === "n"))) {
        e.preventDefault(); at = (at + 1) % Math.max(shownItems.length, 1); render();
      } else if (!asking && (k === "ArrowUp" || (k === "Tab" && e.shiftKey) || (e.ctrlKey && k === "p"))) {
        e.preventDefault(); at = (at - 1 + shownItems.length) % Math.max(shownItems.length, 1); render();
      }
    });
    el.addEventListener("mousedown", function (e) { if (e.target === el) closePalette(); });
    render();
    inp.focus();
  }

  // ---------- help ----------
  var HELP = [
    ["Move", [
      ["h j k l   arrows", "left, down, up, right (5j repeats)"],
      ["w  b", "word forward, back"],
      ["0  $", "start, end of line"],
      ["gg  G", "top, bottom"],
      ["{  }", "previous, next paragraph"],
      ["[[  ]]", "previous, next heading"],
      ["Ctrl-d  Ctrl-u", "half page down, up"]
    ]],
    ["Links", [
      ["Tab  Shift-Tab", "next, previous link"],
      ["Enter", "open the link under the cursor"],
      ["c", "copy that link's URL"]
    ]],
    ["Sections", [
      ["Space", "fold or unfold, on a heading"],
      ["za  zo  zc", "toggle, open, close this section"],
      ["zR  zM", "open all, close all"]
    ]],
    ["Select", [
      ["v", "start selecting, move to extend"],
      ["y", "copy the selection"]
    ]],
    ["Find", [
      ["/", "search the page, Enter to keep"],
      ["n  N", "next, previous match"]
    ]],
    ["More", [
      [":  Ctrl-Shift-P", "command palette: links, email, GitHub search, template"],
      ["gh", "highlight the cursor"],
      ["Esc", "cancel, or clear the search"],
      ["?", "this help"]
    ]]
  ];
  function toggleHelp(force) {
    var open = force === undefined ? !help : force;
    if (open && !help) {
      closePalette();
      help = ui("vim-help");
      var pre = document.createElement("pre");
      var text = "+--[ Keys ]------------------------------------------------------+\n";
      HELP.forEach(function (g) {
        text += "\n  " + g[0].toUpperCase() + "\n";
        g[1].forEach(function (r) { text += "    " + r[0] + " ".repeat(Math.max(2, 18 - r[0].length)) + r[1] + "\n"; });
      });
      pre.textContent = text;
      help.appendChild(pre);
      help.addEventListener("mousedown", function () { toggleHelp(false); });
    } else if (!open && help) {
      help.remove();
      help = null;
    }
  }

  // ---------- keys ----------
  function flash() {
    if (!ensure()) return;
    draw(true);
    cursor.classList.remove("flash");
    void cursor.offsetWidth;
    cursor.classList.add("flash");
  }
  function clearPending() { count = ""; pend = ""; paint(); }

  document.addEventListener("keydown", function (e) {
    if (touch) return;
    var k = e.key, t = e.target;
    var typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.shiftKey && k.toLowerCase() === "p")) {
      e.preventDefault();
      if (!palette) openPalette();
      return;
    }
    if (typing || e.isComposing) return;
    if (e.ctrlKey && !e.metaKey && !e.altKey && (k === "d" || k === "u")) {
      e.preventDefault();
      halfPage(k === "d" ? 1 : -1);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === "Shift" || k === "Control" || k === "Alt" || k === "Meta") return;

    if (k === "Escape") {
      if (help) toggleHelp(false);
      else if (count || pend) clearPending();
      else if (mode === "visual") { collapseToFocus(); setMode("normal"); }
      else { collapseToFocus(); clearHighlights(); if (document.activeElement) document.activeElement.blur(); }
      draw();
      return;
    }
    if (k === "?") { e.preventDefault(); toggleHelp(); return; }
    if (help) return;

    var n = parseInt(count || "1", 10);

    if (pend) {                              // second key of gg, gh, zX, [[ and ]]
      var seq = pend + k;
      clearPending();
      var ok = true;
      switch (seq) {
        case "gg": ensure(); top(); break;
        case "gh": flash(); break;
        case "za": fold("toggle"); break;
        case "zo": fold("open"); break;
        case "zc": fold("close"); break;
        case "zR": foldAll(true); break;
        case "zM": foldAll(false); break;
        case "[[": hopBlock(".content h2, .content h3", true, n); break;
        case "]]": hopBlock(".content h2, .content h3", false, n); break;
        default: ok = false;
      }
      if (ok) e.preventDefault();
      return;
    }

    if (/^[1-9]$/.test(k) || (k === "0" && count)) {
      count += k;
      e.preventDefault();
      paint();
      return;
    }

    var used = true;
    switch (k) {
      case "h": case "ArrowLeft": move("backward", "character", n); break;
      case "l": case "ArrowRight": move("forward", "character", n); break;
      case "j": case "ArrowDown": move("forward", "line", n); break;
      case "k": case "ArrowUp": move("backward", "line", n); break;
      case "w": move("forward", "word", n); break;
      case "b": move("backward", "word", n); break;
      case "0": move("backward", "lineboundary", 1); break;
      case "$": move("forward", "lineboundary", 1); break;
      case "G": if (ensure()) bottom(); break;
      case "{": hopBlock(".intro, .content :is(h2, h3, p, dt, dd, li)", true, n); break;
      case "}": hopBlock(".intro, .content :is(h2, h3, p, dt, dd, li)", false, n); break;
      case "g": case "z": case "[": case "]": pend = k; break;
      case "Tab": for (var i = 0; i < n; i++) hop(e.shiftKey); break;
      case "Enter": {
        var a = ensure() && linkAtCursor();
        if (a) a.click(); else used = false;
        break;
      }
      case "c": {
        var l = ensure() && linkAtCursor();
        if (l) copy(l.href, l.href); else say("no link under the cursor");
        break;
      }
      case " ": {
        var el = ensure() && cursorEl(), h = el && el.closest("h2");
        if (h && h._set) fold("toggle"); else used = false;
        break;
      }
      case "v":
        if (!ensure()) break;
        collapseToFocus();
        setMode(mode === "visual" ? "normal" : "visual");
        break;
      case "y": {
        var text = sel.toString();
        if (!text) { say("nothing selected, press v first"); break; }
        copy(text, text.length + " chars");
        collapseToFocus();
        setMode("normal");
        break;
      }
      case "/": ensure(); openSearch(); break;
      case "n": find(false); break;
      case "N": find(true); break;
      case ":": openPalette(); break;
      default: used = false;
    }
    if (k !== "g" && k !== "z" && k !== "[" && k !== "]") count = "";
    paint();
    if (used) e.preventDefault();
  });

  var fab = ui("vim-fab");
  [["^", "Go to top", goTop], [":", "Open the command palette", openPalette], ["v", "Go to bottom", goBottom]].forEach(function (b) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = b[0];
    btn.title = btn.ariaLabel = b[1];
    btn.addEventListener("click", function () { b[2](); });
    fab.appendChild(btn);
  });

  document.addEventListener("selectionchange", function () { draw(false); });
  window.addEventListener("resize", function () { draw(false); });
  document.addEventListener("click", function () { setTimeout(function () { draw(false); }, 0); });
})();
