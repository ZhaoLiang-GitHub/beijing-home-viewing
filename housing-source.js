'use strict';
(()=>{
 const site='https://beijing-home-viewing-1205.zhaoliang-zl.chatgpt.site';
 const local=location.hostname==='localhost';
 const editableOrigin=location.origin===site||local;
 const base=editableOrigin?location.origin:site;
 async function read(path){const response=await fetch(new URL('/api/data/'+path,base),{cache:'no-store',credentials:'omit'});if(!response.ok)throw Error('站点数据暂时无法读取，请稍后重试');return response.json();}
 const data=read('current-houses.json').then(data=>{for(const c of data.communities)for(const h of c.houses){h.plans=h.plans.map(path=>new URL(path,base+'/').href);for(const check of Object.values(h.layoutQuality?.checks||{}))if(check.plan)check.plan=new URL(check.plan,base+'/').href;}return data;});
 data.catch(()=>{});
 function showError(error){let note=document.getElementById('housing-source-error');if(!note){note=document.createElement('p');note.id='housing-source-error';note.role='alert';document.querySelector('header').after(note);}note.textContent='站点数据暂时无法读取，请稍后刷新重试。';}
 window.HousingSource={site,base,editableOrigin,read,data,showError};
})();
