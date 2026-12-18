function g2Bento() {
  var grid = document.getElementById('tgrid'); if (!grid) return;
  var RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DEPTHS = [4, 8, 16, 32, 64, 128, 256];
  var hero = null;
  function mk(tag, cls, html) { var e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; }
  var ZOOM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>';
  [].forEach.call(grid.querySelectorAll('.tcell'), function (c) {
    var beh; try { beh = JSON.parse(c.dataset.beh || '[]'); } catch (e) { beh = []; }
    var m = c.querySelector('.tcell-media'), img = m && m.querySelector('img'), v = m && m.querySelector('video');
    if (!m || !img) return;
    var lo = mk('span', 'g2-tag g2-lo'), hi = mk('span', 'g2-tag g2-hi'), sp = mk('span', 'g2-speed'), z = mk('span', 'g2-zoom', ZOOM);
    [lo, hi, sp, z].forEach(function (e) { e.setAttribute('aria-hidden', 'true'); m.appendChild(e); });
    var ramp = null;
    if (c === hero) {
      var foot = mk('div', 'g2-foot');
      ramp = mk('div', 'g2-ramp');
      ramp.setAttribute('role', 'img');
      ramp.innerHTML = '<span>depth</span><ol>' + DEPTHS.map(function (d) {
        return '<li data-d="' + d + '" style="--c:var(--depth-' + d + ')">' + d + '</li>';
      }).join('') + '</ol>';
      foot.appendChild(ramp);
      foot.appendChild(mk('p', '', 'Same start, same goal, same episode. Only the depth changes.'));
      c.appendChild(foot);
    }
    function cur() {
      var t = c.querySelectorAll('.tcell-tab');
      for (var i = 0; i < t.length; i++) if (t[i].getAttribute('aria-pressed') === 'true') return i;
      return 0;
    }
    function sync() {
      var b = beh[cur()] || beh[0]; if (!b) return;
      lo.textContent = b.lo + ' layers'; hi.textContent = b.hi + ' layers';
      c.style.setProperty('--d', 'var(--depth-' + b.hi + ', var(--kerl))');
      sp.textContent = b.s || ''; sp.hidden = !b.s;
      c.style.setProperty('--p', 0);
      if (ramp) {
        ramp.setAttribute('aria-label', 'Network depth: ' + b.lo + ' versus ' + b.hi + ' layers');
        [].forEach.call(ramp.querySelectorAll('li'), function (li) {
          var d = +li.dataset.d; li.classList.toggle('on', d === +b.lo || d === +b.hi);
        });
      }
    }
    sync();
    new MutationObserver(sync).observe(img, { attributes: true, attributeFilter: ['src'] });
    if (beh.length > 1) {
      c.classList.add('has-tabs');
      if (RM) c.classList.add('is-manual');
      [].forEach.call(c.querySelectorAll('.tcell-tab'), function (t) {
        t.addEventListener('click', function () { c.classList.add('is-manual'); });
      });
      if (v) v.addEventListener('timeupdate', function () {
        if (v.duration) c.style.setProperty('--p', Math.min(1, v.currentTime / v.duration).toFixed(3));
      });
    }
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', g2Bento); else g2Bento();
