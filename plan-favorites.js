'use strict';
(() => {
 const KEY='housing-plan-favorites-v1',listeners=new Set();
 let values=new Set(),persistent=true;
 function read(){try{const data=JSON.parse(localStorage.getItem(KEY)||'[]');values=new Set(Array.isArray(data)?data.filter(x=>typeof x==='string'):[]);}catch{values=new Set();persistent=false;}}
 read();
 const key=(h,path)=>`${h.id}|${path.split('/').pop()}`;
 const has=(h,path)=>values.has(key(h,path));
 const hasHouse=h=>h.plans.some(path=>has(h,path));
 function notify(){listeners.forEach(fn=>fn());}
 function toggle(h,path){const k=key(h,path);values.has(k)?values.delete(k):values.add(k);try{localStorage.setItem(KEY,JSON.stringify([...values]));}catch{persistent=false;}notify();}
 function bind(button,h,path){
  const selected=has(h,path);button.type='button';button.classList.add('plan-favorite');button.dataset.planFavorite=key(h,path);
  button.textContent=selected?'已收藏户型':'收藏户型';button.setAttribute('aria-pressed',String(selected));
  button.setAttribute('aria-label',`${selected?'取消收藏':'收藏'}${h.id}的第${h.plans.indexOf(path)+1}张户型图`);
  button.onclick=()=>{const focused=document.activeElement===button;toggle(h,path);if(focused&&!button.isConnected){const replacement=[...document.querySelectorAll('[data-plan-favorite]')].find(x=>x.dataset.planFavorite===key(h,path));(replacement||document.querySelector('[data-plan-favorites-filter]'))?.focus({preventScroll:true});}};
  return button;
 }
 function updateFilter(button,data,active){
  const count=data.communities.reduce((sum,c)=>sum+c.houses.reduce((n,h)=>n+h.plans.filter(path=>has(h,path)).length,0),0);
  button.textContent=`只看收藏户型（${count}）`;button.setAttribute('aria-pressed',String(active));
  const note=document.getElementById('plan-storage-note');if(note)note.textContent=persistent?'收藏保存在当前浏览器，地图与排序页共用。':'此浏览器暂时无法保存，收藏仅本次页面有效。';
 }
 window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){read();notify();}});
 window.PlanFavorites={has,hasHouse,bind,updateFilter,subscribe:fn=>listeners.add(fn)};
})();
