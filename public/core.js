// Puzzle vision core: runs in the browser and in Node (tests).
(function(root){
const hyp=Math.hypot;
function blueRed(img){ // img:{w,h,data RGBA}
  const n=img.w*img.h,B=new Float32Array(n),R=new Float32Array(n),d=img.data;
  for(let i=0;i<n;i++){R[i]=d[4*i];B[i]=d[4*i+2];}
  return {w:img.w,h:img.h,B:blur(B,img.w,img.h),R:blur(R,img.w,img.h)};
}
function blur(a,w,h){ // 3x3 binomial
  const t=new Float32Array(a.length),o=new Float32Array(a.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;t[i]=(a[x?i-1:i]+2*a[i]+a[x<w-1?i+1:i])/4;}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;o[i]=(t[y?i-w:i]+2*t[i]+t[y<h-1?i+w:i])/4;}
  return o;
}
function components(mask,w,h,min){
  const lab=new Int32Array(w*h),st=new Int32Array(w*h),out=[];let id=0;
  for(let s=0;s<w*h;s++){ if(!mask[s]||lab[s])continue;
    id++;let sp=0,a=0,x0=w,x1=0,y0=h,y1=0;st[sp++]=s;lab[s]=id;
    while(sp){const p=st[--sp],x=p%w,y=(p/w)|0;a++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      if(x&&mask[p-1]&&!lab[p-1]){lab[p-1]=id;st[sp++]=p-1}
      if(x<w-1&&mask[p+1]&&!lab[p+1]){lab[p+1]=id;st[sp++]=p+1}
      if(y&&mask[p-w]&&!lab[p-w]){lab[p-w]=id;st[sp++]=p-w}
      if(y<h-1&&mask[p+w]&&!lab[p+w]){lab[p+w]=id;st[sp++]=p+w}}
    if(a>=min)out.push({id,a,x0,x1,y0,y1,edge:x0<3||y0<3||x1>w-4||y1>h-4});
  }
  return {lab,list:out};
}
// marching squares on f(x,y)>0 in a window; returns closed loops of [x,y]
function contours(f,x0,y0,x1,y1){
  const W=x1-x0+1,H=y1-y0+1,v=new Float32Array(W*H);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)v[y*W+x]=(x==0||y==0||x==W-1||y==H-1)?-1:f(x+x0,y+y0);
  const nx=new Map(); const K=(x,y,d)=>(y*W+x)*2+d;
  const P=k=>{const d=k&1,i=k>>1,x=i%W,y=(i/W)|0,a=v[i],b=v[d?i+W:i+1],t=a/(a-b);return d?[x+x0,y+y0+t]:[x+x0+t,y+y0]};
  for(let y=0;y<H-1;y++)for(let x=0;x<W-1;x++){const i=y*W+x;
    const c=(v[i]>0?1:0)|(v[i+1]>0?2:0)|(v[i+W+1]>0?4:0)|(v[i+W]>0?8:0);if(c==0||c==15)continue;
    const T=K(x,y,0),Rr=K(x+1,y,1),Bo=K(x,y+1,0),L=K(x,y,1);
    const S={1:[L,T],2:[T,Rr],3:[L,Rr],4:[Rr,Bo],5:[L,T,Rr,Bo],6:[T,Bo],7:[L,Bo],8:[Bo,L],9:[Bo,T],10:[T,Rr,Bo,L],11:[Bo,Rr],12:[Rr,L],13:[Rr,T],14:[T,L]}[c];
    for(let q=0;q<S.length;q+=2)nx.set(S[q],S[q+1]);}
  const loops=[];
  while(nx.size){const s=nx.keys().next().value;let k=s;const L=[];while(nx.has(k)){L.push(P(k));const n=nx.get(k);nx.delete(k);k=n}if(L.length>30)loops.push(L.reverse())}
  return loops; // inside on the right-hand side; clockwise on screen => positive area
}
const area=p=>{let s=0;for(let i=0,j=p.length-1;i<p.length;j=i++)s+=p[j][0]*p[i][1]-p[i][0]*p[j][1];return s/2};
function resample(p,n,closed=true){
  const m=p.length,c=[0];for(let i=1;i<m+(closed?1:0);i++){const a=p[i-1],b=p[i%m];c.push(c[i-1]+hyp(b[0]-a[0],b[1]-a[1]))}
  const T=c[c.length-1],o=[];let k=0;
  for(let i=0;i<n;i++){const s=T*i/(closed?n:n-1);while(k<c.length-2&&c[k+1]<s)k++;const t=(s-c[k])/((c[k+1]-c[k])||1),a=p[k],b=p[(k+1)%m];o.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}
  return o;
}
const med=a=>{a=Array.from(a).sort((x,y)=>x-y);return a[a.length>>1]};
// four outer corners of a piece outline (n=240 samples)
function corners(c){
  const n=c.length,k=Math.round(n*.03),cand=[];
  const A=area(c),side=Math.sqrt(A),ang=[];
  for(let i=0;i<n;i++){const p=c[i],a=c[(i-k+n)%n],b=c[(i+k)%n];
    const u=[p[0]-a[0],p[1]-a[1]],v=[b[0]-p[0],b[1]-p[1]];ang.push(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]))}
  for(let i=0;i<n;i++){if(ang[i]<.6)continue;let ok=1;for(let d=-3;d<=3;d++)if(ang[(i+d+n)%n]>ang[i])ok=0;if(ok)cand.push(i)}
  let best=null;const m=cand.length;
  for(let a=0;a<m;a++)for(let b=a+1;b<m;b++)for(let e=b+1;e<m;e++)for(let d=e+1;d<m;d++){
    const q=[cand[a],cand[b],cand[e],cand[d]],P=q.map(i=>c[i]);let s=0,bad=0;const L=[];
    for(let i=0;i<4;i++){const p=P[i],r=P[(i+1)%4],o=P[(i+3)%4];const u=[r[0]-p[0],r[1]-p[1]],v=[o[0]-p[0],o[1]-p[1]],lu=hyp(...u),lv=hyp(...v);
      L.push(lu/side);const co=(u[0]*v[0]+u[1]*v[1])/lu/lv;if(Math.abs(co)>.4)bad=1;s+=co*co*4;s+=(1.55-ang[q[i]])**2*.35;
      const gap=((q[(i+1)%4]-q[i]+n)%n)/n;if(gap<.12||gap>.42)bad=1;}
    if(bad)continue;for(const l of L){if(l<.65||l>1.4)bad=1}if(bad)continue;
    s+=((L[0]-L[2])**2+(L[1]-L[3])**2)*6;
    const qa=Math.abs(area(P))/A;s+=(qa-1)**2*4;
    if(best&&s>best.s)continue;
    for(let i=0;i<4;i++){const a=P[i],b=P[(i+1)%4],l=hyp(b[0]-a[0],b[1]-a[1]),n0=(q[(i+1)%4]-q[i]+n)%n,m=Math.round(n0*.17);let e=0,k=0;
      for(let j=1;j<=m;j++)for(const t of [q[i]+j,q[i]+n0-j]){const p=c[t%n];e+=Math.abs((p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]))/l/side;k++}
      s+=(e/k)*5}
    if(!best||s<best.s)best={s,q};}
  return best;
}
function sideInfo(pts){ // type and tab centre
  const a=pts[0],b=pts[pts.length-1],L=hyp(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L;let mx=0,mi=0;
  for(const p of pts){const h=(p[0]-a[0])*uy-(p[1]-a[1])*ux;if(h>mx)mx=h;if(h<mi)mi=h}
  return {len:L,type:mx>.13*L&&mx>-mi?1:mi<-.13*L?-1:0};
}
// Pull apart pieces that only touch: erode, label, grow back
function split(first,mask,w,h,n){
  const lab=first.lab,out=[];let next=1e6;
  const sz=first.list.filter(c=>!c.edge&&c.a<n*.012&&c.a>n*.0008).map(c=>c.a),typ=sz.length>4?med(sz):n*.003;
  for(const c of first.list){
    if(c.a<1.5*typ||c.a>n*.25){out.push(c);continue}
    const r=Math.max(2,Math.round(Math.sqrt(typ)*.055)),W=c.x1-c.x0+3,H=c.y1-c.y0+3,X=c.x0-1,Y=c.y0-1;
    const D=new Uint8Array(W*H).fill(0),S=new Float32Array(W*H);
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(lab[(y+Y)*w+x+X]==c.id)S[y*W+x]=1e6;
    const q=Math.SQRT2; // chamfer distance to outside
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(S[i])S[i]=Math.min(S[i],S[i-1]+1,S[i-W]+1,S[i-W-1]+q,S[i-W+1]+q)}
    for(let y=H-2;y>0;y--)for(let x=W-2;x>0;x--){const i=y*W+x;if(S[i])S[i]=Math.min(S[i],S[i+1]+1,S[i+W]+1,S[i+W+1]+q,S[i+W-1]+q)}
    for(let i=0;i<W*H;i++)D[i]=S[i]>r?1:0;
    const k=components(D,W,H,typ*.2);
    if(k.list.length<2){out.push(c);continue}
    const ok=new Set(k.list.map(o=>o.id)),L=k.lab;let front=[];
    for(let i=0;i<W*H;i++){if(L[i]&&!ok.has(L[i]))L[i]=0;if(L[i])front.push(i)}
    while(front.length){const nf=[];for(const i of front)for(const j of [i-1,i+1,i-W,i+W])if(S[j]&&!L[j]){L[j]=L[i];nf.push(j)}front=nf}
    const m=new Map(k.list.map(o=>[o.id,{id:next++,a:0,x0:w,x1:0,y0:h,y1:0,split:true}]));
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const o=m.get(L[y*W+x]);if(!o)continue;const xx=x+X,yy=y+Y;lab[yy*w+xx]=o.id;o.a++;
      if(xx<o.x0)o.x0=xx;if(xx>o.x1)o.x1=xx;if(yy<o.y0)o.y0=yy;if(yy>o.y1)o.y1=yy}
    for(const o of m.values()){o.edge=o.x0<3||o.y0<3||o.x1>w-4||o.y1>h-4;out.push(o)}
  }
  return out;
}
// Work out camera tilt from the pieces themselves (all pieces lie flat and are about equally big)
function rectifier(tx,ty,w,h,f){
  const cx=w/2,cy=h/2,nl=Math.hypot(tx,ty,1),n=[tx/nl,ty/nl,1/nl];
  let e1=[1-n[0]*n[0],-n[0]*n[1],-n[0]*n[2]];const l=Math.hypot(...e1);e1=e1.map(v=>v/l);
  const e2=[n[1]*e1[2]-n[2]*e1[1],n[2]*e1[0]-n[0]*e1[2],n[0]*e1[1]-n[1]*e1[0]];
  return p=>{const x=p[0]-cx,y=p[1]-cy,k=f/(n[0]*x+n[1]*y+n[2]*f);return [k*(e1[0]*x+e1[1]*y+e1[2]*f),k*(e2[0]*x+e2[1]*y+e2[2]*f)]};
}
function calibrate(pieces,w,h){
  const f=.751*Math.max(w,h),Q=pieces.map(p=>p.q.map(i=>p.out[i]));
  const cost=(a,b,full)=>{const R=rectifier(a,b,w,h,f),A=[],E=[];let c=0;
    for(const q0 of Q){const q=q0.map(R),d=i=>hyp(q[(i+1)%4][0]-q[i][0],q[(i+1)%4][1]-q[i][1]);
      const u=(d(0)+d(2))/2,v=(d(1)+d(3))/2;A.push(Math.log(area(q)));E.push(Math.abs(Math.log(u/v)));
      const m=i=>[(q[i][0]+q[(i+1)%4][0])/2,(q[i][1]+q[(i+1)%4][1])/2],a0=m(0),a2=m(2),b1=m(1),b3=m(3);
      const U=[a2[0]-a0[0],a2[1]-a0[1]],V=[b3[0]-b1[0],b3[1]-b1[1]];c+=Math.min(.02,((U[0]*V[0]+U[1]*V[1])/hyp(...U)/hyp(...V))**2)}
    const ma=med(A),me=med(E);let s=c*2;for(const x of A)s+=Math.min(.03,(x-ma)**2);for(const x of E)s+=Math.min(.02,(x-me)**2);
    if(full)return Math.exp(ma/2);
    return s+.03*(a*a+b*b)};
  let a=0,b=0;if(Q.length>=5){let best=cost(0,0);for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){const c=cost(i*.1,j*.1);if(c<best){best=c;a=i*.1;b=j*.1}}
    for(let st=.05;st>.002;st/=2)for(let g=1;g;){g=0;for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]){const c=cost(a+x*st,b+y*st);if(c<best){best=c;a+=x*st;b+=y*st;g=1}}}}
  const unit=Q.length?cost(a,b,1):null,R=rectifier(a,b,w,h,f);
  return {tx:a,ty:b,unit,map:p=>{const q=R(p);return [q[0]/unit,q[1]/unit]}};
}
// best rigid transform a->b (paired points)
function rigid(a,b){const n=a.length;let ax=0,ay=0,bx=0,by=0;for(let i=0;i<n;i++){ax+=a[i][0];ay+=a[i][1];bx+=b[i][0];by+=b[i][1]}ax/=n;ay/=n;bx/=n;by/=n;
  let s=0,c=0;for(let i=0;i<n;i++){const x=a[i][0]-ax,y=a[i][1]-ay,u=b[i][0]-bx,v=b[i][1]-by;c+=x*u+y*v;s+=x*v-y*u}
  const t=Math.atan2(s,c),C=Math.cos(t),S=Math.sin(t);return {t,C,S,x:bx-C*ax+S*ay,y:by-S*ax-C*ay}}
