'use strict';
const DATA=JSON.parse(document.getElementById('housing-data').textContent);
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const PF=window.PlanFavorites;
const state={page:0,selected:'',favoritesOnly:false,planFavoritesOnly:false};const PAGE_SIZE=12;let map,markerLayer,currentGroups=[];
let favorites=new Set();try{favorites=new Set(JSON.parse(localStorage.getItem('housing-confirmed-favorites-v2')||'[]'));}catch{}
const expanded=new Set();const dialog=$('photo-dialog');let gallery={house:null,index:0};
const fmt=n=>Number(n).toLocaleString('zh-CN',{maximumFractionDigits:2});
const beds=h=>/^(2|两居|二居)/.test(h.layout.replace(/\s/g,''))?2:3;
function filtered(ignoreSelection=false){
 const q=$('query').value.trim().toLowerCase(),station=$('station').value,bed=$('bedrooms').value,max=+$('budget').value;
 let groups=DATA.communities.map(c=>({...c,houses:c.houses.filter(h=>h.price<=max&&(!state.planFavoritesOnly||PF.hasHouse(h))&&(!bed||beds(h)===+bed)&&(!q||[c.name,c.station,c.district,h.id,h.title].some(t=>String(t).toLowerCase().includes(q))))})).filter(c=>c.houses.length&&(!station||c.station===station)&&(ignoreSelection||!state.selected||c.id===state.selected)&&(!state.favoritesOnly||favorites.has(c.id)));
 if($('sort').value==='composite')groups.forEach(c=>c.houses.sort((a,b)=>b.score-a.score||a.rank-b.rank));
 const unit=c=>Math.min(...c.houses.map(h=>h.unit)),price=c=>Math.min(...c.houses.map(h=>h.price));
 groups.sort((a,b)=>{switch($('sort').value){case'composite':return Math.max(...b.houses.map(h=>h.score))-Math.max(...a.houses.map(h=>h.score))||a.rank-b.rank;case'unit':return unit(a)-unit(b);case'price':return price(a)-price(b);case'walk':return a.walk-b.walk;default:return Number(b.gcj[1]>=40)-Number(a.gcj[1]>=40)||unit(a)-unit(b);}});
 return groups;
}
function storeFavorites(){try{localStorage.setItem('housing-confirmed-favorites-v2',JSON.stringify([...favorites]));}catch{}}
function listing(h,c){
 const row=el('article',undefined,'listing');const im=el('button',undefined,'floorplan-button');im.type='button';im.setAttribute('aria-label',`查看${c.name} ${h.price}万元房源的户型图`);
 const img=el('img');const preview=state.planFavoritesOnly?h.plans.find(path=>PF.has(h,path))||h.plans[0]:h.plans[0];img.src=preview;img.alt=`${c.name} ${h.layout} 户型图`;img.loading='lazy';img.width=175;img.height=170;im.append(img,el('span',`${h.plans.length}张 · 点击放大`,'image-count'));im.onclick=()=>openGallery(h,c,h.plans.indexOf(preview));const previewBox=el('div',undefined,'plan-preview');previewBox.append(im,PF.bind(el('button'),h,preview));
 const info=el('div',undefined,'listing-info');const price=el('div',`${fmt(h.price)}万`,'price');if(h.price<350)price.append(el('small','低于350万备选'));info.append(price,el('p',`${h.layout} · ${fmt(h.area)}㎡`,'layout'),el('div',`单价 ${fmt(h.unit)} 元/㎡`,'unit'));
 const foot=el('div',undefined,'listing-foot'),link=el('a','原挂牌');link.href=h.url;link.target='_blank';link.rel='noopener noreferrer';foot.append(link,el('span',`${h.source} · ${h.checked.slice(0,10)}`));info.append(foot);
 const rating=el('details',undefined,'score-review');rating.append(el('summary',`综合 ${fmt(h.score)}分 · 房源总排名${h.rank}`),el('p',`价格 ${fmt(h.scores.price)} · 位置 ${fmt(h.scores.location)} · 面积 ${fmt(h.scores.area)} · 户型 ${fmt(h.scores.layout)}（各项满分100）`),el('p',`入口步行＋地铁到西二旗参考约${fmt(h.commuteMinutes)}分钟。`));info.append(rating);
 const review=el('details',undefined,'review');review.append(el('summary','核图说明与房源编号'),el('p',h.review),el('p',`房源编号：${h.id}`));info.append(review);row.append(previewBox,info);return row;
}
function community(c){
 const card=el('article',undefined,'community');card.id='community-'+c.id.replace(/[^a-zA-Z0-9]/g,'');
 const head=el('div',undefined,'community-head'),heading=el('div');heading.append(el('h4',c.name),el('div',`${c.district} · ${c.station}站`,'community-sub'));
 const fav=el('button',favorites.has(c.id)?'已收藏小区':'收藏小区','favorite');fav.type='button';fav.setAttribute('aria-pressed',String(favorites.has(c.id)));fav.setAttribute('aria-label',`收藏${c.name}`);fav.onclick=()=>{favorites.has(c.id)?favorites.delete(c.id):favorites.add(c.id);storeFavorites();render();};head.append(heading,fav);
 const meta=el('div',undefined,'community-meta');meta.append(el('span',`入口步行 ${fmt(c.walk)}米`,'tag'),el('span',`已核符合 ${c.confirmedCount}套`,'tag neutral'));if(c.metroMinutes)meta.append(el('span',`地铁到西二旗约${c.metroMinutes}分`,'tag neutral'));
 meta.append(el('span',`本次筛选最高综合 ${fmt(Math.max(...c.houses.map(h=>h.score)))}分`,'tag score-tag'));
 card.append(head,meta);const show=expanded.has(c.id)?c.houses:c.houses.slice(0,2);show.forEach(h=>card.append(listing(h,c)));
 if(c.houses.length>2){const more=el('button',expanded.has(c.id)?'收起房源':`查看本小区全部${c.houses.length}套`,'show-more');more.onclick=()=>{expanded.has(c.id)?expanded.delete(c.id):expanded.add(c.id);render();};card.append(more);}return card;
}
function render(){
 currentGroups=filtered();state.page=Math.max(0,Math.min(state.page,Math.ceil(currentGroups.length/PAGE_SIZE)-1));const houses=currentGroups.reduce((s,c)=>s+c.houses.length,0);$('result-count').textContent=`${currentGroups.length}个小区 · ${houses}套房源`;
 $('community-list').replaceChildren(...currentGroups.slice(state.page*PAGE_SIZE,(state.page+1)*PAGE_SIZE).map(community));$('empty').hidden=!!currentGroups.length;$('previous').disabled=state.page===0;$('next').disabled=(state.page+1)*PAGE_SIZE>=currentGroups.length;$('page-info').textContent=currentGroups.length?`第${state.page+1} / ${Math.ceil(currentGroups.length/PAGE_SIZE)}页`:'';
 $('favorites').setAttribute('aria-pressed',String(state.favoritesOnly));PF.updateFilter($('plan-favorites'),DATA,state.planFavoritesOnly);if(map&&!$('map-panel').hidden)updateMap(false);
}
function reset(){['query','station','bedrooms'].forEach(id=>$(id).value='');$('budget').value='400';$('sort').value='composite';state.page=0;state.selected='';state.favoritesOnly=false;state.planFavoritesOnly=false;render();}
function openGallery(h,c,index=0){gallery={house:h,index};$('photo-title').textContent=`${c.name} · ${fmt(h.price)}万元`;showGallery();if(!dialog.open)dialog.showModal();document.body.classList.add('dialog-open');$('close-photo').focus();}
function showGallery(){const h=gallery.house,i=gallery.index;$('large-photo').src=h.plans[i];$('large-photo').alt=`${h.layout}户型图，第${i+1}张`;$('photo-counter').textContent=`${i+1} / ${h.plans.length} · ${h.id}`;$('original-plan').href=h.plans[i];$('previous-photo').disabled=i===0;$('next-photo').disabled=i===h.plans.length-1;PF.bind($('favorite-photo'),h,h.plans[i]);}
$('close-photo').onclick=()=>dialog.close();dialog.addEventListener('close',()=>document.body.classList.remove('dialog-open'));
$('previous-photo').onclick=()=>{if(gallery.index>0){gallery.index--;showGallery();}};$('next-photo').onclick=()=>{if(gallery.index<gallery.house.plans.length-1){gallery.index++;showGallery();}};
document.addEventListener('keydown',e=>{if(!dialog.open)return;if(e.key==='ArrowLeft')$('previous-photo').click();if(e.key==='ArrowRight')$('next-photo').click();});
function showCommunity(c){state.selected=c.id;state.page=0;render();$('results').scrollIntoView({behavior:'smooth',block:'start'});}
let coverage=null,metro=null,metroLayer,communityRenderer,coveragePage=0;
const colors={confirmed:'#087568',clue:'#8b5cb1',unsearched:'#788993',searched_no_valid_source:'#788993',walking_pending:'#c17b23',walking_excluded:'#bd5146'};
function coveragePopup(c){
 const p=el('div',undefined,'map-popup');p.append(el('h4',c.name),el('p',`${c.district} · ${c.station}站`),el('p',c.walk?`保存路线 ${fmt(c.walk)}米 · ${c.origin}`:`${c.origin} · 路线待核`),el('p',c.statusLabel));
 const h=DATA.communities.find(h=>h.id===c.id);
 if(h){p.append(el('p',`${h.confirmedCount}套已核符合 · 最低${fmt(Math.min(...h.houses.map(x=>x.price)))}万元`));const go=el('button','查看价格与户型图');go.onclick=()=>{reset();showCommunity(h);};p.append(go);}else p.append(el('p','暂无已确认合格房源；待检索不等于没有合适房源。'));
 return p;
}
function mapCommunities(){
 if(!coverage)return filtered(true).map(c=>({...c,status:'confirmed',statusLabel:'已确认合格房源',origin:'高德入口坐标',walkingStatus:'passed'}));
 const scope=$('map-scope').value,q=$('map-query').value.trim().toLowerCase(),ids=new Set(filtered(true).map(c=>c.id));
 return coverage.items.filter(c=>c.wgs&&(scope==='all'||(scope==='confirmed'?ids.has(c.id):c.walkingStatus==='included'))&&(!q||[c.name,c.station,c.district].some(t=>t.toLowerCase().includes(q))));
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
 for(const c of ordered){const ll=c.wgs.slice().reverse();bounds.push(ll);const confirmed=c.status==='confirmed';L.circleMarker(ll,{renderer:communityRenderer,radius:confirmed?7:3.7,color:colors[c.status]||'#788993',weight:confirmed?2:1,fillColor:colors[c.status]||'#788993',fillOpacity:confirmed?.95:.55}).addTo(markerLayer).bindPopup(()=>coveragePopup(c)).bindTooltip(c.name);}
 $('map-count').textContent=`地图显示 ${fmt(items.length)}条小区记录（其中${items.filter(c=>c.status==='confirmed').length}个有确认房源） · 其余颜色仅表示排查状态`;
 if(fit&&bounds.length){bounds.push(DATA.destination.wgs.slice().reverse());map.fitBounds(bounds,{padding:[30,30],maxZoom:15});}
}
function renderCoverage(){
 if(!coverage)return;const q=$('coverage-query').value.trim().toLowerCase(),status=$('coverage-status').value;
 const rows=coverage.items.filter(c=>(!q||[c.name,c.station,c.district].some(t=>t.toLowerCase().includes(q)))&&(!status||c.status===status));coveragePage=Math.min(coveragePage,Math.max(0,Math.ceil(rows.length/40)-1));
 $('coverage-rows').replaceChildren(...rows.slice(coveragePage*40,(coveragePage+1)*40).map(c=>{const tr=el('tr');for(const v of [c.name,c.station,c.walk?fmt(c.walk)+'米':'待核',c.statusLabel])tr.append(el('td',v));const td=el('td'),go=el('button','地图定位');go.onclick=()=>{if(!c.wgs)return;$('map-panel').hidden=false;$('map-toggle').setAttribute('aria-expanded','true');$('map-toggle').textContent='收起地图';initMap();map.invalidateSize();$('map-scope').value='all';$('map-query').value='';updateMap(false);map.setView(c.wgs.slice().reverse(),15);L.popup().setLatLng(c.wgs.slice().reverse()).setContent(coveragePopup(c)).openOn(map);$('map-panel').scrollIntoView({behavior:'smooth'});};go.disabled=!c.wgs;td.append(go);tr.append(td);return tr;}));$('coverage-page').textContent=`${fmt(rows.length)}条 · 第${coveragePage+1}/${Math.max(1,Math.ceil(rows.length/40))}页`;$('coverage-prev').disabled=coveragePage===0;$('coverage-next').disabled=(coveragePage+1)*40>=rows.length;
}
async function loadMapData(){
 const results=await Promise.allSettled([fetch('community-coverage.json').then(r=>{if(!r.ok)throw Error('coverage');return r.json();}),fetch('metro-network.json').then(r=>{if(!r.ok)throw Error('metro');return r.json();})]);
 if(results[0].status==='fulfilled'){coverage=results[0].value;const s=coverage.summary;$('coverage-summary').textContent=`目标${fmt(s.target_records)}条小区记录 · 步行初筛达标${fmt(s.walking_passed)}条（入口已核${fmt(s.walking_passed_entrance_verified)}条） · 已有资料${s.communities_with_matched_sources}个 · 已确认${s.confirmed_communities}个小区/${s.confirmed_listings}套 · 已执行逐小区搜索${s.community_search_attempted}个 · 全部房源核验闭环${s.community_review_closed}个。`;renderCoverage();updateMap(false);}else{$('coverage-summary').textContent='排查地图资料读取失败，请下载全量Excel。';}
 if(results[1].status==='fulfilled'){metro=results[1].value;drawMetro();}else{$('metro-date').textContent='地铁资料读取失败，请刷新页面。';}
}
$('map-toggle').onclick=()=>{const open=$('map-panel').hidden;$('map-panel').hidden=!open;$('map-toggle').setAttribute('aria-expanded',String(open));$('map-toggle').textContent=open?'收起地图':'查看地图';if(open){initMap();map?.invalidateSize();}};
$('fit-map').onclick=()=>updateMap(true);$('map-find').onclick=()=>updateMap(true);$('map-scope').onchange=()=>updateMap(false);$('map-query').addEventListener('search',()=>updateMap(true));$('map-query').addEventListener('keydown',e=>{if(e.key==='Enter')updateMap(true);});
$('metro-visible').onchange=()=>{if(!map)return;$('metro-visible').checked?metroLayer.addTo(map):metroLayer.remove();};
for(const id of ['coverage-query','coverage-status'])$(id).addEventListener(id==='coverage-query'?'input':'change',()=>{coveragePage=0;renderCoverage();});$('coverage-prev').onclick=()=>{coveragePage--;renderCoverage();};$('coverage-next').onclick=()=>{coveragePage++;renderCoverage();};
for(const id of ['query','station','bedrooms','budget','sort'])$(id).addEventListener(id==='query'?'input':'change',()=>{state.page=0;state.selected='';render();});
PF.subscribe(()=>{render();if(dialog.open)showGallery();});$('plan-favorites').onclick=()=>{state.planFavoritesOnly=!state.planFavoritesOnly;state.page=0;state.selected='';render();};
$('reset').onclick=reset;$('empty-reset').onclick=reset;$('favorites').onclick=()=>{state.favoritesOnly=!state.favoritesOnly;state.page=0;state.selected='';render();};$('previous').onclick=()=>{state.page--;render();$('results').scrollIntoView({behavior:'smooth'});};$('next').onclick=()=>{state.page++;render();$('results').scrollIntoView({behavior:'smooth'});};
[...new Set(DATA.communities.map(c=>c.station))].sort((a,b)=>a.localeCompare(b,'zh-CN')).forEach(s=>{const o=el('option',s);o.value=s;$('station').append(o);});
$('community-total').textContent=DATA.communities.length;$('house-total').textContent=DATA.communities.reduce((n,c)=>n+c.houses.length,0);$('plan-total').textContent=DATA.imageCount;$('updated').textContent='清单更新：'+DATA.updated.slice(0,16).replace('T',' ');$('source-summary').textContent='资料来源：'+DATA.sources.join('、')+'。价格与户型均保留原挂牌链接。';render();

initMap();loadMapData();
