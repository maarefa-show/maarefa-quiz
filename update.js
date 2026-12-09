/* شريط «في تحديث جديد» — بيظهر لما نسخة جديدة من التطبيق تكون جاهزة */
(function () {
  if (!('serviceWorker' in navigator)) return;
  var bar = null, reg = null;

  function show() {
    if (bar || !document.body) return;
    bar = document.createElement('div');
    bar.className = 'updbar';
    bar.setAttribute('role', 'status');
    bar.innerHTML = '<span class="ut">في تحديث جديد</span>';
    var bt = document.createElement('button');
    bt.type = 'button';
    bt.textContent = 'دوس للتحديث';
    bt.addEventListener('click', function () {
      var w = reg && (reg.waiting || reg.installing);
      if (w && w.postMessage) {
        try { w.postMessage({ type: 'SKIP_WAITING' }); } catch (e) {}
        setTimeout(function () { location.reload(); }, 350);
      } else {
        location.reload();
      }
    });
    bar.appendChild(bt);
    document.body.appendChild(bar);
  }

  navigator.serviceWorker.ready.then(function (r) {
    reg = r;
    if (r.waiting && navigator.serviceWorker.controller) show();
    r.addEventListener('updatefound', function () {
      var nw = r.installing;
      if (!nw) return;
      nw.addEventListener('statechange', function () {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) show();
      });
    });
    try { r.update(); } catch (e) {}
  }).catch(function () {});

  window.__updBar = { show: show };
})();