const apply=(T,p)=>[T.C*p[0]-T.S*p[1]+T.x,T.S*p[0]+T.C*p[1]+T.y];
// Turn a detection into camera-independent shapes
function shapes(d,cal){
  return d.pieces.map((p,i)=>{const o=resample(p.raw,480).map(cal.map),c2=resample(p.raw,480),near=p.q.map(k=>{let b=0,m=1e9;c2.forEach((v,j)=>{const e=hyp(v[0]-p.out[k][0],v[1]-p.out[k][1]);if(e<m){m=e;b=j}});return b});
    const sides=near.map((a,s)=>{const n=(near[(s+1)%4]-a+480)%480,L=[];for(let j=0;j<=n;j++)L.push(o[(a+j)%480]);return resample(L,60,false)});
    return {i,cs:p.cs,px:p.out,cx:p.out.reduce((s,q)=>s+q[0],0)/240,cy:p.out.reduce((s,q)=>s+q[1],0)/240,sides,types:sides.map(s=>sideInfo(s).type)}});
}
const cat=(sides,s,k)=>{let o=[];for(let i=0;i<k;i++)o=o.concat(sides[(s+i)%4]);return o};
function dist(a,b,win=5){const T=rigid(a,b);let s=0;const n=a.length;for(let i=0;i<n;i++){const q=apply(T,a[i]);let m=9;for(let j=Math.max(0,i-win);j<=Math.min(n-1,i+win);j++){const e=(q[0]-b[j][0])**2+(q[1]-b[j][1])**2;if(e<m)m=e}s+=Math.min(m,.02)}return Math.sqrt(s/n)}
// is this the same physical piece? returns best distance and rotation
function same(a,b){let best={d:9,s:0};for(let s=0;s<4;s++){if([0,1,2,3].some(i=>a.types[i]!=b.types[(s+i)%4]))continue;const d=dist(cat(a.sides,0,4),cat(b.sides,s,4));if(d<best.d)best={d,s}}return best}
// ---- gap edge ----
// local white/dark threshold so shadows don't move the edge
function localT(d){const {w,h,mask}=d,B=d.f.B,g=48,gw=Math.ceil(w/g),gh=Math.ceil(h/g),a=new Float32Array(gw*gh),b=new Float32Array(gw*gh);
  for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const u=[],v=[];for(let y=Math.max(0,j*g-g/2);y<Math.min(h,(j+1)*g+g/2);y+=3)for(let x=Math.max(0,i*g-g/2);x<Math.min(w,(i+1)*g+g/2);x+=3){const k=y*w+x;(mask[k]?u:v).push(B[k])}
    a[j*gw+i]=u.length>20?med(u):-1;b[j*gw+i]=v.length>20?med(v):-1}
  const T=new Float32Array(gw*gh);for(let i=0;i<gw*gh;i++)T[i]=a[i]<0?90:b[i]<0?a[i]*.6:(a[i]+b[i])/2;
  return (x,y)=>{const u=Math.min(gw-1.001,Math.max(0,x/g-.5)),v=Math.min(gh-1.001,Math.max(0,y/g-.5)),i=u|0,j=v|0,p=u-i,q=v-j,k=j*gw+i;return (T[k]*(1-p)+T[k+1]*p)*(1-q)+(T[k+gw]*(1-p)+T[k+gw+1]*p)*q}}
