// Every section folds. A leading `{: .featured}` list stays visible (the pinned part) and the rest
// hides; sections without one fold completely. Pinned sections start folded, the others open.
(function () {
  var content = document.querySelector(".content");
  if (!content) return;
  var heads = content.querySelectorAll("h2");

  function setOpen(h, fold, open) {
    fold.hidden = !open;
    h.setAttribute("aria-expanded", open);
    h.querySelector(".fold-state").textContent = open ? "[-]" : (window.matchMedia && matchMedia("(pointer: coarse)").matches ? "[+] tap to expand" : "[+] press space to expand");
  }

  heads.forEach(function (h) {
    var rest = [], pinned = false;
    for (var n = h.nextElementSibling; n && n.tagName !== "H2"; n = n.nextElementSibling) {
      if (n.matches("ul.featured") && !rest.length) pinned = true;
      else rest.push(n);
    }
    if (!rest.length) return;
    var fold = document.createElement("div");
    fold.className = "fold";
    rest[0].before(fold);
    rest.forEach(function (n) { fold.appendChild(n); });

    var state = document.createElement("span");
    state.className = "fold-state";
    h.appendChild(state);
    h.tabIndex = 0;
    h.setAttribute("role", "button");
    h._fold = fold;
    h._set = function (open) { setOpen(h, fold, open); };
    h._isOpen = function () { return !fold.hidden; };
    setOpen(h, fold, !pinned);

    function toggle() { setOpen(h, fold, fold.hidden); }
    h.addEventListener("click", function () { if (getSelection().isCollapsed) toggle(); });
    h.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });
  });

  // A #link to a folded section opens it. Keyboard navigation lives in vim.js.
  function reveal() {
    var h = document.querySelector(location.hash || "#none");
    if (h && h._set) h._set(true);
  }
  window.addEventListener("hashchange", reveal);
  reveal();
})();
