/* خلطبيصة: وضع العرض على التلفزيون (مشترك بين كل الألعاب)
   1) الجوال بالعرض: نصغّر الصفحة على قد ارتفاع الشاشة عشان يطلع صفين بطاقات كاملين (مو على قد جوال معيّن)، والشاشات الكبيرة تتكبّر،
      والصفحة تعبّي مكان الكاميرا بلونها (viewport-fit=cover) بدل شريط أسود.
   2) زر «ملء الشاشة» عائم يخفي شريط الرابط والعلامات، ويتذكر الاختيار: لو انتقلت لصفحة ثانية يرجع ملء الشاشة من أول لمسة.
   3) لو المتصفح يسمح بالتثبيت، يطلع زر «ثبّتها»: تنفتح بعدها من الشاشة الرئيسية بدون أي شريط. */
(function(){
  if(window.__darbTV)return;window.__darbTV=1;
  var d=document,de=d.documentElement,KEY='darb-fs';
  var mqShort=matchMedia('(orientation:landscape) and (max-height:540px)');
  var coarse=matchMedia('(pointer:coarse)').matches;
  var installed=matchMedia('(display-mode:fullscreen),(display-mode:standalone)').matches;
  var fsOK=!!(d.fullscreenEnabled&&de.requestFullscreen);
  function hasStage(){return !!d.getElementById('stage')}
  function fit(){
    // الجوال بالعرض (عكس على التلفزيون): نصغّر الصفحة على قد ارتفاع الشاشة بحيث يطلع صفين بطاقات كاملين،
    // إلا شاشة اللعب (#stage) لأنها تضبط مقاسها بنفسها
    var z=1;if(fit.v===undefined)fit.v='';
    if(mqShort.matches&&!hasStage())z=Math.max(.5,Math.min(1,innerHeight/660));
    // متصفح التلفزيون نفسه أو شاشة كبيرة: نكبّر الصفحة عشان تعبّي الشاشة وتنقرا من بعيد
    else if(innerWidth>=1600&&innerWidth>innerHeight&&!hasStage())z=Math.max(1,Math.min(3,innerWidth/1280,innerHeight/720));
    var v=z===1?'':String(z);if(fit.v===v)return;
    fit.v=v;de.style.zoom=v;
    dispatchEvent(new Event('resize')); // شاشة اللعب تعيد حساب مقاسها بعد تغيير التكبير
  }
  function goFS(){
    if(!fsOK||d.fullscreenElement)return Promise.resolve();
    return de.requestFullscreen({navigationUI:'hide'}).then(function(){
      try{sessionStorage.setItem(KEY,'1')}catch(e){}
      try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(function(){})}catch(e){}
    });
  }
  var css='html{padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}'+
    '#darb-tv{position:fixed;left:max(12px,env(safe-area-inset-left));bottom:12px;z-index:2147483000;display:flex;gap:8px;direction:rtl;font:700 15px/1 Changa,Rubik,Almarai,system-ui,sans-serif}'+
    '#darb-tv[hidden]{display:none}#darb-tv button{display:flex;align-items:center;gap:7px;min-height:42px;padding:0 16px;border:0;border-radius:999px;background:rgba(20,16,32,.78);color:#fff;font:inherit;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}'+
    '#darb-tv button[hidden]{display:none}#darb-tv svg{width:18px;height:18px;flex:none}';
  var ICON_FS='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  var ICON_IN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';
  var box,bFS,bIn,deferred=null;
  function build(){
    var st=d.createElement('style');st.textContent=css;d.head.appendChild(st);
    box=d.createElement('div');box.id='darb-tv';box.hidden=true;
    bFS=d.createElement('button');bFS.type='button';bFS.innerHTML=ICON_FS+'<span>ملء الشاشة</span>';
    bIn=d.createElement('button');bIn.type='button';bIn.hidden=true;bIn.innerHTML=ICON_IN+'<span>ثبّتها على الجوال</span>';
    bFS.addEventListener('click',function(e){e.stopPropagation();goFS().catch(function(){})});
    bIn.addEventListener('click',function(e){e.stopPropagation();if(!deferred)return;deferred.prompt();deferred.userChoice.finally(function(){deferred=null;sync()})});
    box.appendChild(bFS);box.appendChild(bIn);d.body.appendChild(box);
  }
  function sync(){
    fit();if(!box)return;
    var own=!!d.querySelector('[data-act="fs"],[data-fs],[data-full]');
    var land=innerWidth>innerHeight||hasStage();
    var showFS=fsOK&&coarse&&land&&!installed&&!d.fullscreenElement&&!own;
    bFS.hidden=!showFS;bIn.hidden=!(deferred&&land&&!installed&&!d.fullscreenElement&&!hasStage());
    box.hidden=bFS.hidden&&bIn.hidden;
  }
  addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferred=e;sync()});
  addEventListener('appinstalled',function(){deferred=null;sync()});
  // رجعنا من صفحة كانت بملء الشاشة: أول لمسة ترجعها
  d.addEventListener('pointerup',function(){
    var want=false;try{want=sessionStorage.getItem(KEY)==='1'}catch(e){}
    if(want&&coarse&&!installed)goFS().catch(function(){});
  },true);
  d.addEventListener('fullscreenchange',function(){
    if(!d.fullscreenElement&&d.visibilityState==='visible'){try{sessionStorage.removeItem(KEY)}catch(e){}}
    setTimeout(sync,60);
  });
  // قبل ما ننتقل لصفحة ثانية، ملء الشاشة يطلع بروحه؛ نحفظ إنه كان شغال عشان نرجعه
  addEventListener('pagehide',function(){if(d.fullscreenElement){try{sessionStorage.setItem(KEY,'1')}catch(e){}}});
  addEventListener('resize',sync);
  if(mqShort.addEventListener)mqShort.addEventListener('change',sync);
  // زر الرجوع بالجوال: لو اللعبة عرّفت window.darbBack ترجع شاشة وحدة داخلها بدل ما تطلع من الموقع
  try{if(!(history.state&&history.state.darb))history.pushState({darb:1},'')}catch(e){}
  addEventListener('popstate',function(){
    var done=false;try{done=typeof window.darbBack==='function'&&window.darbBack()}catch(e){}
    if(done){try{history.pushState({darb:1},'')}catch(e){}}else history.back();
  });
  function start(){build();sync();new MutationObserver(function(){clearTimeout(start.t);start.t=setTimeout(sync,30)}).observe(d.body,{childList:true,subtree:true})}
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start);else start();
})();