// tabs (+1) and sockets (-1) on a dense outline: places where the outline pinches
function pinches(c,closed,step){ // c evenly spaced by step (piece units)
  const n=c.length,out=[],lo=Math.round(.38/step),hi=Math.round(1.05/step);
  const best=new Array(n);
  for(let i=0;i<n;i++){let m=9,bj=-1;for(let k=lo;k<=hi;k++){let j=i+k;if(j>=n){if(!closed)break;j-=n}const e=hyp(c[j][0]-c[i][0],c[j][1]-c[i][1]);if(e<m){m=e;bj=k}}best[i]=[m,bj]}
  const r=Math.round(.12/step);
  for(let i=0;i<n;i++){const [m,k]=best[i];if(m>.36||m<.08||k<=lo||k>=hi)continue;let ok=1;for(let q=-r;q<=r&&ok;q++){let j=i+q;if(j<0||j>=n){if(!closed)continue;j=(j+n)%n}if(best[j][0]<m||(best[j][0]==m&&q<0))ok=0}if(!ok)continue;
    const a=c[i],b=c[(i+k)%n];let ar=0,gx=0,gy=0,pv=b;for(let t=0;t<=k;t++){const p=c[(i+t)%n];ar+=pv[0]*p[1]-p[0]*pv[1];gx+=p[0];gy+=p[1];pv=p}
    ar/=2;if(Math.abs(ar)<.035||Math.abs(ar)>.2)continue;gx/=k+1;gy/=k+1;const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
    out.push({i,k,sign:ar>0?1:-1,x:mx,y:my,ang:Math.atan2(gy-my,gx-mx),lx:gx,ly:gy,neck:m});}
  return out;
}
function gapEdges(d,cal){
  const {w,h,lab,f}=d,T=localT(d),ids=new Set(d.regions.map(r=>r.id)),step=.02,res=[];
  if(!ids.size)return res;
  const loops=contours((x,y)=>{const i=y*w+x;if(lab[i]&&!ids.has(lab[i]))return -1;return f.B[i]>f.R[i]*.5?f.B[i]-T(x,y):-1},0,0,w-1,h-1);
  for(const l of loops){ if(l.length<cal.unit*2)continue;
    // cut where the outline runs along the photo border
    const inb=p=>p[0]<4||p[1]<4||p[0]>w-5||p[1]>h-5;let runs=[];const st=l.findIndex(inb);
    if(st<0)runs=[{p:l,closed:true}];else{let cur=[];for(let i=1;i<=l.length;i++){const p=l[(st+i)%l.length];if(inb(p)){if(cur.length>cal.unit)runs.push({p:cur});cur=[]}else cur.push(p)}if(cur.length>cal.unit)runs.push({p:cur})}
    for(const r of runs){const m=r.p.map(cal.map);let L=0;for(let i=1;i<m.length;i++)L+=hyp(m[i][0]-m[i-1][0],m[i][1]-m[i-1][1]);const n=Math.round(L/step);if(n<60)continue;
      const c=resample(m,n,!!r.closed),px=resample(r.p,n,!!r.closed);res.push({c,px,closed:!!r.closed,feat:pinches(c,!!r.closed,step)})}}
  return res;
}
function hash(edges){const G=.1,m=new Map();edges.forEach((e,k)=>e.c.forEach((p,i)=>{const n=e.c.length,a=e.c[(i+n-1)%n],b=e.c[(i+1)%n],l=hyp(b[0]-a[0],b[1]-a[1])||1,key=Math.floor(p[0]/G)*10007+Math.floor(p[1]/G);
    let v=m.get(key);if(!v)m.set(key,v=[]);v.push([p[0],p[1],(b[1]-a[1])/l,-(b[0]-a[0])/l,k,i])}));
  return (x,y,R=.1)=>{let b=null,bd=R*R;const gx=Math.floor(x/G),gy=Math.floor(y/G);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const v=m.get((gx+i)*10007+gy+j);if(v)for(const p of v){const e=(p[0]-x)**2+(p[1]-y)**2;if(e<bd){bd=e;b=p}}}return b&&{p:b,d:Math.sqrt(bd)}}}
