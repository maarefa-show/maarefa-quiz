/* design-system motion layer: ripple, staggered entry, floating wash, count-up */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!reduce) {
    var lyr = document.createElement('div');
    lyr.className = 'bgfx';
    lyr.setAttribute('aria-hidden', 'true');
    [[6, 10, 160], [74, 18, 130], [58, 72, 190], [12, 66, 120], [40, 40, 90]].forEach(function (s, i) {
      var b = document.createElement('i');
      b.style.left = s[0] + '%';
      b.style.top = s[1] + '%';
      b.style.width = s[2] + 'px';
      b.style.height = s[2] + 'px';
      b.style.animationDelay = (-i * 3.6) + 's';
      b.style.animationDuration = (17 + i * 2.4) + 's';
      lyr.appendChild(b);
    });
    document.body.appendChild(lyr);
  }

  document.addEventListener('pointerdown', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('button,.btn,.card,.gcard,.tab,.cat,.choice,.subbtn,.submini,.pill,.dlall,.install,.gbtn') : null;
    if (!t || reduce) return;
    var r = t.getBoundingClientRect();
    var d = Math.max(r.width, r.height) * 1.15;
    var s = document.createElement('span');
    s.className = 'ripple';
    s.style.width = s.style.height = d + 'px';
    s.style.left = (e.clientX - r.left - d / 2) + 'px';
    s.style.top = (e.clientY - r.top - d / 2) + 'px';
    if (getComputedStyle(t).position === 'static') t.style.position = 'relative';
    t.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 620);
  }, { passive: true });

  function stagger(root, sel) {
    if (reduce) return;
    var items = root.querySelectorAll(sel);
    for (var i = 0; i < items.length; i++) {
      var el = items[i];
      if (el.dataset.fx) continue;
      el.dataset.fx = '1';
      el.style.animationDelay = Math.min(i * 55, 420) + 'ms';
      el.classList.add('stagger');
    }
  }
  function refresh() {
    var sc = document.querySelector('.screen.active') || document.body;
    ['.grid > *', '.gcards > *', '.cats > *', '.choices > *', '.stats > *', '.result-stats > *', '.review > .rev-item', '.gcard'].forEach(function (sel) { stagger(sc, sel); });
  }

  var AR = '٠١٢٣٤٥٦٧٨٩';
  function toLatin(s) { return s.replace(/[٠-٩]/g, function (d) { return String(AR.indexOf(d)); }); }
  function style(v, arabic) { return arabic ? v.replace(/\d/g, function (d) { return AR[+d]; }) : v; }
  function countUp(el) {
    if (reduce || !el) return;
    if (el.dataset && el.dataset.fxCount === '1') return;
    var raw = (el.textContent || '').trim();
    if (!/^[0-9٠-٩]+$/.test(raw)) return;
    if (el.dataset && el.dataset.fxDone === raw) return;
    var arabic = /[٠-٩]/.test(raw);
    var target = parseInt(toLatin(raw), 10);
    if (!isFinite(target) || target <= 0) return;
    var start = performance.now(), dur = Math.min(760, 240 + target * 9);
    if (el.dataset) el.dataset.fxCount = '1';
    function step(t) {
      var p = Math.min(1, (t - start) / dur);
      var v = Math.round(target * (1 - Math.pow(1 - p, 3)));
      el.textContent = style(String(v), arabic);
      if (p < 1) requestAnimationFrame(step);
      else {
        el.textContent = style(String(target), arabic);
        if (el.dataset) { el.dataset.fxCount = '0'; el.dataset.fxDone = el.textContent; }
      }
    }
    requestAnimationFrame(step);
  }
  var NUM = '.stat b,#score,#r-streak,#r-best,#bank-count,#g-best';

  var pending = null;
  new MutationObserver(function () {
    if (pending) return;
    pending = setTimeout(function () { pending = null; refresh(); }, 60);
  }).observe(document.body, { childList: true, subtree: true });

  function boot() {
    refresh();
    var els = document.querySelectorAll(NUM);
    for (var i = 0; i < els.length; i++) countUp(els[i]);
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        var el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (el && el.matches && el.matches(NUM)) countUp(el);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'complete') boot(); else window.addEventListener('load', boot);
})();
