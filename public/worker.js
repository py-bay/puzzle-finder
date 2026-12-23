// Runs the vision core off the main thread and owns the piece library.
importScripts('core.js');
let table=null,looks=0,board=null,lib=[],next=1,db=null,dirty=false,busy=false;
const open=()=>new Promise(r=>{try{const q=indexedDB.open('puzzle-finder',1);q.onupgradeneeded=()=>{q.result.createObjectStore('kv')};q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch(e){r(null)}});
const get=k=>new Promise(r=>{if(!db)return r();const q=db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r()});
const put=(k,v)=>{if(db)try{db.transaction('kv','readwrite').objectStore('kv').put(v,k)}catch(e){}};
const ready=(async()=>{db=await open();const s=await get('lib');if(s){lib=s.lib;next=s.next;board=s.board||null}})();
const strip=p=>({id:p.id,cs:p.cs,sides:p.sides,types:p.types,seen:p.seen,photo:p.photo,at:p.at,t:p.t,map:p.map,n:p.n,feat:p.n?p.feat:null});
const save=()=>{dirty=false;put('lib',{next,board,lib:lib.map(strip)})};
setInterval(()=>dirty&&save(),3000);
const known=p=>p.seen>1||p.photo;
let votes=[]; // recent live answers: the same piece winning again and again is a good sign too
const stats=()=>({count:lib.filter(known).reduce((t,p)=>t+(p.n||1),0),snaps:[...new Set(lib.map(p=>p.at.snap))]});
function learn(shapes,m){
  const now=Date.now(),out=[],seen=[];let pose=null;
  for(const s of shapes){let best=null,bd=s.n?.035:.021;for(const p of lib){const r=PZ.same(p,s);if(r.d<bd){bd=r.d;best=p}}
    const at={snap:m.id,x:s.cx/m.w,y:s.cy/m.h};
    if(best){if(best.lastFrame!==m.id)best.seen++;best.lastFrame=m.id;best.t=now;best.at=at;best.photo=best.photo||m.photo;if(s.cs<best.cs){best.cs=s.cs;best.sides=s.sides;best.types=s.types;best.feat=s.feat||null;best.sg=best.flat=null}}
    else if(m.learn){best={id:next++,n:s.n,feat:s.feat,cs:s.cs,sides:s.sides,types:s.types,seen:1,photo:m.photo,at,t:now,lastFrame:m.id};lib.push(best)}
    if(best&&!seen.some(q=>q.piece===best))seen.push({piece:best,sides:s.sides});
    if(best)out.push({id:best.id,ok:known(best),px:s.px,x:s.cx,y:s.cy})}
  if(seen.length>2){const ls=board?board.lines.map(l=>({map:{isl:board.isl,x:0,y:0,o:l}})):[];pose=PZ.place([...lib,...ls],seen,m.id);if(ls.length)board={isl:ls[0].map.isl,lines:ls.map(l=>l.map.o)}}
  // forget blurry one-offs
  lib=lib.filter(p=>known(p)||now-p.t<60000);dirty=true;out.pose=pose;return out;
}
onmessage=async e=>{await ready;const m=e.data;
  if(m.type=='hello')return postMessage({type:'hello',...stats()});
  if(m.type=='export')return postMessage({type:'export',photos:m.photos,data:{next,board,lib:lib.map(strip)}});
  if(m.type=='map')return postMessage({type:'map',board,pieces:lib.filter(p=>p.map&&known(p)).map(p=>({id:p.id,...p.map}))});
  if(m.type=='clear'){table=null;lib=[];board=null;save();return postMessage({type:'stats',...stats()})}
  if(m.type=='remove'){const p=lib.find(p=>p.id==m.id);lib=lib.filter(p=>p.id!=m.id);save();return postMessage({type:'removed',piece:p&&strip(p),...stats()})}
  if(m.type=='restore'){lib.push(m.piece);save();return postMessage({type:'stats',...stats()})}
  if(m.type=='frame'){try{
    const t0=performance.now(),a=PZ.analyse({w:m.w,h:m.h,data:new Uint8ClampedArray(m.buf)},lib.filter(known),{quick:!m.photo,table:m.photo||++looks%25==0?null:table}),n=a.singles,enough=a.d.pieces.length>=5||a.known>1;
    table=a.singles>2?a.d.table:null; // same table in the next picture: saves looking for it (done afresh every 25th)
    const pieces=enough?learn(a.shapes,m):a.shapes.map(s=>({id:0,ok:false,px:s.px,x:s.cx,y:s.cy}));
    let spots=null;const use=lib.filter(known);
    if(m.solve&&enough&&use.length){const o=m.tap?{tap:m.tap}:m.photo?{}:{around:[m.w/2,m.h/2],max:10};
      const r=PZ.suggest(a.d,a.cal,use,o),P=pieces.pose,toMap=p=>PZ.apply(P.T,p);
      if(P&&r.lines.length)board={isl:P.isl,lines:r.lines.map(l=>l.map(toMap))};
      spots=r.map(s=>({...s,cands:s.cands.map(c=>({...c,n:lib.find(p=>p.id==c.id).n||1,at:lib.find(p=>p.id==c.id).at,goal:P&&{isl:P.isl,o:c.outline.filter((_,i)=>i%4==0).map(a.cal.map).map(toMap)}}))}));
      if(!m.photo&&!m.tap){votes.push(spots.filter(s=>s.two&&s.cands[0].score<.0115&&s.margin>1.06).map(s=>s.cands[0].id));if(votes.length>6)votes.shift();
        for(const s of spots)s.likely=!s.strong&&votes.filter(v=>v.includes(s.cands[0].id)).length>2}}
    postMessage({type:'frame',id:m.id,w:m.w,h:m.h,pieces,spots,enough,unit:a.cal.unit,touching:a.d.blobs.length,tap:!!m.tap,ms:Math.round(performance.now()-t0),...stats()});
  }catch(err){postMessage({type:'frame',id:m.id,w:m.w,h:m.h,pieces:[],spots:null,enough:false,error:String(err),...stats()})}}
};
