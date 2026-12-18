(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var METHOD = {
    kerl: { name: 'Kerl (ours)', short: 'Kerl', color: 'var(--kerl)' },
    crl: { name: 'Scaled CRL', short: 'CRL', color: 'var(--crl)' },
    srl: { name: 'Scaled SRL', short: 'SRL', color: 'var(--srl)' },
    sacher: { name: 'SAC+HER', short: 'SAC+HER', color: 'var(--sac)' }
  };
  var DEPTHS = [4, 8, 16, 32, 64, 128, 256];
  var touchLeaves = [];
  function mouseLeave(el, f) {
    touchLeaves.push({ el: el, f: f });
    return function (ev) { if (ev && ev.pointerType && ev.pointerType !== 'mouse') return; f(ev); };
  }
  document.addEventListener('pointerdown', function (ev) {
    if (ev.pointerType === 'mouse') return;
    touchLeaves = touchLeaves.filter(function (h) { return h.el.isConnected; });
    touchLeaves.forEach(function (h) { if (!h.el.contains(ev.target)) h.f(ev); });
  }, true);
  function depthColor(d) { return 'var(--depth-' + d + ')'; }

  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function htmlEl(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(parent, x, y, str, cls, attrs) {
    var a = { x: x, y: y, 'class': cls };
    for (var k in attrs || {}) a[k] = attrs[k];
    var t = svgEl('text', a, parent);
    t.textContent = str;
    return t;
  }
  function scale(d0, d1, r0, r1) {
    var f = function (v) { return r0 + (v - d0) / (d1 - d0 || 1) * (r1 - r0); };
    f.inv = function (p) { return d0 + (p - r0) / (r1 - r0 || 1) * (d1 - d0); };
    return f;
  }
  function niceStep(max, count) {
    var raw = max / Math.max(count, 1), p = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }
  function ticks(max, count) {
    var s = niceStep(max, count), out = [];
    for (var v = 0; v <= max + 1e-9; v += s) out.push(+v.toFixed(6));
    return out;
  }
  function niceMax(max, count) { var s = niceStep(max, count); return Math.ceil(max / s - 1e-9) * s; }
  function fmt(v) { return v === null || v === undefined || isNaN(v) ? 'n/a' : String(Math.round(v)); }
  function fmtSteps(m) { if (m <= 0) return '0'; return m >= 1000 ? (m / 1000).toFixed(m % 1000 ? 2 : 0).replace(/0$/, '') + 'B' : Math.round(m) + 'M'; }
  function linePath(xs, ys, sx, sy) {
    var d = '';
    for (var i = 0; i < xs.length; i++) {
      if (ys[i] === null || ys[i] === undefined) continue;
      d += (d ? 'L' : 'M') + sx(xs[i]).toFixed(1) + ',' + sy(ys[i]).toFixed(1);
    }
    return d;
  }
  function bandPath(xs, lo, hi, sx, sy) {
    var top = '', bot = '';
    for (var i = 0; i < xs.length; i++) top += (i ? 'L' : 'M') + sx(xs[i]).toFixed(1) + ',' + sy(hi[i]).toFixed(1);
    for (var j = xs.length - 1; j >= 0; j--) bot += 'L' + sx(xs[j]).toFixed(1) + ',' + sy(Math.max(lo[j], 0)).toFixed(1);
    return top + bot + 'Z';
  }
  function nearest(xs, x) {
    var lo = 0, hi = xs.length - 1;
    if (x <= xs[0]) return 0;
    if (x >= xs[hi]) return hi;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (xs[mid] < x) lo = mid; else hi = mid; }
    return x - xs[lo] < xs[hi] - x ? lo : hi;
  }
  function spread(items, gap, top, bottom) {
    items.sort(function (a, b) { return a.y - b.y; });
    var i;
    for (i = 0; i < items.length; i++) {
      if (i === 0) items[i].y = Math.max(items[i].y, top);
      else if (items[i].y - items[i - 1].y < gap) items[i].y = items[i - 1].y + gap;
    }
    for (i = items.length - 1; i >= 0; i--) {
      var lim = i === items.length - 1 ? bottom : items[i + 1].y - gap;
      if (items[i].y > lim) items[i].y = lim;
    }
    return items;
  }
  function legend(parent, entries, extraCls) {
    var lg = htmlEl('div', 'kc-legend' + (extraCls ? ' ' + extraCls : ''), parent);
    entries.forEach(function (e) {
      var k = htmlEl('span', 'kc-key' + (e.cls ? ' ' + e.cls : ''), lg);
      var sw = htmlEl('i', 'kc-sw' + (e.dash ? ' kc-sw-dash' : '') + (e.line ? ' kc-sw-line' : ''), k);
      sw.style.setProperty('--c', e.color);
      sw.setAttribute('aria-hidden', 'true');
      htmlEl('span', '', k, e.label);
    });
    return lg;
  }
  function srTable(parent, caption, head, rows) {
    var t = htmlEl('table', '', htmlEl('div', 'kc-sr', parent));
    htmlEl('caption', '', t, caption);
    var tr = htmlEl('tr', '', htmlEl('thead', '', t));
    head.forEach(function (h) { htmlEl('th', '', tr, h).setAttribute('scope', 'col'); });
    var tb = htmlEl('tbody', '', t);
    rows.forEach(function (r) {
      var row = htmlEl('tr', '', tb);
      r.forEach(function (c, i) { var cell = htmlEl(i ? 'td' : 'th', '', row, c); if (!i) cell.setAttribute('scope', 'row'); });
    });
  }
  function newSvg(parent, w, h, label) {
    var s = svgEl('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, 'class': 'kc-svg', role: 'img',
                           'aria-label': label }, parent);
    return s;
  }
  function style(e, css) { e.setAttribute('style', css); return e; }

  function tooltip(root) {
    var tip = htmlEl('div', 'kc-tip', root);
    tip.setAttribute('aria-hidden', 'true');
    return {
      show: function (html, px, py) {
        tip.innerHTML = html;
        tip.classList.add('is-on');
        var rw = root.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
        var x = px + 14; if (x + tw > rw - 4) x = px - tw - 14; if (x < 4) x = 4;
        var y = py - th - 10; if (y < 0) y = py + 16;
        tip.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
      },
      hide: function () { tip.classList.remove('is-on'); }
    };
  }
  function rowHtml(color, label, val, strong) {
    return '<div class="kc-tip-row' + (strong ? ' is-strong' : '') + '"><i style="--c:' + color + '"></i><span>' +
      label + '</span><b>' + val + '</b></div>';
  }
  function localPoint(root, ev) {
    var r = root.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }

  function linePanel(svg, o) {
    var g = svgEl('g', { transform: 'translate(' + o.x + ',' + o.y + ')' }, svg);
    var m = o.margin || { t: o.title ? 26 : 8, r: o.endLabels ? 44 : 10, b: o.compact ? 8 : 24, l: o.compact ? 8 : 36 };
    var pw = o.w - m.l - m.r, ph = o.h - m.t - m.b;
    var sx = scale(0, o.xmax, m.l, m.l + pw), sy = scale(0, o.ymax, m.t + ph, m.t);
    if (o.title) {
      var tt = text(g, o.compact ? 0 : Math.max(0, m.l - 30), 14, o.title, 'kc-ptitle');
      if (o.sub) { var ts = svgEl('tspan', { 'class': 'kc-psub', dx: 6 }, tt); ts.textContent = o.sub; }
    }
    if (!o.compact) {
      (o.yTicks || ticks(o.ymax, 3)).forEach(function (v) {
        svgEl('line', { x1: m.l, x2: m.l + pw, y1: sy(v), y2: sy(v), 'class': v ? 'kc-grid' : 'kc-base' }, g);
        text(g, m.l - 6, sy(v) + 3.5, fmt(v), 'kc-tick', { 'text-anchor': 'end' });
      });
      (o.xTicks || ticks(o.xmax, 2)).forEach(function (v, i, arr) {
        var anchor = i === 0 ? 'start' : i === arr.length - 1 && sx(v) > m.l + pw - 12 ? 'end' : 'middle';
        text(g, sx(v), m.t + ph + 16, (o.xfmt || fmt)(v), 'kc-tick', { 'text-anchor': anchor });
      });
    } else {
      svgEl('line', { x1: m.l, x2: m.l + pw, y1: sy(0), y2: sy(0), 'class': 'kc-base' }, g);
    }
    var plot = svgEl('g', {}, g);
    o.series.forEach(function (s) {
      if (s.band && s.lo) style(svgEl('path', { d: bandPath(s.x, s.lo, s.hi.map(function (v) { return Math.min(v, o.ymax); }), sx, sy), 'class': 'kc-band' + (o.bandCls ? ' ' + o.bandCls : '') }, plot),
                                'fill:' + s.color);
    });
    o.series.forEach(function (s) {
      var p = svgEl('path', { d: linePath(s.x, s.m, sx, sy), 'class': 'kc-line ' + (s.dash ? 'kc-fade kc-dash' : 'kc-draw'),
                              pathLength: s.dash ? null : 1 }, plot);
      style(p, 'stroke:' + s.color + ';stroke-width:' + (s.width || 1.75) + 'px' + (s.delay ? ';transition-delay:' + s.delay + 'ms' : ''));
    });
    if (o.endLabels) {
      var items = o.series.filter(function (s) { return s.label; }).map(function (s) {
        var i = s.m.length - 1; return { s: s, x: sx(s.x[i]), y: sy(s.m[i]) + 3.5 };
      });
      spread(items, 12, m.t + 4, m.t + ph + 3).forEach(function (it) {
        text(g, m.l + pw + 6, it.y, it.s.label, 'kc-endlabel');
      });
    }
    if (o.tip) {
      var guide = svgEl('line', { y1: m.t, y2: m.t + ph, 'class': 'kc-guide' }, g);
      var dots = o.series.map(function (s) {
        return style(svgEl('circle', { r: 3.5, 'class': 'kc-dot' }, g), 'fill:' + s.color);
      });
      var hit = svgEl('rect', { x: m.l, y: m.t, width: pw, height: ph, 'class': 'kc-hit' }, g);
      var move = function (ev) {
        var lp = localPoint(o.root, ev), sr = svg.getBoundingClientRect();
        var xv = sx.inv(ev.clientX - sr.left - o.x);
        xv = Math.max(0, Math.min(o.xmax, xv));
        var html = '<div class="kc-tip-h">' + (o.tipTitle ? o.tipTitle + ' &middot; ' : '') + fmtSteps(xv) + ' steps</div>';
        guide.setAttribute('x1', sx(xv)); guide.setAttribute('x2', sx(xv)); guide.classList.add('is-on');
        var rows = [];
        o.series.forEach(function (s, k) {
          var last = s.x[s.x.length - 1];
          if (xv > last + o.xmax * 0.01 || s.noTip) { dots[k].classList.remove('is-on'); return; }
          var i = nearest(s.x, xv);
          dots[k].setAttribute('cx', sx(s.x[i])); dots[k].setAttribute('cy', sy(s.m[i])); dots[k].classList.add('is-on');
          rows.push({ v: s.m[i], h: rowHtml(s.color, s.tipLabel || s.label, fmt(s.m[i]), s.strong) });
        });
        if (o.sortTip) rows.sort(function (a, b) { return b.v - a.v; });
        html += rows.map(function (r) { return r.h; }).join('');
        o.tip.show(html, lp.x, lp.y);
      };
      var leave = function () {
        o.tip.hide(); guide.classList.remove('is-on'); dots.forEach(function (d) { d.classList.remove('is-on'); });
      };
      hit.addEventListener('pointermove', move);
      hit.addEventListener('pointerdown', move);
      hit.addEventListener('pointerleave', mouseLeave(hit, leave));
    }
    return { g: g, sx: sx, sy: sy, m: m, pw: pw, ph: ph };
  }

  function sotaBars(root, D) {
    var d = D.sota, W = root.clientWidth, methods = d.methods;
    legend(root, ['kerl', 'crl', 'srl', 'sacher'].map(function (k) { return { label: METHOD[k].name, color: METHOD[k].color }; }));
    var tip = tooltip(root);
    var tipFor = function (t, k) {
      return '<div class="kc-tip-h">' + t.label + '</div>' + ['kerl', 'crl', 'srl', 'sacher'].map(function (mk) {
        return rowHtml(METHOD[mk].color, METHOD[mk].name, fmt(t.scores[mk]), mk === k);
      }).join('');
    };
    var bars = [];
    if (W >= 620) {
      var H = Math.round(Math.min(380, Math.max(300, W * 0.34)));
      var svg = newSvg(root, W, H, 'Bar chart of final time-at-goal on the five hardest tasks for SAC+HER, scaled CRL, scaled SRL and Kerl.');
      var m = { t: 22, r: 4, b: 46, l: 34 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
      var sy = scale(0, 800, m.t + ph, m.t);
      [0, 200, 400, 600, 800].forEach(function (v) {
        svgEl('line', { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v), 'class': v ? 'kc-grid' : 'kc-base' }, svg);
        text(svg, m.l - 6, sy(v) + 3.5, v, 'kc-tick', { 'text-anchor': 'end' });
      });
      var n = d.tasks.length, gw = pw / n, bw = Math.min(30, (gw - 28) / 4 - 3), gap = 3;
      d.tasks.forEach(function (t, i) {
        var cx = m.l + gw * (i + 0.5), x0 = cx - (4 * bw + 3 * gap) / 2;
        methods.forEach(function (k, j) {
          var v = t.scores[k], x = x0 + j * (bw + gap);
          if (v === null) {
            text(svg, x + bw / 2, sy(0) - 5, 'n/a', 'kc-val kc-na', { 'text-anchor': 'middle' });
            return;
          }
          var h = Math.max(sy(0) - sy(v), 1.5);
          var r = svgEl('path', { d: barPath(x, sy(0) - h, bw, h, 3), 'class': 'kc-bar' + (k === 'kerl' ? ' is-kerl' : '') }, svg);
          style(r, 'fill:' + METHOD[k].color + ';transition-delay:' + (i * 90 + j * 40) + 'ms');
          text(svg, x + bw / 2, sy(0) - h - 6, fmt(v), 'kc-val' + (k === 'kerl' ? ' is-kerl' : ''), { 'text-anchor': 'middle' });
          bars.push({ el: r, t: t, k: k });
        });
        var words = splitLabel(t.label);
        words.forEach(function (wd, li) { text(svg, cx, sy(0) + 18 + li * 15, wd, 'kc-cat', { 'text-anchor': 'middle' }); });
        var hit = svgEl('rect', { x: cx - gw / 2, y: m.t, width: gw, height: ph + 40, 'class': 'kc-hit' }, svg);
        hoverGroup(hit, root, tip, function () { return tipFor(t, 'kerl'); }, bars.filter(function (b) { return b.t === t; }));
      });
    } else {
      var rowH = 15, blockH = 24 + 4 * (rowH + 4) + 16, Hn = d.tasks.length * blockH;
      var svgN = newSvg(root, W, Hn, 'Bar chart of final time-at-goal on the five hardest tasks.');
      var lw = 62, sxn = scale(0, 800, lw, W - 36);
      d.tasks.forEach(function (t, i) {
        var y0 = i * blockH;
        text(svgN, 0, y0 + 14, t.label, 'kc-ptitle');
        ['kerl', 'crl', 'srl', 'sacher'].forEach(function (k, j) {
          var y = y0 + 24 + j * (rowH + 4), v = t.scores[k];
          text(svgN, lw - 8, y + rowH - 3.5, METHOD[k].short, 'kc-tick' + (k === 'kerl' ? ' is-kerl' : ''), { 'text-anchor': 'end' });
          if (v === null) { text(svgN, lw + 2, y + rowH - 3.5, 'n/a', 'kc-val kc-na'); return; }
          var w = Math.max(sxn(v) - lw, 1.5);
          var r = svgEl('path', { d: hbarPath(lw, y, w, rowH, 3), 'class': 'kc-hbar' }, svgN);
          style(r, 'fill:' + METHOD[k].color + ';transition-delay:' + (i * 80 + j * 30) + 'ms');
          text(svgN, lw + w + 5, y + rowH - 3.5, fmt(v), 'kc-val' + (k === 'kerl' ? ' is-kerl' : ''));
        });
        var hit = svgEl('rect', { x: 0, y: y0, width: W, height: blockH - 8, 'class': 'kc-hit' }, svgN);
        hoverGroup(hit, root, tip, function () { return tipFor(t, 'kerl'); }, []);
      });
    }
    srTable(root, 'Final time at goal (last 5 epochs, 5 seeds)', ['Task'].concat(methods.map(function (k) { return METHOD[k].name; })),
      d.tasks.map(function (t) { return [t.label].concat(methods.map(function (k) { return fmt(t.scores[k]); })); }));
  }
  function splitLabel(s) {
    var w = s.split(' ');
    if (w.length < 2) return [s];
    var first = w.shift(); return [first, w.join(' ')];
  }
  function barPath(x, y, w, h, r) {
    r = Math.min(r, w / 2, h);
    return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + w - r) +
      'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h) + 'Z';
  }
  function hbarPath(x, y, w, h, r) {
    r = Math.min(r, h / 2, w);
    return 'M' + x + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h - r) +
      'Q' + (x + w) + ',' + (y + h) + ' ' + (x + w - r) + ',' + (y + h) + 'H' + x + 'Z';
  }
  function hoverGroup(hit, root, tip, html, marks) {
    var on = function (ev) {
      var p = localPoint(root, ev); tip.show(html(), p.x, p.y);
      root.classList.add('kc-dim'); marks.forEach(function (b) { b.el.classList.add('is-hot'); });
    };
    var off = function () { tip.hide(); root.classList.remove('kc-dim'); marks.forEach(function (b) { b.el.classList.remove('is-hot'); }); };
    hit.addEventListener('pointermove', on);
    hit.addEventListener('pointerdown', on);
    hit.addEventListener('pointerleave', mouseLeave(hit, off));
  }

  function hardestCurves(root, D) {
    var d = D.hardest, W = root.clientWidth;
    legend(root, ['kerl', 'crl', 'srl'].map(function (k) { return { label: METHOD[k].name, color: METHOD[k].color, line: true }; }));
    var tip = tooltip(root);
    var cols = W >= 900 ? 4 : W >= 560 ? 3 : 2;
    var grid = htmlEl('div', 'kc-panels', root);
    grid.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
    d.tasks.forEach(function (t) {
      var cell = htmlEl('div', 'kc-cell', grid);
      var w = cell.clientWidth || Math.floor((W - (cols - 1) * 18) / cols), h = Math.round(Math.max(150, w * 0.74));
      var ymax = 0;
      ['kerl', 'crl', 'srl'].forEach(function (k) { var s = t.series[k]; if (s) ymax = Math.max(ymax, Math.max.apply(null, s.hi)); });
      ymax = niceMax(ymax * 1.02, 3);
      var svg = newSvg(cell, w, h, t.label + ': time-at-goal over environment steps for Kerl, scaled CRL and scaled SRL.');
      linePanel(svg, {
        x: 0, y: 0, w: w, h: h, xmax: t.xmax, ymax: ymax, title: t.label, root: root, tip: tip, tipTitle: t.label,
        margin: { t: 26, r: 8, b: 22, l: 32 }, yTicks: ticks(ymax, 3), xTicks: [0, t.xmax / 2, t.xmax], xfmt: fmtSteps,
        series: ['srl', 'crl', 'kerl'].filter(function (k) { return t.series[k]; }).map(function (k) {
          var s = t.series[k];
          return { color: METHOD[k].color, x: s.x, m: s.m, lo: s.lo, hi: s.hi, band: true, width: k === 'kerl' ? 2.25 : 1.6,
                   label: METHOD[k].name + ' (d' + s.depth + ')', strong: k === 'kerl' };
        }).reverse()
      });
    });
    htmlEl('p', 'kc-note', root, 'Shaded: 95% confidence interval over seeds, as in the paper. x: environment steps.');
    srTable(root, 'Final time-at-goal per task (paper values)', ['Task', 'Kerl', 'Scaled CRL', 'Scaled SRL'],
      d.tasks.map(function (t) { return [t.label, t.series.kerl.final, t.series.crl.final, t.series.srl.final]; }));
  }

  function depthCurves(root, D) {
    var d = D.depth, W = root.clientWidth;
    var featured = root.getAttribute('data-featured') || root._featured || d.featured;
    var all = d.tasks.reduce(function (s, t) { Object.keys(t.depths).forEach(function (k) { if (s.indexOf(+k) < 0) s.push(+k); }); return s; }, []);
    all.sort(function (a, b) { return a - b; });
    legend(root, all.map(function (k) { return { label: k === all[0] ? 'Depth ' + k : String(k), color: depthColor(k), line: true }; }), 'kc-legend-ramp');
    var tip = tooltip(root);
    var wide = W >= 820;
    var wrap = htmlEl('div', 'kc-depth' + (wide ? ' is-wide' : ''), root);
    var main = htmlEl('div', 'kc-depth-main', wrap); main.tabIndex = -1;
    var side = htmlEl('div', 'kc-depth-side', wrap);
    var thumbCols = 3;
    var sideW = wide ? Math.floor(W * 0.4) : W, tw = Math.floor((sideW - (thumbCols - 1) * 10) / thumbCols);
    var th = Math.round(tw * 0.62) + 22;
    var mainW = wide ? W - sideW - 28 : W;
    var mainH = wide ? Math.max(3 * th + 2 * 10 + 4, 320) : Math.round(Math.max(260, W * 0.72));
    var task = d.tasks.filter(function (t) { return t.key === featured; })[0] || d.tasks[0];
    var ds = Object.keys(task.depths).map(Number).sort(function (a, b) { return a - b; });
    var ymax = niceMax(Math.max.apply(null, ds.map(function (k) { return Math.max.apply(null, task.depths[k].hi); })) * 1.02, 4);
    var svg = newSvg(main, mainW, mainH, task.label + ': time-at-goal over environment steps for network depths ' + ds.join(', ') + '.');
    linePanel(svg, {
      x: 0, y: 0, w: mainW, h: mainH, xmax: task.xmax, ymax: ymax, title: task.label, sub: task.figure, root: root, tip: tip,
      tipTitle: task.label, sortTip: true, endLabels: true, bandCls: 'kc-band-soft', margin: { t: 28, r: 40, b: 24, l: 36 },
      yTicks: ticks(ymax, 4), xTicks: ticks(task.xmax, 4), xfmt: fmtSteps,
      series: ds.map(function (k) {
        var s = task.depths[k];
        return { color: depthColor(k), x: s.x, m: s.m, lo: s.lo, hi: s.hi, band: true, width: 2, label: String(k),
                 tipLabel: 'depth ' + k + ' (n=' + s.n + ')' };
      })
    });
    var tg = htmlEl('div', 'kc-thumbs', side);
    tg.style.gridTemplateColumns = 'repeat(' + thumbCols + ', minmax(0, 1fr))';
    d.tasks.forEach(function (t) {
      if (t.key === task.key) return;
      var b = htmlEl('button', 'kc-thumb', tg);
      b.type = 'button';
      b.setAttribute('aria-label', 'Show ' + t.label + ' in the large panel');
      var tds = Object.keys(t.depths).map(Number).sort(function (a, c) { return a - c; });
      var ym = niceMax(Math.max.apply(null, tds.map(function (k) { return Math.max.apply(null, t.depths[k].m); })) * 1.05, 2);
      var s = newSvg(b, tw, th, '');
      s.setAttribute('aria-hidden', 'true');
      linePanel(s, {
        x: 0, y: 0, w: tw, h: th, xmax: t.xmax, ymax: ym, title: shortLabel(t.label), compact: true,
        margin: { t: 20, r: 2, b: 2, l: 0 },
        series: tds.map(function (k) { return { color: depthColor(k), x: t.depths[k].x, m: t.depths[k].m, width: 1.25 }; })
      });
      b.addEventListener('click', function () {
        root._featured = t.key; render(root);
        var mainEl = root.querySelector('.kc-depth-main'); if (mainEl) mainEl.focus({ preventScroll: true });
      });
    });
    htmlEl('p', 'kc-note', root, 'Actor and critic share the same depth; width 256. Shaded: one standard deviation over seeds. ' +
      (wide ? 'Click a small panel to enlarge it.' : 'Tap a small panel to enlarge it.'));
    srTable(root, 'Time-at-goal at the end of training, by depth (' + d.source + ')', ['Task'].concat(all.map(function (k) { return 'Depth ' + k; })),
      d.tasks.map(function (t) {
        return [t.label].concat(all.map(function (k) { var s = t.depths[k]; return s ? fmt(s.m[s.m.length - 1]) : '-'; }));
      }));
  }
  function inRes(root) { return !!(root.closest && root.closest('.res')); }
  function shortLabel(s) { return s.replace('Humanoid', 'Hum.').replace(' Maze', ' M.').replace('Arm ', ''); }

  function criticHeatmap(root, D) {
    var d = D.heatmap, W = root.clientWidth, n = d.actor_depths.length;
    var tip = tooltip(root);
    var cols = W >= 480 ? 3 : 1;
    var grid = htmlEl('div', 'kc-panels', root);
    grid.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
    d.tasks.forEach(function (t, ti) {
      var cell = htmlEl('div', 'kc-cell kc-heat', grid);
      var w = Math.min(cell.clientWidth || W, cols === 1 ? 360 : 9999);
      var res = inRes(root), ml = cols === 1 || ti === 0 || res ? 40 : 18, mb = res ? 40 : 34, mt = res ? 30 : 26;
      var cs = Math.floor((w - (cols === 1 ? ml : 40) - 4) / n), h = mt + cs * n + mb;
      if (res && cols === 1) cs = Math.min(cs, 60), h = mt + cs * n + mb;
      var svg = newSvg(cell, w, h, t.label + ': time-at-goal for actor depth (columns) against critic depth (rows).');
      text(svg, ml, res ? 17 : 15, t.label, 'kc-ptitle');
      var hl = d.highlight[t.key];
      var flat = [].concat.apply([], t.values), vmin = Math.min.apply(null, flat), vmax = Math.max.apply(null, flat);
      for (var i = 0; i < n; i++) {
        var row = n - 1 - i;
        if (ml > 20 || cols === 1) text(svg, ml - 7, mt + row * cs + cs / 2 + 4, d.critic_depths[i], 'kc-tick', { 'text-anchor': 'end' });
        for (var j = 0; j < n; j++) {
          var v = t.values[i][j], p = (v - vmin) / (vmax - vmin || 1);
          var x = ml + j * cs, y = mt + row * cs;
          var fill = 'color-mix(in srgb, var(--kerl) ' + Math.round(7 + Math.pow(p, 0.9) * 93) + '%, var(--surface))';
          var r = svgEl('rect', { x: x + 1, y: y + 1, width: cs - 2, height: cs - 2, rx: 3, 'class': 'kc-cellrect' }, svg);
          style(r, 'fill:' + fill + ';transition-delay:' + (ti * 120 + (row + j) * 35) + 'ms');
          var tc = p > 0.42 ? 'kc-cellval is-light' : 'kc-cellval';
          if (cs >= 19) { var vt = text(svg, x + cs / 2, y + cs / 2 + (res && cs >= 40 ? 5 : 4), v, tc, { 'text-anchor': 'middle' }); if (cs < 28) vt.setAttribute('style', 'font-size:' + Math.max(9, Math.round(cs * 0.42)) + 'px'); }
          (function (v, i, j, r) {
            var on = function (ev) {
              var lp = localPoint(root, ev);
              tip.show('<div class="kc-tip-h">' + t.label + '</div><div class="kc-tip-row is-strong"><span>critic ' +
                d.critic_depths[i] + ', actor ' + d.actor_depths[j] + '</span><b>' + v + '</b></div>', lp.x, lp.y);
              r.classList.add('is-hot');
            };
            r.addEventListener('pointermove', on); r.addEventListener('pointerdown', on);
            r.addEventListener('pointerleave', mouseLeave(r, function () { tip.hide(); r.classList.remove('is-hot'); }));
          })(v, i, j, r);
        }
      }
      for (var k = 0; k < n; k++) text(svg, ml + k * cs + cs / 2, mt + n * cs + (res ? 16 : 14), d.actor_depths[k], 'kc-tick', { 'text-anchor': 'middle' });
      text(svg, ml + n * cs / 2, mt + n * cs + (res ? 35 : 30), 'Actor depth', 'kc-axis', { 'text-anchor': 'middle' });
      if (ml > 20 && (!res || ti === 0 || cols === 1)) text(svg, 10, mt + n * cs / 2, 'Critic depth', 'kc-axis', { 'text-anchor': 'middle', transform: 'rotate(-90 10 ' + (mt + n * cs / 2) + ')' });
      if (hl && inRes(root)) svgEl('rect', { x: (hl.kind === 'col' ? ml + hl.index * cs : ml) - 0.5, y: (hl.kind === 'col' ? mt : mt + (n - 1 - hl.index) * cs) - 0.5, width: (hl.kind === 'col' ? cs : n * cs) + 1, height: (hl.kind === 'col' ? n * cs : cs) + 1, rx: 5, 'class': 'kc-hl' }, svg);
      else if (hl) {
        var hx, hy, hw, hh;
        if (hl.kind === 'col') { hx = ml + hl.index * cs; hy = mt; hw = cs; hh = n * cs; }
        else { hx = ml; hy = mt + (n - 1 - hl.index) * cs; hw = n * cs; hh = cs; }
        svgEl('rect', { x: hx - 0.5, y: hy - 0.5, width: hw + 1, height: hh + 1, rx: 5, 'class': 'kc-hl' }, svg);
        var cap = htmlEl('p', 'kc-heat-cap', cell);
        cap.innerHTML = hl.kind === 'col'
          ? 'Actor at 4 layers, critic 4 &rarr; 64: <b>' + hl.from + ' &rarr; ' + hl.to + '</b>'
          : 'Critic at 64 layers, actor 4 &rarr; 64: <b>' + hl.from + ' &rarr; ' + hl.to + '</b>';
      } else htmlEl('p', 'kc-heat-cap', cell, ' ');
    });
    if (!inRes(root)) htmlEl('p', 'kc-note', root, 'Cells: time-at-goal printed in the paper. Shade scaled within each task, darker = higher.');
    srTable(root, 'Time at goal, critic depth (rows) by actor depth (columns)', ['Task / critic depth'].concat(d.actor_depths.map(function (a) { return 'actor ' + a; })),
      [].concat.apply([], d.tasks.map(function (t) { return t.values.map(function (r, i) { return [t.label + ', critic ' + d.critic_depths[i]].concat(r.map(String)); }); })));
  }

  function ablationComponents(root, D) {
    var d = D.ablation, W = root.clientWidth;
    var COL = {
      rff_regression: 'var(--kerl)',
      rff_infonce: 'color-mix(in srgb, var(--kerl) 42%, var(--surface))',
      randnn_regression: 'var(--muted)',
      crl: 'var(--crl)'
    };
    var tip = tooltip(root);
    var wide = W >= 640, n = d.variants.length;
    var rowH = 18, rowGap = 9, lw = wide ? 168 : 0, colGap = 22, titleH = 24;
    var cols = wide ? d.tasks.length : 1;
    var colW = (W - lw - (cols - 1) * colGap) / cols;
    var blockH = titleH + n * (rowH + rowGap) + (wide ? 0 : n * 15) + 10;
    var H = wide ? blockH + 18 : d.tasks.length * (blockH + 12);
    var svg = newSvg(root, W, H, 'Ablation of Kerl components on three tasks: time-at-goal for RFF + regression (Kerl), RFF + InfoNCE, random network + regression, and CRL.');
    var max = 800;
    d.tasks.forEach(function (t, ti) {
      var gx = wide ? lw + ti * (colW + colGap) : 0, gy = wide ? 0 : ti * (blockH + 12);
      var sx = scale(0, max, gx, gx + colW - 44);
      text(svg, gx, gy + 14, t.label, 'kc-ptitle');
      if (wide) {
        [0, 400, 800].forEach(function (v) {
          svgEl('line', { x1: sx(v), x2: sx(v), y1: gy + titleH, y2: gy + titleH + n * (rowH + rowGap) - rowGap + 4, 'class': v ? 'kc-grid' : 'kc-base' }, svg);
          text(svg, sx(v), gy + titleH + n * (rowH + rowGap) + 10, v, 'kc-tick', { 'text-anchor': v ? 'middle' : 'start' });
        });
      }
      d.variants.forEach(function (v, vi) {
        var y = gy + titleH + vi * (rowH + rowGap) + (wide ? 0 : vi * 15 + 15);
        if (!wide) text(svg, gx, y - 4, v.label, 'kc-rowlabel' + (vi === 0 ? ' is-kerl' : ''));
        else if (ti === 0) text(svg, lw - 12, y + rowH - 5, v.label, 'kc-rowlabel' + (vi === 0 ? ' is-kerl' : ''), { 'text-anchor': 'end' });
        var mu = v.mean[t.key], sd = v.sd[t.key], w = Math.max(sx(mu) - gx, 1.5);
        var bar = svgEl('path', { d: hbarPath(gx, y, w, rowH, 3), 'class': 'kc-hbar' }, svg);
        style(bar, 'fill:' + COL[v.key] + ';transition-delay:' + (ti * 100 + vi * 50) + 'ms');
        var ex = sx(mu);
        if (sd) {
          var a = sx(Math.max(mu - sd, 0)), b = sx(mu + sd);
          svgEl('line', { x1: a, x2: b, y1: y + rowH / 2, y2: y + rowH / 2, 'class': 'kc-err' }, svg);
          svgEl('line', { x1: b, x2: b, y1: y + rowH / 2 - 4, y2: y + rowH / 2 + 4, 'class': 'kc-err' }, svg);
          ex = b;
        }
        text(svg, ex + 6, y + rowH - 5, fmt(mu), 'kc-val' + (vi === 0 ? ' is-kerl' : ''));
        var hit = svgEl('rect', { x: gx, y: y - 4, width: colW, height: rowH + 8, 'class': 'kc-hit' }, svg);
        hoverGroup(hit, root, tip, function () {
          return '<div class="kc-tip-h">' + t.label + '</div>' + rowHtml(COL[v.key], v.label, fmt(mu) + (sd ? ' &plusmn; ' + fmt(sd) : ''), true) +
            '<div class="kc-tip-sub">' + (v.n[t.key] ? 'mean &plusmn; std, ' + v.n[t.key] + ' seeds' : 'mean (no per-seed spread available)') + '</div>';
        }, [{ el: bar }]);
      });
    });
    htmlEl('p', 'kc-note', root, 'Depth ' + d.depth + '. Bars: mean over 3 seeds; whiskers: one standard deviation. CRL: mean only.');
    srTable(root, 'Component ablation, time at goal', ['Variant'].concat(d.tasks.map(function (t) { return t.label; })),
      d.variants.map(function (v) { return [v.label].concat(d.tasks.map(function (t) { return fmt(v.mean[t.key]) + (v.sd[t.key] ? ' ± ' + fmt(v.sd[t.key]) : ''); })); }));
  }

  function frontier2b(root, D, F) {
    var cfg = window.KERL_CONFIG || {};
    if (cfg.show2B === false) { root.hidden = true; return; }
    var W = root.clientWidth, spe = F.steps_per_epoch / 1e6, xmax = F.x_max_steps / 1e6;
    var A = F.anchor;
    var series = F.series.map(function (s) {
      return { depth: s.depth, color: depthColor(s.depth), rx: s.e.map(function (e) { return e * spe; }), ry: s.y,
               x: s.smooth.e.map(function (e) { return e * spe; }), m: s.smooth.y, last: s.last_steps / 1e6, lastEpoch: s.last_epoch };
    });
    var res = inRes(root);
    series.forEach(function (s) { s.live = s.last < xmax * 0.98; });
    var lgEntries = series.map(function (s) { return { label: 'Depth ' + s.depth, color: s.color, line: true }; });
    if (!res) legend(root, lgEntries);
    var tip = tooltip(root);
    var narrow = W < 560, H = res ? Math.round(narrow ? Math.max(280, W * 0.78) : Math.max(380, Math.min(640, W * 0.72)))
                                  : Math.round(Math.max(280, Math.min(440, W * (narrow ? 0.8 : 0.46))));
    var svg = newSvg(root, W, H, 'Humanoid Hardest Maze: time at goal over environment steps up to 2 billion. ' + 'Runs at depth 128 and 256' + '.');
    var m = res ? { t: 26, r: narrow ? 10 : 16, b: 46, l: narrow ? 50 : 58 } : { t: 16, r: narrow ? 10 : 14, b: 26, l: 36 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
    var ymax = 0;
    series.forEach(function (s) { ymax = Math.max(ymax, Math.max.apply(null, s.m)); });
    ymax = niceMax(ymax * 1.08, 4);
    var sx = scale(0, xmax, m.l, m.l + pw), sy = scale(0, ymax, m.t + ph, m.t);
    var reached = Math.max.apply(null, series.map(function (s) { return s.last; }));
    var defs = svgEl('defs', {}, svg), pid = 'kc-hatch-' + Math.random().toString(36).slice(2, 7);
    var pat = svgEl('pattern', { id: pid, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 7, 'class': 'kc-hatch' }, pat);
    if (!F.final) style(svgEl('rect', { x: sx(reached), y: m.t, width: Math.max(0, sx(xmax) - sx(reached)), height: ph }, svg), 'fill:url(#' + pid + ')');
    ticks(ymax, 4).forEach(function (v) {
      svgEl('line', { x1: m.l, x2: m.l + pw, y1: sy(v), y2: sy(v), 'class': v ? 'kc-grid' : 'kc-base' }, svg);
      text(svg, m.l - 6, sy(v) + 3.5, v, 'kc-tick', { 'text-anchor': 'end' });
    });
    (narrow ? [0, 500, 1000, 1500, 2000] : [0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000]).forEach(function (v, i, arr) {
      text(svg, sx(v), m.t + ph + 17, v === 0 ? '0' : res && v < 1000 ? v + 'M' : (v / 1000) + 'B', 'kc-tick', { 'text-anchor': i === 0 ? 'start' : i === arr.length - 1 ? 'end' : 'middle' });
    });
    if (res) {
      text(svg, 13, m.t + ph / 2, 'Time at goal', 'res-axlabel', { 'text-anchor': 'middle', transform: 'rotate(-90 13 ' + (m.t + ph / 2) + ')' });
      text(svg, m.l + pw / 2, m.t + ph + 38, 'Environment steps', 'res-axlabel', { 'text-anchor': 'middle' });
    }
    var bx = sx(A.budget_steps / 1e6);
    if (false) svgEl('line', { x1: bx, x2: bx, y1: m.t, y2: m.t + ph, 'class': 'kc-marker' }, svg);
    if (false && res) {
      svgEl('line', { x1: bx, x2: bx, y1: m.t - 6, y2: m.t, 'class': 'kc-marker' }, svg);
      text(svg, bx, m.t - 10, narrow ? 'paper: 800M' : 'Paper budget: 800M steps', 'kc-anno kc-budget', { 'text-anchor': 'middle' });
    } else if (false) text(svg, bx + 5, m.t + 10, narrow ? 'paper: 800M' : 'paper budget: 800M steps', 'kc-anno');
    if (!F.final && sx(xmax) - sx(reached) > 70) text(svg, (sx(reached) + sx(xmax)) / 2, m.t + (res ? 16 : 10), 'not reached yet', 'kc-anno kc-muted', { 'text-anchor': 'middle' });
    series.forEach(function (s, i) {
      style(svgEl('path', { d: linePath(s.x, s.m, sx, sy), 'class': 'kc-line kc-draw', pathLength: 1 }, svg),
            'stroke:' + s.color + ';stroke-width:2.25px;transition-duration:2.2s');
    });
    var labels = series.map(function (s) {
      var hx = sx(s.x[s.x.length - 1]), hy = sy(s.m[s.m.length - 1]);
      var g = svgEl('g', { 'class': 'kc-head' }, svg);
      style(svgEl('circle', { cx: hx, cy: hy, r: 4, 'class': 'kc-headdot' }, g), 'fill:' + s.color);
      return { s: s, x: hx, y: hy - 14 };
    });
    spread(labels, 15, m.t + 22, m.t + ph - 4).forEach(function (l) {
      var str = narrow ? 'd' + l.s.depth : 'Depth ' + l.s.depth;
      var right = l.x + 10 + str.length * 6.4 < m.l + pw;
      text(svg, right ? l.x + 10 : l.x - 10, l.y, str, 'kc-headlabel', { 'text-anchor': right ? 'start' : 'end' });
    });
    if (false && res && A.paper_final != null) {
      var py = sy(A.paper_final);
      svgEl('circle', { cx: bx, cy: py, r: 4.5, 'class': 'kc-anchor-dot' }, svg);
    }
    if (res) root.appendChild(legend(root, lgEntries, 'res-legend'));
    var guide = svgEl('line', { y1: m.t, y2: m.t + ph, 'class': 'kc-guide' }, svg);
    var hs = [].concat(series.map(function (s) {
      return { name: 'Depth ' + s.depth + ' (smoothed)', color: s.color, x: s.x, m: s.m };
    }));
    var dots = hs.map(function (s) { return style(svgEl('circle', { r: 3.5, 'class': 'kc-dot' }, svg), 'fill:' + s.color); });
    var hit = svgEl('rect', { x: m.l, y: m.t, width: pw, height: ph, 'class': 'kc-hit' }, svg);
    var move = function (ev) {
      var lp = localPoint(root, ev), sr = svg.getBoundingClientRect();
      var xv = Math.max(0, Math.min(xmax, sx.inv(ev.clientX - sr.left)));
      guide.setAttribute('x1', sx(xv)); guide.setAttribute('x2', sx(xv)); guide.classList.add('is-on');
      var html = '<div class="kc-tip-h">' + fmtSteps(xv) + ' steps</div>', any = false;
      hs.forEach(function (s, k) {
        if (xv > s.x[s.x.length - 1] + 6 || xv < s.x[0] - 6) { dots[k].classList.remove('is-on'); return; }
        var i = nearest(s.x, xv); any = true;
        dots[k].setAttribute('cx', sx(s.x[i])); dots[k].setAttribute('cy', sy(s.m[i])); dots[k].classList.add('is-on');
        html += rowHtml(s.color, s.name, fmt(s.m[i]), k > 0);
      });
      if (!any) html += '<div class="kc-tip-sub">' + (F.final ? 'beyond the end of the runs' : 'not reached yet') + '</div>';
      tip.show(html, lp.x, lp.y);
    };
    hit.addEventListener('pointermove', move);
    hit.addEventListener('pointerdown', move);
    hit.addEventListener('pointerleave', mouseLeave(hit, function () { tip.hide(); guide.classList.remove('is-on'); dots.forEach(function (d) { d.classList.remove('is-on'); }); }));
    if (!inRes(root)) htmlEl('p', 'kc-note', root, (F.final ? 'Final runs, one seed per depth. ' : 'Runs in progress, last updated ' + F.updated + '. ') + 'Thin lines: every evaluation; thick lines: mean of the last ' +
      F.smooth_window + ' evaluations.' + (F.final ? '' : ' No extrapolation; these are not final results.'));
    srTable(root, 'Humanoid Hardest Maze long runs' + (F.final ? ' (final, one seed per depth)' : ' (in progress, updated ' + F.updated + ')'), ['Curve', 'Steps reached', 'Recent time-at-goal'],
      [].concat(F.series.map(function (s) {
        return ['Depth ' + s.depth + ', 1 seed', fmtSteps(s.last_steps / 1e6), 'mean of last ' + s.recent_window + ' evaluations: ' + fmt(s.recent_mean)];
      })));
  }

  var ORDER10 = ['arm_binpick_hard', 'humanoid', 'humanoid_u_maze', 'humanoid_big_maze', 'humanoid_hardest_maze',
                 'arm_push_easy', 'arm_push_hard', 'ant_u4_maze', 'ant_big_maze', 'ant_hardest_maze'];
  function byOrder(tasks) {
    var m = {}; tasks.forEach(function (t) { m[t.key] = t; });
    return ORDER10.map(function (k) { return m[k]; }).filter(Boolean);
  }
  function fmtSmall(v) { return v === null || v === undefined ? 'n/a' : v < 10 ? (Math.round(v * 10) / 10).toString() : String(Math.round(v)); }
  function tickLabel(v) { return Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : String(+v.toFixed(1)); }
  function maxOf(a) { var m = 0; for (var i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return m; }
  var uid = 0;
  var PAPER = { kerl: '#045A8D', crl: '#2A9D8F', srl: '#D17C2F',
                d: { 4: '#74A9CF', 8: '#3690C0', 16: '#0570B0', 32: '#045A8D', 64: '#02385A', 128: '#020202' } };
  function niceUp(v) { var st = niceStep(v, 10); return Math.ceil(v / st - 1e-9) * st; }
  function lastX(series) { return Math.max.apply(null, series.map(function (s) { return s.x[s.x.length - 1]; })); }

  function paperGrid(root, n) {
    var W = root.clientWidth, cols = W >= 700 ? 5 : 2, gapX = cols === 5 ? 0 : 4, gapY = cols === 5 ? 6 : 10;
    var grid = htmlEl('div', 'res-grid', root);
    grid.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
    grid.style.gap = gapY + 'px ' + gapX + 'px';
    var w = Math.floor((W - (cols - 1) * gapX) / cols), rows = Math.ceil(n / cols);
    var h = Math.round(Math.max(225, w * 1.36));
    var cells = [];
    for (var i = 0; i < n; i++) {
      var col = i % cols, row = Math.floor(i / cols);
      cells.push({ el: htmlEl('div', 'res-cell', grid), w: w, h: h + (row === rows - 1 ? 20 : 0), left: col === 0, bottom: row === rows - 1, narrow: cols === 2 });
    }
    return cells;
  }
  function paperAxes(cell, o) {
    var svg = newSvg(cell.el, cell.w, cell.h, o.label);
    var m = { t: 22, r: 5, b: cell.bottom ? 40 : 20, l: (cell.left ? 18 : 0) + (cell.narrow ? 26 : 27) };
    var pw = cell.w - m.l - m.r, ph = cell.h - m.t - m.b;
    var A = { svg: svg, m: m, pw: pw, ph: ph, ymax: o.ymax };
    A.sx = scale(0, o.xmax, m.l, m.l + pw);
    A.sy = scale(0, o.ymax, m.t + ph, m.t);
    text(svg, m.l + pw / 2, 15, o.title, 'res-ptitle', { 'text-anchor': 'middle' });
    var cid = 'res-clip-' + (++uid);
    var cp = svgEl('clipPath', { id: cid }, svgEl('defs', {}, svg));
    svgEl('rect', { x: m.l, y: m.t, width: pw, height: ph }, cp);
    A.gGrid = svgEl('g', {}, svg);
    A.gYt = svgEl('g', {}, svg);
    if (o.xTicks) o.xTicks.forEach(function (v) {
      svgEl('line', { x1: A.sx(v), x2: A.sx(v), y1: m.t, y2: m.t + ph, 'class': 'res-gl' }, A.gGrid);
      svgEl('line', { x1: A.sx(v), x2: A.sx(v), y1: m.t + ph, y2: m.t + ph + 3.5, 'class': 'res-tickmark' }, svg);
      text(svg, A.sx(v), m.t + ph + 14, tickLabel(v), 'res-tick', { 'text-anchor': 'middle' });
    });
    A.plot = svgEl('g', { 'clip-path': 'url(#' + cid + ')' }, svg);
    svgEl('rect', { x: m.l, y: m.t, width: pw, height: ph, 'class': 'res-frame' }, svg);
    if (cell.left && o.yLabel) text(svg, 10, m.t + ph / 2, o.yLabel, 'res-axlabel', { 'text-anchor': 'middle', transform: 'rotate(-90 10 ' + (m.t + ph / 2) + ')' });
    if (cell.bottom && o.xLabel) text(svg, m.l + pw / 2, m.t + ph + 32, o.xLabel, 'res-axlabel', { 'text-anchor': 'middle' });
    A.yTicks = function (ymax) {
      A.gYt.textContent = ''; A.gGrid.querySelectorAll('.res-ygrid').forEach(function (e) { e.remove(); });
      var step = niceStep(ymax, 4);
      for (var v = 0; v <= ymax * 1.0001; v += step) {
        var y = A.sy(v);
        svgEl('line', { x1: m.l, x2: m.l + pw, y1: y, y2: y, 'class': 'res-gl res-ygrid' }, A.gGrid);
        svgEl('line', { x1: m.l - 3.5, x2: m.l, y1: y, y2: y, 'class': 'res-tickmark' }, A.gYt);
        text(A.gYt, m.l - 6, y + 3.5, tickLabel(+v.toFixed(6)), 'res-tick', { 'text-anchor': 'end' });
      }
    };
    A.setY = function (ymax) { A.ymax = ymax; A.sy = scale(0, ymax, m.t + ph, m.t); A.yTicks(ymax); };
    A.setY(o.ymax);
    return A;
  }
  function xTicksFor(xmax) { return ticks(xmax, xmax > 300 ? 4 : 4).filter(function (v) { return v <= xmax + 1e-6; }); }

  function zoomCurves(root, panels, legendEntries) {
    var tip = tooltip(root);
    var cells = paperGrid(root, panels.length);
    var axes = [];
    panels.forEach(function (p, pi) {
      var cell = cells[pi];
      var A = paperAxes(cell, { label: p.aria, title: p.title, xmax: p.xmax, ymax: p.high, xTicks: xTicksFor(p.xmax),
                                yLabel: 'Time at goal', xLabel: 'Environment steps (M)' });
      A.p = p;
      A.bands = p.series.map(function (s) { return style(svgEl('path', { 'class': 'kc-band res-band', 'fill-opacity': p.bandOpacity }, A.plot), 'fill:' + s.color); });
      A.lines = p.series.map(function (s) {
        var e = svgEl('path', { 'class': 'kc-line kc-draw', pathLength: 1 }, A.plot);
        return style(e, 'stroke:' + s.color + ';stroke-width:' + s.width + 'px;transition-delay:' + (s.delay || 0) + 'ms');
      });
      A.draw = function () {
        var sy = A.sy, sx = A.sx;
        p.series.forEach(function (s, i) {
          A.bands[i].setAttribute('d', bandPath(s.x, s.lo, s.hi, sx, sy));
          A.lines[i].setAttribute('d', linePath(s.x, s.m, sx, sy));
        });
      };
      var guide = svgEl('line', { y1: A.m.t, y2: A.m.t + A.ph, 'class': 'kc-guide' }, A.svg);
      var dots = p.series.map(function (s) { return style(svgEl('circle', { r: 3.2, 'class': 'kc-dot' }, A.svg), 'fill:' + s.color); });
      var hit = svgEl('rect', { x: A.m.l, y: A.m.t, width: A.pw, height: A.ph, 'class': 'kc-hit' }, A.svg);
      var last = null;
      A.hover = function (ev) {
        if (ev) last = ev; if (!last) return;
        var sr = A.svg.getBoundingClientRect(), lp = localPoint(root, last);
        var xv = Math.max(0, Math.min(p.xmax, A.sx.inv(last.clientX - sr.left)));
        guide.setAttribute('x1', A.sx(xv)); guide.setAttribute('x2', A.sx(xv)); guide.classList.add('is-on');
        var rows = [];
        p.series.forEach(function (s, k) {
          if (xv > s.x[s.x.length - 1] + p.xmax * 0.01) { dots[k].classList.remove('is-on'); return; }
          var i = nearest(s.x, xv), cy = A.sy(s.m[i]);
          dots[k].setAttribute('cx', A.sx(s.x[i])); dots[k].setAttribute('cy', cy);
          dots[k].classList.toggle('is-on', cy >= A.m.t - 0.5);
          rows.push({ v: s.m[i], h: rowHtml(s.color, s.tip, fmt(s.m[i]), s.strong) });
        });
        rows.sort(function (a, b) { return b.v - a.v; });
        tip.show('<div class="kc-tip-h">' + p.title + ' &middot; ' + fmtSteps(xv) + ' steps</div>' + rows.map(function (r) { return r.h; }).join(''), lp.x, lp.y);
      };
      hit.addEventListener('pointermove', A.hover);
      hit.addEventListener('pointerdown', A.hover);
      hit.addEventListener('pointerleave', mouseLeave(hit, function () { last = null; tip.hide(); guide.classList.remove('is-on'); dots.forEach(function (d) { d.classList.remove('is-on'); }); }));
      A.draw();
      axes.push(A);
    });
    var lg = legend(root, legendEntries, 'res-legend');
    root.appendChild(lg);
    startZoom(root, axes);
  }

  var ZOOM = { out: 5500, period: 11000, lead: 0 };
  function zoomAt(t) {
    if (t <= 0) return 0;
    var u = t % ZOOM.period;
    if (u >= ZOOM.out) return 1;
    var x = u / ZOOM.out; return x * x * (3 - 2 * x);
  }
  function startZoom(root, axes) {
    var setAll = function (z) {
      axes.forEach(function (A) {
        var lo = A.p.low, hi = A.p.high;
        A.setY(Math.exp(Math.log(lo) + (Math.log(hi) - Math.log(lo)) * z)); A.draw(); A.hover();
      });
    };
    if (reduce) { setAll(1); return; }
    setAll(0);
    var t = -ZOOM.lead, prev = null, raf = 0, visible = true, z0 = 0;
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      var v = es[0].isIntersecting;
      if (v && !visible && t > 0) { t = 0; z0 = -1; }
      visible = v;
    }) : null;
    if (io) io.observe(root);
    var frame = function (now) {
      raf = requestAnimationFrame(frame);
      var dt = prev === null ? 0 : Math.min(now - prev, 100); prev = now;
      if (!visible || document.hidden || !root.classList.contains('kc-in')) return;
      t += dt;
      var z = zoomAt(Math.floor(t / 50) * 50);
      if (Math.abs(z - z0) > 1e-4) { z0 = z; setAll(z); }
    };
    raf = requestAnimationFrame(frame);
    root._anim = { stop: function () { cancelAnimationFrame(raf); if (io) io.disconnect(); }, restart: function () { t = 0; z0 = -1; } };
  }

  function barPanels(root, panels, legendEntries) {
    var tip = tooltip(root);
    var cells = paperGrid(root, panels.length);
    panels.forEach(function (p, pi) {
      var cell = cells[pi], n = p.bars.length;
      var A = paperAxes(cell, { label: p.aria, title: p.title, xmax: n, ymax: p.ymax, yLabel: p.yLabel, xLabel: p.xLabel });
      var slot = A.pw / n, bw = Math.min(30, slot * 0.66);
      p.bars.forEach(function (b, j) {
        var cx = A.m.l + slot * (j + 0.5), v = b.v, hh = Math.max(A.sy(0) - A.sy(v), 1.2);
        var r = svgEl('path', { d: barPath(cx - bw / 2, A.sy(0) - hh, bw, hh, 1.5), 'class': 'kc-bar' }, A.svg);
        style(r, 'fill:' + b.color + ';transition-delay:' + (pi * 40 + j * 70) + 'ms');
        var top = A.sy(v);
        if (b.sd) {
          var y2 = A.sy(Math.min(v + b.sd, A.ymax)), y1 = A.sy(Math.max(v - b.sd, 0));
          svgEl('line', { x1: cx, x2: cx, y1: y1, y2: y2, 'class': 'kc-err res-err' }, A.svg);
          top = y2;
        }
        text(A.svg, cx, top - 4, b.label, 'res-bval' + (b.strong ? ' is-strong' : ''), { 'text-anchor': 'middle' });
        if (b.cat) text(A.svg, cx, A.m.t + A.ph + 14, b.cat, 'res-tick', { 'text-anchor': 'middle' });
        var hit = svgEl('rect', { x: cx - slot / 2, y: A.m.t, width: slot, height: A.ph, 'class': 'kc-hit' }, A.svg);
        hoverGroup(hit, root, tip, function () { return '<div class="kc-tip-h">' + p.title + '</div>' + rowHtml(b.color, b.name, b.tip, true) + (b.sub ? '<div class="kc-tip-sub">' + b.sub + '</div>' : ''); }, [{ el: r }]);
      });
    });
    root.appendChild(legend(root, legendEntries, 'res-legend'));
  }

  function yRange(series, weak) {
    var top = Math.max.apply(null, series.map(function (s) { return maxOf(s.m); }));
    var wk = Math.max.apply(null, weak.map(function (s) { return maxOf(s.m); }));
    var high = Math.min(1000, niceUp(top));
    var low = Math.max(5, niceUp(Math.max(Math.min(wk, 0.12 * high), 1e-3)));
    return { high: high, low: Math.min(low, high) };
  }
  var FIG2 = { order: ['sacher', 'crl', 'srl', 'kerl', 'kerl256'],
               label: { sacher: 'SAC+HER', crl: 'Scaled CRL', srl: 'Scaled SRL', kerl: 'Kerl (ours)', kerl256: 'Kerl, 256 layers (ours)' },
               color: { sacher: '#F2DF4F', crl: '#2A9D8F', srl: '#D17C2F', kerl: '#045A8D', kerl256: '#7A0177' } };
  function fig2Slots(t) { return t.scores.kerl256 === null || t.scores.kerl256 === undefined ? 4 : 5; }
  function fig2Zoom(root, D) {
    var d = D.sota, W = root.clientWidth, narrow = W < 600, tip = tooltip(root);
    var H = Math.round(narrow ? Math.max(300, W * 1.0) : Math.max(320, Math.min(440, W * 0.4)));
    var svg = newSvg(root, W, H, 'Final time at goal on the five hardest tasks for SAC+HER, scaled CRL, SRL and Kerl. Kerl bars grow one task at a time.');
    var m = { t: narrow ? 8 : 14, r: 4, b: narrow ? 52 : 40, l: narrow ? 40 : 52 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
    var A = { m: m, pw: pw, ph: ph };
    var cid = 'res-clip-' + (++uid);
    svgEl('rect', { x: m.l, y: m.t - 1, width: pw, height: ph + 1 }, svgEl('clipPath', { id: cid }, svgEl('defs', {}, svg)));
    var gGrid = svgEl('g', {}, svg), gYt = svgEl('g', {}, svg);
    var plot = svgEl('g', { 'clip-path': 'url(#' + cid + ')' }, svg), gLab = svgEl('g', {}, svg);
    svgEl('line', { x1: m.l, x2: m.l, y1: m.t, y2: m.t + ph, 'class': 'res-spine' }, svg);
    svgEl('line', { x1: m.l, x2: m.l + pw, y1: m.t + ph, y2: m.t + ph, 'class': 'res-spine' }, svg);
    text(svg, 13, m.t + ph / 2, 'Time at goal', 'res-axlabel', { 'text-anchor': 'middle', transform: 'rotate(-90 13 ' + (m.t + ph / 2) + ')' });
    var n = d.tasks.length, gw = pw / n, bw = Math.min(46, gw * 0.82 / 4.6), gap = narrow ? 1.5 : 3;
    var items = [];
    d.tasks.forEach(function (t, i) {
      var ns = fig2Slots(t), cx = m.l + gw * (i + 0.5), x0 = cx - (ns * bw + (ns - 1) * gap) / 2;
      (narrow ? t.label.split(' ') : splitLabel(t.label)).forEach(function (wd, li) { text(svg, cx, m.t + ph + 15 + li * 13, wd, 'res-tick', { 'text-anchor': 'middle' }); });
      FIG2.order.forEach(function (k, j) {
        var v = t.scores[k];
        if (v === null || v === undefined) return;
        var x = x0 + j * (bw + gap);
        var r = style(svgEl('rect', { x: x, width: bw, 'class': 'res-f2bar' + (k === 'kerl' || k === 'kerl256' ? ' is-kerl' : '') }, plot), 'fill:' + FIG2.color[k]);
        var lab = text(gLab, x + bw / 2, 0, String(v), 'res-f2val', { 'text-anchor': 'middle' });
        items.push({ r: r, lab: lab, v: v, x: x, k: k });
        var hit = svgEl('rect', { x: x - gap / 2, y: m.t, width: bw + gap, height: ph, 'class': 'kc-hit' }, svg);
        hoverGroup(hit, root, tip, function () {
          return '<div class="kc-tip-h">' + t.label + '</div>' + FIG2.order.filter(function (mk) {
            return mk !== 'kerl256' || fig2Slots(t) === 5;
          }).map(function (mk) {
            var vv = t.scores[mk]; return rowHtml(FIG2.color[mk], FIG2.label[mk], vv === null ? 'n/a' : vv, mk === k);
          }).join('') + '<div class="kc-tip-sub">' + (k === 'kerl256' ? 'one 256-layer run, end of training (1.7B steps)'
            : 'mean over the last 5 epochs and 5 seeds') + '</div>';
        }, []);
      });
    });
    root.insertBefore(legend(root, ['sacher', 'srl', 'crl', 'kerl', 'kerl256'].map(function (k) { return { label: FIG2.label[k], color: FIG2.color[k] }; }), 'res-legend res-f2legend'), svg);
    A.setY = function (ymax) {
      A.ymax = ymax; var sy = scale(0, ymax, m.t + ph, m.t); A.sy = sy;
      gGrid.textContent = ''; gYt.textContent = '';
      var step = niceStep(ymax, 8);
      for (var v = 0; v <= ymax * 1.0001; v += step) {
        if (v > 0) svgEl('line', { x1: m.l, x2: m.l + pw, y1: sy(v), y2: sy(v), 'class': 'res-f2grid' }, gGrid);
        text(gYt, m.l - 6, sy(v) + 3.5, tickLabel(+v.toFixed(6)), 'res-tick', { 'text-anchor': 'end' });
      }
    };
    A.draw = function () {
      var sy = A.sy;
      items.forEach(function (it) {
        var top = Math.max(sy(it.v), m.t - 2), h = sy(0) - top;
        it.r.setAttribute('y', top); it.r.setAttribute('height', Math.max(h, it.v > 0 ? 1 : 0));
        it.lab.setAttribute('y', sy(it.v) - 5);
      });
    };
    A.setY(800); A.draw();
    srTable(root, 'Final time at goal on the five hardest tasks', ['Task'].concat(FIG2.order.map(function (k) { return FIG2.label[k]; })),
      d.tasks.map(function (t) { return [t.label].concat(FIG2.order.map(function (k) { var v = t.scores[k]; return v === null || v === undefined ? (k === 'kerl256' ? '' : 'n/a') : String(v); })); }));
    growKerl(root, A, items.filter(function (it) { return it.k === 'kerl' || it.k === 'kerl256'; }));
  }

  var GROW = { dur: 1200, gap: 250, hold: 4000 };
  function growKerl(root, A, ks) {
    var sy = A.sy, base = sy(0);
    var set = function (it, f) {
      var v = it.v * f, top = sy(v);
      it.r.setAttribute('y', top); it.r.setAttribute('height', Math.max(base - top, 0));
      it.lab.setAttribute('y', top - 5); it.lab.textContent = String(Math.round(v));
      it.lab.style.opacity = f > 0 ? 1 : 0;
    };
    if (reduce) { ks.forEach(function (it) { set(it, 1); }); return; }
    var step = GROW.dur + GROW.gap, period = ks.length * step - GROW.gap + GROW.hold;
    var t = 0, prev = null, raf = 0, visible = true;
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      var v = es[0].isIntersecting; if (v && !visible) t = 0; visible = v;
    }) : null;
    if (io) io.observe(root);
    var draw = function () {
      var u = t % period;
      ks.forEach(function (it, i) {
        var x = Math.max(0, Math.min(1, (u - i * step) / GROW.dur));
        set(it, 1 - Math.pow(1 - x, 3));
      });
    };
    draw();
    var frame = function (now) {
      raf = requestAnimationFrame(frame);
      var dt = prev === null ? 0 : Math.min(now - prev, 100); prev = now;
      if (!visible || document.hidden || !root.classList.contains('kc-in')) return;
      t += dt; draw();
    };
    raf = requestAnimationFrame(frame);
    root._anim = { stop: function () { cancelAnimationFrame(raf); if (io) io.disconnect(); }, restart: function () { t = 0; draw(); } };
  }
  function resultsSota(root, D) {
    var d = D.sota10, view = root.getAttribute('data-view') || 'curves', tasks = byOrder(d.tasks);
    var order = ['kerl', 'crl', 'srl'];
    var lg = order.map(function (k) { return { label: k === 'kerl' ? 'Kerl (ours)' : METHOD[k].name, color: PAPER[k], line: view === 'curves' }; });
    if (view === 'curves') {
      zoomCurves(root, tasks.map(function (t, ti) {
        var ser = ['srl', 'crl', 'kerl'].filter(function (k) { return t.series[k]; }).map(function (k) {
          var s = t.series[k];
          return { k: k, color: PAPER[k], x: s.x, m: s.m, lo: s.lo, hi: s.hi, width: 1.9, strong: k === 'kerl',
                   tip: METHOD[k].short + ' (depth ' + s.depth + (s.n ? ', n=' + s.n : '') + ')', delay: ti * 50 + (k === 'kerl' ? 500 : 0) };
        });
        var yr = yRange(ser, ser.filter(function (s) { return s.k !== 'kerl'; }));
        return { title: t.label, xmax: lastX(ser), high: yr.high, low: yr.low, bandOpacity: 0.18, series: ser,
          aria: t.label + ': time at goal over environment steps for Kerl, scaled CRL and scaled SRL (mean and 95% CI). The y axis zooms out from near 0 to the full range.' };
      }), lg);
    } else { fig2Zoom(root, D); return; }
    srTable(root, 'Final time at goal (~ = read off published curves)', ['Task', 'Kerl', 'Scaled CRL', 'Scaled SRL'],
      tasks.map(function (t) { return [t.label].concat(order.map(function (k) { return (t.approx[k] ? '~' : '') + t.final[k]; })); }));
  }

  function resultsDepth(root, D) {
    var d = D.depth, view = root.getAttribute('data-view') || 'curves', tasks = byOrder(d.tasks);
    var all = d.tasks.reduce(function (s, t) { Object.keys(t.depths).forEach(function (k) { if (s.indexOf(+k) < 0) s.push(+k); }); return s; }, []);
    all.sort(function (a, b) { return a - b; });
    var lg = all.map(function (k) { return { label: 'Depth ' + k, color: PAPER.d[k], line: view === 'curves' }; });
    if (view === 'curves') {
      zoomCurves(root, tasks.map(function (t, ti) {
        var ds = Object.keys(t.depths).map(Number).sort(function (a, b) { return a - b; });
        var ser = ds.map(function (k, j) {
          var s = t.depths[k];
          return { k: k, color: PAPER.d[k], x: s.x, m: s.m, lo: s.lo, hi: s.hi, width: 1.9, strong: k === 64,
                   tip: 'depth ' + k + ' (n=' + s.n + ')', delay: ti * 40 + j * 140 };
        });
        var yr = yRange(ser, ser.filter(function (s) { return s.k === 4; }));
        return { title: t.label, xmax: lastX(ser), high: yr.high, low: yr.low, bandOpacity: 0.05, series: ser,
          aria: t.label + ': time at goal over environment steps for depths ' + ds.join(', ') + ' (mean and one standard deviation). The y axis zooms out from near 0 to the full range.' };
      }), lg);
    } else {
      barPanels(root, tasks.map(function (t) {
        var ds = Object.keys(t.depths).map(Number).sort(function (a, b) { return a - b; });
        var top = Math.max.apply(null, ds.map(function (k) { return t.depths[k].final + (t.depths[k].final_sd || 0); }));
        return { title: t.label, yLabel: 'Time at goal', xLabel: 'Depth', ymax: Math.min(1000, niceMax(top * 1.08, 4)),
          aria: t.label + ': final time at goal by depth: ' + ds.map(function (k) { return 'depth ' + k + ' ' + fmtSmall(t.depths[k].final); }).join(', ') + '.',
          bars: ds.map(function (k) {
            var s = t.depths[k];
            return { v: s.final, sd: s.final_sd, color: PAPER.d[k], label: fmtSmall(s.final), strong: k === 64, cat: k, name: 'depth ' + k,
                     tip: fmtSmall(s.final) + (s.final_sd ? ' &plusmn; ' + fmt(s.final_sd) : ''), sub: 'mean of the last 5 evaluations, ' + s.n + ' runs; whisker: 1 std' };
          }) };
      }), lg);
    }
    srTable(root, 'Final time at goal by depth (mean of the last 5 evaluations per run, then over runs)', ['Task'].concat(all.map(function (k) { return 'Depth ' + k; })),
      tasks.map(function (t) { return [t.label].concat(all.map(function (k) { var s = t.depths[k]; return s ? fmtSmall(s.final) : '-'; })); }));
  }

  var RENDER = {
    sota_bars: sotaBars, hardest_curves: hardestCurves, depth_curves: depthCurves,
    critic_heatmap: criticHeatmap, ablation_components: ablationComponents, frontier_2b: frontier2b,
    results_sota: resultsSota, results_depth: resultsDepth
  };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function render(root, keepState) {
    var key = root.getAttribute('data-chart'), fn = RENDER[key];
    var D = window.KERL_DATA, F = window.KERL_FRONTIER;
    if (!fn) return;
    if (key === 'frontier_2b' ? !F : !D) return;
    if (key === 'results_sota' && !D.sota10) return;
    if (root._anim) { root._anim.stop(); root._anim = null; }
    root.innerHTML = '';
    root.classList.add('kc-root', 'kc-' + key.replace(/_/g, '-'));
    try { fn(root, D, F); } catch (e) { root.innerHTML = ''; if (window.console) console.error('charts.js: ' + key, e); return; }
    root._w = root.clientWidth;
  }

  function init() {
    var mounts = Array.prototype.slice.call(document.querySelectorAll('.chart[data-chart]'));
    if (!mounts.length) return;
    var io = !reduce && 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('kc-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.05 }) : null;
    mounts.forEach(function (root) {
      render(root);
      if (io) io.observe(root); else root.classList.add('kc-in');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.res-sw[data-for]'), function (b) {
      b.addEventListener('click', function () {
        var root = document.getElementById(b.getAttribute('data-for'));
        if (!root || root.getAttribute('data-view') === b.getAttribute('data-view')) return;
        Array.prototype.forEach.call(b.parentNode.querySelectorAll('.res-sw'), function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        root.setAttribute('data-view', b.getAttribute('data-view'));
        var replay = root.classList.contains('kc-in') && !reduce;
        if (replay) root.classList.remove('kc-in');
        render(root);
        if (replay) { void root.offsetWidth; requestAnimationFrame(function () { root.classList.add('kc-in'); }); }
      });
    });
    var pending = false;
    var onResize = function () {
      if (pending) return; pending = true;
      requestAnimationFrame(function () {
        pending = false;
        mounts.forEach(function (root) { if (root.clientWidth && Math.abs(root.clientWidth - (root._w || 0)) > 2) render(root); });
      });
    };
    if ('ResizeObserver' in window) { var ro = new ResizeObserver(onResize); mounts.forEach(function (r) { ro.observe(r); }); }
    else window.addEventListener('resize', onResize);
  }
  window.KERLCharts = { render: render, init: init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
