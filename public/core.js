// Puzzle vision core: runs in the browser and in Node (tests).
(function(root){
const hyp=Math.hypot;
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
  const nx=new Int32Array(W*H*2).fill(-1),order=[]; const K=(x,y,d)=>(y*W+x)*2+d;
  const P=k=>{const d=k&1,i=k>>1,x=i%W,y=(i/W)|0,a=v[i],b=v[d?i+W:i+1],t=a/(a-b);return d?[x+x0,y+y0+t]:[x+x0+t,y+y0]};
  for(let y=0;y<H-1;y++)for(let x=0;x<W-1;x++){const i=y*W+x;
    const c=(v[i]>0?1:0)|(v[i+1]>0?2:0)|(v[i+W+1]>0?4:0)|(v[i+W]>0?8:0);if(c==0||c==15)continue;
    const T=K(x,y,0),Rr=K(x+1,y,1),Bo=K(x,y+1,0),L=K(x,y,1);
    let S;switch(c){case 1:S=[L,T];break;case 2:S=[T,Rr];break;case 3:S=[L,Rr];break;case 4:S=[Rr,Bo];break;case 5:S=[L,T,Rr,Bo];break;case 6:S=[T,Bo];break;case 7:S=[L,Bo];break;case 8:S=[Bo,L];break;case 9:S=[Bo,T];break;case 10:S=[T,Rr,Bo,L];break;case 11:S=[Bo,Rr];break;case 12:S=[Rr,L];break;case 13:S=[Rr,T];break;default:S=[T,L]}
    for(let q=0;q<S.length;q+=2){nx[S[q]]=S[q+1];order.push(S[q])}}
  const loops=[];
  for(const s of order){if(nx[s]<0)continue;let k=s;const L=[];while(nx[k]>=0){L.push(P(k));const n=nx[k];nx[k]=-1;k=n}if(L.length>30)loops.push(L.reverse())}
  return loops; // inside on the right-hand side; clockwise on screen => positive area
}
const area=p=>{let s=0;for(let i=0,j=p.length-1;i<p.length;j=i++)s+=p[j][0]*p[i][1]-p[i][0]*p[j][1];return s/2};
function resample(p,n,closed=true){
  const m=p.length,c=[0];for(let i=1;i<m+(closed?1:0);i++){const a=p[i-1],b=p[i%m];c.push(c[i-1]+hyp(b[0]-a[0],b[1]-a[1]))}
  const T=c[c.length-1],o=[];let k=0;
  for(let i=0;i<n;i++){const s=T*i/(closed?n:n-1);while(k<c.length-2&&c[k+1]<s)k++;const t=(s-c[k])/((c[k+1]-c[k])||1),a=p[k],b=p[(k+1)%m];o.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}
  return o;
}
const med=a=>{a=Float64Array.from(a).sort();return a[a.length>>1]};
// median of 0..255 values without sorting
const bin=new Uint32Array(256);function medByte(a){if(!a.length)return;bin.fill(0);for(let i=0;i<a.length;i++)bin[a[i]|0]++;let h=a.length>>1,k=0;while((h-=bin[k])>=0)k++;return k+.5}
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
    if(bad)continue;for(const l of L){if(l<.6||l>1.65)bad=1}if(bad)continue;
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
// usual size of a single piece
function usual(list,n){let a=list.filter(c=>!c.edge&&c.a<n*.03&&c.a>n*.0008).map(c=>c.a).sort((a,b)=>a-b);a=a.filter(v=>v>.25*a[a.length*.75|0]);return a.length>3?a[a.length*.4|0]:0}
// Pull apart pieces that only touch: erode, label, grow back
function split(first,mask,w,h,n){
  const lab=first.lab,out=[];let next=1e6;
  const typ=usual(first.list,n)||n*.003;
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
    // parts that share a long seam are joined pieces, not pieces that merely touch
    const up=new Map(k.list.map(o=>[o.id,o.id])),root=i=>{while(up.get(i)!=i)i=up.get(i);return i},seam=new Map();
    for(let i=0;i<W*H-W;i++)if(L[i])for(const j of [i+1,i+W])if(L[j]&&L[j]!=L[i]){const q=Math.min(L[i],L[j])*1e5+Math.max(L[i],L[j]);seam.set(q,(seam.get(q)||0)+1)}
    for(const [q,v] of seam)if(v>.65*Math.sqrt(typ))up.set(root(q%1e5),root(Math.floor(q/1e5)));
    for(let i=0;i<W*H;i++)if(L[i])L[i]=root(L[i]);
    const m=new Map(k.list.filter(o=>root(o.id)==o.id).map(o=>[o.id,{id:next++,a:0,x0:w,x1:0,y0:h,y1:0,split:true}]));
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
function calibrate(pieces,w,h,prior=0){
  const few=Math.max(1,Math.min(10,(20/Math.max(1,pieces.length))**2)); // few pieces say little about the angle: stay closer to straight down
  const f=.751*Math.max(w,h),Q=pieces.map(p=>p.q.map(i=>p.out[i]));
  const cost=(a,b,full)=>{const R=rectifier(a,b,w,h,f),A=[],E=[];let c=0;
    for(const q0 of Q){const q=q0.map(R),d=i=>hyp(q[(i+1)%4][0]-q[i][0],q[(i+1)%4][1]-q[i][1]);
      const u=(d(0)+d(2))/2,v=(d(1)+d(3))/2;A.push(Math.log(area(q)));E.push(Math.abs(Math.log(u/v)));
      const m=i=>[(q[i][0]+q[(i+1)%4][0])/2,(q[i][1]+q[(i+1)%4][1])/2],a0=m(0),a2=m(2),b1=m(1),b3=m(3);
      const U=[a2[0]-a0[0],a2[1]-a0[1]],V=[b3[0]-b1[0],b3[1]-b1[1]];c+=Math.min(.02,((U[0]*V[0]+U[1]*V[1])/hyp(...U)/hyp(...V))**2)}
    const ma=med(A),me=med(E);let s=c*2;for(const x of A)s+=Math.min(.03,(x-ma)**2);for(const x of E)s+=Math.min(.02,(x-me)**2);
    if(full)return Math.exp(ma/2);
    return s+(prior||.03*few)*(a*a+b*b)};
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
  return d.pieces.map((p,i)=>{const c2=resample(p.raw,480),o=c2.map(cal.map),near=p.q.map(k=>{let b=0,m=1e9;c2.forEach((v,j)=>{const e=hyp(v[0]-p.out[k][0],v[1]-p.out[k][1]);if(e<m){m=e;b=j}});return b});
    const sides=near.map((a,s)=>{const n=(near[(s+1)%4]-a+480)%480,L=[];for(let j=0;j<=n;j++)L.push(o[(a+j)%480]);return resample(L,60,false)});
    const spx=near.map((a,s)=>{const n=(near[(s+1)%4]-a+480)%480,L=[];for(let j=0;j<=n;j++)L.push(c2[(a+j)%480]);return resample(L,60,false)});
    return {i,cs:p.cs,px:p.out,spx,cx:p.out.reduce((s,q)=>s+q[0],0)/240,cy:p.out.reduce((s,q)=>s+q[1],0)/240,sides,types:sides.map(s=>sideInfo(s).type)}});
}
const cat=(sides,s,k)=>{let o=[];for(let i=0;i<k;i++)o=o.concat(sides[(s+i)%sides.length]);return o};
function dist(a,b,win=5){const T=rigid(a,b);let s=0;const n=a.length;for(let i=0;i<n;i++){const q=apply(T,a[i]);let m=9;for(let j=Math.max(0,i-win);j<=Math.min(n-1,i+win);j++){const e=(q[0]-b[j][0])**2+(q[1]-b[j][1])**2;if(e<m)m=e}s+=Math.min(m,.02)}return Math.sqrt(s/n)}
// is this the same physical piece? returns best distance and rotation
function same(a,b){let best={d:9,s:0};const N=a.sides.length;if(b.sides.length!=N)return best;if(N>4)return sameGroup(a,b);for(let s=0;s<N;s++){if(a.types.some((t,i)=>t!=b.types[(s+i)%N]))continue;let q=0;for(let i=0;i<N&&q<.09;i++){const A=sig(a),B=sig(b);q=Math.max(q,Math.abs(A[i][0]-B[(s+i)%N][0]),Math.abs(A[i][1]-B[(s+i)%N][1]))}if(q>=.09)continue;
    const d=dist(cat(a.sides,0,N),cat(b.sides,s,N));if(d<best.d)best={d,s}}return best}
// joined pieces: line up all tabs, then compare the outlines
function sameGroup(a,b){prep(a);prep(b);const N=a.sides.length;let best={d:9,s:0};if([...a.feat,...b.feat].some(f=>!f))return best;const pts=(q,s)=>{const o=[];for(let i=0;i<N;i++){const f=q.feat[(i+s)%N];o.push([f.x,f.y],[f.lx,f.ly])}return o},B=b.sides.flat();
  for(let s=0;s<N;s++){if(a.types.some((t,i)=>t!=b.types[(s+i)%N]))continue;const P=pts(a,0),Q=pts(b,s),T=rigid(P,Q);let e=0;P.forEach((p,i)=>{const q=apply(T,p);e+=(q[0]-Q[i][0])**2+(q[1]-Q[i][1])**2});if(Math.sqrt(e/P.length)>.16)continue;
    const A=a.sides.flat().filter((_,i)=>i%4==1),near=T=>A.map(p=>{const q=apply(T,p);let m=9,n=B[0];for(const v of B){const z=(v[0]-q[0])**2+(v[1]-q[1])**2;if(z<m){m=z;n=v}}return [n,m]});
    const T2=rigid(A,near(T).map(x=>x[0])),d=Math.sqrt(near(T2).reduce((t,x)=>t+Math.min(.02,x[1]),0)/A.length);if(d<best.d)best={d,s}}
  return best}
// side length and tab height, for quick rejection
function sig(p){return p.sg||(p.sg=p.sides.map(s=>{const a=s[0],b=s[59],L=hyp(b[0]-a[0],b[1]-a[1]);let m=0;for(const q of s){const h=((q[0]-a[0])*(b[1]-a[1])-(q[1]-a[1])*(b[0]-a[0]))/L;if(Math.abs(h)>Math.abs(m))m=h}return [L,m]}))}
// ---- gap edge ----
// local white/dark threshold so shadows don't move the edge
function localT(d){const {w,h,mask}=d,B=d.f.B,g=48,gw=Math.ceil(w/g),gh=Math.ceil(h/g),a=new Float32Array(gw*gh),b=new Float32Array(gw*gh);
  for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const u=[],v=[];for(let y=Math.max(0,j*g-g/2);y<Math.min(h,(j+1)*g+g/2);y+=3)for(let x=Math.max(0,i*g-g/2);x<Math.min(w,(i+1)*g+g/2);x+=3){const k=y*w+x;(mask[k]?u:v).push(B[k])}
    a[j*gw+i]=u.length>20?medByte(u):-1;b[j*gw+i]=v.length>20?medByte(v):-1}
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
  const loops=contours((x,y)=>{const i=y*w+x;if(lab[i]&&!ids.has(lab[i]))return -1;return f.B[i]-T(x,y)},0,0,w-1,h-1);
  for(const l of loops){ if(l.length<cal.unit*2)continue;
    // cut where the outline runs along the photo border
    const inb=p=>p[0]<4||p[1]<4||p[0]>w-5||p[1]>h-5;let runs=[];const st=l.findIndex(inb);
    if(st<0)runs=[{p:l,closed:true}];else{let cur=[];for(let i=1;i<=l.length;i++){const p=l[(st+i)%l.length];if(inb(p)){if(cur.length>cal.unit)runs.push({p:cur});cur=[]}else cur.push(p)}if(cur.length>cal.unit)runs.push({p:cur})}
    for(const r of runs){const m=r.p.map(cal.map);let L=0;for(let i=1;i<m.length;i++)L+=hyp(m[i][0]-m[i-1][0],m[i][1]-m[i-1][1]);const n=Math.round(L/step);if(n<60)continue;
      const c=resample(m,n,!!r.closed),px=resample(r.p,n,!!r.closed);res.push({c,px,closed:!!r.closed,feat:(P=>P.concat(tabs(c,step,!!r.closed).map(g=>feature(c,g)).filter(g=>!P.some(h=>h.sign==g.sign&&Math.hypot(h.x-g.x,h.y-g.y)<.15))))(pinches(c,!!r.closed,step))})}}
  return res;
}
// raster of the nearest edge point, only around the spots of interest
const GR=.03,REACH=.13;
function raster(edges,spots,reach=1.4){ // reach: how far a piece can extend from the spot
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const c of spots){x0=Math.min(x0,c[0]);y0=Math.min(y0,c[1]);x1=Math.max(x1,c[0]);y1=Math.max(y1,c[1])}
  x0-=reach+.1;y0-=reach+.1;x1+=reach+.1;y1+=reach+.1;const W=Math.ceil((x1-x0)/GR)+1,H=Math.ceil((y1-y0)/GR)+1,at=new Int32Array(W*H).fill(-1),dd=new Float32Array(W*H).fill(9),P=[],k=Math.ceil(REACH/GR);
  const ok=p=>{for(const c of spots)if(Math.abs(p[0]-c[0])<reach&&Math.abs(p[1]-c[1])<reach)return true;return false};
  for(const e of edges){const c=e.c,n=c.length;for(let i=0;i<n;i++){const p=c[i];if(p[0]<x0||p[1]<y0||p[0]>x1||p[1]>y1||!ok(p))continue;
    const a=c[(i+n-1)%n],b=c[(i+1)%n],l=hyp(b[0]-a[0],b[1]-a[1])||1,id=P.length/4;P.push(p[0],p[1],(b[1]-a[1])/l,-(b[0]-a[0])/l);
    const gx=Math.round((p[0]-x0)/GR),gy=Math.round((p[1]-y0)/GR);
    for(let v=Math.max(0,gy-k);v<=Math.min(H-1,gy+k);v++)for(let u=Math.max(0,gx-k);u<=Math.min(W-1,gx+k);u++){const d=(x0+u*GR-p[0])**2+(y0+v*GR-p[1])**2,j=v*W+u;if(d<dd[j]){dd[j]=d;at[j]=id}}}}
  const Q=Float64Array.from(P),N=Q.length/4;
  return {P:Q,find:(x,y)=>{const u=Math.round((x-x0)/GR),v=Math.round((y-y0)/GR);if(u<0||v<0||u>=W||v>=H)return -1;const j=at[v*W+u];if(j<0)return j;
    let b=j,m=9;for(let i=Math.max(0,j-4);i<=Math.min(N-1,j+4);i++){const d=(Q[4*i]-x)**2+(Q[4*i+1]-y)**2;if(d<m){m=d;b=i}}return b}};
}
// features of a piece side in its own frame
function sideFeat(side){const c=resample(side,Math.max(40,Math.round(1.7/.02)),false);let L=0;for(let i=1;i<c.length;i++)L+=hyp(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]);const f=pinches(c,false,L/(c.length-1));return f.sort((a,b)=>a.neck-b.neck)[0]}
function prep(sh){if(!sh.flat){if(!sh.feat)sh.feat=sh.sides.map(sideFeat);sh.flat=sh.sides.map(s=>Float64Array.from(s.flat()))}return sh}
// lay piece side s into gap feature g; o,k: second gap feature and the piece side that belongs there
function fit(sh,s,g,near,o,k){
  const pf=sh.feat[s];if(!pf||pf.sign!=-g.sign)return null;
  const P=near.P,find=near.find;let c,n,x0,y0; // x'=c*x-n*y+x0 (rotation and scale together)
  if(o){const q=sh.feat[k],R=rigid([[pf.x,pf.y],[pf.lx,pf.ly],[q.x,q.y],[q.lx,q.ly]],[[g.x,g.y],[g.lx,g.ly],[o.x,o.y],[o.lx,o.ly]]);c=R.C;n=R.S;x0=R.x;y0=R.y}
  else{const t=g.ang-pf.ang;c=Math.cos(t);n=Math.sin(t);x0=g.x-c*pf.x+n*pf.y;y0=g.y-n*pf.x-c*pf.y}
  let use=o?[s,k]:[s],kerf=0,parts=[];const steps=[4,3,2,1,1,1],wide=sh.sides.length>4?1.7:1,limit=[.075,.05,.035,.03,.03,.03]; // groups are longer, so a small angle error shows more
  for(let it=0;it<6;it++){const st=steps[it];
    if(it==2||it==4){use=[s];for(let j=0;j<sh.sides.length;j++)if(j!=s){const f=sh.flat[j];let h=0,m=0;for(let i=5;i<55;i+=3){const x=f[2*i],y=f[2*i+1],X=c*x-n*y+x0,Y=n*x+c*y+y0,id=find(X,Y);m++;if(id>=0&&(P[4*id]-X)**2+(P[4*id+1]-Y)**2<(it==2?.0064:.0036)*wide*wide)h++}if(h/m>.85)use.push(j)}
      if(o&&use.length<2)return null}
    let e2=0,cnt=0,m=0,ax=0,ay=0,bx=0,by=0,ox=0;const A=[],off=[];parts=[];
    for(const j of use){const f=sh.flat[j];let se=0,sn=0;for(let i=4;i<56;i+=st){const x=f[2*i],y=f[2*i+1],X=c*x-n*y+x0,Y=n*x+c*y+y0,id=find(X,Y);sn++;
        if(id<0){se+=.01;continue}const nx=P[4*id+2],ny=P[4*id+3],dx=X-P[4*id],dy=Y-P[4*id+1];const nn=dx*nx+dy*ny,e=(nn-kerf)**2+Math.max(0,Math.abs(dx*ny-dy*nx)-.011)**2;if(e>.01){se+=.01;continue}
        se+=e;off.push(nn);const u=X-(nn-kerf)*nx,v=Y-(nn-kerf)*ny;A.push(x,y,u,v);ax+=x;ay+=y;bx+=u;by+=v;m++}
      e2+=se;cnt+=sn;parts.push(Math.sqrt(se/sn))}
    const r=Math.sqrt(e2/cnt);if(m<cnt*.6||r>limit[it]*wide)return null;
    if(it==5)return {r,use,parts,kerf,ap:p=>[c*p[0]-n*p[1]+x0,n*p[0]+c*p[1]+y0]};
    if(it)kerf=Math.max(-.03,Math.min(.03,med(off)));
    ax/=m;ay/=m;bx/=m;by/=m;let sc=0,ss=0,q=0;for(let i=0;i<A.length;i+=4){const x=A[i]-ax,y=A[i+1]-ay,u=A[i+2]-bx,v=A[i+3]-by;sc+=x*u+y*v;ss+=x*v-y*u;q+=x*x+y*y}
    const l=hyp(sc,ss),z=Math.max(.95,Math.min(1.05,l/q));c=z*sc/l;n=z*ss/l;x0=bx-c*ax+n*ay;y0=by-n*ax-c*ay;
  }
}
// final adjustment of a good candidate: allow a slight stretch, which is what a small
// error in the camera angle looks like. The stretch is held back so wrong pieces gain little.
function polish(sh,m,near,strain=.02){
  const P=near.P,pts=[];for(const j of m.use)for(let i=4;i<56;i++)pts.push([...m.ap(sh.sides[j][i]),j]);
  let cx=0,cy=0;for(const p of pts){cx+=p[0]/pts.length;cy+=p[1]/pts.length}
  let a=[0,0,0,0,0,0,m.kerf];const at=(x,y)=>[x+a[0]*(x-cx)+a[1]*(y-cy)+a[4],y+a[2]*(x-cx)+a[3]*(y-cy)+a[5]];let parts,r;
  for(let it=0;it<4;it++){const M=Array.from({length:7},()=>new Float64Array(8)),e={};
    for(const [x,y,j] of pts){const [X,Y]=at(x,y),id=near.find(X,Y),o=e[j]||(e[j]=[0,0]);o[1]++;if(id<0){o[0]+=.01;continue}
      const nx=P[4*id+2],ny=P[4*id+3],dx=X-P[4*id],dy=Y-P[4*id+1],q=dx*nx+dy*ny-a[6],t=Math.max(0,Math.abs(dx*ny-dy*nx)-.011),d=q*q+t*t;o[0]+=Math.min(.01,d);if(d>.0016)continue;
      const u=x-cx,v=y-cy,g=[nx*u,nx*v,ny*u,ny*v,nx,ny,-1];for(let i=0;i<7;i++){for(let k=0;k<7;k++)M[i][k]+=g[i]*g[k];M[i][7]-=g[i]*q}}
    parts=Object.values(e).map(o=>Math.sqrt(o[0]/o[1]));r=Math.sqrt(Object.values(e).reduce((s,o)=>s+o[0],0)/pts.length);if(it==3)break;
    const w=pts.length*3.6e-5/(strain*strain);const pen=(i,j,c)=>{const g=[0,0,0,0];g[i]+=1;g[j]+=c;let v=0;for(let k=0;k<4;k++)v+=g[k]*a[k];for(let p=0;p<4;p++){for(let q=0;q<4;q++)M[p][q]+=w*g[p]*g[q];M[p][7]-=w*g[p]*v}};
    pen(0,3,1);pen(0,3,-1);pen(1,2,1);const wk=pts.length*3.6e-5/2.5e-4;M[6][6]+=wk;M[6][7]-=wk*a[6];
    for(let i=0;i<7;i++){let b=i;for(let k=i;k<7;k++)if(Math.abs(M[k][i])>Math.abs(M[b][i]))b=k;[M[i],M[b]]=[M[b],M[i]];if(Math.abs(M[i][i])<1e-9)return m;for(let k=0;k<7;k++)if(k!=i){const f=M[k][i]/M[i][i];for(let q=i;q<8;q++)M[k][q]-=f*M[i][q]}}
    a=a.map((v,i)=>v+M[i][7]/M[i][i])}
  const ap=m.ap,A=a;return {...m,r,parts,ap:p=>{const [x,y]=ap(p);return [x+A[0]*(x-cx)+A[1]*(y-cy)+A[4],y+A[2]*(x-cx)+A[3]*(y-cy)+A[5]]}};
}
function unmapper(cal,w,h){ // numeric inverse of cal.map
  const J=(p)=>{const a=cal.map(p),b=cal.map([p[0]+1,p[1]]),c=cal.map([p[0],p[1]+1]);return [a,b[0]-a[0],b[1]-a[1],c[0]-a[0],c[1]-a[1]]};
  return q=>{let p=[w/2,h/2];for(let i=0;i<5;i++){const [a,A,C,B,D]=J(p),dx=q[0]-a[0],dy=q[1]-a[1],t=A*D-B*C;p=[p[0]+(D*dx-B*dy)/t,p[1]+(A*dy-C*dx)/t]}return p}}
