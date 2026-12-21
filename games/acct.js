/* خلطبيصة: زر الحساب (مشترك بين الصفحة الرئيسية وكل الألعاب)
   حساب واحد لكل الألعاب: الدخول من أي صفحة يشتغل بالباقي، لأنها كلها على نفس الموقع ونفس Firebase (nw.js).
   الدخول اختياري: زر صغير فوق يسار، بدون أي رسالة أو تشجيع. يطلع بالصفحة الأولى بس، وما يطلع وقت اللعب. */
(function(){
  if(window.__darbAcct)return;window.__darbAcct=1;
  var d=document,box,btn,menu,user=null,known=false;
  var ADMIN='studiodarb@gmail.com';
  var css='#darb-ac{position:absolute;top:0;left:max(6px,env(safe-area-inset-left));z-index:30;direction:rtl;font:700 15px/1.4 Almarai,"Readex Pro",Rubik,system-ui,sans-serif}'+
    '#darb-ac[hidden],#darb-ac [hidden]{display:none!important}'+
    '#darb-ac button{font:inherit;cursor:pointer;border:0}'+
    '#darb-ac .b{display:flex;align-items:center;gap:6px;height:44px;padding:0 8px;background:none;color:#AEB8CF}'+
    '#darb-ac .b:hover{color:#FBF3E4}#darb-ac .b svg{width:18px;height:18px;flex:none}'+
    '#darb-ac .b span{max-width:84px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
    '#darb-ac button:focus-visible,#darb-ac a:focus-visible{outline:3px solid #E9C46A;outline-offset:-3px;border-radius:12px}'+
    '#darb-ac .m{position:absolute;top:46px;left:4px;width:max-content;max-width:min(300px,88vw);background:#FBF3E4;color:#14213D;border-radius:14px;padding:8px;box-shadow:0 12px 30px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:4px}'+
    '#darb-ac .m button,#darb-ac .m a{display:flex;align-items:center;gap:10px;min-height:44px;padding:0 14px;border-radius:10px;background:none;color:#14213D;text-decoration:none;text-align:start}'+
    '#darb-ac .m button:hover,#darb-ac .m a:hover{background:#EFE2C8}'+
    '#darb-ac .m p{margin:0;padding:6px 14px;font-weight:400;overflow-wrap:anywhere}#darb-ac .m p:empty{display:none}'+
    '@media(max-width:359px){#darb-ac .b span{display:none}}';
  var ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6"/></svg>';
  var G='<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
  function el(tag,html,on){var e=d.createElement(tag);if(tag==='button')e.type='button';e.innerHTML=html||'';if(on)e.addEventListener('click',on);return e}
  function signed(){return !!(user&&!user.guest)}
  function open(v){menu.hidden=!v;btn.setAttribute('aria-expanded',String(v));if(v)fill()}
  function fill(){
    menu.textContent='';
    var msg=el('p');msg.setAttribute('role','status');
    if(!signed()){
      menu.appendChild(el('button',G+'<span>الدخول بحساب جوجل</span>',function(){
        var b=this;msg.textContent='';b.disabled=true;
        window.NW.signInGoogle().then(function(){open(false)}).catch(function(e){
          var c=e&&e.code;if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return;
          console.warn('[acct]',c||e);
          msg.textContent=c==='auth/popup-blocked'?'المتصفح منع نافذة جوجل. اسمح بالنوافذ المنبثقة وجرّب مرة ثانية.':'ما ضبط الدخول، جرّب مرة ثانية';
        }).finally(function(){b.disabled=false});
      }));
    }else{
      var who=el('p');who.dir='auto';who.textContent=user.email||user.name;menu.appendChild(who);
      if(user.email===ADMIN){var a=el('a','غرفة العمليات');a.href='/games/ops/';menu.appendChild(a)}
      menu.appendChild(el('button','تسجيل خروج',function(){window.NW.signOut().then(function(){open(false)}).catch(function(){msg.textContent='ما ضبط، جرّب مرة ثانية'})}));
    }
    menu.appendChild(msg);
  }
  function paint(){
    var name=signed()?(user.name||user.email).split(/[ @]/)[0]:'دخول',s=el('span');s.textContent=name;
    btn.innerHTML=ICON;btn.appendChild(s);btn.setAttribute('aria-label',signed()?'حسابك: '+name:'تسجيل الدخول');
    if(!menu.hidden)fill();sync();
  }
  // الصفحة الأولى بكل لعبة فيها شريط «خلطبيصة» (.fam)، وصفحة الألعاب عليها data-hub
  function sync(){var show=known&&!!d.querySelector('.fam,[data-hub]');if(box.hidden===show)box.hidden=!show;if(!show&&!menu.hidden)open(false)}
  function start(){
    var st=d.createElement('style');st.textContent=css;d.head.appendChild(st);
    box=d.createElement('div');box.id='darb-ac';box.hidden=true;
    btn=el('button','',function(){open(menu.hidden)});btn.className='b';btn.setAttribute('aria-expanded','false');
    menu=d.createElement('div');menu.className='m';menu.hidden=true;
    box.appendChild(btn);box.appendChild(menu);d.body.appendChild(box);
    d.addEventListener('pointerdown',function(e){if(!menu.hidden&&!box.contains(e.target))open(false)});
    d.addEventListener('keydown',function(e){if(e.key==='Escape'&&!menu.hidden){open(false);btn.focus()}});
    new MutationObserver(function(){clearTimeout(start.t);start.t=setTimeout(sync,30)}).observe(d.body,{childList:true,subtree:true});
    var hook=function(){window.NW.onUser(function(u){user=u;known=true;paint()})};
    if(window.NW)hook();else addEventListener('nw-ready',hook,{once:true});
  }
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start);else start();
})();