// features of a piece side in its own frame
function sideFeat(side){const c=resample(side,Math.max(40,Math.round(1.7/.02)),false);let L=0;for(let i=1;i<c.length;i++)L+=hyp(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]);const f=pinches(c,false,L/(c.length-1));return f.sort((a,b)=>a.neck-b.neck)[0]}
function prep(sh){if(!sh.feat)sh.feat=sh.sides.map(sideFeat);return sh}
// try piece side s in gap feature g
function fit(sh,s,g,near){
  const pf=sh.feat[s];if(!pf||pf.sign!=-g.sign)return null;
  const t=g.ang-pf.ang,C=Math.cos(t),S=Math.sin(t);let T={t,C,S,k:1,x:g.x-C*pf.x+S*pf.y,y:g.y-S*pf.x-C*pf.y};
  const ap=(T,p)=>[T.k*(T.C*p[0]-T.S*p[1])+T.x,T.k*(T.S*p[0]+T.C*p[1])+T.y];
  let use=[s],kerf=0,r=9,parts;
  for(let it=0;it<9;it++){
    if(it==3||it==6){use=[s];for(let o=0;o<4;o++)if(o!=s){let c=0,n=0;for(let i=5;i<55;i+=3){const q=ap(T,sh.sides[o][i]);n++;if(near(q[0],q[1],it==3?.09:.06))c++}if(c/n>.85)use.push(o)}}
    const a=[],b=[],off=[];let e2=0,n=0;parts=[];
    for(const o of use){let se=0,sn=0;for(let i=4;i<56;i++){const q=ap(T,sh.sides[o][i]),m=near(q[0],q[1],.1);n++;sn++;if(!m){e2+=.01;se+=.01;continue}
      // allow a uniform cutting/lighting gap along the edge normal
      const nn=(q[0]-m.p[0])*m.p[2]+(q[1]-m.p[1])*m.p[3];off.push(nn);
      a.push(sh.sides[o][i]);b.push([m.p[0]+kerf*m.p[2],m.p[1]+kerf*m.p[3]]);
      const e=(q[0]-m.p[0]-kerf*m.p[2])**2+(q[1]-m.p[1]-kerf*m.p[3])**2;e2+=e;se+=e}
      parts.push(Math.sqrt(se/sn))}
    r=Math.sqrt(e2/n);if(a.length<n*.6||r>.09)return null;
    kerf=Math.max(-.03,Math.min(.03,med(off)));
    // similarity with limited scale
    const R=rigid(a,b);let num=0,den=0;const m=p=>p.reduce((s,q)=>[s[0]+q[0]/p.length,s[1]+q[1]/p.length],[0,0]),A=m(a),Bm=m(b);
    for(let i=0;i<a.length;i++){const u=a[i][0]-A[0],v=a[i][1]-A[1],x=R.C*u-R.S*v,y=R.S*u+R.C*v;num+=x*(b[i][0]-Bm[0])+y*(b[i][1]-Bm[1]);den+=x*x+y*y}
    const k=Math.max(.95,Math.min(1.05,num/den));T={t:R.t,C:R.C,S:R.S,k,x:Bm[0]-k*(R.C*A[0]-R.S*A[1]),y:Bm[1]-k*(R.S*A[0]+R.C*A[1])};
  }
  return {r,use,T,kerf,parts,ap:p=>ap(T,p)};
}
// rank library pieces for each gap feature. inside(x,y): is this spot already covered (piece units)?
function solve(edges,lib,inside,only){
  const near=hash(edges),out=[];
  edges.forEach((e,k)=>e.feat.forEach(g=>{if(only&&!only(g))return;const c=[];
    for(const sh of lib){prep(sh);let b=null;for(let s=0;s<4;s++){const m=fit(sh,s,g,near);if(!m)continue;
        let hit=0,n=0;for(let o=0;o<4;o++)if(!m.use.includes(o))for(let i=6;i<54;i+=4){const q=m.ap(sh.sides[o][i]);n++;if(inside(q[0],q[1]))hit++}
        m.hit=n?hit/n:0;if(m.hit>.12)continue;m.score=m.r*(m.use.length>1?.8:1);m.s=s;if(!b||m.score<b.score)b=m}
      if(b)c.push({sh,...b})}
    c.sort((a,b)=>a.score-b.score);const e0=edges[k];const px=e0.px[(g.i+(g.k>>1))%e0.px.length];out.push({g,px,c})}));
  return out;
}
function unmapper(cal,w,h){ // numeric inverse of cal.map
  const J=(p)=>{const a=cal.map(p),b=cal.map([p[0]+1,p[1]]),c=cal.map([p[0],p[1]+1]);return [a,b[0]-a[0],b[1]-a[1],c[0]-a[0],c[1]-a[1]]};
  return q=>{let p=[w/2,h/2];for(let i=0;i<5;i++){const [a,A,C,B,D]=J(p),dx=q[0]-a[0],dy=q[1]-a[1],t=A*D-B*C;p=[p[0]+(D*dx-B*dy)/t,p[1]+(A*dy-C*dx)/t]}return p}}
