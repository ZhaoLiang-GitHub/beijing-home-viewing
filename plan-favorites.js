'use strict';
(()=>{
 const source=window.HousingSource,listeners=new Set();let plans=new Set(),communities=new Set(),viewed=new Set(),seen=new Set(),canEdit=false,loaded=false,pending=false,error='',chain=Promise.resolve();
 const key=(h,path)=>`${h.id}|${path.split('/').pop()}`;
 const has=(h,path)=>plans.has(key(h,path)),hasHouse=h=>h.plans.some(path=>has(h,path));
 // Membership follows saved plans. Keep pre-existing manual community favorites.
 const planCommunity=new Map(),members=new Map();
 let automatic=new Set();
 function refreshCommunities(){
  automatic=new Set([...plans].map(plan=>planCommunity.get(plan)).filter(Boolean));
 }
 const indexReady=Promise.resolve(source.data).then(data=>{
  if(!data)return;
  for(const c of [...data.communities,...(data.projects||[])]){
   const ids=[];
   for(const h of c.houses)for(const path of h.plans){
    const id=key(h,path);
    planCommunity.set(id,c.id);ids.push(id);
   }
   members.set(c.id,ids);
  }
  refreshCommunities();
 });
 function notify(){listeners.forEach(fn=>fn());updateNote();}
 const changes=typeof BroadcastChannel==='function'?new BroadcastChannel('housing-changes'):null;
 let owner=false,keptFavorite=false;
 async function refreshAccess(){
  if(!source.editableOrigin)return;
  const response=await fetch('/api/session',{cache:'no-store',credentials:'same-origin'});
  if(!response.ok)return;
  const info=await response.json();
  canEdit=!!info.canEdit;owner=info.owner===true;
  if(owner||info.owner===undefined&&canEdit)await migrate();
 }
 async function synchronize(){
  if(pending)return;
  const before=saved;
  try{
   await read();
   if(!pending&&JSON.stringify(saved)!==JSON.stringify(before))notify();
  }catch(e){if(!loaded){error=e.message;updateNote();}}
 }
 if(changes)changes.onmessage=()=>synchronize();

 // Earlier whole-community marks count until a single plan is reopened.
 const didSee=id=>seen.has(id)||viewed.has(planCommunity.get(id));
 const isViewed=id=>viewed.has(id)||!!(members.get(id)?.length&&members.get(id).every(didSee));
 let saved={planKeys:[],communityIds:[]},revision=0;
 const queue=[];
 function accept(data){
  saved=data;
  plans=new Set(data.planKeys);communities=new Set(data.communityIds);
  viewed=new Set(data.viewedIds||[]);seen=new Set(data.seenKeys||[]);
  const sets={plan:plans,community:communities,viewed,seen};
  for(const batch of queue)for(const op of batch){
   if(op.selected)sets[op.kind].add(op.key);else sets[op.kind].delete(op.key);
  }
  refreshCommunities();loaded=true;
 }
 function setWhole(id,selected){
  const ops=(members.get(id)||[]).map(key=>({kind:'seen',key,selected}));
  if(viewed.has(id))ops.push({kind:'viewed',key:id,selected:false});
  return enqueue(ops);
 }
 function setSeen(id,selected){
  const parent=planCommunity.get(id);
  if(!parent)return Promise.resolve();
  if(!selected&&viewed.has(parent)){
   return enqueue([{kind:'viewed',key:parent,selected:false},
    ...members.get(parent).map(key=>({kind:'seen',key,selected:key!==id}))]);
  }
  return set('seen',id,selected);
 }
 function updateNote(){
  const viewerError=document.getElementById('viewer-error');
  if(viewerError){viewerError.textContent=error;viewerError.hidden=!error||!source.editableOrigin;}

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
  note.textContent=error||(!loaded?'正在读取站点收藏…':pending?'正在保存到站点…':keptFavorite?'同时有人收藏了这张户型图，已保留收藏。':canEdit?(owner?'收藏和看房进度已同步。':'两人共看 · 收藏和进度已同步。'):'站点收藏 · 只读展示。');
  if(source.editableOrigin&&!canEdit){
   const a=document.createElement('a');
   a.href='/signin-with-chatgpt?return_to='+encodeURIComponent(location.pathname);
   a.target='_top';
   a.textContent=' 使用站点所有者账号登录管理';
   note.append(a);
  }
 }
 async function read(){const token=++revision;const r=await fetch(source.base+'/api/favorites',{cache:'no-store',credentials:source.editableOrigin?'same-origin':'omit'});if(!r.ok)throw Error('收藏同步失败，请刷新重试');const data=await r.json();if(token===revision&&!pending){accept(data);error='';}}
 async function write(operations){
  // An undo queued behind our own add uses the version returned by that add.
  const batch=operations.map(op=>op.kind==='plan'&&!op.selected&&op.ifVersion===undefined
   ?{...op,ifVersion:saved.planVersions?.[op.key]||''}:op);
  const r=await fetch(source.base+'/api/favorites',{method:'POST',keepalive:operations.length<50,
   credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({operations:batch})});
  if(!r.ok){
   if(r.status===403)canEdit=false;
   if(r.status===409)throw Error('请刷新页面后再取消收藏。');
   throw Error('更改未保存，请检查共看权限或登录后重试');
  }
  const data=await r.json();
  keptFavorite=batch.some(op=>op.kind==='plan'&&!op.selected&&data.planKeys.includes(op.key));
  accept(data);changes?.postMessage('changed');
 }
 // Optimistic state keeps rapid marking responsive. Server writes stay ordered.
 function enqueue(ops){
  if(!canEdit||!ops.length)return Promise.resolve();
  revision++;queue.push(ops);pending=true;error='';accept(saved);notify();
  chain=chain.then(async()=>{
   try{await write(ops);}
   catch(e){error=e.message;}
   finally{queue.shift();pending=queue.length>0;accept(saved);notify();}
  });
  return chain;
 }
 function set(kind,itemKey,selected){
  const op={kind,key:itemKey,selected};
  // Pin a removal to the version visible when clicked, not a newer read
  // that might arrive while another change is being saved.
  if(kind==='plan'&&!selected&&!queue.some(batch=>batch.some(x=>x.kind==='plan'&&x.key===itemKey&&x.selected))){
   op.ifVersion=saved.planVersions?.[itemKey]||'';
  }
  return enqueue([op]);
 }
 function bindState(button,kind,itemKey,label){const selected=(kind==='plan'?plans:communities).has(itemKey);button.type='button';button.classList.add('plan-favorite');button.dataset.planFavorite=itemKey;button.textContent=(selected?'已收藏':'收藏')+label;button.setAttribute('aria-pressed',String(selected));button.disabled=!canEdit||pending;button.title=canEdit?'统一保存至站点':'收藏由站点所有者统一管理';button.onclick=()=>{const focus=document.activeElement===button;return set(kind,itemKey,!selected).finally(()=>{if(focus&&!button.isConnected)[...document.querySelectorAll('[data-plan-favorite]')].find(b=>b.dataset.planFavorite===itemKey)?.focus({preventScroll:true});});};return button;}
 // Drain outstanding changes before following another page in this tab.
 document.addEventListener?.('click',event=>{
  const a=event.target.closest?.('a[href]');
  if(!pending||!a||a.target||event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;
  if(new URL(a.href).origin!==location.origin)return;
  event.preventDefault();
  chain.then(()=>{if(!error)location.assign(a.href);});
 });
 async function migrate(){if(!canEdit)return;try{if(localStorage.getItem('housing-site-favorites-imported-v1'))return;const ops=[];for(const [storageKey,kind]of[['housing-plan-favorites-v1','plan'],['housing-confirmed-favorites-v2','community']]){let old;try{old=JSON.parse(localStorage.getItem(storageKey)||'[]');}catch{continue;}if(Array.isArray(old))for(const k of old)if(typeof k==='string'&&k.length&&k.length<=300)ops.push({kind,key:k,selected:true});}for(let i=0;i<ops.length;i+=500)await write(ops.slice(i,i+500));localStorage.setItem('housing-site-favorites-imported-v1','1');}catch(e){error='旧收藏迁移未完成，原记录仍保留；请刷新重试。';}}
 const ready=(async()=>{try{await Promise.all([read(),indexReady]);await refreshAccess();}catch(e){error=e.message;}notify();})();
 function updateFilter(button,data,active){const count=data.communities.reduce((sum,c)=>sum+c.houses.reduce((n,h)=>n+h.plans.filter(path=>has(h,path)).length,0),0);button.textContent=`只看收藏户型（${count}）`;button.setAttribute('aria-pressed',String(active));updateNote();}
 function viewedControl(c){
  const done=isViewed(c.id);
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
   control.onclick=()=>setWhole(c.id,!done);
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
 window.PlanFavorites={ready,refreshAccess,isOwner:()=>owner,async refresh(){await chain;await read();notify();},whenSaved:()=>chain,viewedControl,isViewed,key,didSee,setSeen,
  canEdit:()=>canEdit,canRead:()=>loaded,
  toggleFavorite:id=>set('plan',id,!plans.has(id)),
  isFavorite:id=>plans.has(id),has,hasHouse,hasCommunity:id=>communities.has(id)||automatic.has(id),bind:(button,h,path)=>bindState(button,'plan',key(h,path),'户型'),updateFilter,subscribe:fn=>listeners.add(fn)};
 setInterval(()=>{if(document.visibilityState!=='hidden')synchronize();},source.editableOrigin?6000:20000);
 window.addEventListener('pageshow',e=>{if(e.persisted)synchronize();});
 window.addEventListener('focus',synchronize);
 document.addEventListener?.('visibilitychange',()=>{if(!document.hidden)synchronize();});
})();
