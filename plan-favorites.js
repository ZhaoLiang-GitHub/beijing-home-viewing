'use strict';
(()=>{
 const source=window.HousingSource,listeners=new Set();let plans=new Set(),communities=new Set(),viewed=new Set(),canEdit=false,loaded=false,pending=false,error='',chain=Promise.resolve();
 const key=(h,path)=>`${h.id}|${path.split('/').pop()}`;
 const has=(h,path)=>plans.has(key(h,path)),hasHouse=h=>h.plans.some(path=>has(h,path));
 // Membership follows saved plans. Keep pre-existing manual community favorites.
 const planCommunity=new Map();
 let automatic=new Set();
 function refreshCommunities(){
  automatic=new Set([...plans].map(plan=>planCommunity.get(plan)).filter(Boolean));
 }
 const indexReady=Promise.resolve(source.data).then(data=>{
  if(!data)return;
  for(const c of [...data.communities,...(data.projects||[])]){
   for(const h of c.houses)for(const path of h.plans)planCommunity.set(key(h,path),c.id);
  }
  refreshCommunities();
 });
 function notify(){listeners.forEach(fn=>fn());updateNote();}
 function accept(data){plans=new Set(data.planKeys);communities=new Set(data.communityIds);viewed=new Set(data.viewedIds||[]);refreshCommunities();loaded=true;error='';}
 function updateNote(){
  let note=document.getElementById('plan-storage-note');
  if(!source.editableOrigin){
   note?.remove();
   return;
  }
  if(!note){
   note=document.createElement('p');
   note.id='plan-storage-note';
   document.querySelector('header').after(note);
  }
  note.hidden=false;
  note.setAttribute('aria-live','polite');
  note.textContent=error||(!loaded?'正在读取站点收藏…':pending?'正在保存到站点…':canEdit?'收藏统一保存在站点。':'站点收藏 · 只读展示。');
  if(source.editableOrigin&&!canEdit){
   const a=document.createElement('a');
   a.href='/signin-with-chatgpt?return_to='+encodeURIComponent(location.pathname);
   a.target='_top';
   a.textContent=' 使用站点所有者账号登录管理';
   note.append(a);
  }
 }
 async function read(){const r=await fetch(source.base+'/api/favorites',{cache:'no-store',credentials:source.editableOrigin?'same-origin':'omit'});if(!r.ok)throw Error('收藏同步失败，请刷新重试');accept(await r.json());}
 async function write(operations){const r=await fetch(source.base+'/api/favorites',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({operations})});if(!r.ok)throw Error('更改未保存，请检查登录后重试');accept(await r.json());}
 function set(kind,itemKey,selected){if(!canEdit||pending)return Promise.resolve();pending=true;notify();chain=chain.catch(()=>{}).then(async()=>{try{await write([{kind,key:itemKey,selected}]);}catch(e){error=e.message;}finally{pending=false;notify();}});return chain;}
 function bindState(button,kind,itemKey,label){const selected=(kind==='plan'?plans:communities).has(itemKey);button.type='button';button.classList.add('plan-favorite');button.dataset.planFavorite=itemKey;button.textContent=(selected?'已收藏':'收藏')+label;button.setAttribute('aria-pressed',String(selected));button.disabled=!canEdit||pending;button.title=canEdit?'统一保存至站点':'收藏由站点所有者统一管理';button.onclick=()=>{const focus=document.activeElement===button;return set(kind,itemKey,!selected).finally(()=>{if(focus&&!button.isConnected)[...document.querySelectorAll('[data-plan-favorite]')].find(b=>b.dataset.planFavorite===itemKey)?.focus({preventScroll:true});});};return button;}
 async function migrate(){if(!canEdit)return;try{if(localStorage.getItem('housing-site-favorites-imported-v1'))return;const ops=[];for(const [storageKey,kind]of[['housing-plan-favorites-v1','plan'],['housing-confirmed-favorites-v2','community']]){let old;try{old=JSON.parse(localStorage.getItem(storageKey)||'[]');}catch{continue;}if(Array.isArray(old))for(const k of old)if(typeof k==='string'&&k.length&&k.length<=300)ops.push({kind,key:k,selected:true});}for(let i=0;i<ops.length;i+=500)await write(ops.slice(i,i+500));localStorage.setItem('housing-site-favorites-imported-v1','1');}catch(e){error='旧收藏迁移未完成，原记录仍保留；请刷新重试。';}}
 const ready=(async()=>{try{await Promise.all([read(),indexReady]);if(source.editableOrigin){const r=await fetch('/api/session',{cache:'no-store'});if(r.ok)canEdit=(await r.json()).canEdit;await migrate();}}catch(e){error=e.message;}notify();})();
 function updateFilter(button,data,active){const count=data.communities.reduce((sum,c)=>sum+c.houses.reduce((n,h)=>n+h.plans.filter(path=>has(h,path)).length,0),0);button.textContent=`只看收藏户型（${count}）`;button.setAttribute('aria-pressed',String(active));updateNote();}
 function viewedControl(c){
  const done=viewed.has(c.id);
  const preview=location.hostname==='127.0.0.1';
  const display=!source.editableOrigin&&!preview;
  const control=document.createElement('button');
  control.className='viewed-control'+(done?' is-viewed':'');
  control.textContent=done?(canEdit?'已看完 · 撤销':'已看完'):'看完该小区';
  control.type='button';
  control.dataset.viewedId=c.id;
  control.setAttribute('aria-pressed',String(done));
  control.disabled=pending||display||(!canEdit&&done);
  if(canEdit){
   control.onclick=()=>set('viewed',c.id,!done);
  }else if(!control.disabled){
   const target='/?community='+encodeURIComponent(c.id);
   control.title=preview?'在主站打开该小区':'登录站点所有者账号后标记';
   control.onclick=()=>{
    const path=preview?target:'/signin-with-chatgpt?return_to='+encodeURIComponent(target);
    window.open(source.site+path,'_top');
   };
  }
  return control;
 }
 window.PlanFavorites={ready,viewedControl,isViewed:id=>viewed.has(id),has,hasHouse,hasCommunity:id=>communities.has(id)||automatic.has(id),bind:(button,h,path)=>bindState(button,'plan',key(h,path),'户型'),updateFilter,subscribe:fn=>listeners.add(fn)};
 setInterval(()=>{if(!pending)read().then(notify).catch(e=>{error=e.message;notify();});},30000);
 window.addEventListener('focus',()=>{if(!pending)read().then(notify).catch(()=>{});});
})();
