/* خلطبيصة: وضع العرض على التلفزيون (مشترك بين كل الألعاب)
   0) ملء الشاشة التلقائي بالألعاب بشاشة السؤال بس (أول ما تنفتح، أو لف الجوال، أو أول لمسة فيها).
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
  // الكتابة (بلاغ أو اقتراح): سفاري بالآيباد والآيفون ما يفتح الكيبورد وهو بملء الشاشة، فنطلع منه ونوقف الرجوع التلقائي لين يخلص
  function vis(el){return !!(el&&(el.offsetWidth||el.offsetHeight||el.getClientRects().length))}
  function typing(){var a=d.activeElement;if(a&&(a.tagName==='TEXTAREA'||(a.tagName==='INPUT'&&/^(text|email|search|)$/.test(a.type))))return true;
    var t=d.querySelectorAll('textarea');for(var i=0;i<t.length;i++)if(vis(t[i]))return true;return false}
  function leaveFS(){if(d.fullscreenElement&&d.exitFullscreen){try{d.exitFullscreen().catch(function(){})}catch(e){}}}
  function goFS(){
    if(!fsOK||d.fullscreenElement||typing())return Promise.resolve();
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
  // شاشة السؤال: اللعبة تقدر تعرّف window.darbIsQ، وإلا نعرفها من شكل الشاشة (احسمها .qhead، سرد .cl)
  function isQ(){try{if(typeof window.darbIsQ==='function')return !!window.darbIsQ()}catch(e){}return !!d.querySelector('#stage .qhead,#stage .cl')}
  var lastQ=false;
  function sync(){
    fit();syncRot();
    // أول ما تنفتح شاشة السؤال (بعد لمسة اختيار السؤال) تصير ملء الشاشة على طول
    var q=rotGame&&isQ();if(q&&!lastQ&&coarse&&!installed&&innerWidth>innerHeight)goFS().catch(function(){});lastQ=q;
    if(!box)return;
    var own=!!d.querySelector('[data-act="fs"],[data-fs],[data-full]');
    var land=innerWidth>innerHeight;
    var showFS=fsOK&&coarse&&land&&!installed&&!d.fullscreenElement&&!own;
    bFS.hidden=!showFS;bIn.hidden=!(deferred&&land&&!installed&&!d.fullscreenElement&&!hasStage());
    box.hidden=(bFS.hidden&&bIn.hidden)||!!(rot&&!rot.hidden);
  }
  addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferred=e;sync()});
  addEventListener('appinstalled',function(){deferred=null;sync()});
  // رجعنا من صفحة كانت بملء الشاشة: أول لمسة ترجعها
  d.addEventListener('pointerup',function(){
    var want=false;try{want=sessionStorage.getItem(KEY)==='1'}catch(e){}
    // بالألعاب: ملء الشاشة التلقائي بشاشة السؤال بس (Nasser 2026-12-23)، مو باختيار الفئات ولا الرئيسية
    if(coarse&&!installed&&(rotGame?isQ():want))goFS().catch(function(){});
  },true);
  d.addEventListener('focusin',function(e){var t=e.target;if(t&&(t.tagName==='TEXTAREA'||t.tagName==='INPUT'))leaveFS()},true);
  if(window.MutationObserver)new MutationObserver(function(){if(d.fullscreenElement&&typing())leaveFS()}).observe(d.documentElement,{childList:true,subtree:true});
  // الآيباد بملء الشاشة: سفاري يحط زر إغلاق (X) فوق على اليسار، فنعلّم الصفحة عشان الألعاب تخلي الزاوية فاضية
  var ipad=/iPad/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  function ipadFS(){de.classList.toggle('darb-ipadfs',!!(ipad&&d.fullscreenElement))}
  d.addEventListener('fullscreenchange',ipadFS);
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
  // شاشات اللعب (#stage) والجوال بالطول: شاشة «لف جوالك» بحركة جوال يلف لليسار، واللعبة تنفتح أول ما يصير بالعرض (السؤال ياخذ الشاشة كاملة).
  // بس بالألعاب نفسها، مو بصفحة الألعاب ولا بجوال الحكم (احسمها ?j=) لأنه ينمسك بالطول.
  var rotGame=/^\/(seen|sard|ahsimha)\//.test(location.pathname)&&!new URLSearchParams(location.search).get('j');
  var rot;
  function buildRot(){
    var tc=(d.querySelector('meta[name=theme-color]')||{}).content||'';
    // لون اللعبة لو غامق، وإذا فاتح (مثل سرد) كحلي عشان الكلام الأبيض يبين
    var m=/^#?([0-9a-f]{6})$/i.exec(tc.trim()),lum=m?(function(n){return (0.299*(n>>16&255)+0.587*(n>>8&255)+0.114*(n&255))/255})(parseInt(m[1],16)):1;
    if(lum>.6)tc='#2B2340';
    var st=d.createElement('style');st.textContent='#darb-rot{position:fixed;inset:0;z-index:2147483600;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:24px;text-align:center;color:#fff;background:'+tc+';font:800 24px/1.4 Changa,Rubik,Almarai,system-ui,sans-serif;direction:rtl}'+
      '#darb-rot[hidden]{display:none}#darb-rot svg{width:120px;height:120px;animation:darbRot 2.4s cubic-bezier(.6,0,.3,1) infinite}'+
      '#darb-rot small{font:400 16px/1.6 Almarai,Rubik,system-ui,sans-serif;opacity:.85;max-width:300px}'+
      '@keyframes darbRot{0%,15%{transform:rotate(0)}45%,80%{transform:rotate(-90deg)}100%{transform:rotate(0)}}'+
      '@media (prefers-reduced-motion:reduce){#darb-rot svg{animation:none;transform:rotate(-90deg)}}';
    d.head.appendChild(st);
    rot=d.createElement('div');rot.id='darb-rot';rot.hidden=true;rot.setAttribute('role','alert');
    rot.innerHTML='<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="18" y="6" width="28" height="52" rx="6" fill="rgba(255,255,255,.14)"/><path d="M28 51h8"/></svg><div>لف جوالك بالعرض</div><small>اللعبة تنعرض بالعرض عشان تطلع كاملة على الشاشة والتلفزيون</small>';
    d.body.appendChild(rot);
  }
  var wasPortrait=innerHeight>innerWidth;
  function syncRot(){if(!rot)return;
    // لف الجوال للعرض يفتح ملء الشاشة على طول (كروم يسمح إذا اللاعب لمس الشاشة قبلها بثواني، مثل ضغطة «ابدأ اللعب»)
    var port=innerHeight>innerWidth;if(wasPortrait&&!port&&coarse&&!installed&&isQ())goFS().catch(function(){});wasPortrait=port;
    var on=coarse&&port&&hasStage()&&isQ(); /* «لف جوالك» وقت السؤال بس (Nasser 2026-12-25) */rot.hidden=!on;if(box&&on)box.hidden=true}
  function start(){build();if(rotGame){buildRot();syncRot();addEventListener('resize',syncRot);if(screen.orientation&&screen.orientation.addEventListener)screen.orientation.addEventListener('change',function(){setTimeout(syncRot,80)})}sync();new MutationObserver(function(){clearTimeout(start.t);start.t=setTimeout(sync,30)}).observe(d.body,{childList:true,subtree:true})}
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start);else start();
})();
