/* معرفة كويز — app logic (lazy category loading) */
(function () {
  'use strict';
  var $ = function(id){ return document.getElementById(id); };
  function ar(n){ return String(n); }
  var K = { best:'mq_best', bestStreak:'mq_beststreak', seen:'mq_seen', plays:'mq_plays' };
  function get(k, d){ try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch(e){ return d; } }
  function set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }

  var state = { index:null, catData:{}, cat:'الكل', pool:[], i:0, score:0, streak:0, bestStreak:0, wrong:[], locked:false, mode:10 };

  function shuffle(a){ for (var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

  function catById(id){ return (state.index.categories||[]).filter(function(c){ return c.id===id; })[0]; }

  function ensureCat(id){
    if (state.catData[id]) return Promise.resolve(state.catData[id]);
    var c = catById(id);
    if (!c) return Promise.resolve([]);
    return fetch(c.file, { cache:'no-store' }).then(function(r){ return r.json(); }).then(function(d){
      state.catData[id] = d.questions || [];
      return state.catData[id];
    });
  }

  function pick(pool, mode){
    var seenIds = get(K.seen, []), seenMap = {};
    seenIds.forEach(function(id){ seenMap[id]=1; });
    var fresh = pool.filter(function(q){ return !seenMap[q.id]; });
    var old = pool.filter(function(q){ return seenMap[q.id]; });
    shuffle(fresh); shuffle(old);
    var chosen = fresh.concat(old).slice(0, mode);
    if (fresh.length < mode) set(K.seen, []);
    var ids = get(K.seen, []);
    chosen.forEach(function(q){ ids.push(q.id); });
    set(K.seen, ids.slice(-400));
    return chosen;
  }

  function renderHome(){
    var best = get(K.best,0), bs = get(K.bestStreak,0), plays = get(K.plays,0);
    $('stats').innerHTML =
      '<div class="stat"><b>'+ar(best)+'</b><span>أفضل نتيجة</span></div>'+
      '<div class="stat"><b>'+ar(bs)+'</b><span>أطول سلسلة</span></div>'+
      '<div class="stat"><b>'+ar(plays)+'</b><span>تحديات خلصتها</span></div>';
    var cats = [{id:'الكل',name:'الكل',count:state.index.total}].concat(state.index.categories);
    $('cats').innerHTML = cats.map(function(c){
      return '<button class="cat'+(c.id===state.cat?' on':'')+'" data-cat="'+c.id+'">'+c.name+'</button>';
    }).join('');
    $('bank-count').textContent = 'بنك الأسئلة فيه '+ar(state.index.total)+' سؤال';
  }

  document.addEventListener('click', function(e){
    var ct = e.target.closest ? e.target.closest('[data-contact]') : null;
    if (ct) { e.preventDefault(); show('contact'); return; }
    var bk = e.target.closest ? e.target.closest('#contact-back') : null;
    if (bk) { e.preventDefault(); show('home'); }
  });

  function show(name){
    ['home','play','result','contact'].forEach(function(n){ $('screen-'+n).classList.toggle('active', n===name); });
    window.scrollTo(0,0);
  }

  function start(mode){
    state.mode = mode;
    $('bank-count').textContent = 'بجهّز الأسئلة…';
    var ids = state.cat === 'الكل'
      ? shuffle(state.index.categories.map(function(c){ return c.id; })).slice(0,3)
      : [state.cat];
    Promise.all(ids.map(ensureCat)).then(function(lists){
      var pool = [].concat.apply([], lists);
      state.pool = pick(pool, mode);
      renderHome();
      if (!state.pool.length) { alert('مفيش أسئلة في الموضوع ده لسه.'); return; }
      state.i=0; state.score=0; state.streak=0; state.bestStreak=0; state.wrong=[];
      show('play'); renderQuestion();
    }).catch(function(){ $('bank-count').textContent = 'مش قادر أحمّل الأسئلة. اتأكد من النت وجرّب تاني.'; });
  }

  function renderQuestion(){
    var q = state.pool[state.i];
    state.locked = false;
    $('feedback').hidden = true;
    $('qindex').textContent = 'سؤال '+ar(state.i+1)+' من '+ar(state.pool.length);
    var dl = q.d === 1 ? 'سهل' : q.d === 3 ? 'صعب' : 'متوسط';
    $('qcat').textContent = (q.cat||'') + ' · ' + dl;
    $('streak').innerHTML = '🔥 <span>'+ar(state.streak)+'</span>';
    $('bar').style.width = (state.i/state.pool.length*100)+'%';
    $('question').textContent = q.q;
    var box = $('choices'); box.innerHTML='';
    var order = q.type === 'tf' ? [0,1] : shuffle(q.choices.map(function(_, i){ return i; }));
    var opts = q.type === 'tf' ? ['صح','غلط'] : order.map(function(i){ return q.choices[i]; });
    state.opts = opts;
    state.rightIdx = q.type === 'tf' ? (q.answer===true?0:1) : order.indexOf(q.answer);
    opts.forEach(function(text, idx){
      var b = document.createElement('button');
      b.className = 'choice';
      b.innerHTML = '<span class="letter">'+(q.type==='tf'?(idx===0?'✓':'✕'):['أ','ب','ج','د'][idx])+'</span><span>'+text+'</span>';
      b.addEventListener('click', function(){ if (window.__sound) window.__sound.play('tap'); answer(idx); });
      box.appendChild(b);
    });
  }

  function isRight(q, idx){ return q.type === 'tf' ? ((idx===0) === (q.answer===true)) : idx === q.answer; }


  function shakeCard(){
    if (window.__sound && !window.__sound.vibeOn()) return;
    var c = document.querySelector('#screen-play .play-mid');
    if (!c) return;
    c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
    setTimeout(function(){ c.classList.remove('shake'); }, 420);
  }

  function answer(idx){
    if (state.locked) return;
    state.locked = true;
    var q = state.pool[state.i];
    var opts = state.opts || (q.type === 'tf' ? ['صح','غلط'] : q.choices);
    var rightIdx = (state.rightIdx==null) ? (q.type === 'tf' ? (q.answer===true?0:1) : q.answer) : state.rightIdx;
    var right = idx === rightIdx;
    var buttons = [].slice.call(document.querySelectorAll('.choice'));
    buttons.forEach(function(b,i){ b.disabled=true; if(i===rightIdx) b.classList.add('correct'); else if(i===idx) b.classList.add('wrong'); });
    if (window.__sound) {
      setTimeout(function(){ window.__sound.play(right ? 'ok' : 'no'); }, 110);
      if (!right) { window.__sound.buzz(); shakeCard(); }
    }
    if (right) {
      state.score++; state.streak++;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      $('streak').innerHTML = '🔥 <span>'+ar(state.streak)+'</span>';
      $('streak').classList.remove('pop'); void $('streak').offsetWidth; $('streak').classList.add('pop');
    } else {
      state.streak = 0;
      $('streak').innerHTML = '🔥 <span>0</span>';
      state.wrong.push({ q:q.q, right:opts[rightIdx], you:opts[idx] });
    }
    $('verdict').textContent = right ? 'صح! 👏' : 'غلط — الصح: '+opts[rightIdx];
    $('verdict').className = 'verdict ' + (right?'ok':'no');
    $('explain').textContent = q.explain || '';
    var src = $('src');
    if (q.src && q.src.url) { src.hidden=false; src.href=q.src.url; src.textContent='📺 '+(q.src.label||'شوف الحلقة'); } else { src.hidden=true; }
    $('next').textContent = (state.i === state.pool.length-1) ? 'شوف نتيجتك' : 'السؤال اللي بعده';
    $('feedback').hidden = false;
    $('bar').style.width = ((state.i+1)/state.pool.length*100)+'%';
    $('feedback').scrollIntoView({behavior:'smooth',block:'nearest'});
  }

  function next(){ if (state.i < state.pool.length-1) { state.i++; renderQuestion(); } else finish(); }

  function finish(){
    var total = state.pool.length, score = state.score, pct = Math.round(score/total*100);
    var best = get(K.best,0); if (score > best) { set(K.best, score); best = score; }
    var bs = get(K.bestStreak,0); if (state.bestStreak > bs) { set(K.bestStreak, state.bestStreak); bs = state.bestStreak; }
    set(K.plays, get(K.plays,0)+1);
    if (window.__mqSync) { try { window.__mqSync(); } catch(e){} }
    show('result');
    $('ring').style.setProperty('--p', pct);
    $('score').textContent = ar(score); $('of').textContent = 'من '+ar(total);
    $('r-streak').textContent = ar(state.bestStreak); $('r-best').textContent = ar(best);
    var title, msg;
    if (pct===100){ title='علامة كاملة! 🏆'; msg='إجاباتك كلها صح. انت بجد بتعرف.'; }
    else if (pct>=80){ title='شغل عالي! 🔥'; msg='مستوى ممتاز. باقي شوية وتوصل للكمال.'; }
    else if (pct>=60){ title='كويس جدًا 👏'; msg='أساسك حلو. جرّب تاني وشوف هتوصل لفين.'; }
    else if (pct>=40){ title='مش وحش 🙂'; msg='فيه حاجات محتاجة مراجعة. الحلقات هتساعدك.'; }
    else { title='البداية كده 💪'; msg='كل واحد بيبدأ من هنا. جرّب تحدي تاني.'; }
    $('result-title').textContent = title; $('result-msg').textContent = msg;
    var rev = $('review');
    if (state.wrong.length) {
      rev.innerHTML = '<h3>الأسئلة اللي غلطت فيها</h3>' + state.wrong.map(function(w){
        return '<div class="rev-item"><b>'+w.q+'</b><span class="ans">الصح: '+w.right+'</span><br><span class="you">انت اخترت: '+w.you+'</span></div>';
      }).join('');
    } else rev.innerHTML='';
    if (pct>=60) sparkle();
  }

  function sparkle(){
    for (var i=0;i<14;i++){
      var s=document.createElement('div'); s.className='spark';
      s.style.left=(10+Math.random()*80)+'%'; s.style.top=(20+Math.random()*20)+'%';
      s.style.animationDelay=(Math.random()*0.4)+'s';
      s.style.background=i%3?'#e8b64c':'#f7d98f';
      document.body.appendChild(s);
      setTimeout(function(el){ return function(){ el.remove(); }; }(s),1800);
    }
  }

  function share(){
    var text='جبت '+ar(state.score)+' من '+ar(state.pool.length)+' في معرفة كويز 🔥\nجرّب انت كمان: '+location.origin;
    if (navigator.share) navigator.share({text:text,url:location.origin}).catch(function(){});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function(){ toast('اتنسخ، ابعتة لأصحابك'); }).catch(function(){ toast(text); });
    else toast(text);
  }

  function toast(msg){
    var t=document.createElement('div'); t.textContent=msg;
    t.style.cssText='position:fixed;inset-inline:16px;bottom:calc(24px + env(safe-area-inset-bottom));background:#1e2f52;color:#f4efe3;padding:14px 18px;border-radius:16px;text-align:center;font-family:inherit;z-index:99;box-shadow:0 10px 30px rgba(0,0,0,.5)';
    document.body.appendChild(t); setTimeout(function(){ t.remove(); },2600);
  }

  /* install handled by install.js */

  document.addEventListener('click', function(e){
    var t=e.target.closest?e.target.closest('.cat'):null;
    if (t){ state.cat=t.getAttribute('data-cat'); renderHome(); }
  });
  [].slice.call(document.querySelectorAll('[data-mode]')).forEach(function(b){
    b.addEventListener('click', function(){ start(parseInt(b.getAttribute('data-mode'),10)); });
  });
  $('next').addEventListener('click', next);
  $('again').addEventListener('click', function(){ start(state.mode); });
  $('share').addEventListener('click', share);
  $('home').addEventListener('click', function(){ show('home'); renderHome(); });
  $('quit').addEventListener('click', function(){ show('home'); renderHome(); });

  window.__mqRefresh = function(){ try { renderHome(); } catch(e){} };

  fetch('data/index.json',{cache:'no-store'}).then(function(r){ return r.json(); }).then(function(idx){
    state.index = idx;
    state.index.categories.forEach(function(c){ c.id = c.id; });
    renderHome();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function(){});
  }).catch(function(){
    $('bank-count').textContent='مش قادر أحمّل بنك الأسئلة. اتأكد من النت وجرّب تاني.';
  });
})();
