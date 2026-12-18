(function () {
  'use strict';
  var C = window.KERL_CONFIG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (C.venue) $$('[data-cfg="venue"]').forEach(function (el) { el.textContent = C.venue; });
  if (C.authors && $('#authors')) {
    $('#authors').innerHTML = C.authors.map(function (a) {
      var n = a.url ? '<a href="' + esc(a.url) + '">' + esc(a.name) + '</a>' : esc(a.name);
      return '<span class="author">' + n + (a.equal ? '<sup aria-label="equal contribution">*</sup>' : '') + '</span>';
    }).join('');
  }
  if (C.affiliation && $('#affil')) $('#affil').textContent = C.affiliation;
  if (C.equalNote && $('#equal-note')) $('#equal-note').textContent = C.equalNote;
  if (C.contact && $('#contact')) { $('#contact').textContent = C.contact; $('#contact').href = 'mailto:' + C.contact; }
  if (C.links && $('#links')) {
    var ICON = {
      paper: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm7 1.5V9h5.5L13 3.5zM8 13v1.6h8V13H8zm0 3.4V18h6v-1.6H8z"/></svg>',
      openreview: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
      code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16"/></svg>',
      bibtex: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5z"/><path d="M4 21a2 2 0 0 1 2-2h13v2H6"/></svg>'
    };
    $('#links').innerHTML = C.links.filter(function (l) { return !l.hidden; }).map(function (l) {
      var ic = '<span class="goal-mark" aria-hidden="true"></span>';
      return l.url
        ? '<a class="btn" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + ic + esc(l.label) + '</a>'
        : '<span class="btn is-soon">' + ic + esc(l.label) + ' <small>soon</small></span>';
    }).join('') + '<a class="btn" href="#cite"><span class="goal-mark" aria-hidden="true"></span>BibTeX</a>';
  }
  if (C.bibtex && $('#bibtex')) { $('#bibtex').textContent = C.bibtex; if ($('#bib-copy')) $('#bib-copy').hidden = false; }

  var fr = $('#frontier');
  if (fr) {
    if (C.show2B === false) {
      fr.parentNode.removeChild(fr);
    } else {
      var setDate = function () {
        var d = window.KERL_FRONTIER && window.KERL_FRONTIER.updated, el = $('#frontier-updated');
        if (!d || !el) return;
        var t = new Date(d + (String(d).length === 10 ? 'T12:00:00' : ''));
        el.textContent = ', last updated ' + (isNaN(t) ? d : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }));
      };
      setDate(); window.addEventListener('load', setDate);
    }
  }

  window.addEventListener('load', function () {
    setTimeout(function () {
      $$('.chart[data-chart]').forEach(function (el) {
        if (!el.children.length && !el.textContent.trim()) { el.classList.add('is-missing'); el.textContent = 'Figure unavailable'; }
      });
    }, 2500);
  });

  var bar = $('#topbar'), title = $('.title');
  if (bar && title && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { bar.classList.toggle('is-on', !es[0].isIntersecting); }, { rootMargin: '-40px 0px 0px 0px' }).observe(title);
    var navLinks = $$('.topbar nav a');
    var secObs = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        navLinks.forEach(function (a) { a.setAttribute('aria-current', a.getAttribute('href') === '#' + e.target.id ? 'true' : 'false'); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    navLinks.forEach(function (a) { var s = $(a.getAttribute('href')); if (s) secObs.observe(s); });
  } else if (bar) bar.classList.add('is-on');

  var media = $('#feature-media'), video = $('#feature-video'), poster = $('#feature-poster'),
      source = $('#feature-source'), ctl = $('#loopctl'), thumbs = $$('#thumbs .thumb');
  var DIR = 'assets/video/teaser/';
  var KEY = 'kerl-loops-paused';
  var paused = RM;
  try { if (localStorage.getItem(KEY) === '1') paused = true; } catch (e) {}
  var visible = true, pageLoaded = document.readyState === 'complete';
  var auto = !RM, lastT = 0, cur = 0, swapTimer = null;

  function setCtl() {
    if (!ctl) return;
    ctl.setAttribute('aria-pressed', paused ? 'true' : 'false');
    $('.loopctl-txt', ctl).textContent = paused ? 'Play' : 'Pause';
    ctl.setAttribute('aria-label', paused ? 'Play the video' : 'Pause the video');
  }
  function wantHD() { return media && media.clientWidth * (window.devicePixelRatio || 1) > 1000; }
  var hero = $('#hero');
  function detailOn() { return !hero || hero.dataset.view === 'detail'; }
  function loadVideo() {
    if (!video || paused || !pageLoaded || !detailOn()) return;
    var k = $('#feature').dataset.key, dir = $('#feature').dataset.dir || DIR;
    var src = dir + k + (wantHD() ? '.mp4' : '_sm.mp4');
    if (video.getAttribute('src') !== src) {
      video.classList.remove('is-ready');
      video.src = src; video.load();
    }
    play();
  }
  function play() {
    if (!video || paused || !visible || document.hidden || !video.getAttribute('src')) return;
    var p = video.play(); if (p && p.catch) p.catch(function () {});
  }
  if (video) {
    video.addEventListener('loadeddata', function () { video.classList.add('is-ready'); play(); });
    video.addEventListener('timeupdate', function () {
      var t = video.currentTime, wrapped = t < lastT - 1; lastT = t;
      if (!wrapped || !auto) return;
      var bs = cellBeh && cellBeh[cur];
      if (bs && cellCur[cur] + 1 < bs.length) { featBeh(cellCur[cur] + 1, false); return; }
      if (thumbs.length < 2) { if (bs && bs.length > 1) featBeh(0, false); return; }
      var n = (cur + 1) % thumbs.length;
      if (cellBeh && cellBeh[n] && cellCur[n] !== 0) { showBeh(n, 0, false); syncThumb(n); }
      select(n, false);
    });
  }

  function select(i, user) {
    if (user) auto = false;
    if (i === cur || !thumbs[i]) return;
    var d = thumbs[i].dataset;
    cur = i; lastT = 0;
    thumbs.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
    media.classList.add('is-swapping');
    clearTimeout(swapTimer);
    swapTimer = setTimeout(function () {
      if (video) { video.pause(); video.removeAttribute('src'); video.classList.remove('is-ready'); video.load(); }
      var done = function () { media.classList.remove('is-swapping'); };
      poster.onload = done; poster.onerror = done;
      var dir = d.dir || DIR;
      if (source) source.srcset = dir + d.key + '.webp';
      poster.src = dir + d.key + '.jpg';
      $('#feature').dataset.dir = dir;
      poster.alt = d.alt;
      if (poster.complete) setTimeout(done, 30);
      $('#feature').dataset.key = d.key;
      $('#feature-lo').textContent = d.lo + ' layers';
      $('#feature-hi').textContent = d.hi + ' layers';
      $('#feature-speed').textContent = d.speed;
      $('#feature-name').textContent = d.label;
      featTabs();
      $('#feature-verbs').innerHTML = '<span><b>' + esc(d.lo) + '</b> ' + esc(d.vlo) + '</span><span><b>' + esc(d.hi) + '</b> ' + esc(d.vhi) + '</span>';
      loadVideo();
    }, 220);
    var row = thumbs[i].parentNode;
    if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: thumbs[i].offsetLeft - 20, behavior: RM ? 'auto' : 'smooth' });
  }

  thumbs.forEach(function (b, i) {
    b.addEventListener('click', function () { select(i, true); });
    b.addEventListener('keydown', function (ev) {
      var n = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
      if (ev.key === 'Home') n = -i;
      if (ev.key === 'End') n = thumbs.length - 1 - i;
      if (n === undefined) return;
      ev.preventDefault();
      var j = (i + n + thumbs.length) % thumbs.length;
      thumbs[j].focus(); select(j, true);
    });
  });

  if (video) {
    setCtl();
    if (!pageLoaded) window.addEventListener('load', function () { pageLoaded = true; setTimeout(loadVideo, 100); });
    else setTimeout(loadVideo, 100);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) play(); else video.pause();
      }).observe(media);
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden) video.pause(); else play(); });
    if (ctl) ctl.addEventListener('click', function () {
      paused = !paused; auto = false;
      try { localStorage.setItem(KEY, paused ? '1' : '0'); } catch (e) {}
      setCtl();
      if (paused) video.pause(); else loadVideo();
    });
  }

  var cells = $$('#tgrid .tcell'), views = $$('.tview-btn');
  var gridVids = cells.map(function (c) { return $('video', c); });
  var gridSeen = gridVids.map(function () { return false; });
  function gridOn() { return hero && hero.dataset.view === 'grid'; }
  function gridPlay(i) {
    var v = gridVids[i];
    if (!v || paused || !gridSeen[i] || !gridOn() || document.hidden || document.readyState !== 'complete') return;
    if (!v.getAttribute('src')) {
      v.addEventListener('loadeddata', function () { v.classList.add('is-ready'); gridPlay(i); }, { once: true });
      v.preload = 'auto'; v.src = v.dataset.src; v.load();
      return;
    }
    if (v.readyState < 2) return;
    if (v._fresh) v._fresh = false;   // a newly chosen behaviour starts from its beginning
    else { try { v.currentTime = (performance.now() / 1000) % (v.duration || 8); } catch (e) {} }
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  var cellBeh = cells.map(function (c) { try { return JSON.parse(c.dataset.beh || '[]'); } catch (e) { return []; } });
  var cellCur = cells.map(function () { return 0; }), cellAuto = cells.map(function () { return !RM; });
  function showBeh(i, j, user) {
    var c = cells[i], b = cellBeh[i][j], v = gridVids[i];
    if (!b) return;
    if (user) cellAuto[i] = false;
    cellCur[i] = j;
    $$('.tcell-tab', c).forEach(function (t, n) { t.setAttribute('aria-pressed', n === j ? 'true' : 'false'); });
    var img = $('.tcell-media img', c);
    img.src = b.d + '/' + b.k + '_sm.webp?v=' + (b.v || '');
    img.alt = $('.tcell-name', c).textContent + ': depth ' + b.lo + ' ' + b.vlo + '; depth ' + b.hi + ' ' + b.vhi + '.';
    $('.tcell-verbs', c).innerHTML = '<span><b>' + esc(b.lo) + ' layers</b>' + esc(b.vlo) + '</span><span><b>' + esc(b.hi) + ' layers</b>' + esc(b.vhi) + '</span>';
    if (v) {
      v.pause(); v.classList.remove('is-ready'); v.removeAttribute('src'); v.load();
      v.dataset.src = b.d + '/' + b.k + '_sm.mp4?v=' + (b.v || ''); v._lastT = 0; v._fresh = true;
      gridPlay(i);
    }
  }
  gridVids.forEach(function (v, i) {
    if (!v) return;
    v.addEventListener('timeupdate', function () {
      var t = v.currentTime, wrapped = t < (v._lastT || 0) - 1; v._lastT = t;
      if (wrapped && cellAuto[i] && cellBeh[i].length > 1 && gridOn()) showBeh(i, (cellCur[i] + 1) % cellBeh[i].length, false);
    });
  });
  cells.forEach(function (c, i) {
    $$('.tcell-tab', c).forEach(function (t, j) {
      t.addEventListener('click', function () { if (j !== cellCur[i]) showBeh(i, j, true); else cellAuto[i] = false; });
    });
  });
  function gridAll() { gridVids.forEach(function (v, i) { if (gridOn() && !paused) gridPlay(i); else if (v) v.pause(); }); }
  if (cells.length) {
    if ('IntersectionObserver' in window) {
      var gObs = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          var i = +e.target.closest('.tcell').dataset.i;
          gridSeen[i] = e.isIntersecting;
          if (e.isIntersecting) gridPlay(i); else if (gridVids[i]) gridVids[i].pause();
        });
      }, { rootMargin: '120px 0px' });
      cells.forEach(function (c) { gObs.observe($('.tcell-media', c)); });
    } else gridSeen = gridSeen.map(function () { return true; });
    if (document.readyState !== 'complete') window.addEventListener('load', function () { setTimeout(gridAll, 150); });
    document.addEventListener('visibilitychange', gridAll);
  }
  function setView(v, i, user) {
    if (!hero) return;
    hero.dataset.view = v;
    views.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.view === v ? 'true' : 'false'); });
    if (v === 'detail') {
      if (i !== undefined) { if (user !== false) auto = false; if (i !== cur) select(i, user !== false); else loadVideo(); }
      else loadVideo();
    } else if (video) video.pause();
    gridAll();
  }
  function syncThumb(i) {
    var c = cells[i], b = cellBeh[i] && cellBeh[i][cellCur[i]], th = thumbs[i];
    if (!b || !th) return false;
    var changed = th.dataset.key !== b.k || th.dataset.dir !== b.d + '/';
    th.dataset.key = b.k; th.dataset.dir = b.d + '/'; th.dataset.lo = b.lo; th.dataset.hi = b.hi;
    th.dataset.vlo = b.vlo; th.dataset.vhi = b.vhi; th.dataset.speed = b.s;
    th.dataset.alt = $('.tcell-media img', c).alt;
    return changed;
  }
  var ftabs = $('#feature-tabs');
  function featTabs() {
    if (!ftabs) return;
    var bs = cellBeh[cur] || [];
    if (bs.length < 2) { ftabs.innerHTML = bs.length ? '<span class="tcell-tab tcell-solo">' + esc(bs[0].t || bs[0].vhi) + '</span>' : ''; return; }
    ftabs.innerHTML = bs.map(function (b, j) {
      return '<button type="button" class="tcell-tab" data-b="' + j + '" aria-pressed="' + (j === cellCur[cur] ? 'true' : 'false') + '">' + esc(b.t) + '</button>';
    }).join('');
  }
  function featBeh(j, user) {
    var i = cur;
    if (i < 0 || !cellBeh[i] || !cellBeh[i][j]) return;
    showBeh(i, j, user);
    syncThumb(i);
    cur = -1; select(i, user);
  }
  if (ftabs) ftabs.addEventListener('click', function (ev) {
    var t = ev.target.closest('button.tcell-tab'); if (!t) return;
    var j = +t.dataset.b;
    if (j !== cellCur[cur]) featBeh(j, true); else auto = false;
  });
  featTabs();

  views.forEach(function (b) { b.addEventListener('click', function () {
    if (b.dataset.view === 'detail' && hero && hero.dataset.view !== 'detail') {
      var k = cur < 0 ? 0 : cur, ch = false;
      cells.forEach(function (c, i) { if (cellCur[i] !== 0) showBeh(i, 0, false); if (syncThumb(i) && i === k) ch = true; });
      if (!ch && cellBeh[k] && thumbs[k] && $('#feature').dataset.key !== thumbs[k].dataset.key) ch = true;
      if (ch) { cur = -1; setView('detail', k, false); return; }
    }
    setView(b.dataset.view);
  }); });
  cells.forEach(function (c, i) {
    $('.tcell-media', c).addEventListener('click', function () {
      var b = cellBeh[i][cellCur[i]], th = thumbs[i];
      if (b && th) {
        syncThumb(i);
        if (cur === i) cur = -1;
      }
      setView('detail', i);
      var f = $('#feature'); if (f) f.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' });
    });
  });

  var copy = $('#bib-copy');
  if (copy) copy.addEventListener('click', function () {
    var txt = $('#bibtex').textContent;
    var done = function () { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy'; }, 1600); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, function () {});
    else { var r = document.createRange(); r.selectNodeContents($('#bibtex')); var s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); done(); } catch (e) {} }
  });
})();
