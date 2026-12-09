/* معرفة كويز — مزامنة سحابية اختيارية (Firebase)
   القاعدة: localStorage هو الأساس دايمًا. لو الشبكة وقعت أو Firebase رفض،
   التطبيق بيكمل عادي من غير أي رسالة خطأ ومن غير أي تغيير في الشكل. */
(function () {
  'use strict';
  var CFG = {"apiKey": "AIzaSyAOagZRN5AdTkovtXoaWkSAqgfqzia1JTA", "authDomain": "maarefa-d9efb.firebaseapp.com", "projectId": "maarefa-d9efb", "storageBucket": "maarefa-d9efb.firebasestorage.app", "messagingSenderId": "464895710529", "appId": "1:464895710529:web:53f61b1f9026205f577dc0"};
  var SDK = 'https://www.gstatic.com/firebasejs/10.12.5/';
  var K = { best: 'mq_best', bestStreak: 'mq_beststreak', plays: 'mq_plays' };

  var fdb = null, fdoc = null, fsetDoc = null, fgetDoc = null, fserverTimestamp = null, uid = null;

  function get(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function local() { return { best: get(K.best, 0) || 0, bestStreak: get(K.bestStreak, 0) || 0, plays: get(K.plays, 0) || 0 }; }
  function merge(a, b) {
    b = b || {};
    return {
      best: Math.max(a.best || 0, b.best || 0),
      bestStreak: Math.max(a.bestStreak || 0, b.bestStreak || 0),
      plays: Math.max(a.plays || 0, b.plays || 0)
    };
  }
  function applyRemote(remote) {
    var m = merge(local(), remote);
    var before = JSON.stringify(local());
    if (JSON.stringify(m) === before) return false;
    set(K.best, m.best); set(K.bestStreak, m.bestStreak); set(K.plays, m.plays);
    if (typeof window.__mqRefresh === 'function') { try { window.__mqRefresh(); } catch (e) {} }
    return true;
  }

  function boot() {
    if (!navigator.onLine) return Promise.resolve(false);
    return Promise.all([
      import(SDK + 'firebase-app.js'),
      import(SDK + 'firebase-auth.js'),
      import(SDK + 'firebase-firestore.js')
    ]).then(function (mods) {
      var app = mods[0].initializeApp(CFG);
      var auth = mods[1].getAuth(app);
      var fsm = mods[2];
      var db = fsm.initializeFirestore(app, {});
      fdoc = fsm.doc; fsetDoc = fsm.setDoc; fgetDoc = fsm.getDoc; fserverTimestamp = fsm.serverTimestamp;
      fdb = db;
      return mods[1].signInAnonymously(auth).then(function (cred) {
        uid = cred.user && cred.user.uid;
        if (!uid) return false;
        return fgetDoc(fdoc(fdb, 'users', uid)).then(function (snap) {
          if (snap && snap.exists && snap.exists()) applyRemote(snap.data());
          return true;
        });
      });
    }).catch(function () { return false; });
  }

  function push() {
    if (!uid || !fdb) return;
    var mine = local();
    fgetDoc(fdoc(fdb, 'users', uid)).then(function (snap) {
      var cur = (snap && snap.exists && snap.exists()) ? snap.data() : null;
      var m = merge(mine, cur);
      var data = { best: m.best, bestStreak: m.bestStreak, plays: m.plays, updatedAt: fserverTimestamp() };
      return fsetDoc(fdoc(fdb, 'users', uid), data, { merge: true }).then(function () { applyRemote(m); });
    }).catch(function () {});
  }

  window.__mqSync = push;
  if (navigator.onLine) {
    if (document.readyState === 'complete') setTimeout(boot, 1200);
    else window.addEventListener('load', function () { setTimeout(boot, 1200); });
  }
  window.addEventListener('online', function () { if (!uid) boot(); });
})();
