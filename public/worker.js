// Runs the vision core off the main thread and owns the piece library.
importScripts('core.js');
let lib=[],next=1,db=null,dirty=false,busy=false;
const open=()=>new Promise(r=>{try{const q=indexedDB.open('puzzle-finder',1);q.onupgradeneeded=()=>{q.result.createObjectStore('kv')};q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch(e){r(null)}});
const get=k=>new Promise(r=>{if(!db)return r();const q=db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r()});
const put=(k,v)=>{if(db)try{db.transaction('kv','readwrite').objectStore('kv').put(v,k)}catch(e){}};
const ready=(async()=>{db=await open();const s=await get('lib');if(s){lib=s.lib;next=s.next}})();
const strip=p=>({id:p.id,cs:p.cs,sides:p.sides,types:p.types,seen:p.seen,photo:p.photo,at:p.at,t:p.t});
const save=()=>{dirty=false;put('lib',{next,lib:lib.map(strip)})};
setInterval(()=>dirty&&save(),3000);
const known=p=>p.seen>1||p.photo;
const stats=()=>({count:lib.filter(known).length,snaps:[...new Set(lib.map(p=>p.at.snap))]});
function learn(shapes,m){
  const now=Date.now(),out=[];
  for(const s of shapes){let best=null,bd=.021;for(const p of lib){const r=PZ.same(p,s);if(r.d<bd){bd=r.d;best=p}}
    const at={snap:m.id,x:s.cx/m.w,y:s.cy/m.h};
    if(best){if(best.lastFrame!==m.id)best.seen++;best.lastFrame=m.id;best.t=now;best.at=at;best.photo=best.photo||m.photo;if(s.cs<best.cs){best.cs=s.cs;best.sides=s.sides;best.types=s.types;best.feat=null}}
    else if(m.learn){best={id:next++,cs:s.cs,sides:s.sides,types:s.types,seen:1,photo:m.photo,at,t:now,lastFrame:m.id};lib.push(best)}
    if(best)out.push({id:best.id,ok:known(best),px:s.px,x:s.cx,y:s.cy})}
  // forget blurry one-offs
  lib=lib.filter(p=>known(p)||now-p.t<60000);dirty=true;return out;
}
onmessage=async e=>{await ready;const m=e.data;
  if(m.type=='hello')return postMessage({type:'hello',...stats()});
  if(m.type=='clear'){lib=[];save();return postMessage({type:'stats',...stats()})}
  if(m.type=='remove'){const p=lib.find(p=>p.id==m.id);lib=lib.filter(p=>p.id!=m.id);save();return postMessage({type:'removed',piece:p&&strip(p),...stats()})}
  if(m.type=='restore'){lib.push(m.piece);save();return postMessage({type:'stats',...stats()})}
  if(m.type=='frame'){try{
    const a=PZ.analyse({w:m.w,h:m.h,data:new Uint8ClampedArray(m.buf)}),n=a.shapes.length,enough=n>=5;
    const pieces=enough?learn(a.shapes,m):a.shapes.map(s=>({id:0,ok:false,px:s.px,x:s.cx,y:s.cy}));
    let spots=null;const use=lib.filter(known);
    if(m.solve&&enough&&use.length){const o=m.tap?{tap:m.tap}:m.photo?{}:{around:[m.w/2,m.h/2],max:5};
      spots=PZ.suggest(a.d,a.cal,use,o).map(s=>({...s,cands:s.cands.map(c=>({...c,at:lib.find(p=>p.id==c.id).at}))}))}
    postMessage({type:'frame',id:m.id,w:m.w,h:m.h,pieces,spots,enough,unit:a.cal.unit,touching:a.d.blobs.length,tap:!!m.tap,...stats()});
  }catch(err){postMessage({type:'frame',id:m.id,w:m.w,h:m.h,pieces:[],spots:null,enough:false,error:String(err),...stats()})}}
};
