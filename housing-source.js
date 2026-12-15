'use strict';
(()=>{
 const site='https://beijing-home-viewing-1205.zhaoliang-zl.chatgpt.site';
 const local=['localhost','127.0.0.1'].includes(location.hostname);
 const editableOrigin=location.origin===site||location.hostname==='localhost';
 const base=local?location.origin:site;
 const projects=[];
 async function read(path){
  const url=new URL('/api/data/'+path,base);
  for(let attempt=0;;attempt++){
   try{
    const response=await fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(18000)});
    if(!response.ok)throw Error('读取失败');
    return await response.json();
   }catch(error){
    if(editableOrigin&&attempt>=2)throw error;
    if(!navigator.onLine)await new Promise(resolve=>window.addEventListener('online',resolve,{once:true}));
    else await new Promise(resolve=>setTimeout(resolve,Math.min(30000,1000*2**attempt)));
   }
  }
 }
 const data=read('current-houses.json').then(data=>{
  projects.push(...(data.projects||[]));
  for(const c of [...data.communities,...projects])for(const h of c.houses){
   h.plans=h.plans.map(path=>new URL(path,base+'/').href);
   for(const check of Object.values(h.layoutQuality?.checks||{}))if(check.plan)check.plan=new URL(check.plan,base+'/').href;
  }
  return data;
 });
 data.catch(()=>{});
 function showError(error){
  if(!editableOrigin){console.warn('Housing display unavailable',error);return;}
  let note=document.getElementById('housing-source-error');
  if(!note){
   note=document.createElement('p');note.id='housing-source-error';note.role='alert';
   document.querySelector('header').after(note);
  }
  note.textContent='站点数据暂时无法读取，请稍后刷新重试。';
 }
 function quote(h) {
   if (!h.reference) return Number(h.price).toLocaleString('zh-CN')+'万';
   return h.price==null ? '价格待核' : '挂牌 '+h.price+'万';
 }
 function referenceLinks(h) {
   const node=document.createElement('div');
   node.className='listing-foot';
   for (const [url,label] of [[h.url,'原挂牌'],[h.project,'项目户型']]) {
     if (!url) continue;
     const link=document.createElement('a');
     link.href=url;link.textContent=label;link.target='_blank';link.rel='noopener noreferrer';
     node.append(link);
   }
   return node;
 }
 window.HousingSource={projects,quote,referenceLinks,site,base,editableOrigin,read,data,showError};
})();
