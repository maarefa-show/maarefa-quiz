/* one-tap PWA install: capture beforeinstallprompt, own button, steps sheet fallback */
(function(){
  var ua = navigator.userAgent || '';
  var isIOS = /iphone|ipad|ipod/i.test(ua);
  var isAndroid = /android/i.test(ua);
  var deferred = null;
  var installed = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  /* بنعتمد على وضع standalone بس — فلاج قديم في المتصفح مينفعش يخفي الزرار */

  function markInstalled(){
    installed = true;
    try { localStorage.setItem('pwa_installed','1'); } catch(e){}
    document.documentElement.classList.add('pwa-installed');
  }
  function autoParam(){ return /[?&]install=1/.test(location.search); }

  function sheet(){
    var old = document.querySelector('.pwa-sheet');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var lines;
    if (isIOS) lines = ['افتح التطبيق في سفاري', 'دوس على زرار المشاركة تحت في النص', 'اختار «إضافة إلى الشاشة الرئيسية»'];
    else if (isAndroid) lines = ['افتح التطبيق في كروم', 'دوس على الثلاث نقط ⋮ فوق على اليمين', 'اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»'];
    else lines = ['افتح التطبيق في كروم أو سفاري على الموبايل', 'من قائمة المتصفح اختار «تثبيت التطبيق»', 'التطبيق هيفتح لوحده من غير إنترنت'];
    var wrap = document.createElement('div'); wrap.className = 'pwa-sheet';
    var box = document.createElement('div'); box.className = 'box';
    var t = document.createElement('h3'); t.textContent = 'ثبّت التطبيق على موبايلك';
    var ol = document.createElement('ol');
    for (var i = 0; i < lines.length; i++) { var li = document.createElement('li'); li.textContent = lines[i]; ol.appendChild(li); }
    var ok = document.createElement('button'); ok.type = 'button'; ok.textContent = 'تمام';
    ok.addEventListener('click', function(){ if (wrap.parentNode) wrap.parentNode.removeChild(wrap); });
    wrap.addEventListener('click', function(e){ if (e.target === wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap); });
    box.appendChild(t); box.appendChild(ol); box.appendChild(ok); wrap.appendChild(box);
    document.body.appendChild(wrap);
  }

  function tap(){
    if (installed) return;
    if (deferred){
      var d = deferred; deferred = null;
      try { d.prompt(); } catch(e){ sheet(); return; }
      if (d.userChoice && d.userChoice.then) {
        d.userChoice.then(function(r){ if (r && r.outcome === 'accepted') markInstalled(); }).catch(function(){});
      }
      return;
    }
    sheet();
  }

  window.addEventListener('beforeinstallprompt', function(e){
    e.preventDefault(); deferred = e;
    if (autoParam() && !installed) setTimeout(tap, 200);
  });
  window.addEventListener('appinstalled', function(){ deferred = null; markInstalled(); });

  function init(){
    if (installed) document.documentElement.classList.add('pwa-installed');
    if (autoParam() && !installed) setTimeout(function(){ if (!deferred) sheet(); }, 1600);
  }
  document.addEventListener('click', function(e){
    var el = e.target && e.target.closest ? e.target.closest('[data-install]') : null;
    if (el) { e.preventDefault(); tap(); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.PWAInstall = { tap: tap, sheet: sheet, isInstalled: function(){ return installed; } };
})();
