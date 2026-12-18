(function () {
  'use strict';
  var cv = document.querySelector('.rff-canvas');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var seed = 20270101;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  function gauss() { var u = rnd() || 1e-9, v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  var COLS = ['#74A9CF', '#3690C0', '#0570B0', '#045A8D', '#02385A'];
  var feats = [];
  for (var i = 0; i < 9; i++) {
    feats.push({
      w: 2.2 + Math.abs(gauss()) * 4.2,          // spatial frequency (cycles across the band)
      b: rnd() * 2 * Math.PI,                     // random phase
      v: (rnd() < 0.5 ? -1 : 1) * (0.05 + rnd() * 0.09), // drift speed (rad/s): slow
      a: 0.55 + rnd() * 0.45,                     // amplitude share
      c: COLS[i % COLS.length],
      o: 0.36 + rnd() * 0.24                      // stroke opacity
    });
  }

  var W = 0, H = 0, dpr = 1;
  function size() {
    var r = cv.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    var mid = H / 2, amp = H * 0.40, step = Math.max(2, W / 360);
    var narrow = W < 560; ctx.lineWidth = narrow ? 1 : 1.25;
    ctx.lineJoin = 'round';
    for (var k = 0; k < (narrow ? 5 : feats.length); k++) {
      var f = feats[k], ph = f.b + f.v * t;
      ctx.beginPath();
      for (var x = 0; x <= W + step; x += step) {
        var u = Math.min(x, W) / W;
        var env = Math.pow(Math.sin(Math.PI * u), 1.6);   // fade to the baseline at both ends
        var y = mid - amp * f.a * env * Math.cos(2 * Math.PI * f.w * u + ph);
        if (x === 0) ctx.moveTo(0, y); else ctx.lineTo(Math.min(x, W), y);
      }
      ctx.globalAlpha = f.o;
      ctx.strokeStyle = f.c;
      ctx.stroke();
    }
    ctx.globalAlpha = 0.35;
    var g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(4,90,141,0)'); g.addColorStop(0.5, 'rgba(4,90,141,1)'); g.addColorStop(1, 'rgba(4,90,141,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 0.75;
    ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(W, mid); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  var visible = true, raf = 0, t0 = null, tAcc = 0, last = null;
  function frame(ts) {
    raf = 0;
    if (last !== null) tAcc += Math.min((ts - last) / 1000, 0.1);
    last = ts;
    draw(tAcc);
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function start() { if (RM || raf || !visible || document.hidden) return; last = null; raf = requestAnimationFrame(frame); }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  size(); draw(0);
  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt); rt = setTimeout(function () { size(); draw(tAcc); }, 120);
  });
  if (RM) return;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting; if (visible) start(); else stop();
    }).observe(cv);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  start();
})();
