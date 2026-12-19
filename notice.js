(function(){
var en=document.documentElement.lang==='en',K='nk_notice_ok';
try{if(localStorage.getItem(K))return;}catch(e){}
var base=(document.currentScript&&document.currentScript.src||'').replace(/notice\.js.*$/,'');
var d=document.createElement('div');d.setAttribute('role','dialog');d.setAttribute('aria-label',en?'Privacy notice':'Уведомление');
d.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:60;max-width:640px;margin:0 auto;padding:14px 16px;border-radius:14px;background:#0F1734;border:1px solid rgba(0,229,255,.45);color:#F8FAFC;font:500 12px/1.5 Montserrat,system-ui,sans-serif;display:flex;gap:12px;align-items:center;flex-wrap:wrap;box-shadow:0 10px 40px rgba(0,0,0,.5)';
var t=document.createElement('span');t.style.flex='1 1 260px';
t.innerHTML=en?'This site uses Yandex.Metrica (cookies and anonymous visit statistics). <a href="'+base+'privacy.html" style="color:#00E5FF;text-decoration:underline">Privacy policy</a>':'Сайт использует Яндекс.Метрику (файлы cookie и статистику посещений). <a href="'+base+'privacy.html" style="color:#00E5FF;text-decoration:underline">Политика конфиденциальности</a>';
var b=document.createElement('button');b.type='button';b.textContent=en?'OK':'Понятно';
b.style.cssText='padding:8px 18px;border-radius:10px;border:0;background:#00E5FF;color:#070B1E;font:800 12px Montserrat,system-ui,sans-serif;cursor:pointer';
b.onclick=function(){try{localStorage.setItem(K,'1');}catch(e){}d.remove();};
d.appendChild(t);d.appendChild(b);document.body.appendChild(d);
})();
