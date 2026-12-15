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
 // Reference plans stay separate from verified inventory and scoring.
 const projects = [
  {
    "id": "amap:B0L2UMELCH",
    "wgs": [
      116.2855218,
      40.1691631
    ],
    "gcj": [
      116.291614,
      40.170427
    ],
    "district": "昌平",
    "walk": 2191.0,
    "station": "沙河高教园",
    "name": "住总清樾府",
    "slug": "qingyuefu",
    "metroMinutes": 25,
    "reference": true,
    "walkLabel": "一期入口",
    "info": "一期步行约29分钟。86㎡挂牌未写明分期，295万仅对应这条挂牌。下图为项目户型，具体房号待核实。",
    "houses": [
      {
        "id": "reference:qingyuefu-a2",
        "plans": [
          "assets/review/qingyuefu-a2.jpg"
        ],
        "area": 86,
        "kind": "study",
        "layout": "两居＋书房 · A2 清韵",
        "price": 295,
        "url": "https://m.fang.com/esf/bj/3_511357713.html",
        "project": "https://house.focus.cn/loupan/110152244/huxing/",
        "reference": true,
        "quality": {
          "status": "pending"
        },
        "caption": "项目标准图"
      },
      {
        "id": "reference:qingyuefu-a1",
        "plans": [
          "assets/review/qingyuefu-a1.jpg"
        ],
        "area": 88,
        "kind": "study",
        "layout": "两居＋书房 · A1 清澜",
        "price": null,
        "url": null,
        "project": "https://house.focus.cn/loupan/110152244/huxing/",
        "reference": true,
        "quality": {
          "status": "pending"
        },
        "caption": "项目标准图"
      },
      {
        "id": "reference:qingyuefu-b2",
        "plans": [
          "assets/review/qingyuefu-b2.jpg"
        ],
        "area": 99,
        "kind": "study",
        "layout": "两居＋活动室 · B2 清璟",
        "price": null,
        "url": null,
        "project": "https://house.focus.cn/loupan/110152244/huxing/",
        "reference": true,
        "quality": {
          "status": "pending"
        },
        "caption": "项目标准图"
      }
    ]
  },
  {
    "id": "amap:B0KUY538JR",
    "wgs": [
      116.25375,
      40.161104
    ],
    "gcj": [
      116.259811,
      40.162337
    ],
    "district": "昌平",
    "walk": 2498.0,
    "station": "沙河高教园",
    "name": "信达国子郡",
    "slug": "guozijun",
    "metroMinutes": 25,
    "reference": true,
    "walkLabel": "小区入口",
    "info": "挂牌户型图可见三间卧室。另一个名称相近的地图点位到站约2,598米，具体楼栋对应入口待核实。",
    "houses": [
      {
        "id": "reference:guozijun",
        "plans": [
          "assets/review/guozijun.jpg"
        ],
        "area": 88.36,
        "kind": "three",
        "layout": "三室两厅一卫",
        "price": 270,
        "url": "https://esf.fang.com/chushou/3_487009327.htm",
        "project": null,
        "reference": true,
        "quality": {
          "status": "pending"
        },
        "caption": "挂牌户型图"
      }
    ]
  },
  {
    "id": "amap:B0J3M5FM1C",
    "wgs": [
      116.2749582,
      40.1570111
    ],
    "gcj": [
      116.281034,
      40.15826
    ],
    "district": "昌平",
    "walk": 837.0,
    "station": "沙河高教园",
    "name": "梧桐星宸",
    "slug": "wutong",
    "metroMinutes": 25,
    "reference": true,
    "walkLabel": "项目点位约",
    "info": "距离按项目点位估算，具体入口待核实。报价来自同面积挂牌，85㎡尚未确认是 D1 还是 D2。",
    "houses": [
      {
        "id": "reference:wutong-e",
        "plans": [
          "assets/review/wutong-e.jpg"
        ],
        "area": 75,
        "kind": "two",
        "layout": "两室两厅一卫 · E",
        "price": 260,
        "url": "https://esf.fang.com/chushou/3_486696187.htm",
        "project": "https://house.focus.cn/loupan/110151111/huxing/",
        "reference": true,
        "quality": {
          "status": "pending"
        },
        "caption": "项目标准图"
      },
      {
        "id": "reference:wutong-d1",
        "plans": [
          "assets/review/wutong-d1.jpg"
        ],
        "area": 85,
        "kind": "three",
        "layout": "三室两厅一卫 · D1",
        "price": 360,
        "url": "https://esf.fang.com/chushou/3_482282831.htm",
        "project": "https://house.focus.cn/loupan/110151111/huxing/",
        "reference": true,
        "quality": {
          "status": "pending"
        },
        "caption": "项目标准图"
      }
    ]
  }
];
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
