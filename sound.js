/* أصوات ناعمة مولّدة بالكود (Web Audio) — مفيش أي ملف صوتي خارجي */
(function () {
  'use strict';
  var KEY = 'mq_sound';
  var VKEY = 'mq_vibe';
  var on = true, vibe = true;
  try { on = localStorage.getItem(KEY) !== '0'; } catch (e) {}
  try { vibe = localStorage.getItem(VKEY) !== '0'; } catch (e) {}
  var ctx = null, master = null, an = null, last = 0, live = [];

  function ac() {
    if (!ctx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      master = ctx.createGain(); master.gain.value = 0.9;
      an = ctx.createAnalyser(); an.fftSize = 1024;
      master.connect(an); an.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }

  function stopLive(now) {
    for (var i = 0; i < live.length; i++) {
      var n = live[i];
      if (n.stopAt > now) {
        try {
          n.gain.cancelScheduledValues(now);
          n.gain.setTargetAtTime(0.0001, now, 0.008);
          n.osc.stop(now + 0.03);
        } catch (e) {}
      }
    }
    live = [];
  }

  function tone(freqs, dur, peak, type, gap) {
    var c = ac(); if (!c) return;
    var now = c.currentTime;
    stopLive(now);
    var step = dur / freqs.length;
    for (var i = 0; i < freqs.length; i++) {
      var o = c.createOscillator(), g = c.createGain();
      var t0 = now + i * step;
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freqs[i], t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + step);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + step + 0.02);
      live.push({ osc: o, gain: g, stopAt: t0 + step });
    }
  }

  function play(kind) {
    if (!on) return false;
    var c = ac(); if (!c) return false;
    var now = c.currentTime;
    if (kind === 'tap') {
      if (now - last < 0.09) return false;
      tone([740, 620], 0.07, 0.05, 'sine');
    } else if (kind === 'ok') {
      if (now - last < 0.10) return false;
      tone([660, 880], 0.17, 0.065, 'sine');
    } else {
      if (now - last < 0.10) return false;
      tone([300, 225], 0.18, 0.055, 'triangle');
    }
    last = now;
    return true;
  }

  function buzz() {
    if (!vibe || !on) return false;
    if (!navigator.vibrate) return false;
    try { return navigator.vibrate(50); } catch (e) { return false; }
  }

  function syncVibe() {
    var b = document.getElementById('vibe-btn');
    if (!b) return;
    var supported = !!navigator.vibrate;
    b.textContent = !supported ? (vibe ? '📱 رجة عند الغلط: مفتوحة' : '📱 رجة عند الغلط: مقفولة')
      : (vibe ? '📱 اهتزاز عند الغلط: مفتوح' : '📱 اهتزاز عند الغلط: مقفول');
    b.setAttribute('aria-pressed', vibe ? 'true' : 'false');
    b.classList.toggle('off', !vibe);
    b.onclick = function () {
      vibe = !vibe;
      try { localStorage.setItem(VKEY, vibe ? '1' : '0'); } catch (e) {}
      syncVibe();
    };
  }

  function syncBtn() {
    var b = document.getElementById('sound-btn');
    if (!b) return;
    b.onclick = function () { window.__sound.toggle(); };
    b.textContent = on ? '🔔 الأصوات مفتوحة' : '🔕 الأصوات مقفولة';
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.classList.toggle('off', !on);
  }

  window.__sound = {
    play: play,
    buzz: buzz,
    vibeOn: function () { return vibe; },
    setVibe: function (v) { vibe = !!v; try { localStorage.setItem(VKEY, vibe ? '1' : '0'); } catch (e) {} syncVibe(); },
    isOn: function () { return on; },
    set: function (v) { on = !!v; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {} syncBtn(); },
    toggle: function () { window.__sound.set(!on); },
    level: function () {
      if (!an) return 0;
      var a = new Float32Array(an.fftSize);
      an.getFloatTimeDomainData(a);
      var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * a[i];
      return Math.sqrt(s / a.length);
    },
    state: function () { return ctx ? ctx.state : 'none'; }
  };
  function boot() { syncBtn(); syncVibe(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