// ---- one-call helpers used by the app ----
// A piece only counts if wood surrounds it and its outline is clean
function clean(d){const {w,h,lab}=d,rough=p=>{let L=0;const c=p.raw;for(let i=1;i<c.length;i++)L+=hyp(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]);return p.ro=L/Math.sqrt(area(p.q.map(i=>p.out[i])))};
  const m=d.pieces.length?med(d.pieces.map(rough)):0;
  d.pieces=d.pieces.filter(p=>{if(rough(p)>m*1.17)return false;let t=0;const n=p.out.length;for(let i=0;i<n;i++){const a=p.out[(i+n-2)%n],b=p.out[(i+2)%n],l=hyp(b[0]-a[0],b[1]-a[1])||1,x=Math.round(p.out[i][0]+(b[1]-a[1])/l*4),y=Math.round(p.out[i][1]-(b[0]-a[0])/l*4);if(x>=0&&y>=0&&x<w&&y<h){const v=lab[y*w+x];if(v&&v!=p.c.id)t++}}return t/n<.13});
  return d}
function analyse(img,lib,opt){const d=clean(detect(img,opt));let cal=calibrate(d.pieces,d.w,d.h),sh=shapes(d,cal);const k=lib&&lib.length?recalibrate(d,cal,sh,lib):null;if(k){cal=k;sh=shapes(d,cal)}else{const c=calibrateByFit(d,cal);if(c){cal=c;sh=shapes(d,cal)}}const g=joined(d,cal),gone=new Set(g.map(x=>x.c));sh=sh.filter(s=>!gone.has(d.pieces[s.i].c));g.forEach(x=>delete x.c);
  return {d,cal,shapes:sh.concat(g),singles:sh.length,known:k?k.known:0}}
