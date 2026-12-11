'use strict';
const DATA=JSON.parse(document.getElementById('housing-data').textContent);
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const PF=window.PlanFavorites;
const state={page:0,selected:'',favoritesOnly:false,planFavoritesOnly:false};const PAGE_SIZE=12;let map,markerLayer,currentGroups=[];
let favorites=new Set();try{favorites=new Set(JSON.parse(localStorage.getItem('housing-confirmed-favorites-v2')||'[]'));}catch{}
const expanded=new Set();const dialog=$('photo-dialog');let gallery={house:null,index:0};
const fmt=n=>Number(n).toLocaleString('zh-CN',{maximumFractionDigits:2});
const layoutKind=h=>Number(h.scores?.layout)===90?'study':Number(h.scores?.layout)===100?'three':'two';
function filtered(ignoreSelection=false){
 const district=$('district').value,layout=$('bedrooms').value,walk=+$('walk').value||Infinity,[min,max]=$('budget').value.split('-').map(Number);
 let groups=DATA.communities.filter(c=>(!district||c.district===district)&&c.walk<=walk).map(c=>({...c,houses:c.houses.filter(h=>h.price>=min&&h.price<=max&&(!layout||layoutKind(h)===layout)&&(!state.planFavoritesOnly||PF.hasHouse(h)))})).filter(c=>c.houses.length&&(ignoreSelection||!state.selected||c.id===state.selected)&&(!state.favoritesOnly||favorites.has(c.id)));
 groups.forEach(c=>c.houses.sort((a,b)=>b.score-a.score||a.rank-b.rank));
 groups.sort((a,b)=>Math.max(...b.houses.map(h=>h.score))-Math.max(...a.houses.map(h=>h.score))||a.rank-b.rank);
 return groups;
}
function storeFavorites(){try{localStorage.setItem('housing-confirmed-favorites-v2',JSON.stringify([...favorites]));}catch{}}
function listing(h,c){
 const row=el('article',undefined,'listing');const im=el('button',undefined,'floorplan-button');im.type='button';im.setAttribute('aria-label',`查看${c.name} ${h.price}万元房源的户型图`);
 const img=el('img');const preview=state.planFavoritesOnly?h.plans.find(path=>PF.has(h,path))||h.plans[0]:h.plans[0];img.src=preview;img.alt=`${c.name} ${h.layout} 户型图`;img.loading='lazy';img.width=175;img.height=170;im.append(img,el('span',`${h.plans.length}张 · 点击放大`,'image-count'));im.onclick=()=>openGallery(h,c,h.plans.indexOf(preview));const previewBox=el('div',undefined,'plan-preview');previewBox.append(im,PF.bind(el('button'),h,preview));
 const info=el('div',undefined,'listing-info');const price=el('div',`${fmt(h.price)}万`,'price');if(h.price<350)price.append(el('small','低于350万备选'));info.append(price,el('p',`${h.layout} · ${fmt(h.area)}㎡`,'layout'),el('div',`单价 ${fmt(h.unit)} 元/㎡`,'unit'));
 const foot=el('div',undefined,'listing-foot'),link=el('a','原挂牌');link.href=h.url;link.target='_blank';link.rel='noopener noreferrer';foot.append(link,el('span',`${h.source} · ${h.checked.slice(0,10)}`));info.append(foot);
 const review=el('details',undefined,'review');review.append(el('summary','核图说明与房源编号'),el('p',h.review),el('p',`房源编号：${h.id}`));info.append(review);row.append(previewBox,info);return row;
}
function community(c){
 const card=el('article',undefined,'community');card.id='community-'+c.id.replace(/[^a-zA-Z0-9]/g,'');
 const head=el('div',undefined,'community-head'),heading=el('div');heading.append(el('h4',c.name),el('div',`${c.district} · ${c.station}站`,'community-sub'));
 const fav=el('button',favorites.has(c.id)?'已收藏小区':'收藏小区','favorite');fav.type='button';fav.setAttribute('aria-pressed',String(favorites.has(c.id)));fav.setAttribute('aria-label',`收藏${c.name}`);fav.onclick=()=>{favorites.has(c.id)?favorites.delete(c.id):favorites.add(c.id);storeFavorites();render();};head.append(heading,fav);
 const meta=el('div',undefined,'community-meta');meta.append(el('span',`入口步行 ${fmt(c.walk)}米`,'tag'),el('span',`已核符合 ${c.confirmedCount}套`,'tag neutral'));if(c.metroMinutes)meta.append(el('span',`地铁到西二旗约${c.metroMinutes}分`,'tag neutral'));

 card.append(head,meta);const show=expanded.has(c.id)?c.houses:c.houses.slice(0,2);show.forEach(h=>card.append(listing(h,c)));
 if(c.houses.length>2){const more=el('button',expanded.has(c.id)?'收起房源':`查看本小区全部${c.houses.length}套`,'show-more');more.onclick=()=>{expanded.has(c.id)?expanded.delete(c.id):expanded.add(c.id);render();};card.append(more);}return card;
}
function render(fitMap=false){
 currentGroups=filtered();state.page=Math.max(0,Math.min(state.page,Math.ceil(currentGroups.length/PAGE_SIZE)-1));const houses=currentGroups.reduce((s,c)=>s+c.houses.length,0);$('result-count').textContent=`${currentGroups.length}个小区 · ${houses}套房源`;$('clear-selection').hidden=!state.selected;const all=filtered(true);$('community-total').textContent=all.length;$('house-total').textContent=all.reduce((n,c)=>n+c.houses.length,0);$('plan-total').textContent=all.reduce((n,c)=>n+c.houses.reduce((v,h)=>v+h.plans.length,0),0);
 $('results').hidden=!state.selected;$('community-list').replaceChildren(...currentGroups.slice(state.page*PAGE_SIZE,(state.page+1)*PAGE_SIZE).map(community));$('empty').hidden=!!currentGroups.length;$('previous').disabled=state.page===0;$('next').disabled=(state.page+1)*PAGE_SIZE>=currentGroups.length;$('page-info').textContent=currentGroups.length?`第${state.page+1} / ${Math.ceil(currentGroups.length/PAGE_SIZE)}页`:'';
 const selected=state.selected&&coverage?.items.find(c=>c.id===state.selected);
 if(selected&&!DATA.communities.some(c=>c.id===selected.id)){const detail=coveragePopup(selected);detail.className='community';$('community-list').replaceChildren(detail);$('result-count').textContent=selected.name+' · 排查资料';$('empty').hidden=true;}
 $('favorites').setAttribute('aria-pressed',String(state.favoritesOnly));PF.updateFilter($('plan-favorites'),DATA,state.planFavoritesOnly);if(map&&!$('map-panel').hidden)updateMap(fitMap);
}
function reset(){['walk','district','bedrooms'].forEach(id=>$(id).value='');$('budget').value='0-400';state.page=0;state.selected='';state.favoritesOnly=false;state.planFavoritesOnly=false;render(true);}
function openGallery(h,c,index=0){gallery={house:h,index};$('photo-title').textContent=`${c.name} · ${fmt(h.price)}万元`;showGallery();if(!dialog.open)dialog.showModal();document.body.classList.add('dialog-open');$('close-photo').focus();}
function showGallery(){const h=gallery.house,i=gallery.index;$('large-photo').src=h.plans[i];$('large-photo').alt=`${h.layout}户型图，第${i+1}张`;$('photo-counter').textContent=`${i+1} / ${h.plans.length} · ${h.id}`;$('original-plan').href=h.plans[i];$('previous-photo').disabled=i===0;$('next-photo').disabled=i===h.plans.length-1;PF.bind($('favorite-photo'),h,h.plans[i]);}
$('close-photo').onclick=()=>dialog.close();dialog.addEventListener('close',()=>document.body.classList.remove('dialog-open'));
$('previous-photo').onclick=()=>{if(gallery.index>0){gallery.index--;showGallery();}};$('next-photo').onclick=()=>{if(gallery.index<gallery.house.plans.length-1){gallery.index++;showGallery();}};
document.addEventListener('keydown',e=>{if(!dialog.open)return;if(e.key==='ArrowLeft')$('previous-photo').click();if(e.key==='ArrowRight')$('next-photo').click();});
function showCommunity(c){state.selected=c.id;state.page=0;render();$('results').scrollIntoView({behavior:'smooth',block:'start'});}
function showMapCommunity(c){const h=filtered(true).find(h=>h.id===c.id);if(h)reset();showCommunity(h||c);}
let coverage=null,metro=null,metroLayer,communityRenderer,coveragePage=0;
const colors={confirmed:'#087568',clue:'#8b5cb1',unsearched:'#788993',searched_no_valid_source:'#788993',walking_pending:'#c17b23',walking_excluded:'#bd5146'};
function coveragePopup(c){
 const p=el('div',undefined,'map-popup');p.append(el('h4',c.name),el('p',`${c.district} · ${c.station}站`),el('p',c.walk?`保存路线 ${fmt(c.walk)}米 · ${c.origin}`:`${c.origin} · 路线待核`),el('p',c.statusLabel));
 const h=filtered(true).find(h=>h.id===c.id);
 if(h){p.append(el('p',`${h.houses.length}套符合筛选 · 最低${fmt(Math.min(...h.houses.map(x=>x.price)))}万元`));const go=el('button','查看价格与户型图');go.onclick=()=>showCommunity(h);p.append(go);}else p.append(el('p','不在当前筛选结果中。'));
 return p;
}
function mapCommunities(){
 const groups=filtered(true),ids=new Set(filtered(true).map(c=>c.id));
 if(!coverage)return groups.map(c=>({...c,status:'confirmed',statusLabel:'已确认合格房源',origin:'高德入口坐标',walkingStatus:'passed'}));
 return coverage.items.filter(c=>c.wgs&&ids.has(c.id));
}
function initMap(){
 if(map)return;if(!window.L){$('map-note').textContent='地图暂时无法加载，请使用下方小区清单。';return;}
 map=L.map('map',{scrollWheelZoom:false,preferCanvas:true}).setView(DATA.destination.wgs.slice().reverse(),11);communityRenderer=L.canvas({padding:.3});

 metroLayer=L.layerGroup().addTo(map);markerLayer=L.layerGroup().addTo(map);
 L.circleMarker(DATA.destination.wgs.slice().reverse(),{radius:10,color:'#b34f32',weight:3,fillColor:'#fff',fillOpacity:1}).addTo(map).bindTooltip('西二旗 · 通勤目的地',{permanent:true,direction:'top'});updateMap(false);
 // Start in the northern area around the confirmed homes; full-network fit remains available.
 const north=DATA.communities.filter(c=>c.gcj[1]>=40).map(c=>c.wgs.slice().reverse());map.fitBounds(north,{padding:[25,25],maxZoom:12});
}
function drawMetro(){
 if(!map||!metro)return;metroLayer.clearLayers();
 for(const line of metro.lines){for(const segment of line.segments||[]){L.polyline(segment.coordinates.map(p=>[p[1],p[0]]),{color:line.color,weight:3,opacity:.73}).addTo(metroLayer).bindTooltip(line.name);}}
 for(const st of metro.stations){L.circleMarker([st.location[1],st.location[0]],{radius:3.5,color:'#42545a',weight:1,fillColor:'#fff',fillOpacity:.95}).addTo(metroLayer).bindTooltip(`${st.name} · ${st.lines.join(' / ')}`);}
 $('line-key').replaceChildren(...metro.lines.map(l=>{const n=el('span',l.name);n.style.borderLeft=`5px solid ${l.color}`;return n;}));$('metro-date').textContent=`网络资料核对：${metro.checkedOn} · ${metro.lines.length}组线路 · ${metro.stations.length}个站点。全网仅作方位参照；通勤以各小区对应站点的记录为准。`;
}
function updateMap(fit){
 if(!map)return;markerLayer.clearLayers();const items=mapCommunities();const bounds=[];
 // Draw non-confirmed first so the confirmed homes stay visible and clickable.
 const ordered=items.slice().sort((a,b)=>Number(a.status==='confirmed')-Number(b.status==='confirmed'));
 for(const c of ordered){const ll=c.wgs.slice().reverse();bounds.push(ll);const confirmed=c.status==='confirmed';L.circleMarker(ll,{renderer:communityRenderer,radius:confirmed?7:3.7,color:colors[c.status]||'#788993',weight:confirmed?2:1,fillColor:colors[c.status]||'#788993',fillOpacity:confirmed?.95:.55}).addTo(markerLayer).bindTooltip(c.name).on('click',()=>showMapCommunity(c));}
 $('map-count').textContent=`地图 · ${fmt(items.length)}个符合筛选的小区`;
 if(fit&&bounds.length){bounds.push(DATA.destination.wgs.slice().reverse());map.fitBounds(bounds,{padding:[30,30],maxZoom:15});}
}
async function loadMapData(){
 const results=await Promise.allSettled([fetch('community-coverage.json').then(r=>{if(!r.ok)throw Error('coverage');return r.json();}),fetch('metro-network.json').then(r=>{if(!r.ok)throw Error('metro');return r.json();})]);
 if(results[0].status==='fulfilled'){coverage=results[0].value;updateMap(false);}else{$('map-count').textContent='小区地图资料读取失败，请刷新页面。';}
 if(results[1].status==='fulfilled'){metro=results[1].value;drawMetro();}else{$('metro-date').textContent='地铁资料读取失败，请刷新页面。';}
}
$('map-toggle').onclick=()=>{const open=$('map-panel').hidden;$('map-panel').hidden=!open;$('map-toggle').setAttribute('aria-expanded',String(open));$('map-toggle').textContent=open?'收起地图':'查看地图';if(open){initMap();map?.invalidateSize();updateMap(true);}};
$('fit-map').onclick=()=>updateMap(true);
$('metro-visible').onchange=()=>{if(!map)return;$('metro-visible').checked?metroLayer.addTo(map):metroLayer.remove();};
for(const id of ['walk','bedrooms','budget','district'])$(id).addEventListener('change',()=>{state.page=0;state.selected='';render(true);});
PF.subscribe(()=>{render();if(dialog.open)showGallery();});$('plan-favorites').onclick=()=>{state.planFavoritesOnly=!state.planFavoritesOnly;state.page=0;state.selected='';render();};
$('reset').onclick=reset;$('empty-reset').onclick=reset;$('favorites').onclick=()=>{state.favoritesOnly=!state.favoritesOnly;state.page=0;state.selected='';render();};$('previous').onclick=()=>{state.page--;render();$('results').scrollIntoView({behavior:'smooth'});};$('next').onclick=()=>{state.page++;render();$('results').scrollIntoView({behavior:'smooth'});};
[...new Set(DATA.communities.map(c=>c.district))].sort((a,b)=>a.localeCompare(b,'zh-CN')).forEach(d=>{const o=el('option',d.endsWith('区')?d:d+'区');o.value=d;$('district').append(o);});
$('clear-selection').onclick=()=>{state.selected='';state.page=0;render();};
$('community-total').textContent=DATA.communities.length;$('house-total').textContent=DATA.communities.reduce((n,c)=>n+c.houses.length,0);$('plan-total').textContent=DATA.imageCount;$('updated').textContent='清单更新：'+DATA.updated.slice(0,16).replace('T',' ');$('source-summary').textContent='资料来源：'+DATA.sources.join('、')+'。价格与户型均保留原挂牌链接。';render();

initMap();loadMapData();