function gapSolve(d,cal,lib,only){const E=gapEdges(d,cal),un=unmapper(cal,d.w,d.h),ids=new Set(d.regions.map(r=>r.id));
  const inside=(x,y)=>{const p=un([x,y]),X=Math.round(p[0]),Y=Math.round(p[1]);if(X<0||Y<0||X>=d.w||Y>=d.h)return 0;return ids.has(d.lab[Y*d.w+X])};
  return {edges:E,un,res:solve(E,lib,inside,only)}}
// ---- one-call helpers used by the app ----
// A piece only counts if wood surrounds it and its outline is clean
function clean(d){const {w,h,lab}=d,rough=p=>{let L=0;const c=p.raw;for(let i=1;i<c.length;i++)L+=hyp(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]);return p.ro=L/Math.sqrt(p.area)};
  const m=d.pieces.length?med(d.pieces.map(rough)):0;
  d.pieces=d.pieces.filter(p=>{if(rough(p)>m*1.12)return false;let t=0;const n=p.out.length;for(let i=0;i<n;i++){const a=p.out[(i+n-2)%n],b=p.out[(i+2)%n],l=hyp(b[0]-a[0],b[1]-a[1])||1,x=Math.round(p.out[i][0]+(b[1]-a[1])/l*4),y=Math.round(p.out[i][1]-(b[0]-a[0])/l*4);if(x>=0&&y>=0&&x<w&&y<h){const v=lab[y*w+x];if(v&&v!=p.c.id)t++}}return t/n<.13});
  return d}
