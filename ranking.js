(async()=>{
'use strict';
window.HousingQuality=(()=>{
 const criteria=[
  {key:'ventilation',label:'南北通透',weight:15},
  {key:'allBright',label:'全明（含厨卫）',weight:15},
  {key:'livingSouth',label:'客厅朝南',weight:10},
  {key:'masterSouth',label:'主卧朝南',weight:10},
  {key:'secondarySouth',label:'次卧朝南比例',weight:10,bonus:true},
  {key:'regularShape',label:'主体长方形、无斜墙',weight:10},
  {key:'efficient',label:'空间好利用、少无效角落',weight:15},
  {key:'frontage',label:'南向面宽大、进深浅',weight:15,graded:true}
 ];
 const weights={quality:.60,price:.20,location:.15,area:.05};
 const round=x=>Math.round(x*100)/100;
 function assess(h){
  const saved=h.layoutQuality||{},checks={};
  const assetKey=path=>String(path||'').replace(/^.*?(?=assets\/)/,'').split(/[?#]/)[0];
  for(const item of criteria){
   const check=saved.checks?.[item.key],planMatches=check?.plan&&h.plans.some(path=>assetKey(path)===assetKey(check.plan));
   const value=check?.value===true?1:check?.value===false?0:check?.value;
   const reviewed=Boolean(planMatches&&check?.note&&(value===null||Number.isFinite(value)&&value>=0&&value<=1));
   checks[item.key]=reviewed?{value,note:check.note,plan:check.plan,display:check.display,reviewed:true}:{value:null,note:'本套户型图尚未完成这一项核验',reviewed:false};
  }
  // Only explicit saved plan-review findings are reused; advert titles are ignored.
  const review=h.review||'';
  if(/现状明厨暗卫/.test(review))checks.allBright={...checks.allBright,value:0,note:'已保存核图说明明确记载：现状明厨暗卫'};
  if(/无外窗的小暗间/.test(review))checks.allBright={...checks.allBright,value:0,note:'已保存核图说明明确记载：一间房无外窗'};
  if(/无独立客厅/.test(review))checks.livingSouth={...checks.livingSouth,value:0,note:'已保存核图说明明确记载：无独立客厅'};
  const known=criteria.filter(x=>checks[x.key].value!==null),reviewed=criteria.filter(x=>checks[x.key].reviewed),core=criteria.filter(x=>!x.bonus);
  const inspected=reviewed.length===criteria.length&&h.plans.every(plan=>(saved.reviewed_plan_assets||[]).some(path=>assetKey(path)===assetKey(plan)));
  const meets=item=>item.graded?checks[item.key].value!==null&&checks[item.key].value>=.67:checks[item.key].value===1;
  const shortcomings=core.filter(x=>checks[x.key].value!==null&&!meets(x));
  const status=shortcomings.length?'shortfall':core.every(meets)?'verified':'pending';
  const minimum=criteria.reduce((n,x)=>n+(checks[x.key].value??0)*x.weight,0);
  const maximum=criteria.reduce((n,x)=>n+(checks[x.key].value??1)*x.weight,0);
  const structureShortfall=checks.regularShape.value===0||checks.efficient.value===0;
  return{checks,known:known.length,reviewed:reviewed.length,inspected,observation:saved.observation||'',reviewedAt:saved.reviewed_at||saved.checked_at||'',unknown:criteria.length-known.length,status,structureShortfall,shortcomings:shortcomings.map(x=>x.label),minimum:round(minimum),maximum:round(maximum),complete:known.length===criteria.length};
 }
 function enrich(h){
  const quality=assess(h),baseline=round((h.scores.price*weights.price+h.scores.location*weights.location+h.scores.area*weights.area)/(1-weights.quality));
  const completeScore=quality.complete?round(quality.minimum*weights.quality+baseline*(1-weights.quality)):null;
  const evidenceScore=round(quality.minimum*weights.quality+baseline*(1-weights.quality));
  return{...h,quality,baseline,preferenceScore:completeScore,evidenceScore};
 }
 function compare(a,b){
  // Fully verified good layouts lead. Awkward geometry cannot win on size or price.
  // For the rest, only saved positive evidence earns quality points; unknown is not a claim of failure.
  const tier=h=>h.quality.status==='verified'?0:h.quality.structureShortfall||(h.quality.checks.frontage.value!==null&&h.quality.checks.frontage.value<.5)?3:h.quality.checks.frontage.value>=.67?1:2;
  return tier(a)-tier(b)||b.evidenceScore-a.evidenceScore||a.quality.shortcomings.length-b.quality.shortcomings.length||
   b.quality.known-a.quality.known||b.baseline-a.baseline||a.price-b.price||a.id.localeCompare(b.id);
 }
 return Object.freeze({criteria,weights,assess,enrich,compare});
})();

const {projects,quote,referenceLinks}=window.HousingSource;const DATA=await window.HousingSource.data;await window.PlanFavorites.ready;
const $=id=>document.getElementById(id),fmt=n=>Number(n).toLocaleString('zh-CN',{maximumFractionDigits:2});
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const PF=window.PlanFavorites;
const favoritesPage=document.body.dataset.view==='favorites';
const state={mode:'houses',page:0,planFavoritesOnly:favoritesPage},PAGE=15;
const all=DATA.communities.flatMap(c=>c.houses.map(h=>({c,h:HousingQuality.enrich(h)}))).sort((a,b)=>HousingQuality.compare(a.h,b.h));
const beds=h=>/^(2|两居|二居)/.test(h.layout.replace(/\s/g,''))?2:3;
const labels={price:'总价',location:'位置',area:'建筑面积'};
all.forEach((x,i)=>x.h.rank=i+1);
const communityRanks=new Map();for(const{c,h}of all){if(!communityRanks.has(c.id)){communityRanks.set(c.id,communityRanks.size+1);c.rank=communityRanks.get(c.id);c.score=h.preferenceScore;}}
$('rank-updated').textContent=`清单更新：${DATA.updated}${DATA.qualityRanking?.review_updated?` · 品质复核：${DATA.qualityRanking.review_updated.slice(0,16).replace('T',' ')}`:''} · 价格核实时间见具体房源`;
for(const [id,values]of[['rank-district',DATA.communities.map(c=>c.district)],['rank-station',DATA.communities.map(c=>c.station)]]){for(const value of[...new Set(values)].sort((a,b)=>a.localeCompare(b,'zh-CN'))){const o=el('option',value);o.value=value;$(id).append(o);}}
if(favoritesPage)for(const c of projects)for(const h of c.houses)all.push({c,h});
function filtered(){const quality=$('rank-quality').value,q=$('rank-query').value.trim().toLowerCase(),district=$('rank-district').value,station=$('rank-station').value,budget=$('rank-budget').value,bed=$('rank-bedrooms').value;return all.filter(({c,h})=>(!quality||h.quality.status===quality)&&(!state.planFavoritesOnly||PF.hasHouse(h))&&(!district||c.district===district)&&(!station||c.station===station)&&(!bed||beds(h)===+bed)&&(budget==='all'||(h.price!=null&&(budget==='main'?h.price>=350:h.price<350)))&&(!q||[c.name,c.station,c.district,h.id,h.title].some(v=>String(v).toLowerCase().includes(q))));}
function thumbnail(c,h){const b=el('button',undefined,'rank-thumb');b.type='button';b.setAttribute('aria-label',`查看${c.name} ${quote(h)}户型图`);const im=el('img');const preview=state.planFavoritesOnly?h.plans.find(path=>PF.has(h,path))||h.plans[0]:h.plans[0];im.src=preview;im.alt=`${c.name} ${h.layout}户型图`;im.loading='lazy';im.width=145;im.height=160;b.append(im,el('span',`${h.plans.length}张 · 放大`));b.onclick=()=>openGallery(c,h,h.plans.indexOf(preview));const box=el('div',undefined,'plan-preview');box.append(b,PF.bind(el('button'),h,preview));return box;}
function facts(h){const f=el('div',undefined,'rank-facts');f.append(el('strong',`${fmt(h.price)}万`,'price'),el('span',`${fmt(h.area)}㎡`,'rank-area'),el('span',h.layout,'rank-layout'));if(h.price<350)f.append(el('span','低于350万备选','backup'));return f;}
function provenance(h){const p=el('div',undefined,'rank-provenance'),link=el('a','查看原挂牌');link.href=h.url;link.target='_blank';link.rel='noopener';p.append(link,el('span',`${h.source} · ${h.checked}`));return p;}
function review(h){const d=el('details',undefined,'rank-review');d.append(el('summary','核图说明与房源编号'),el('p',h.review||'户型图已核实，完整说明见原确认清单。'),el('p',`房源编号：${h.id}`));return d;}
function score(h){
 const q=h.quality,s=el('div',undefined,'rank-score'),head=el('div',undefined,'rank-score-main');
 head.append(el('span',q.complete?'居住匹配分':q.inspected?'已看图 · 可判定项':'品质核验进度'),el('strong',q.complete?fmt(h.preferenceScore):`${q.known}/${HousingQuality.criteria.length}`));s.append(head);
 s.append(el('p',q.status==='verified'?'核心条件已核符合':q.status==='shortfall'?'已发现户型短板':q.inspected?'已看图，部分条件图示不明':'户型条件待核','quality-status '+q.status));
 s.append(el('p',q.inspected?`本套全部${h.plans.length}张图、八项标准已复核${q.unknown?` · ${q.unknown}项图示不明`:''}`:`已检查${q.reviewed}/8项`,'community-note'));
 if(q.shortcomings.length)s.append(el('p',q.shortcomings.join('、'),'quality-shortfalls'));
 const d=el('details',undefined,'quality-checks');d.append(el('summary','逐项核验依据'));
 if(q.observation)d.append(el('p',q.observation,'quality-observation'));
 for(const item of HousingQuality.criteria){const ck=q.checks[item.key],row=el('div',undefined,'quality-check');row.append(el('strong',`${item.label}：${ck.value===null?ck.reviewed?'图示不明':'尚未查看':ck.display|| (ck.value===1?'符合':ck.value===0?'未满足':`${fmt(ck.value*100)}%`)}`));if(!q.observation)row.append(el('p',ck.note));d.append(row);}s.append(d);
 s.append(el('small',q.complete?'居住品质60% · 价格20% · 位置15% · 面积5%':'按已明确的品质依据暂排；图示不明项不加分，不显示最终匹配分'));return s;
}
function otherRow(c,h){const a=el('article',undefined,'rank-other-row'),body=el('div');body.append(facts(h),el('p',`单价 ${fmt(h.unit)}元/㎡`,'community-note'),provenance(h),review(h));a.append(thumbnail(c,h),body,el('div',h.quality.status==='pending'?h.quality.inspected?'已看图 · 图示不明':'户型待核':h.quality.status==='shortfall'?'已发现短板':h.preferenceScore===null?'核心已核符合':`${fmt(h.preferenceScore)}分`,'other-score'));return a;}
function referenceCard({c,h}){
 const a=el('article',undefined,'rank-card'),row=el('div',undefined,'rank-card-main'),info=el('div',undefined,'rank-identity');
 const badge=el('div','参考','rank-position');
 info.append(el('h3',c.name),el('p',c.station+'站 · '+c.walkLabel+' '+fmt(c.walk)+'米','rank-location'),
  el('strong',quote(h),'price'),el('p',h.layout+' · '+h.area+'㎡ · '+h.caption,'rank-transport'),
  el('p',c.info,'community-note'),referenceLinks(h));
 info.append(PF.viewedControl(c));row.append(badge,thumbnail(c,h),info);a.append(row);return a;
}
function card(item,index){if(item.h.reference)return referenceCard(item);const{c,h}=item,a=el('article',undefined,'rank-card'),row=el('div',undefined,'rank-card-main'),n=el('div',String(index+1).padStart(2,'0'),'rank-position'+(index<3?' top':''));n.append(el('small','当前排名'));const info=el('div',undefined,'rank-identity');info.append(el('h3',c.name),el('p',`${c.district} · ${c.station}站`,'rank-location'),facts(h),el('p',`入口步行 ${fmt(c.walk)}米 · 至西二旗参考 ${fmt(h.commuteMinutes)}分钟`,'rank-transport'),el('p',`单价 ${fmt(h.unit)}元/㎡`,'community-note'),provenance(h));if(state.mode==='communities')info.append(el('p',`小区全榜第${c.rank}名 · 本次筛选${item.houses.length}套 · 已核符合${c.confirmedCount}套`,'community-note'));info.append(review(h),PF.viewedControl(c));row.append(n,thumbnail(c,h),info,score(h));a.append(row);if(item.houses&&item.houses.length>1){const others=el('details',undefined,'rank-others');others.append(el('summary',`查看本小区其余${item.houses.length-1}套符合筛选的房源`));item.houses.slice(1).forEach(x=>others.append(otherRow(c,x)));a.append(others);}return a;}
function render(){PF.updateFilter($('plan-favorites'),DATA,state.planFavoritesOnly);const selected=filtered();let rows=selected;if(state.mode==='communities'){const map=new Map();for(const{c,h}of selected){if(!map.has(c.id))map.set(c.id,{c,h,houses:[]});map.get(c.id).houses.push(h);}rows=[...map.values()];}const pages=Math.ceil(rows.length/PAGE);state.page=Math.max(0,Math.min(state.page,pages-1));const inspected=selected.filter(x=>x.h.quality.inspected).length,indeterminate=selected.filter(x=>x.h.quality.inspected&&x.h.quality.unknown).length;$('rank-count').textContent=favoritesPage?`${selected.length}个收藏户型 · 含${selected.filter(x=>x.h.reference).length}张参考图`:`${new Set(selected.map(x=>x.c.id)).size}个小区 · ${selected.length}套房源 · ${inspected}套全部图已复核${indeterminate?`（${indeterminate}套有图示不明项）`:''} · ${selected.some(x=>x.h.quality.status==='verified')?'核心品质已核符合的优先':'暂无核心品质全部核实符合的房源，按已核依据暂排'}`;$('ranking-list').replaceChildren(...rows.slice(state.page*PAGE,(state.page+1)*PAGE).map((item,i)=>card(item,state.page*PAGE+i)));$('rank-empty').hidden=rows.length>0;$('rank-page-info').textContent=pages?`第${state.page+1} / ${pages}页`:'';$('rank-previous').disabled=state.page===0;$('rank-next').disabled=state.page+1>=pages;}
function reset(){['rank-query','rank-district','rank-station','rank-bedrooms','rank-quality'].forEach(id=>$(id).value='');$('rank-budget').value='all';state.page=0;state.planFavoritesOnly=favoritesPage;render();}
for(const id of['rank-query','rank-district','rank-station','rank-budget','rank-bedrooms','rank-quality'])$(id).addEventListener(id==='rank-query'?'input':'change',()=>{state.page=0;render();});
$('rank-reset').onclick=reset;$('rank-empty-reset').onclick=reset;
for(const[button,delta]of[['rank-previous',-1],['rank-next',1]])$(button).onclick=()=>{state.page+=delta;render();$('ranking-results').scrollIntoView({behavior:'smooth',block:'start'});};
let gallery=null,previousFocus=null;const dialog=$('photo-dialog');
function openGallery(c,h,index=0){gallery={c,h,index};previousFocus=document.activeElement;$('photo-title').textContent=`${c.name} · ${h.area}㎡ · ${quote(h)}`;showPhoto();dialog.showModal();document.body.classList.add('dialog-open');$('close-photo').focus();}
function showPhoto(){const{h,index}=gallery;$('large-photo').src=h.plans[index];$('large-photo').alt=`${h.layout}户型图，第${index+1}张`;$('photo-counter').textContent=`${index+1} / ${h.plans.length} · ${h.reference?h.caption:h.id}`;$('original-plan').href=h.plans[index];$('previous-photo').disabled=index===0;$('next-photo').disabled=index===h.plans.length-1;PF.bind($('favorite-photo'),h,h.plans[index]);}
PF.subscribe(()=>{render();if(dialog.open)showPhoto();});$('plan-favorites').onclick=()=>{if(favoritesPage)return;state.planFavoritesOnly=!state.planFavoritesOnly;state.page=0;render();};
$('close-photo').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{document.body.classList.remove('dialog-open');previousFocus?.focus();});
$('previous-photo').onclick=()=>{if(gallery.index>0){gallery.index--;showPhoto();}};$('next-photo').onclick=()=>{if(gallery.index<gallery.h.plans.length-1){gallery.index++;showPhoto();}};
document.addEventListener('keydown',e=>{if(!dialog.open)return;if(e.key==='ArrowLeft')$('previous-photo').click();if(e.key==='ArrowRight')$('next-photo').click();});render();

})().catch(error=>window.HousingSource.showError(error));
