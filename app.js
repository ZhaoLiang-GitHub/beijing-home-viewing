(async()=>{
'use strict';
const {projects,quote,referenceLinks}=window.HousingSource;
const verified=await window.HousingSource.data;
const DATA={...verified,communities:[...verified.communities,...projects]};await window.PlanFavorites.ready;
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const PF=window.PlanFavorites;
const state={page:0,selected:'',favoritesOnly:false,planFavoritesOnly:false};const PAGE_SIZE=12;let map,markerLayer,currentGroups=[];

const dialog=$('photo-dialog');let gallery={house:null,index:0};
const fmt=n=>Number(n).toLocaleString('zh-CN',{maximumFractionDigits:2});
const layoutKind=h=>h.reference?h.kind:Number(h.scores?.layout)===90?'study':Number(h.scores?.layout)===100?'three':'two';
function filtered(ignoreSelection=false){
 const district=$('district').value,layout=$('bedrooms').value,walk=+$('walk').value||Infinity,[min,max]=$('budget').value.split('-').map(Number);
 let groups=DATA.communities.filter(c=>(!district||c.district===district)&&c.walk<=walk).map(c=>({...c,houses:c.houses.filter(h=>(h.price==null?(min===0&&max===400):h.price>=min&&h.price<=max)&&(!layout||layoutKind(h)===layout)&&(!state.planFavoritesOnly||PF.hasHouse(h)))})).filter(c=>c.houses.length&&(ignoreSelection||!state.selected||c.id===state.selected)&&(!state.favoritesOnly||PF.hasCommunity(c.id)));
 groups.filter(c=>!c.reference).forEach(c=>c.houses.sort((a,b)=>b.score-a.score||a.rank-b.rank));
 groups.sort((a,b)=>a.reference||b.reference?(a.reference&&b.reference?a.walk-b.walk:Number(!!a.reference)-Number(!!b.reference)):Math.max(...b.houses.map(h=>h.score))-Math.max(...a.houses.map(h=>h.score))||a.rank-b.rank);
 return groups;
}

function listing(h,c){
 const row=el('article',undefined,'listing');const im=el('button',undefined,'floorplan-button');im.type='button';im.setAttribute('aria-label',`查看${c.name} ${h.area}㎡${quote(h)}的户型图`);
 const img=el('img');const preview=state.planFavoritesOnly?h.plans.find(path=>PF.has(h,path))||h.plans[0]:h.plans[0];img.src=preview;img.alt=`${c.name} ${h.layout} 户型图`;img.loading='lazy';img.width=175;img.height=170;im.append(img,el('span',`${h.plans.length}张 · 点击放大`,'image-count'));im.onclick=()=>openGallery(h,c,h.plans.indexOf(preview));const previewBox=el('div',undefined,'plan-preview');previewBox.append(im,PF.bind(el('button'),h,preview));
 const info=el('div',undefined,'listing-info');if(h.reference){
   info.append(el('div',quote(h),'price'),el('p',`${h.layout} · ${fmt(h.area)}㎡`,'layout'),
    el('div',h.caption+' · 2026-12-15','unit'),referenceLinks(h));
   row.append(previewBox,info);return row;
 }
 const price=el('div',quote(h),'price');if(h.price<350)price.append(el('small','低于350万备选'));info.append(price,el('p',`${h.layout} · ${fmt(h.area)}㎡`,'layout'),el('div',`单价 ${fmt(h.unit)} 元/㎡`,'unit'));
 const foot=el('div',undefined,'listing-foot'),link=el('a','原挂牌');link.href=h.url;link.target='_blank';link.rel='noopener noreferrer';foot.append(link,el('span',`${h.source} · ${h.checked.slice(0,10)}`));info.append(foot);
 const review=el('details',undefined,'review');review.append(el('summary','核图说明与房源编号'),el('p',h.review),el('p',`房源编号：${h.id}`));info.append(review);row.append(previewBox,info);return row;
}
const stationName=name=>name.endsWith('站')?name:name+'站';
function community(c){
 const card=el('article',undefined,'community');card.id='community-'+c.id.replace(/[^a-zA-Z0-9]/g,'');
 const head=el('div',undefined,'community-head'),heading=el('div');heading.append(el('h4',c.name),el('div',`${c.district} · ${stationName(c.station)}`,'community-sub'));
 head.append(heading,PF.viewedControl(c));
 const meta=el('div',undefined,'community-meta');meta.append(el('span',`${c.reference?c.walkLabel:'入口步行'} ${fmt(c.walk)}米`,'tag'),el('span',c.reference?'房源待核':`已核符合 ${c.confirmedCount}套`,c.reference?'tag ref-tag':'tag neutral'));if(c.metroMinutes)meta.append(el('span',`地铁到西二旗约${c.metroMinutes}分`,'tag neutral'));

 card.append(head,meta);if(c.reference)card.append(el('p',c.info,'project-note'));
 const grid=el('div',undefined,'listing-grid');
 for(const h of c.houses)grid.append(listing(h,c));
 card.append(grid);
 if(c.houses.length>2){
  const actions=el('div',undefined,'listing-actions');
  actions.append(PF.viewedControl(c));
  card.append(actions);
 }
 return card;
}
function render(fitMap=false){
 currentGroups=filtered();state.page=Math.max(0,Math.min(state.page,Math.ceil(currentGroups.length/PAGE_SIZE)-1));const houses=currentGroups.reduce((s,c)=>s+c.houses.length,0);$('result-count').textContent=currentGroups[0]?.reference&&state.selected?`${currentGroups[0].name} · ${houses}张参考图`:`${currentGroups.length}个小区 · ${houses}套房源`;$('clear-selection').hidden=!state.selected;const all=filtered(true);$('community-total').textContent=all.length;$('house-total').textContent=all.filter(c=>!c.reference).reduce((n,c)=>n+c.houses.length,0);$('plan-total').textContent=all.reduce((n,c)=>n+c.houses.reduce((v,h)=>v+h.plans.length,0),0);
 $('results').hidden=!state.selected;$('community-list').replaceChildren(...(state.selected?currentGroups.map(community):[]));$('empty').hidden=!!currentGroups.length;$('previous').disabled=state.page===0;$('next').disabled=(state.page+1)*PAGE_SIZE>=currentGroups.length;$('page-info').textContent=currentGroups.length?`第${state.page+1} / ${Math.ceil(currentGroups.length/PAGE_SIZE)}页`:'';
 const selected=state.selected&&coverage?.items.find(c=>c.id===state.selected);
 if(selected&&!DATA.communities.some(c=>c.id===selected.id)){const detail=coveragePopup(selected);detail.className='community';$('community-list').replaceChildren(detail);$('result-count').textContent=selected.name+' · 排查资料';$('empty').hidden=true;}
 $('favorites').setAttribute('aria-pressed',String(state.favoritesOnly));PF.updateFilter($('plan-favorites'),DATA,state.planFavoritesOnly);if(map&&!$('map-panel').hidden)updateMap(fitMap);
}
function reset(){['walk','district','bedrooms'].forEach(id=>$(id).value='');$('budget').value='0-400';state.page=0;state.selected='';state.favoritesOnly=false;state.planFavoritesOnly=false;render(true);}
function openGallery(h,c,index=0){gallery={house:h,index};$('photo-title').textContent=`${c.name} · ${h.area}㎡ · ${quote(h)}`;showGallery();if(!dialog.open)dialog.showModal();document.body.classList.add('dialog-open');$('close-photo').focus();}
function showGallery(){const h=gallery.house,i=gallery.index;$('large-photo').src=h.plans[i];$('large-photo').alt=`${h.layout}户型图，第${i+1}张`;$('photo-counter').textContent=`${i+1} / ${h.plans.length} · ${h.reference?h.caption:h.id}`;$('original-plan').href=h.plans[i];$('previous-photo').disabled=i===0;$('next-photo').disabled=i===h.plans.length-1;PF.bind($('favorite-photo'),h,h.plans[i]);}
$('close-photo').onclick=()=>dialog.close();dialog.addEventListener('close',()=>document.body.classList.remove('dialog-open'));
$('previous-photo').onclick=()=>{if(gallery.index>0){gallery.index--;showGallery();}};$('next-photo').onclick=()=>{if(gallery.index<gallery.house.plans.length-1){gallery.index++;showGallery();}};
document.addEventListener('keydown',e=>{if(!dialog.open)return;if(e.key==='ArrowLeft')$('previous-photo').click();if(e.key==='ArrowRight')$('next-photo').click();});
function showCommunity(c){state.selected=c.id;state.page=0;render();$('results').scrollIntoView({behavior:'smooth',block:'start'});}
function showMapCommunity(c){
 const group=filtered(true).find(item=>item.id===c.id);
 if(!group)return;
 // Keep the marker in view while loading its listings below the map.
 state.selected=group.id;state.page=0;render();
 const card=el('div',undefined,'map-popup community-info');
 const station=el('p','最近地铁站');
 station.append(el('strong',stationName(group.station)));
 const go=el('button',group.reference?'查看参考户型':'查看房源');
 go.type='button';
 go.onclick=()=>$('results').scrollIntoView({behavior:'smooth',block:'start'});
 card.append(el('h4',group.name),station,go);
 L.popup({offset:[0,-8],maxWidth:240,className:'community-popup',autoPanPadding:[16,16]})
  .setLatLng(c.wgs.slice().reverse()).setContent(card).openOn(map);
}
let coverage=null,metro=null,metroLayer,communityRenderer,coveragePage=0;
function coveragePopup(c){
 const p=el('div',undefined,'map-popup');p.append(el('h4',c.name),el('p',`${c.district} · ${stationName(c.station)}`),el('p',c.walk?`保存路线 ${fmt(c.walk)}米 · ${c.origin}`:`${c.origin} · 路线待核`),el('p',c.statusLabel));
 const h=filtered(true).find(h=>h.id===c.id);
 if(h){p.append(el('p',`${h.houses.length}套符合筛选 · 最低${fmt(Math.min(...h.houses.map(x=>x.price)))}万元`));const go=el('button','查看价格与户型图');go.onclick=()=>showCommunity(h);p.append(go);}else p.append(el('p','不在当前筛选结果中。'));
 return p;
}
function mapCommunities(){
 const groups=filtered(true),ids=new Set(groups.map(c=>c.id));
 const references=groups.filter(c=>c.reference);
 const overrides=new Set(references.map(c=>c.id));
 if(!coverage)return groups.map(c=>({...c,status:'confirmed',statusLabel:'已确认合格房源',origin:'高德入口坐标',walkingStatus:'passed'}));
 return [...coverage.items.filter(c=>c.wgs&&ids.has(c.id)&&!overrides.has(c.id)),...references];
}
const stationDots=[];
let visibleCommunities=[];
function openStation(dot){
 const st=dot.station;
 const card=el('div',undefined,'station-info');
 card.append(el('strong',stationName(st.name)));
 const routes=el('div',undefined,'station-lines');
 for(const name of st.lines){
  const line=el('span',name);
  line.style.setProperty('--route-color',metro.lines.find(l=>l.name===name)?.color||'#527570');
  routes.append(line);
 }
 card.append(routes);
 dot.closeTooltip();
 L.popup({offset:[0,-6],maxWidth:235,className:'station-popup',autoPanPadding:[16,16]})
  .setLatLng(dot.getLatLng()).setContent(card).openOn(map);
}
function selectMapPoint(event){
 // Compare distances in screen pixels so a tap near adjacent dots picks the closest one.
 const point=event.layerPoint;
 const limit=event.originalEvent?.pointerType==='touch'||event.originalEvent?.sourceCapabilities?.firesTouchEvents?16:10;
 let station=null,community=null,stationDistance=limit,homeDistance=8;
 if(map.hasLayer(metroLayer)){
  for(const dot of stationDots){
   const d=point.distanceTo(map.latLngToLayerPoint(dot.getLatLng()));
   if(d<=stationDistance){stationDistance=d;station=dot;}
  }
 }
 for(const c of visibleCommunities){
  const d=point.distanceTo(map.latLngToLayerPoint([c.wgs[1],c.wgs[0]]));
  if(d<=homeDistance){homeDistance=d;community=c;}
 }
 if(station&&(!community||stationDistance<=homeDistance)){
  openStation(station);
 }else if(community){
  showMapCommunity(community);
 }
}
function initMap(){
 if(map)return;if(!window.L){$('map-note').textContent='地图暂时无法加载，请使用下方小区清单。';return;}
 map=L.map('map',{scrollWheelZoom:false,preferCanvas:true}).setView(DATA.destination.wgs.slice().reverse(),11);communityRenderer=L.canvas({padding:.3});

 map.on('click',selectMapPoint);
 metroLayer=L.layerGroup().addTo(map);markerLayer=L.layerGroup().addTo(map);
 L.circleMarker(DATA.destination.wgs.slice().reverse(),{radius:10,color:'#b34f32',weight:3,fillColor:'#fff',fillOpacity:1}).addTo(map).bindTooltip('西二旗 · 通勤目的地',{permanent:true,direction:'top'});updateMap(false);
 // Start in the northern area around the confirmed homes; full-network fit remains available.
 const north=DATA.communities.filter(c=>c.gcj[1]>=40).map(c=>c.wgs.slice().reverse());map.fitBounds(north,{padding:[25,25],maxZoom:12});
}
function drawMetro(){
 if(!map||!metro)return;metroLayer.clearLayers();stationDots.length=0;
 for(const line of metro.lines){for(const segment of line.segments||[]){L.polyline(segment.coordinates.map(p=>[p[1],p[0]]),{color:line.color,weight:3,opacity:.73}).addTo(metroLayer).bindTooltip(line.name);}}
 for(const st of metro.stations){
  const dot=L.circleMarker([st.location[1],st.location[0]],{renderer:communityRenderer,radius:3.5,color:'#42545a',weight:1,fillColor:'#fff',fillOpacity:.95})
   .addTo(metroLayer).bindTooltip(`${st.name} · ${st.lines.join(' / ')}`);
  dot.station=st;
  stationDots.push(dot);
 }
 $('line-key').replaceChildren(...metro.lines.map(l=>{const n=el('span',l.name);n.style.borderLeft=`5px solid ${l.color}`;return n;}));$('metro-date').textContent=`网络资料核对：${metro.checkedOn} · ${metro.lines.length}组线路 · ${metro.stations.length}个站点。全网仅作方位参照；通勤以各小区对应站点的记录为准。`;
}
function updateMap(fit){
 if(!map)return;
 if(!state.selected)map.closePopup();
 markerLayer.clearLayers();const items=mapCommunities();visibleCommunities=items;const bounds=[];
 for(const c of items){
  const ll=c.wgs.slice().reverse();
  bounds.push(ll);
  const seen=PF.isViewed(c.id);
  L.circleMarker(ll,{renderer:communityRenderer,radius:7,color:seen?'#5caa83':'#087568',weight:2,fillColor:seen?'#b6eac8':'#087568',fillOpacity:0.95})
   .addTo(markerLayer).bindTooltip(seen?c.name+' · 已看完':c.name);
 }
 for(const dot of stationDots)dot.bringToFront();
 $('map-count').textContent=`地图 · ${fmt(items.length)}个符合筛选的小区`;
 if(fit&&bounds.length){bounds.push(DATA.destination.wgs.slice().reverse());map.fitBounds(bounds,{padding:[30,30],maxZoom:15});}
}
async function loadMapData(){
 const results=await Promise.allSettled([window.HousingSource.read('community-coverage.json'),window.HousingSource.read('metro-network.json')]);
 if(results[0].status==='fulfilled'){coverage=results[0].value;updateMap(false);}else{$('map-count').textContent='小区地图资料读取失败，请刷新页面。';}
 if(results[1].status==='fulfilled'){metro=results[1].value;drawMetro();}else{$('metro-date').textContent='地铁资料读取失败，请刷新页面。';}
}
$('map-toggle').onclick=()=>{const open=$('map-panel').hidden;$('map-panel').hidden=!open;$('map-toggle').setAttribute('aria-expanded',String(open));$('map-toggle').textContent=open?'收起地图':'查看地图';if(open){initMap();map?.invalidateSize();updateMap(true);}};
$('fit-map').onclick=()=>updateMap(true);
$('metro-visible').onchange=()=>{if(!map)return;map.closePopup();$('metro-visible').checked?metroLayer.addTo(map):metroLayer.remove();};
for(const id of ['walk','bedrooms','budget','district'])$(id).addEventListener('change',()=>{state.page=0;state.selected='';render(true);});
PF.subscribe(()=>{render();if(dialog.open)showGallery();});$('plan-favorites').onclick=()=>{state.planFavoritesOnly=!state.planFavoritesOnly;state.page=0;state.selected='';render();};
$('reset').onclick=reset;$('empty-reset').onclick=reset;$('favorites').onclick=()=>{state.favoritesOnly=!state.favoritesOnly;state.page=0;state.selected='';render();};$('previous').onclick=()=>{state.page--;render();$('results').scrollIntoView({behavior:'smooth'});};$('next').onclick=()=>{state.page++;render();$('results').scrollIntoView({behavior:'smooth'});};
[...new Set(DATA.communities.map(c=>c.district))].sort((a,b)=>a.localeCompare(b,'zh-CN')).forEach(d=>{const o=el('option',d.endsWith('区')?d:d+'区');o.value=d;$('district').append(o);});
$('clear-selection').onclick=()=>{state.selected='';state.page=0;render();};
$('community-total').textContent=DATA.communities.length;$('house-total').textContent=DATA.communities.reduce((n,c)=>n+c.houses.length,0);$('plan-total').textContent=DATA.imageCount;$('updated').textContent='清单更新：'+DATA.updated.slice(0,16).replace('T',' ');$('source-summary').textContent='资料来源：'+DATA.sources.join('、')+'。价格与户型均保留原挂牌链接。';render();

function focusProject(){
 const c=projects.find(project=>location.hash==='#'+project.slug);
 if(!map||!c)return;
 if(!filtered(true).some(item=>item.id===c.id))reset();
 state.selected=c.id;state.page=0;render();
 map.setView([40.161,116.267],map.getSize().x<520?11:13,{animate:false});
 $('map-panel').scrollIntoView({block:'start'});
}
initMap();loadMapData();
window.addEventListener('hashchange',focusProject);
focusProject();
const requestedId=new URLSearchParams(location.search).get('community');
const requested=DATA.communities.find(c=>c.id===requestedId);
if(requested){
 map?.setView(requested.wgs.slice().reverse(),14,{animate:false});
 showCommunity(requested);
}

})().catch(error=>window.HousingSource.showError(error));