function analyse(img){const d=clean(detect(img)),cal=calibrate(d.pieces,d.w,d.h);return {d,cal,shapes:shapes(d,cal)}}
// no loose pieces in view: take the scale from the width of the tabs
function guessScale(d,cal,lib,start){const L=[];for(const s of lib){prep(s);s.feat.forEach(f=>f&&L.push(f.neck))}const want=med(L);let u=start||Math.max(d.w,d.h)/20;const R=rectifier(0,0,d.w,d.h,.751*Math.max(d.w,d.h));
  const mk=u=>({tx:0,ty:0,unit:u,guess:true,map:p=>{const q=R(p);return [q[0]/u,q[1]/u]}});
  for(let i=0;i<4;i++){const f=gapEdges(d,mk(u)).flatMap(e=>e.feat.map(g=>g.neck));if(f.length<3)break;u*=Math.max(.7,Math.min(1.4,med(f)/want))}return mk(u)}
// centre of the empty spot a gap feature belongs to
function spot(g){const s=g.sign>0?1:-1;return [g.x+Math.cos(g.ang)*.5*s,g.y+Math.sin(g.ang)*.5*s]}
// opt.tap [x,y] px: look at that place only (one known edge is enough); otherwise corner spots with 2+ known edges
function suggest(d,cal,lib,opt={}){
  const un=unmapper(cal,d.w,d.h),ids=new Set(d.regions.map(r=>r.id)),E=gapEdges(d,cal);
  const inside=(x,y)=>{const p=un([x,y]),X=Math.round(p[0]),Y=Math.round(p[1]);return X<0||Y<0||X>=d.w||Y>=d.h?false:ids.has(d.lab[Y*d.w+X])};
  let F=E.flatMap(e=>e.feat).map(g=>({g,c:spot(g)})).filter(o=>!inside(...o.c));
  const slots=[];
  for(const a of F)for(const b of F){if(a===b||slots.some(s=>s.f.includes(a.g)&&s.f.includes(b.g)))continue;
    if(hyp(a.c[0]-b.c[0],a.c[1]-b.c[1])>.38)continue;const oa=a.g.ang+(a.g.sign>0?0:Math.PI),ob=b.g.ang+(b.g.sign>0?0:Math.PI);if(Math.cos(oa-ob)>.5)continue;
    slots.push({f:[a.g,b.g],c:[(a.c[0]+b.c[0])/2,(a.c[1]+b.c[1])/2]})}
  if(opt.tap){const t=cal.map(opt.tap),near=slots.map(s=>({s,d:hyp(s.c[0]-t[0],s.c[1]-t[1])})).sort((a,b)=>a.d-b.d)[0];
    if(near&&near.d<.6){slots.length=0;slots.push(near.s)}else{const o=F.map(o=>({o,d:hyp(o.c[0]-t[0],o.c[1]-t[1])})).sort((a,b)=>a.d-b.d)[0];slots.length=0;if(o&&o.d<1.2)slots.push({f:[o.o.g],c:o.o.c})}}
  if(opt.around){const t=cal.map(opt.around),D=s=>hyp(s.c[0]-t[0],s.c[1]-t[1]);slots.sort((a,b)=>D(a)-D(b));slots.length=Math.min(slots.length,opt.max||5)}
  const nearF=hash(E),out=[];
  // cheap check: would the piece's second tab land on the second known edge?
  const plausible=(sh,k,g,o)=>{const a=sh.feat[k];if(!a||a.sign!=-g.sign)return false;const t=g.ang-a.ang,C=Math.cos(t),S=Math.sin(t);
    for(let j=0;j<4;j++){const b=sh.feat[j];if(j==k||!b||b.sign!=-o.sign)continue;const x=b.x-a.x,y=b.y-a.y;if(hyp(g.x+C*x-S*y-o.x,g.y+S*x+C*y-o.y)<.3)return true}return false};
  for(const s of slots){const two=s.f.length>1,cs=[];
    for(const sh of lib){prep(sh);let b=null;for(const g of s.f)for(let k=0;k<4;k++){if(two&&!plausible(sh,k,g,g===s.f[0]?s.f[1]:s.f[0]))continue;const m=fit(sh,k,g,nearF);if(!m||(two&&m.use.length<2))continue;
        let hit=0,n=0;for(let o=0;o<4;o++)if(!m.use.includes(o))for(let i=6;i<54;i+=4){const q=m.ap(sh.sides[o][i]);n++;if(inside(q[0],q[1]))hit++}
        if(n&&hit/n>.12)continue;m.score=Math.max(...m.parts)*.5+m.r*.5;if(!b||m.score<b.score)b=m}
      if(b&&b.score<(two?.018:.012))cs.push({id:sh.id,score:b.score,sides:b.use.length,outline:sh.sides.flat().map(p=>un(b.ap(p)))})}
    if(!cs.length)continue;cs.sort((a,b)=>a.score-b.score);
    const margin=cs[1]?cs[1].score/cs[0].score:2;
    out.push({px:un(s.c),two,cands:cs.slice(0,8),margin,strong:two&&cs[0].score<.0115&&margin>1.2})}
  // outline of the puzzle, for the map
  const lines=E.filter(e=>e.c.length*.02>6).map(e=>e.c.filter((_,i)=>i%5==0));
  // one entry per spot
  out.sort((a,b)=>(b.strong-a.strong)||a.cands[0].score-b.cands[0].score);
  const res=out.filter((o,i)=>!out.slice(0,i).some(p=>hyp(p.px[0]-o.px[0],p.px[1]-o.px[1])<cal.unit*.5));res.lines=lines;return res;
}
// ---- map of the table ----
const centre=sides=>{let x=0,y=0,n=0;for(const s of sides)for(const p of s){x+=p[0];y+=p[1];n++}return [x/n,y/n]};
// transform a->b supported by most pairs; ignores pieces that were moved
function agree(a,b,tol=.5){let best=null;const n=a.length;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    const da=hyp(a[i][0]-a[j][0],a[i][1]-a[j][1]),db=hyp(b[i][0]-b[j][0],b[i][1]-b[j][1]);if(da<1||Math.abs(da-db)>tol)continue;
    const T=rigid([a[i],a[j]],[b[i],b[j]]),k=[];for(let q=0;q<n;q++){const p=apply(T,a[q]);if(hyp(p[0]-b[q][0],p[1]-b[q][1])<tol)k.push(q)}
    if(!best||k.length>best.length)best=k}
  if(!best||best.length<3||best.length<n*.4)return null;return rigid(best.map(i=>a[i]),best.map(i=>b[i]))}