const CLOSE=.045,WAIST=.37;
// Few pieces and nothing known yet: at the right camera angle several pieces fit the gap at once
function calibrateByFit(d,first){
  const n=d.pieces.length;if(n<5||n>11||!d.regions.length)return null;let best=null,top=0;
  for(const c of [first,...[1,2,4].map(p=>calibrate(d.pieces,d.w,d.h,p))]){
    const lib=shapes(d,c).concat(joined(d,c)).map((s,i)=>({...s,id:i})),fits=new Map();
    for(const s of suggest(d,c,lib)){const q=s.cands[0];if(s.two&&q.score<Math.min(.012,fits.get(q.id)||1))fits.set(q.id,q.score)}
    let v=0;for(const x of fits.values())v+=.015-x;if(fits.size>1&&v>top){top=v;best=c}}
  return best;
}
// outline with thin dark seams filled in
function closedOutline(d,c){
  const {w,h,lab,f:{B}}=d,R=Math.max(2,Math.round(Math.sqrt(c.a/2)*CLOSE)),dirs=[[1,0],[0,1],[1,1],[1,-1]];
  const val=(x,y)=>x<0||y<0||x>=w||y>=h?0:lab[y*w+x]&&lab[y*w+x]!=c.id?0:B[y*w+x];
  const f=(x,y)=>{const i=y*w+x;if(lab[i]&&lab[i]!=c.id)return -1;let v=B[i];if(v<c.T+15)for(const [a,b] of dirs){let p=0,q=0;for(let k=1;k<=R;k++){p=Math.max(p,val(x+a*k,y+b*k));q=Math.max(q,val(x-a*k,y-b*k))}v=Math.max(v,Math.min(p,q))}return v-c.T};
  return contours(f,Math.max(0,c.x0-8),Math.max(0,c.y0-8),Math.min(w-1,c.x1+8),Math.min(h-1,c.y1+8)).sort((a,b)=>area(b)-area(a))[0];
}
// position and direction of a tab or socket
function feature(o,g){const N=o.length,a=o[g.i],b=o[(g.i+g.k)%N],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;let lx=0,ly=0;for(let q=0;q<=g.k;q++){lx+=o[(g.i+q)%N][0];ly+=o[(g.i+q)%N][1]}lx/=g.k+1;ly/=g.k+1;return {...g,x,y,lx,ly,ang:Math.atan2(ly-y,lx-x)}}
// Tabs and sockets of a whole outline. Sockets first: the strip between a socket and a
// corner also has a narrow end, but it overlaps the socket and is not a tab.
function tabs(o,step,closed=true){
  const N=o.length,lo=Math.round(.38/step),hi=Math.round(1.05/step),r=Math.round(.12/step),ar=[0],res=[];
  for(let i=0;i<2*N;i++){const p=o[i%N],q=o[(i+1)%N];ar.push(ar[i]+(p[0]*q[1]-q[0]*p[1])/2)}
  // a tab is wider than its neck on both sides, a corner strip only on one
  const bulge=(i,k,p,q,e)=>{const x=(q[0]-p[0])/e,y=(q[1]-p[1])/e;let a=0,b=0;for(let t=2;t<k;t+=2){const v=o[(i+t)%N],z=(v[0]-p[0])*x+(v[1]-p[1])*y;if(z<a)a=z;if(z-e>b)b=z-e}return a<-.012&&b>.012&&-a+b>.05};
  for(const sign of [-1,1]){const best=[],hits=[];const free=(i,k)=>!res.some(g=>((g.i-i+N)%N)<k||((i-g.i+N)%N)<g.k);
    for(let i=0;i<N;i++){let m=.36,b=0;for(let k=lo;k<=hi&&(closed||i+k<N);k++){const p=o[i],q=o[(i+k)%N],e=hyp(q[0]-p[0],q[1]-p[1]);if(e>=m||e<.08)continue;
        const a=(ar[i+k]-ar[i]+(q[0]*p[1]-p[0]*q[1])/2)*sign;if(a<.035||a>.2||(sign>0&&!free(i,k))||!bulge(i,k,p,q,e))continue;m=e;b=k}best.push([m,b])}
    for(let i=0;i<N;i++){const [m,k]=best[i];if(!k)continue;let ok=1;for(let q=-r;q<=r&&ok;q++){if(!closed&&(i+q<0||i+q>=N))continue;const z=best[(i+q+N)%N];if(z[1]&&(z[0]<m||(z[0]==m&&q<0)))ok=0}if(ok)hits.push({i,k,sign,neck:m})}
    hits.sort((a,b)=>a.neck-b.neck);for(const g of hits)if(free(g.i,g.k))res.push(g)}
  return res.sort((a,b)=>a.i-b.i);
}
// Two to four pieces already put together: one outline with more than four edges
function joined(d,cal){
  const out=[];if(d.pieces.length<3||!cal.unit)return out;const one=med(d.pieces.map(p=>area(p.q.map(i=>p.out[i])))),n=d.w*d.h,step=.02; // one: a piece without its tabs and sockets
  for(const c of d.blobs){if(c.edge||c.a<1.45*one||c.a>4.8*one)continue;
    const l=closedOutline(d,c);if(!l)continue;const A=area(l);if(A<1.45*one||A<c.a*.75)continue;
    const m=l.map(cal.map);let L=0;for(let i=0;i<m.length;i++){const q=m[(i+1)%m.length];L+=hyp(q[0]-m[i][0],q[1]-m[i][1])}
    const N=Math.round(L/step),o=resample(m,N),px=resample(l,240);
    // printed puzzle or other pieces right next to it: not a loose group
    let t=0;for(let i=0;i<240;i++){const a=px[(i+238)%240],b=px[(i+2)%240],z=hyp(b[0]-a[0],b[1]-a[1])||1,x=Math.round(px[i][0]+(b[1]-a[1])/z*4),y=Math.round(px[i][1]-(b[0]-a[0])/z*4);if(x>=0&&y>=0&&x<d.w&&y<d.h){const v=d.lab[y*d.w+x];if(v&&v!=c.id)t++}}if(t/240>.13)continue;
    // a narrow waist between two big halves: only touching
    const f=tabs(o,step),inS=new Uint8Array(N);for(const g of f)if(g.sign<0)for(let q=-3;q<=g.k+3;q++)inS[(g.i+q+N)%N]=1;
    // ignore the body between two sockets, which is naturally narrow
    let waist=9;const ar=[0];for(let i=0;i<N;i++){const p=o[i],q=o[(i+1)%N];ar.push(ar[i]+(p[0]*q[1]-q[0]*p[1])/2)}
    for(let i=0;i<N; i+=2)for(let j=i+20;j<N;j+=2){const e=(o[i][0]-o[j][0])**2+(o[i][1]-o[j][1])**2;if(e>=waist||(inS[i]&&inS[j]))continue;const v=ar[j]-ar[i]+(o[j][0]*o[i][1]-o[i][0]*o[j][1])/2;if(v>.5&&ar[N]-v>.5)waist=e}
    waist=Math.sqrt(waist);if(waist<WAIST)continue;
    const turn=(q,e)=>{const u=o[(q-e+N)%N],v=o[q%N],w=o[(q+e)%N],x=[v[0]-u[0],v[1]-u[1]],y=[w[0]-v[0],w[1]-v[1]];return Math.atan2(x[0]*y[1]-x[1]*y[0],x[0]*y[0]+x[1]*y[1])};
// 2 pieces have 6 edges, 3 have 8, 4 have 10 (8 as a square)
    let k=f.length/2-1;if(f.length==8&&A/one>3.4)k=4;if(k!=2&&k!=3&&k!=4||A/one-k<-.75||A/one-k>1)continue;
    // cut the outline into edges: at a corner, or half way where two pieces meet in a line
    const cut=f.map((g,i)=>{const h=f[(i+1)%f.length],a=g.i+g.k,len=((h.i-a)%N+N)%N,e=6;let b=a+(len>>1),m=.5;for(let q=a+e;q<=a+len-e;q++){const t=Math.abs(turn(q,4));if(t>m){m=t;b=q}}return b%N});
    const sides=f.map((_,i)=>{const a=cut[(i+f.length-1)%f.length],len=((cut[i]-a)%N+N)%N,P=[];for(let q=0;q<=len;q++)P.push(o[(a+q)%N]);return resample(P,60,false)});
    out.push({n:k,c,cs:.3,px,cx:px.reduce((s,q)=>s+q[0],0)/240,cy:px.reduce((s,q)=>s+q[1],0)/240,sides,types:f.map(g=>g.sign),feat:f.map(g=>feature(o,g))})}
  return out;
}
// Pieces scanned before are a ruler: find the camera angle at which they keep their known shape
function recalibrate(d,cal,sh,lib){
  const f=.751*Math.max(d.w,d.h),make=(a,b,u)=>{const R=rectifier(a,b,d.w,d.h,f);return p=>{const q=R(p);return [q[0]/u,q[1]/u]}};
  let P=[cal.tx,cal.ty,Math.log(cal.unit)],known=0,start=null;
  for(let round=0;round<2;round++){const now=round?shapes(d,{map:make(P[0],P[1],Math.exp(P[2]))}):sh,M=[];
    now.forEach((s,i)=>{let b=null,m=round?.021:.034,second=9;for(const q of lib){const z=same(q,s);if(z.d<m){second=b?m:9;m=z.d;b={q,z}}else if(z.d<second)second=z.d}
      if(b&&m<second*.8)M.push({a:cat(b.q.sides,0,4).filter((_,j)=>j%5==2),b:s.spx.slice(b.z.s).concat(s.spx.slice(0,b.z.s)).flat().filter((_,j)=>j%5==2),m})});
    if(M.length<2)return round?{...start,known}:null;M.sort((x,y)=>x.m-y.m);M.length=Math.min(M.length,10);known=M.length;
    const cost=v=>{const g=make(v[0],v[1],Math.exp(v[2]));let t=0;for(const o of M){const b=o.b.map(g),T=rigid(o.a,b);let e=0;for(let i=0;i<b.length;i++){const q=apply(T,o.a[i]);e+=(q[0]-b[i][0])**2+(q[1]-b[i][1])**2}t+=Math.min(.002,e/b.length)}return t/M.length+2e-5*((v[0]-cal.tx)**2+(v[1]-cal.ty)**2)};
    let best=cost(P);for(let st=round?.01:.04;st>.0012;st/=2)for(let go=1,n=0;go&&n<12;n++){go=0;for(let i=0;i<3;i++)for(const q of [st,-st]){const v=P.slice();v[i]+=i==2?q/2:q;const c=cost(v);if(c<best){best=c;P=v;go=1}}}
    start={tx:P[0],ty:P[1],unit:Math.exp(P[2]),map:make(P[0],P[1],Math.exp(P[2]))}}
  return {...start,known};
}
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
  if(!slots.length){const e=[];e.lines=E.filter(e=>e.c.length*.02>6).map(e=>e.c.filter((_,i)=>i%5==0));return e}
  const nearF=raster(E,slots.map(s=>s.c),.4+Math.max(1,...lib.map(p=>p.n||1))),out=[];
  // cheap check: would the piece's second tab land on the second known edge?
  const plausible=(sh,k,g,o)=>{const a=sh.feat[k];if(!a||a.sign!=-g.sign)return -1;const t=g.ang-a.ang,C=Math.cos(t),S=Math.sin(t);
    for(let j=0;j<sh.sides.length;j++){const b=sh.feat[j];if(j==k||!b||b.sign!=-o.sign)continue;const x=b.x-a.x,y=b.y-a.y;if(hyp(g.x+C*x-S*y-o.x,g.y+S*x+C*y-o.y)<.3)return j}return -1};
  for(const s of slots){const two=s.f.length>1,cs=[];
    for(const sh of lib){prep(sh);let b=null;for(let k=0;k<sh.sides.length;k++){const g=s.f[0],j=two?plausible(sh,k,g,s.f[1]):0;if(j<0)continue;const m=two?fit(sh,k,g,nearF,s.f[1],j):fit(sh,k,g,nearF);if(!m||(two&&m.use.length<2))continue;
        let hit=0,n=0;for(let o=0;o<sh.sides.length;o++)if(!m.use.includes(o))for(let i=6;i<54;i+=4){const q=m.ap(sh.sides[o][i]);n++;if(inside(q[0],q[1]))hit++}
        if(n&&hit/n>.12)continue;m.score=Math.max(...m.parts)*.5+m.r*.5;if(!b||m.score<b.score)b=m}
      if(b&&b.score<(two?.022*(sh.sides.length>4?1.8:1):.012))cs.push({sh,b,score:b.score})}
    if(!cs.length)continue;cs.sort((a,b)=>a.score-b.score);{const g=cs.filter(c=>c.sh.sides.length>4).slice(0,6);cs.length=Math.min(cs.length,10);for(const c of g)if(!cs.includes(c))cs.push(c)}
    if(two)for(const c of cs){c.b=polish(c.sh,c.b,nearF,c.sh.sides.length>4?.04:.02);c.score=Math.max(...c.b.parts)*.5+c.b.r*.5}
    cs.sort((a,b)=>a.score-b.score);
    {const k=cs.filter(c=>c.score<.022);if(!k.length)continue;cs.length=0;cs.push(...k)}
    const margin=cs[1]?cs[1].score/cs[0].score:2;
    out.push({px:un(s.c),two,cands:cs.slice(0,6).map(c=>({id:c.sh.id,score:c.score,sides:c.b.use.length,outline:c.sh.sides.flat().map(p=>un(c.b.ap(p)))})),margin,strong:two&&cs[0].score<.0092&&margin>1.18})}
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
// The finished puzzle should partly look like the loose pieces. If it does not, table and puzzle are probably mixed up
function fair(f,d){
  const P=[[],[],[]],o=[0,0,0],one=new Set(d.pieces.map(p=>p.c.id)),reg=new Set(d.regions.map(c=>c.id)),n=f.w*f.h;let all=0,like=0;if(!one.size||!reg.size)return 1;
  for(let i=0;i<n;i+=5)if(one.has(d.lab[i])){look(f.data,4*i,o);for(let k=0;k<3;k++)P[k].push(o[k])}
  const c=P.map(med);for(let i=0;i<n;i+=5)if(reg.has(d.lab[i])){look(f.data,4*i,o);all++;if(near(o,c)<1.2)like++}
  return all*5>n*.1&&like<all*.1?.3:1;
}
// opt.table: colour of the table from the last picture, saves looking for it again. opt.quick: live picture
function detect(img,opt={}){
  if(opt.table){const v=against(img,opt.table,opt.quick),d=v&&detectIn(v);if(d&&d.pieces.length>2){d.table=opt.table;return d}}
  // try the most common colours as the table on a small copy, the one that shows most pieces wins
  const z=smaller(img,Math.max(1,Math.round(Math.max(img.w,img.h)/800)));let best=null,m=-1;
  for(const t of tables(z)){const v=against(z,t,true);if(!v)continue;const d=detectIn(v),q=d.pieces.length,k=q&&q+.5*Math.min(q,d.blobs.filter(c=>c.a>.6*med(d.pieces.map(p=>p.c.a))).length);if(k*fair(z,d)>m){m=k*fair(z,d);best=t}}
  const v=best&&against(img,best,opt.quick),d=detectIn(v||{w:img.w,h:img.h,A:new Float32Array(img.w*img.h),B:new Float32Array(img.w*img.h)});d.table=m>2?best:null;return d;
}
function low3(a,o,n,e){for(let p=0;p<e;p++)o[p]=a[p];for(let p=n-e;p<n;p++)o[p]=a[p];
  for(let p=e;p<n-e;p++){let v=a[p];const l=a[p-e],r=a[p+e];v=l<v?l:v;o[p]=r<v?r:v}}
