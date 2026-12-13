// Background type "life": one glider per small wrapping tile, tiled across the page, so the pattern
// repeats. Dead cells are the usual faint "+", live cells are a little darker. Both are a dim brown so text stays readable.
(function () {
  var canvas = document.getElementById("folio-bg");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  var W = 24, H = 16, CELL = 24, STEP_MS = 280;
  var grid = [];
  function reset() {
    grid = [];
    for (var y = 0; y < H; y++) grid.push(new Array(W).fill(0));
    [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]].forEach(function (p) { grid[p[1] + 2][p[0] + 2] = 1; });
  }
  function step() {
    var next = grid.map(function (row) { return row.slice(); });
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var n = 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++)
        if (dx || dy) n += grid[(y + dy + H) % H][(x + dx + W) % W];
      next[y][x] = n === 3 || (n === 2 && grid[y][x]) ? 1 : 0;
    }
    grid = next;
  }
  function draw() {
    var dpr = window.devicePixelRatio || 1, w = innerWidth, h = innerHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.font = "600 14px " + (getComputedStyle(document.body).fontFamily || "monospace");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    var dark = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
    var brown = dark ? "#8a4a1e" : "#7b2b12";
    for (var y = 0; y * CELL < h + CELL; y++) for (var x = 0; x * CELL < w + CELL; x++) {
      var on = grid[y % H][x % W];
      ctx.globalAlpha = on ? 0.28 : 0.13;
      ctx.fillStyle = brown;
      ctx.fillText(on ? "#" : "+", x * CELL + CELL / 2, y * CELL + CELL / 2);
    }
    ctx.globalAlpha = 1;
  }
  reset();
  draw();
  window.addEventListener("resize", draw);
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  setInterval(function () { if (!document.hidden) { step(); draw(); } }, STEP_MS);
})();