// seen: [{piece,sides}] of one photo. Puts them on the shared map and returns the photo's pose
function place(lib,seen,fresh){
  const C=seen.map(s=>centre(s.sides)),by=new Map();seen.forEach((s,i)=>{if(s.piece.map){const k=s.piece.map.isl;if(!by.has(k))by.set(k,[]);by.get(k).push(i)}});
  let T={C:1,S:0,x:0,y:0},isl=fresh;const groups=[...by].filter(g=>g[1].length>2).sort((a,b)=>b[1].length-a[1].length);let main=null;
  for(const [k,ix] of groups){const at=i=>[seen[i].piece.map.x,seen[i].piece.map.y];
    if(main===null){const t=agree(ix.map(i=>C[i]),ix.map(at));if(t){T=t;isl=main=k}}
    else{const t=agree(ix.map(at),ix.map(i=>apply(T,C[i])));if(t)for(const p of lib)if(p.map&&p.map.isl==k){const q=apply(t,[p.map.x,p.map.y]);p.map={isl,x:q[0],y:q[1],o:p.map.o.map(v=>apply(t,v))}}}}
  seen.forEach((s,i)=>{const q=apply(T,C[i]);s.piece.map={isl,x:q[0],y:q[1],o:s.sides.flat().filter((_,j)=>j%4==0).map(p=>apply(T,p))}});
  return {T,isl};
}
// Detect single pieces and big white regions
function detect(img,opt={}){
  const f=blueRed(img),{w,h,B,R}=f,n=w*h,mask=new Uint8Array(n);
  for(let i=0;i<n;i++)mask[i]=B[i]>(opt.minB||75)&&B[i]>R[i]*(opt.ratio||.66)?1:0;
  const first=components(mask,w,h,n*.0003),lab=first.lab;
  const list=split(first,mask,w,h,n);
  const cl=[],regions=[];
  for(const c of list){
    if(c.a>n*.02){regions.push(c);}
    const s=[],bg=[];const pad=6,X0=Math.max(0,c.x0-pad),Y0=Math.max(0,c.y0-pad),X1=Math.min(w-1,c.x1+pad),Y1=Math.min(h-1,c.y1+pad);
    const step=c.a>20000?5:2;
    for(let y=Y0;y<=Y1;y+=step)for(let x=X0;x<=X1;x+=step){const i=y*w+x;if(lab[i]==c.id)s.push(B[i]);else if(!mask[i])bg.push(B[i])}
    c.I=med(s);c.K=bg.length?med(bg):40;c.T=c.K+(c.I-c.K)*.5;
    if(c.edge||c.a>n*.02)continue;
    cl.push(c);
  }
  const grab=(c,T)=>{const g=contours((x,y)=>{const i=y*w+x;return (lab[i]&&lab[i]!=c.id)?-1:B[i]-T},Math.max(0,c.x0-8),Math.max(0,c.y0-8),Math.min(w-1,c.x1+8),Math.min(h-1,c.y1+8));return g};
  const pieces=[],blobs=[];
  const tryLoop=(l,c)=>{const o=resample(l,240),q=corners(o);if(!q||q.s>1.2)return null;
    return {raw:l,out:o,q:q.q,cs:q.s,area:area(l),c}};
  for(const c of cl){const ls=grab(c,c.T).filter(l=>area(l)>n*.0003);let got=0;
    for(const l of ls){const p=tryLoop(l,c);if(p){pieces.push(p);got=1}}
    if(!got)blobs.push(c)}
  // drop size outliers (joined pairs, etc.)
  if(pieces.length>2){const m=med(pieces.map(p=>p.area));for(let i=pieces.length;i--;)if(pieces[i].area>1.6*m||pieces[i].area<.55*m){blobs.push(pieces[i].c);pieces.splice(i,1)}}
  return {f,mask,lab,pieces,blobs,regions,w,h};
}
root.PZ={blueRed,blur,components,contours,area,resample,corners,sideInfo,detect,med,calibrate,rectifier,rigid,apply,shapes,cat,dist,same,gapEdges,gapSolve,solve,fit,prep,pinches,analyse,suggest,guessScale,place,agree};
})(typeof module!=='undefined'?module.exports:self);