function high3(a,o,n,e){for(let p=0;p<e;p++)o[p]=a[p];for(let p=n-e;p<n;p++)o[p]=a[p];
  for(let p=e;p<n-e;p++){let v=a[p];const l=a[p-e],r=a[p+e];v=l>v?l:v;o[p]=r>v?r:v}}
// remove bright streaks thinner than about 2k pixels
function opened(V,w,h,k){const n=w*h;let a=new Uint8Array(n),o=new Uint8Array(n);for(let i=0;i<n;i++)a[i]=V[i];
  const st=[];for(let d=1,left=k;left>0;d*=2){const e=Math.min(d,left);st.push(e,e*w);left-=e}
  for(const f of [low3,high3])for(const e of st){f(a,o,n,e);const t=a;a=o;o=t}
  return a}
// ---- any colour: learn what the table looks like at every spot, then look for what differs ----
// A colour as two hues (they hold in shadow) and a brightness. LOG and DIV: tables by the sum of red, green and blue
const LOG=new Float32Array(766),DIV=new Float32Array(766);for(let i=0;i<766;i++){LOG[i]=60*Math.log(i+45);DIV[i]=300/(i+45)}
const look=(d,i,o)=>{const r=d[i],g=d[i+1],b=d[i+2],s=r+g+b,k=DIV[s];o[0]=(r-b)*k;o[1]=(g-(r+b)/2)*k;o[2]=LOG[s]};
const near=(a,b)=>hyp((a[0]-b[0])/22,(a[1]-b[1])/22,(a[2]-b[2])/45);
// the most common colours of the picture: possible tables
function tables(f){
  const {w,h,data}=f,H=new Map(),o=[0,0,0],st=Math.max(2,Math.round(Math.max(w,h)/300));
  for(let y=0;y<h;y+=st)for(let x=0;x<w;x+=st){look(data,4*(y*w+x),o);const k=Math.round(o[0]/12)*1e6+Math.round(o[1]/12)*1e3+Math.round(o[2]/18);let e=H.get(k);if(!e)H.set(k,e=[0,0,0,0]);e[0]++;e[1]+=o[0];e[2]+=o[1];e[3]+=o[2]}
  const out=[];for(const e of [...H.values()].sort((a,b)=>b[0]-a[0])){const c=[e[1]/e[0],e[2]/e[0],e[3]/e[0]],t=out.find(t=>near(t.c,c)<1);if(t)t.n+=e[0];else out.push({n:e[0],c})}
  return out.sort((a,b)=>b.n-a.n).slice(0,3).map(t=>t.c);
}
const spread=(M,a,b,c)=>a*(M[0]*a+2*M[1]*b+2*M[2]*c)+b*(M[3]*b+2*M[4]*c)+M[5]*c*c;
// value at x,y from a coarse grid
const mix=(T,gw,u,v)=>{const i=u|0,j=v|0,p=u-i,q=v-j,a=j*gw+i;return (T[a]*(1-p)+T[a+1]*p)*(1-q)+(T[a+gw]*(1-p)+T[a+gw+1]*p)*q};
// fill empty grid cells from their neighbours
function fill(T,gw,gh){for(let go=1;go;){go=0;const U=T.slice();for(let i=0;i<T.length;i++)if(isNaN(T[i])){let s=0,m=0;const x=i%gw,y=i/gw|0;for(const [a,b] of [[-1,0],[1,0],[0,-1],[0,1]]){const X=x+a,Y=y+b;if(X>=0&&Y>=0&&X<gw&&Y<gh&&!isNaN(T[Y*gw+X])){s+=T[Y*gw+X];m++}}if(m){U[i]=s/m;go=1}}T.set(U)}return T}
// How different is every pixel from the table around it? Result: 200 = like the pieces nearby, 0 = table
// quick: fewer samples, for live pictures
function against(f,table,quick){
  const {w,h,data}=f,n=w*h,g=Math.round(Math.max(w,h)/34),gw=Math.ceil(w/g)+1,gh=Math.ceil(h/g)+1,st=Math.max(2,Math.round(g/(quick?6:9))),o=[0,0,0],need=quick?5:12;
  const P=[];for(let y=st>>1;y<h;y+=st)for(let x=st>>1;x<w;x+=st){look(data,4*(y*w+x),o);P.push([x,y,o[0],o[1],o[2]])}
  let F=null,M=null,had=0;
  for(let round=0;round<12;round++){ // spreads step by step into brighter and darker parts; first by the table colour, then by the table seen around each spot
    const cell=Array.from({length:gw*gh},()=>[[],[],[]]),ok=[];
    for(const s of P){if(round){const u=s[0]/g,v=s[1]/g;if(spread(M,s[2]-mix(F[0],gw,u,v),s[3]-mix(F[1],gw,u,v),s[4]-mix(F[2],gw,u,v))>9)continue}else if(near(table,[s[2],s[3],s[4]])>1.3)continue;
      ok.push(s);const c=cell[Math.round(s[1]/g)*gw+Math.round(s[0]/g)];c[0].push(s[2]);c[1].push(s[3]);c[2].push(s[4])}
    if(ok.length<P.length*.04)return null;const done=round>1&&ok.length<had*(quick?1.04:1.01);had=ok.length;
    F=[0,1,2].map(k=>Float32Array.from(cell,c=>c[k].length>=need?med(c[k]):NaN));
    // a table changes gently: spots that stand out from their surroundings are pieces, not table
    const odd=[];for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const e=j*gw+i;if(isNaN(F[0][e]))continue;const a=[[],[],[]];for(let y=Math.max(0,j-3);y<=Math.min(gh-1,j+3);y++)for(let x=Math.max(0,i-3);x<=Math.min(gw-1,i+3);x++)if(!isNaN(F[0][y*gw+x]))for(let k=0;k<3;k++)a[k].push(F[k][y*gw+x]);if(near(a.map(med),[F[0][e],F[1][e],F[2][e]])>ODD)odd.push(e)}
    for(const e of odd)for(const T of F)T[e]=NaN;
    for(const T of F)fill(T,gw,gh);if(isNaN(F[0][0]))return null;
    // how much the table itself varies
    const D=ok.map(s=>[0,1,2].map(k=>s[2+k]-mix(F[k],gw,s[0]/g,s[1]/g))),lim=[0,1,2].map(k=>4*Math.max(1.5,med(D.map(d=>Math.abs(d[k])))));
    const A=[0,0,0,0,0,0];let m=1;for(const d of D){if(Math.abs(d[0])>lim[0]||Math.abs(d[1])>lim[1]||Math.abs(d[2])>lim[2])continue;m++;A[0]+=d[0]*d[0];A[1]+=d[0]*d[1];A[2]+=d[0]*d[2];A[3]+=d[1]*d[1];A[4]+=d[1]*d[2];A[5]+=d[2]*d[2]}
    M=inverse(A.map((v,i)=>v/m+[4,0,0,4,0,9][i]));if(done)break}
  // colour difference to the table for the samples, then per spot what the pieces there look like
  const cell=Array.from({length:gw*gh},()=>[[],[],[]]);
  for(const s of P){const u=s[0]/g,v=s[1]/g,d=[0,1,2].map(k=>s[2+k]-mix(F[k],gw,u,v));if(spread(M,...d)>FAR*FAR){const c=cell[Math.round(v)*gw+Math.round(u)];for(let k=0;k<3;k++)c[k].push(d[k])}}
  const Q=[0,1,2].map(()=>new Float32Array(gw*gh).fill(NaN));
  for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const a=[[],[],[]];for(let y=Math.max(0,j-1);y<=Math.min(gh-1,j+1);y++)for(let x=Math.max(0,i-1);x<=Math.min(gw-1,i+1);x++)for(let k=0;k<3;k++)for(const v of cell[y*gw+x][k])a[k].push(v);if(a[0].length>need)for(let k=0;k<3;k++)Q[k][j*gw+i]=med(a[k])}
  if(!Q[0].some(v=>v==v))return null;for(const q of Q)fill(q,gw,gh);
  // W: direction from table to piece, S: how strong
  const W=[0,1,2].map(()=>new Float32Array(gw*gh)),S=new Float32Array(gw*gh);
  for(let i=0;i<gw*gh;i++){const a=Q[0][i],b=Q[1][i],c=Q[2][i],l=Math.sqrt(spread(M,a,b,c));S[i]=1/Math.max(FAR*1.6,l);W[0][i]=(M[0]*a+M[1]*b+M[2]*c)/l;W[1][i]=(M[1]*a+M[3]*b+M[4]*c)/l;W[2][i]=(M[2]*a+M[4]*b+M[5]*c)/l}
  // the same as a plain mix of table and piece colour: gives the exact edge, where hues alone would be too generous
  const E=[0,1,2,3].map(()=>new Float32Array(gw*gh)),rgb=(a,b,c)=>{const s=Math.exp(c/60)-45,k=(s+45)/300,d=a*k,g=(s+2*b*k)/3,m=s-g;return [(m+d)/2,g,(m-d)/2]};
  for(let i=0;i<gw*gh;i++){const t=rgb(F[0][i],F[1][i],F[2][i]),q=rgb(F[0][i]+Q[0][i],F[1][i]+Q[1][i],F[2][i]+Q[2][i]),d=q.map((v,k)=>v-t[k]),l=Math.max(100,d[0]**2+d[1]**2+d[2]**2);
    if(q[0]+q[1]+q[2]<1.15*(t[0]+t[1]+t[2])){E[3][i]=1000;continue} // dark pieces: shiny spots would be cut out, stay with the hues
    for(let k=0;k<3;k++){E[k][i]=200*d[k]/l;E[3][i]-=200*d[k]*t[k]/l}}
  const V=new Float32Array(n),X=new Float32Array(n),G=[...F,...W,S,...E],r=G.map(()=>new Float32Array(gw)),z=new Float64Array(11),[r0,r1,r2]=r;
  for(let y=0;y<h;y++){const v=y/g,j=v|0,q=v-j;for(let k=0;k<11;k++){const T=G[k],R=r[k];for(let i=0;i<gw;i++)R[i]=T[j*gw+i]*(1-q)+T[(j+1)*gw+i]*q}
    for(let x=0,i=y*w;x<w;x++,i++){const u=x/g,a=u|0,p=u-a,b=1-p;look(data,4*i,o);
      const d0=o[0]-r0[a]*b-r0[a+1]*p,d1=o[1]-r1[a]*b-r1[a+1]*p,d2=o[2]-r2[a]*b-r2[a+1]*p,l2=spread(M,d0,d1,d2);if(l2<4)continue; // plain table
      for(let k=3;k<11;k++)z[k]=r[k][a]*b+r[k][a+1]*p;const t=z[3]*d0+z[4]*d1+z[5]*d2;if(t<=0)continue; // the other way: shadow or glare
      const l=Math.sqrt(l2);V[i]=Math.min(255,200*z[6]*l*Math.min(1,2*t/l));X[i]=Math.max(0,Math.min(V[i],z[7]*data[4*i]+z[8]*data[4*i+1]+z[9]*data[4*i+2]+z[10]))}}
  // A: generous, to find pieces. B: exact, for the outlines
  const k=Math.max(1,Math.round(Math.max(w,h)/1100)),A=blur(opened(V,w,h,k),w,h),B=blur(X,w,h);for(let i=0;i<n;i++)if(A[i]<B[i])B[i]=A[i];
  return {w,h,A,B};
}
const ODD=.5,FAR=5; // this many times the usual variation of the table counts as different
function inverse([a,b,c,e,f,i]){const A=e*i-f*f,B=f*c-b*i,C=b*f-e*c,D=a*A+b*B+c*C;return [A/D,B/D,C/D,(a*i-c*c)/D,(b*c-a*f)/D,(a*e-b*b)/D]}
// smaller copy, by averaging
function smaller(f,k){const w=f.w/k|0,h=f.h/k|0,data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<3;c++){let s=0;for(let b=0;b<k;b++)for(let a=0;a<k;a++)s+=f.data[4*((y*k+b)*f.w+x*k+a)+c];data[4*(y*w+x)+c]=s/k/k}return {w,h,data}}
function detectIn(f){
  const {w,h,A,B}=f,n=w*h,mask=new Uint8Array(n);
  // dark gaps split pieces, but not the thin seams between joined ones
  const e=Math.max(1,Math.round(Math.max(w,h)/1000)),dirs=[1,w,w+1,w-1],m=e*(w+1);
  for(let i=0;i<n;i++)if(A[i]>90){if(B[i]>50)mask[i]=1;else if(i>=m&&i<n-m)for(const d of dirs){let p=0,q=0;for(let k=1;k<=e;k++){if(B[i+d*k]>50)p=1;if(B[i-d*k]>50)q=1}if(p&&q){mask[i]=1;break}}}
  const first=components(mask,w,h,n*.0003),lab=first.lab;
  const list=split(first,mask,w,h,n);
  const cl=[],regions=[],typ=usual(list,n)||n,big=Math.max(n*.02,typ<n?6*typ:0);
  for(const c of list){
    const reg=c.a>big||(c.edge&&c.a>n*.02);if(reg)regions.push(c);
    const s=[],bg=[];const pad=6,X0=Math.max(0,c.x0-pad),Y0=Math.max(0,c.y0-pad),X1=Math.min(w-1,c.x1+pad),Y1=Math.min(h-1,c.y1+pad);
    const step=c.a>20000?5:2;
    for(let y=Y0;y<=Y1;y+=step)for(let x=X0;x<=X1;x+=step){const i=y*w+x;if(lab[i]==c.id)s.push(B[i]);else if(!mask[i])bg.push(B[i])}
    c.I=medByte(s);c.K=bg.length?medByte(bg):40;c.T=c.K+(c.I-c.K)*.5;
    if(c.edge||reg)continue;
    cl.push(c);
  }
  const grab=(c,T)=>{const g=contours((x,y)=>{const i=y*w+x;return (lab[i]&&lab[i]!=c.id)?-1:B[i]-T},Math.max(0,c.x0-8),Math.max(0,c.y0-8),Math.min(w-1,c.x1+8),Math.min(h-1,c.y1+8));return g};
  const pieces=[],blobs=[];
  const tryLoop=(l,c)=>{const o=resample(l,240),q=corners(o);if(!q||q.s>1.7)return null;
    return {raw:l,out:o,q:q.q,cs:q.s,area:area(l),c}};
  for(const c of cl){const ls=grab(c,c.T).filter(l=>area(l)>n*.0003);let got=0;
    const found=ls.map(l=>tryLoop(l,c)).filter(Boolean);
    // one patch with several outlines may be joined pieces cut apart by the dark seam: joined() decides
    const top=Math.max(...ls.map(area));for(const p of found){pieces.push(p);got=1}
    if(!got||c.a>1.5*typ||ls.filter(l=>area(l)>top*.5).length>1)blobs.push(c)}
  // drop size outliers (joined pairs, etc.)
  if(pieces.length>2){const m=med(pieces.map(p=>p.area));for(let i=pieces.length;i--;)if(pieces[i].area>1.5*m||pieces[i].area<.55*m){blobs.push(pieces[i].c);pieces.splice(i,1)}}
  return {f,mask,lab,pieces,blobs:[...new Set(blobs)],regions,w,h,grab};
}
root.PZ={blur,components,contours,area,resample,corners,sideInfo,detect,med,calibrate,rectifier,rigid,apply,shapes,cat,dist,same,gapEdges,fit,prep,pinches,analyse,suggest,guessScale,place,agree,recalibrate,joined};
})(typeof module!=='undefined'?module.exports:self);
