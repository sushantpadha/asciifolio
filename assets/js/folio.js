// Keyboard shortcuts: number keys follow the [n] links in the jump bar, 0 goes back to the top,
// and capital letters follow the [X] links set with `key:` in _config.yml (Shift+G and so on).
document.addEventListener("keydown", function (e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  var t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;

  if (e.key === "0") {
    window.scrollTo({ top: 0 });
    return;
  }

  var jump = document.querySelector('a[data-key="' + e.key + '"]');
  if (jump) {
    var target = document.querySelector(jump.getAttribute("href"));
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView();
    history.replaceState(null, "", jump.getAttribute("href"));
    return;
  }

  // Capital letters only, so a stray lowercase key does nothing.
  var link = document.querySelector('a[data-open="' + e.key + '"]');
  if (!link) return;
  e.preventDefault();
  if (link.protocol === "mailto:") {
    window.location.href = link.href;
  } else if (!window.open(link.href, "_blank", "noopener")) {
    window.location.href = link.href;
  }
});
