(async()=>{
 'use strict';
 const PF=window.PlanFavorites,source=window.HousingSource;
 const [data]=await Promise.all([source.data,PF.ready]);
 const $=id=>document.getElementById(id);
 function node(tag,cls,text){
  const n=document.createElement(tag);
  if(cls)n.className=cls;
  if(text!==undefined)n.textContent=text;
  return n;
 }
 function distance([lon,lat],[x,y]){
  const rad=Math.PI/180;
  const d=Math.sin((lat-y)*rad/2)**2+Math.cos(lat*rad)*Math.cos(y*rad)*Math.sin((lon-x)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(d));
 }
 const groups=[...data.communities,...(data.projects||[])].map(c=>{
  const km=distance(c.wgs,data.destination.wgs);
  const items=c.houses.flatMap(h=>h.plans.map((path,i)=>({
   id:PF.key(h,path),c,h,path,km,variant:h.plans.length>1?' · 图 '+(i+1):'',
   category:h.kind||(Number(h.scores?.layout)===90?'study':Number(h.scores?.layout)===100?'three':'two')
  })));
  return {c,km,items};
 });
 const all=groups.flatMap(g=>g.items),tabs=[...document.querySelectorAll('[data-tab]')];
 const viewer=$('viewer'),cards=new Map(),panels=new Map();
 let filter='new',visible=[],sequence=[],pos=0,opener=null,lastState='';
 const seen=x=>PF.didSee(x.id),liked=x=>PF.isFavorite(x.id);
 const quote=x=>x.h.price==null?'价格待核':x.h.price+' 万';
 function snapshot(){return new Set(all.filter(x=>!seen(x)&&!liked(x)).map(x=>x.id));}
 let inbox=PF.canRead()?snapshot():null;
 const matches=(x,tab)=>tab==='all'||(tab==='seen'?seen(x):tab==='liked'?liked(x):inbox?.has(x.id));
 async function refreshList(){
  $('refresh-list').disabled=true;
  try{
   await PF.refresh();
   inbox=snapshot();select('new');
   $('refresh-note').textContent='已刷新待看列表，已看过或收藏的户型可在“全部”中找回。';
  }catch{
   $('refresh-note').textContent='未能刷新，已保留原列表。';
  }finally{$('refresh-list').disabled=false;}
 }
 $('refresh-list').onclick=refreshList;

 const distanceText=d=>d.toFixed(1)+' 公里';
 const signs={
  mark:'<path d="m4 12 5 5L20 6"/>',
  like:'<path d="M20.8 5.8c-2.1-2.3-6-2.4-8.8.9-2.8-3.3-6.7-3.2-8.8-.9-2.2 2.5-1.7 6 1 8.7L12 22l7.8-7.5c2.7-2.7 3.2-6.2 1-8.7Z"/>'
 };
 function action(btn,kind,x){
  const on=kind==='mark'?seen(x):liked(x);
  const label=kind==='mark'?(on?'已看过':'看过'):(on?'已收藏':'收藏');
  if(!btn.firstChild)btn.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24">'+signs[kind]+'</svg><span></span>';
  btn.lastChild.textContent=label;
  btn.setAttribute('aria-pressed',String(on));
  btn.setAttribute('aria-label',label+' · '+x.c.name+' '+x.h.area+'㎡'+x.variant);
  btn.disabled=!PF.canEdit();
  btn.title=PF.canEdit()?(on?'取消'+label.slice(1):label):'由主站所有者管理';
  btn.onclick=()=>kind==='mark'?PF.setSeen(x.id,!seen(x)):PF.toggleFavorite(x.id);
 }
 function makeCard(x){
  const article=node('article','tile'),open=node('button','open'),img=node('img');
  img.loading='lazy';img.decoding='async';
  img.alt=x.c.name+' '+x.h.area+'㎡ '+x.h.layout+' 户型图'+x.variant;img.src=x.path;
  open.append(img);
  if(x.h.reference)open.append(node('span','badge','参考图'));
  open.onclick=()=>show(x,open);
  const info=node('div','plan-data'),buttons=node('div','actions');
  info.append(node('strong','',quote(x)),node('span','',x.h.area+'㎡ · '+x.h.layout+x.variant));
  const mark=node('button','mark'),like=node('button','like');
  buttons.append(mark,like);article.append(open,info,buttons);
  const item={article,mark,like,open};
  cards.set(x.id,item);
  return item;
 }
 function panel(g){
  if(panels.has(g.c.id))return panels.get(g.c.id);
  const {c}=g,section=node('section','group'),head=node('div','group-head');
  const name=node('a','',c.name);
  name.href='./?community='+encodeURIComponent(c.id);
  name.title='在地图上查看'+c.name;
  const dist=node('span','distance',distanceText(g.km));
  dist.title='距西二旗站直线距离';
  head.append(name,dist);
  const meta=node('div','group-meta'),tally=node('span','tally');
  meta.append(node('span','',c.station+(c.station.endsWith('站')?'':'站')+' · '+(c.reference?'约':'')+Math.round(c.walk)+' 米'),tally);
  const grid=node('div','group-grid');
  section.append(head,meta,grid);
  const p={section,tally,grid,signature:''};panels.set(c.id,p);return p;
 }
 function subset(){
  const value=$('search').value.trim().toLowerCase().replace(/[\s·]/g,'');
  const type=$('layout').value,price=$('price').value,dir=$('sort').value==='far'?-1:1;
  return [...groups].sort((a,b)=>dir*(a.km-b.km)||a.c.name.localeCompare(b.c.name,'zh-CN'))
   .filter(({c})=>!value||[c.name,c.station,c.district].some(t=>t.toLowerCase().replace(/[\s·]/g,'').includes(value)))
   .map(g=>({g,items:g.items.filter(x=>(!type||x.category===type)&&(!price||
    (x.h.price!=null&&(price==='main'?x.h.price>=350&&x.h.price<=400:x.h.price<=Number(price)))))}));
 }
 function render(force=false){
  if(!inbox&&PF.canRead())inbox=snapshot();
  const sig=all.map(x=>Number(seen(x))+2*Number(liked(x))).join('')+PF.canEdit()+PF.canRead();
  if(sig===lastState&&!force)return;
  lastState=sig;
  const done=all.filter(seen).length;
  $('progress').max=all.length;$('progress').value=done;
  $('progress-text').textContent='已看 '+done+' / '+all.length+' 张';
  $('completed').textContent=groups.filter(g=>PF.isViewed(g.c.id)).length+' / '+groups.length+' 个小区已看完';
  const result=subset(),matched=result.flatMap(r=>r.items);
  for(const tab of tabs){
   tab.setAttribute('aria-pressed',String(tab.dataset.tab===filter));
   tab.querySelector('span').textContent=matched.filter(x=>matches(x,tab.dataset.tab)).length;
  }
  const parent=$('groups'),blocks=[];
  visible=[];
  for(const {g,items} of result){
   const list=items.filter(x=>matches(x,filter));
   if(!list.length)continue;
   const p=panel(g),complete=PF.isViewed(g.c.id);
   p.tally.textContent=complete?'已看完':'已看 '+g.items.filter(seen).length+'/'+g.items.length;
   p.section.classList.toggle('done',complete);
   const signature=list.map(x=>x.id).join(',');
   if(p.signature!==signature){
    p.section.style.setProperty('--slots',list.length);
    p.grid.replaceChildren(...list.map(x=>(cards.get(x.id)||makeCard(x)).article));
    p.signature=signature;
   }
   for(const x of list){
    const ui=cards.get(x.id);
    const status=Number(seen(x))+2*Number(liked(x))+4*Number(PF.canEdit());
    if(status!==ui.status){
     action(ui.mark,'mark',x);action(ui.like,'like',x);ui.status=status;
    }
   }
   blocks.push(p.section);visible.push(...list);
  }
  if(parent.childElementCount!==blocks.length||blocks.some((block,i)=>parent.children[i]!==block))parent.replaceChildren(...blocks);
  $('count').textContent=blocks.length+' 个小区 · '+visible.length+' 张';
  $('no-results').hidden=!!blocks.length;
  $('resume').disabled=!matched.some(x=>!seen(x)&&!liked(x));
  if(viewer.open)updateViewer();

 }
 function updateViewer(){
  const x=sequence[pos];
  $('viewer-name').textContent=x.c.name+' · '+quote(x);
  $('viewer-detail').textContent=x.h.area+'㎡ · '+x.h.layout+x.variant+' · '+distanceText(x.km)+(x.h.reference?' · 参考图':'');
  const img=$('zoom-image');
  if(img.src!==x.path)img.src=x.path;
  img.alt=x.c.name+' '+x.h.layout+'户型图';
  $('counter').textContent=(pos+1)+' / '+sequence.length;
  $('source').textContent=x.h.url?'原挂牌':'项目户型';
  $('source').href=x.h.url||x.h.project;
  $('original').href=x.path;
  $('next').disabled=pos===sequence.length-1;$('prev').disabled=!pos;
  action($('mark'),'mark',x);action($('like'),'like',x);
 }
 function show(x,button){
  sequence=[...visible];pos=sequence.indexOf(x);opener=button;
  updateViewer();viewer.showModal();document.body.classList.add('dialog-open');
 }
 function step(by){
  if(!viewer.open||!sequence[pos+by])return;
  pos+=by;updateViewer();
 }
 $('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
 $('close').onclick=()=>viewer.close();
 viewer.addEventListener('close',()=>{
  document.body.classList.remove('dialog-open');
  const current=cards.get(sequence[pos].id)?.open;
  const focus=current?.isConnected?current:opener;
  if(focus?.isConnected){focus.focus({preventScroll:true});focus.closest('article').scrollIntoView({block:'nearest'});}
 });
 viewer.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();step(e.key==='ArrowLeft'?-1:1);
  }
 });
 let start;
 $('zoom-image').addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null;},{passive:true});
 $('zoom-image').addEventListener('touchend',e=>{
  if(!start)return;
  const end=e.changedTouches[0],dx=end.clientX-start.clientX;
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(end.clientY-start.clientY)*1.5)step(dx>0?-1:1);
  start=null;
 });
 function select(tab){
  filter=tab;render(true);
  if($('groups').getBoundingClientRect().top<0)window.scrollTo({top:0});
 }
 tabs.forEach(tab=>tab.onclick=()=>select(tab.dataset.tab));
 for(const id of ['price','layout','sort','search'])$(id).addEventListener(id==='search'?'input':'change',()=>select(filter));
 $('reset').onclick=()=>{for(const id of ['price','layout','search'])$(id).value='';select('new');};
 $('resume').onclick=()=>{
  if(filter!=='all'&&!visible.some(x=>!seen(x)&&!liked(x)))select('all');
  const first=visible.find(x=>!seen(x)&&!liked(x));
  if(first)show(first,cards.get(first.id).open);
 };
 PF.subscribe(()=>render());render(true);
 const pair=$('pair'),pairButton=$('pair-button'),body=$('pair-body');
 let invitation=null;
 // Old #share bookmarks and login returns always lead to the list.
 // Handle invitation links even if the same page is already open.
 function handlePairLink(){
  const key=/^#join=([a-f0-9]{64})$/.exec(location.hash)?.[1];
  if(!key&&location.hash!=='#share')return;
  history.replaceState(history.state,'',location.pathname+location.search);
  if(key&&source.editableOrigin&&!PF.canEdit()){
   invitation=key;
   openPair();
  }
 }
 const ownerOrigin=source.editableOrigin;
 async function sharing(action,key){
  const response=await fetch('/api/sharing',{method:action?'POST':'GET',credentials:'same-origin',cache:'no-store',
   ...(action?{headers:{'Content-Type':'application/json'},body:JSON.stringify({action,key})}:{})});
  const info=await response.json();
  if(!response.ok)throw Error(info.error||'操作未完成');
  return info;
 }
 function pairAction(label,fn){
  const b=node('button','pair-action',label);
  b.type='button';
  b.onclick=async()=>{
   b.disabled=true;
   try{await fn();}
   catch(e){$('pair-error').textContent=e.message;b.disabled=false;}
  };
  body.append(b);
 }
 function pairText(text){body.append(node('p','',text));}
 function describePair(info){
  body.replaceChildren();$('pair-error').textContent='';
  if(info.state==='active'){
   pairText('已连接一台共看设备。双方共用收藏、看过记录和地图标记。授权至 '+new Date(info.expires).toLocaleDateString('zh-CN')+'。');
   pairAction('解除共看',()=>{
    body.replaceChildren();
    pairText('对方将不能再修改记录，原有收藏和进度会保留。');
    pairAction('确认解除',async()=>describePair(await sharing('revoke')));
    pairAction('返回',()=>describePair(info));
   });
   return;
  }
  if(info.key){
   const field=node('input','invite-link');
   field.readOnly=true;
   field.setAttribute('aria-label','一次性共看链接');
   field.value=location.origin+'/gallery.html#join='+info.key;
   field.onclick=()=>field.select();
   pairText('只发给一起看房的人。链接 24 小时内有效，首次确认后绑定对方当前浏览器。');
   body.append(field);
   pairAction('复制邀请链接',async()=>{
    field.select();
    try{await navigator.clipboard.writeText(field.value);$('pair-error').textContent='已复制，请私下发给对方。';}
    catch{$('pair-error').textContent='请复制上方已选中的链接。';}
   });
  }else{
   pairText('对方用常用浏览器打开链接并确认即可加入，无需账号。两人共用收藏和看房进度，你可以随时解除共看。');
   if(info.state==='pending')pairText('已生成邀请。重新生成会让上一条链接失效。');
   pairAction(info.state==='pending'?'重新生成邀请':'生成邀请链接',async()=>describePair(await sharing('invite')));
  }
  if(info.state==='pending')pairAction('取消邀请',async()=>describePair(await sharing('revoke')));
 }
 async function openPair(){
  if(!pair.open)pair.showModal();
  body.replaceChildren();$('pair-error').textContent='';
  if(invitation&&!PF.isOwner()){
   pairText('是否加入两人共看？你们将共用一份收藏和看房进度。双方都可以修改，同时操作时优先保留收藏。');
   pairText('授权仅限当前浏览器，有效期 180 天。清除浏览器数据后需要重新邀请。');
   pairAction('确认加入',async()=>{
    await sharing('accept',invitation);
    invitation=null;
    await PF.refreshAccess();
    if(!PF.canEdit())throw Error('当前浏览器未保存授权，请允许站点 Cookie 后重新邀请。');
    pair.close();pairButton.hidden=false;pairButton.textContent='共看中';await refreshList();
   });
  }else if(PF.isOwner()){
   try{describePair(await sharing());}catch(e){$('pair-error').textContent=e.message;}
  }else if(PF.canEdit()){
   pairText('你已加入共看。收藏和看房进度由两人共享，切换设备请让站点所有者重新邀请。');
  }else{
   pairText('站点所有者登录后可生成邀请。共看人请直接打开对方发来的邀请链接。');
   const a=node('a','','所有者登录');a.href='/signin-with-chatgpt?return_to=%2Fgallery';a.target='_top';body.append(a);
  }
 }
 $('close-pair').onclick=()=>pair.close();
 pair.addEventListener('close',()=>body.replaceChildren());
 pairButton.hidden=!ownerOrigin;
 pairButton.onclick=openPair;
 if(PF.canEdit()&&!PF.isOwner())pairButton.textContent='共看中';
 window.addEventListener('hashchange',handlePairLink);
 handlePairLink();

})().catch(error=>window.HousingSource.showError(error));
