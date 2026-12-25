// K01 WebGL CPU check. Extract the unmodified interpolation, foot solver,
// vertex streams, animation sampler and pose matrices from the live renderer.
// No GL context or texture decoding is necessary.
// Run node tests/contact.cjs --mode=perfect,miss --strict
// Run node tests/contact.cjs --motion --mode=perfect,miss,late,drop --strict
// Specify --game=... when running away from the K01/test directory.
// Geometry reports: metres, seconds, screen rays to seven upper-body points.
// --mode=early,late,drop,drop0.03,drop1.37 selects timing stress tests.
// --motion reports: world-space m/s and millimetres, hand/toe tip proxies.
// --mm=9 sets the 240 Hz refinement trigger, --jump=5 the 3840 Hz threshold.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const args=process.argv.slice(2);
const param=(key,d)=>args.find(v=>v.startsWith('--'+key+'='))?.split('=')[1]??d;
const game=path.resolve(param('game',fs.existsSync(path.resolve(__dirname,'../src/scene_demo.gd'))?path.resolve(__dirname,'..'):path.resolve(__dirname,'../qa/K01')));
const fps=+param('fps',60),start=+param('from',0),end=+param('to',32),limit=+param('limit',5);
const fmt=(a,n=3)=>Number(a).toFixed(n);
const xz=p=>'('+fmt(p[0],2)+','+fmt(p[2],2)+')';
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const sub=(a,b)=>a.map((n,i)=>n-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const avg=(a,b,s=.5)=>a.map((n,i)=>n*(1-s)+s*b[i]);
const unit=a=>a.map(x=>x/(Math.hypot(...a)||1));
const id=i=>i?'S'+(i-1):'A';
const config=fs.readFileSync(path.join(game,'src/scene_demo.gd'),'utf8').split('"K01": {')[1].split('"K02":')[0];
const tails=Object.fromEntries([...config.matchAll(/(\d+):(\d+)/g)].map(m=>[m[1],+m[2]]));
const notes=[...config.matchAll(/(\d+):"([LSR])"/g)].map(m=>[+m[1],m[2],tails[m[1]]||null]);
const ticks=notes.flatMap(([b,k,e])=>Array.from({length:1+(e||b)-b},(_,i)=>({t:(b+i)*.5-.005,beat:b+i,k,hold:!!e})));
function scene(variant,formation=path.join(game,'src/formation.json')){
 const node=()=>({style:{setProperty(){}},dataset:{},classList:{toggle(){}},clientWidth:1280,clientHeight:720,children:[],addEventListener(){},append(){},replaceChildren(){}});
 const ids=new Map(),document={createElement:node,querySelectorAll:()=>[],getElementById:k=>{if(!ids.has(k))ids.set(k,node());return ids.get(k)}};
 const sandbox={document,window:node(),console,performance,Image:class{},Audio:class{pause(){} play(){return Promise.resolve()}},requestAnimationFrame(){},files:{notes,shots:[0,1,2]},variant};
 if(fs.existsSync(formation))sandbox.files.formation=JSON.parse(fs.readFileSync(formation,'utf8'));
 const file=path.join(game,'src/game.js');
 const js=fs.readFileSync(file,'utf8').replace(/^load\(\);\s*$/m,'');
 vm.runInNewContext(js+`
  loaded=true;unlock();start(variant==='perfect');this.bounds=bounds;
  this.sample=t=>{
   sec=audio.currentTime=t;
   if(variant==='early')for(const m of marks)if(m.status==='open'&&t>=m.t-.199)press(m.key,m.t-.199);
   if(variant==='late')for(const m of marks)if(m.status==='open'&&t>=m.t+.199)press(m.key,m.t+.199);
   if(variant.startsWith('drop'))for(const m of marks){
    if(m.status==='open'&&t>=m.t)press(m.key,m.t);
    const cutoff=m.t+(variant==='drop'?.61:Number(variant.slice(4)));
    if(m.status==='held'&&t>=cutoff)release(cutoff)
   }
   settle(t);
   const result=combat(t);
   return {...result,staff:result.staff||[result.foe],count}
  }
 `,sandbox,{filename:file});
 return sandbox;
}
const renderer=fs.readFileSync(path.join(game,'src/renderer.js'),'utf8');
const section=(a,b)=>{const left=renderer.indexOf(a),right=renderer.indexOf(b,left+1);assert(left>=0&&right>left,a);return renderer.slice(left,right)};
const procedural=['geometry','rig','body','annlee','staff','lab'].map(k=>fs.readFileSync(path.join(game,'src',k+'.js'),'utf8')).join('\n');
const {annlee,staff,lab}=new Function(procedural+';return {annlee:proceduralAnnlee(),staff:proceduralStaff(),lab:proceduralLab()}')();
const makeRig=new Function('source',[
 "const {doc,access}=source,actor=1,bonesMax=128;",section("const I = new Float32Array","const bonesMax="),
 section("function slerp(","function assemble("),
 section("const nodes=doc.nodes.map","return {update,makePose:"),
 "return {nodes,doc,access,skins,anim,still,trs,mul,update,I}"
].join('\n'));
// Extract the desks and input chair as mesh geometry, ignoring walls and floor.
const furnitureParts=[];
{
 const {doc,access}=lab;
 for(const node of doc.nodes)if(/^(Desk|Apparatus)/.test(node.name)){
  assert(!node.translation&&!node.rotation&&!node.scale&&!node.matrix);
  for(const p of doc.meshes[node.mesh].primitives){
   const {data:v,min:lo,max:hi}=access(p.attributes.POSITION);
   furnitureParts.push({name:node.name,v,lo,hi,ids:access(p.indices).data});
  }
 }
}
function rig(name){
 const data=name==='annlee'?annlee:staff;
 const {doc,nodes,access,anim,trs,update,still,mul,skins}=makeRig(data);
 const missing=new Set(),base=trs(),quat=[0,0,0,1],parts=[];
 for(const node of nodes)if(node.mesh!=null)for(const p of doc.meshes[node.mesh].primitives){
  const pos=access(p.attributes.POSITION).data,j=access(p.attributes.JOINTS_0).data,w=access(p.attributes.WEIGHTS_0).data;
  const ids=access(p.indices).data;
  const fingers=skins[node.skin].joints.map(i=>nodes[i].name.startsWith('Hand.'));
  assert(!access(p.attributes.WEIGHTS_0).normalized);
  const hand=[];
  for(let i=0;i<pos.length/3;i++)for(let k=0;k<4;k++)if(fingers[j[i*4+k]]&&w[4*i+k]>.48){hand.push(i);break}
  parts.push({pos,j,w,ids,hand,skin:node.skin});
 }
 const bone=Object.fromEntries(nodes.map(n=>[n.name,n.world]));
 const transform=trs();
 function sample(a){
  for(const key of [a.clip,a.mixWeight&&a.mixClip])if(key&&!anim.has(key))missing.add(key);
  quat[1]=Math.sin(a.yaw*.5);quat[3]=Math.cos(a.yaw*.5);trs(a.pos,quat,undefined,base);
  update(still,base,a.clip,a.time,a.mixClip,a.mixTime,a.mixWeight,a.feetIK);
  const b={};
  for(const key of ['Hips','Spine','Neck','Head','Hand.L','Hand.R','Forearm.L','Forearm.R','Shin.L','Shin.R','Arm.L','Arm.R','Thigh.L','Thigh.R','Foot.L','Foot.R']){
   mul(base,bone[key],transform);
   b[key]=[transform[12],transform[13],transform[14]];
   if(args.includes('--motion')&&(key.startsWith('Foot')||key.startsWith('Hand'))){
    const L=key.startsWith('Foot')?.145:.115;
    b[key+'Tip']=[0,1,2].map(k=>transform[12+k]+L*transform[4+k]);
   }
  }
  const palettes=args.includes('--motion')?[]:still.palettes.map(pal=>{
   const dst=new Float32Array(pal.length);
   for(let i=0;i<pal.length;i+=16)mul(base,pal.subarray(i,i+16),dst,i);
   return dst;
  });
  return {...a,b,palettes,parts};
 }
 return {sample,missing}
}
const A=rig('annlee'),S=rig('staff');
function vertices(w){
 if(w.surface)return w.surface;
 w.surface=w.parts.map(({pos,j,w:wt,skin,ids,hand})=>{
  const mat=w.palettes[skin];
  const v=new Float32Array(pos.length);
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let i=0,l=0;i<pos.length;i+=3,l+=4){
   const x=pos[i],y=pos[i+1],z=pos[i+2];let X=0,Y=0,Z=0;
   for(let k=l;k<l+4;k++){
    const m=wt[k];if(m===0)continue;
    const t=16*j[k];
    X+=m*(x*mat[t]+y*mat[t+4]+z*mat[t+8]+mat[t+12]);
    Y+=m*(x*mat[t+1]+y*mat[t+5]+z*mat[t+9]+mat[t+13]);
    Z+=m*(x*mat[t+2]+y*mat[t+6]+z*mat[t+10]+mat[t+14]);
   }
   v[i]=X;v[i+1]=Y;v[i+2]=Z;
   x0=Math.min(x0,X);y0=Math.min(y0,Y);z0=Math.min(z0,Z);
   x1=Math.max(x1,X);y1=Math.max(y1,Y);z1=Math.max(z1,Z);
  }
  return {v,ids,hand,lo:[x0,y0,z0],hi:[x1,y1,z1]}
 });
 return w.surface
}
function handGap(a,b){ // nearest sampled mesh vertices, conservative upper bound
 let best=Infinity;
 for(const {v,hand} of vertices(a))for(const n of hand){
  const x=v[n*3],y=v[n*3+1],z=v[n*3+2];
  for(const {v:q,lo,hi} of vertices(b)){
   const ax=Math.max(0,lo[0]-x,x-hi[0]),ay=Math.max(0,lo[1]-y,y-hi[1]),az=Math.max(0,lo[2]-z,z-hi[2]);
   if(ax*ax+ay*ay+az*az>=best)continue;
   for(let i=0;i<q.length;i+=3){
    const u=q[i]-x,v=q[i+1]-y,w=q[i+2]-z;
    best=Math.min(best,u*u+v*v+w*w);
   }
  }
 }
 return Math.sqrt(best);
}
function rayBox(eye,d,lo,hi){
 let s=0,e=.96;
 for(let i=0;i<3;i++){
  if(Math.abs(d[i])<1e-12){if(eye[i]<lo[i]||eye[i]>hi[i])return false;continue}
  const a=(lo[i]-eye[i])/d[i],b=(hi[i]-eye[i])/d[i];
  s=Math.max(s,Math.min(a,b));e=Math.min(e,Math.max(a,b));
  if(s>e)return false;
 }
 return true;
}
// Staff silhouette tested with actual skinned triangles (two sided).
function intersects(o,d,{v:t,ids,lo,hi}){
 if(!rayBox(o,d,lo,hi))return false;
 for(let j=0;j<ids.length;j+=3){
  const i=3*ids[j],m=3*ids[j+1],n=3*ids[j+2];
  const ax=t[m]-t[i],ay=t[m+1]-t[i+1],az=t[m+2]-t[i+2];
  const bx=t[n]-t[i],by=t[n+1]-t[i+1],bz=t[n+2]-t[i+2];
  const px=d[1]*bz-d[2]*by,py=d[2]*bx-d[0]*bz,pz=d[0]*by-d[1]*bx;
  const det=ax*px+ay*py+az*pz;if(Math.abs(det)<1e-10)continue;
  const rx=o[0]-t[i],ry=o[1]-t[i+1],rz=o[2]-t[i+2];
  const u=(rx*px+ry*py+rz*pz)/det;if(u<0||u>1)continue;
  const qx=ry*az-rz*ay,qy=rz*ax-rx*az,qz=rx*ay-ry*ax;
  const v=(d[0]*qx+d[1]*qy+d[2]*qz)/det;if(v<0||u+v>1)continue;
  const h=(bx*qx+by*qy+bz*qz)/det;
  if(h>.0001&&h<.96)return true;
 }
 return false;
}
function obstruction(eye,target,actors,foe){
 const b=actors[target].b;
 const head=avg(b.Neck,b.Head,1.75);
 const refs=[head,b.Neck,avg(b.Hips,b.Neck,.65),avg(b.Hips,b.Neck,.32),b.Hips,b['Arm.L'],b['Arm.R']];
 const h=refs.map(p=>sub(p,eye));
 const blocked=[];
 for(let k=0;k<h.length;k++){
  const prop=furnitureParts.find(part=>intersects(eye,h[k],part));
  if(prop)blocked[k]=prop.name;
 }
 for(let i=1;i<actors.length;i++){
  if(i===target||i===foe)continue;
  const w=actors[i],[x,y,z]=w.pos;
  // all skeletal vertices stay within this broad phase prism
  if(!h.some(d=>rayBox(eye,d,[x-1,y-.10,z-1],[x+1,y+2.1,z+1])))continue;
  const surface=vertices(w);
  for(let k=0;k<h.length;k++)if(!blocked[k]&&surface.some(part=>intersects(eye,h[k],part)))blocked[k]=i;
 }
 return blocked.filter(Boolean);
}
function test(variant){
 const {sample,bounds}=scene(variant);
 const events={},peaks={},seen=[],go=[],near=[],strike=[],react=[],active=[],hits=[];
 const rectNames=['DeskA','DeskB','DeskC','Chair','Console','Booth'];
 const tickMap=new Map(ticks.map(v=>[v.t,v]));
 const times=Array.from(new Set([...Array.from({length:32*fps+1},(_,i)=>i/fps),...tickMap.keys()])).filter(t=>t<=end).sort((a,b)=>a-b);
 let previous,T,hitCount,minCount=100,maxCount=0,minVisible=100;
 for(const t of times){
  const c=sample(t);if(t<start)continue;
  const {eye,target,fov}=c.lens;
  const actors=[A.sample(c.hero),...c.staff.map(S.sample)];
  const foe=1+c.staff.findIndex(s=>s===c.foe||dist(s.pos,c.foe.pos)<.0001);
  assert(foe>0,'foe not in staff at '+t);
  minCount=Math.min(minCount,c.staff.length);maxCount=Math.max(maxCount,c.staff.length);
  hitCount=c.count;
  const record=(k,val,key,d,cut=0)=>{
   const o={t,val,key,d};
   if(!peaks[k]||val>peaks[k].val)peaks[k]=o;
   if(val<=cut)return;
   const l=events[k]??=[];
   const e=l.at(-1);
   if(!e||t-e.end>.052||e.key!==key)l.push({start:t,end:t,key,o});
   else{e.end=t;if(o.val>e.o.val)e.o=o}
  };
  let inside=0;
  for(let i=0;i<actors.length;i++){
   const w=actors[i],p=w.pos;
   const tag=id(i),hero=actors[0];
   const r=dist(p,hero.pos);
   if(i===0&&previous&&Object.entries(tails).some(([head,tail])=>t>=head*.5-.005&&t<=tail*.5-.005)){
    const b=w.b,before=previous[i].b;
    const shift=Math.max(...['Hand.L','Hand.R'].map(k=>Math.hypot(...sub(sub(b[k],b.Hips),sub(before[k],before.Hips))))) / (t-T);
    record('holdStill',1-Math.min(1,shift),'A','wrist speed '+fmt(shift)+'m/s',.86);
   }
   if(i){
    seen[i]=Math.min(seen[i]??Infinity,r);
    if(r<1.62){near[i]=true;go[i]??=t}
    if(r<1.72){
     const striking=/(strike|cross|jab|push|punch|attack)/;
     if(striking.test(w.clip)&&w.time>=.30&&w.time<=.70&&(!(w.mixWeight>.65))||striking.test(w.mixClip)&&w.mixTime>=.30&&w.mixTime<=.70&&w.mixWeight>=.35)strike[i]=true;
     if(w.clip==='hit'||w.mixClip==='hit'&&w.mixWeight>.2)react[i]=true;
    }
    if(i===foe)active[i]=true;
    const aim=unit(sub(target,eye)),rel=sub(w.b.Neck,eye),wg=dot(aim,rel),edge=wg*Math.tan(fov*Math.PI/360);
    const side=unit([aim[2],0,-aim[0]]),up=[-side[2]*aim[1],side[2]*aim[0]-side[0]*aim[2],side[0]*aim[1]];
    if(wg>0&&Math.abs(dot(rel,side))<edge*16/9&&Math.abs(dot(rel,up))<edge)inside++;
   }
   if(previous&&t-T>.00001){
    const dt=t-T;
    record('rootSpeed',dist(previous[i].pos,p)/dt,tag,xz(p),5.8);
    record('yawSpeed',Math.abs(Math.atan2(Math.sin(w.yaw-previous[i].yaw),Math.cos(w.yaw-previous[i].yaw)))*180/Math.PI/dt,tag,xz(p),510);
    for(const key of ['Hand.L','Hand.R','Foot.L','Foot.R']){
     const speed=Math.hypot(...sub(w.b[key],previous[i].b[key]))/dt;
     record(i?'staffJointSpeed':'heroJointSpeed',speed,tag+' '+key,xz(p)+' '+previous[i].clip+'→'+w.clip,12);
    }
   }
   for(let j=0;j<i;j++){
    const a=actors[j].pos;
    record(j?'staffGap':'heroGap',-dist(p,a),id(j)+'/'+tag,xz(a)+' '+xz(p),j?-.62:-.72);
   }
   for(let j=0;j<bounds.length;j++){
    const [a,b,c,d]=bounds[j],dx=Math.max(a-p[0],p[0]-c),dz=Math.max(b-p[2],p[2]-d);
    const safe=Math.hypot(Math.max(dx,0),Math.max(dz,0))+Math.min(0,Math.max(dx,dz));
    record('furniture',.22-safe,tag+'/'+rectNames[j],xz(p),0);
   }
  }
  minVisible=Math.min(minVisible,inside);
  const occ=[];
  if(!args.includes('--fast'))for(const index of [0,foe]){
   const block=obstruction(eye,index,actors,foe);
   const bad=[...new Set(block)].map(i=>typeof i==='number'?id(i)+' '+xz(actors[i].pos):i).join(',');
   occ.push(block.length);
   if(block.length)record(index?'foeBlocked':'heroBlocked',block.length,id(index)+'←'+bad.replace(/ \(.*?\)/g,''),'lens '+xz(eye)+' y='+fmt(eye[1],2)+' '+bad,1);
  }
  if(tickMap.has(t)){
   const {beat,k,hold}=tickMap.get(t),hero=actors[0],w=actors[foe];
   const r=dist(hero.pos,w.pos),g=hold&&!args.includes('--fast')?handGap(hero,w):null;
   const facing=a=>[-Math.sin(a.yaw),0,-Math.cos(a.yaw)];
   const toward=unit(sub(w.pos,hero.pos));
   const a=Math.acos(Math.max(-1,Math.min(1,dot(facing(hero),toward))))*180/Math.PI;
   const phase=q=>q.clip+'@'+fmt(q.time,2)+(q.mixWeight>.01?'+'+q.mixClip+'×'+fmt(q.mixWeight,2):'');
   hits.push({t,beat,hold,foe:foe-1,clip:hero.clip,r,g});
   if((hold&&variant==='perfect')||args.includes('--beats'))console.log(beat+' '+k+' '+fmt(t)+'s '+id(foe)+' '+phase(hero)+' vs '+phase(w)+' d='+fmt(r)+' yawErr='+fmt(a,0)+'°'+(g!=null?' nearHand='+fmt(g*1000,1)+'mm':'')+' blocked='+occ.join('/')+' visible='+inside);
  }
  previous=actors;T=t;
 }
 const list=a=>a.reduce((l,n,i)=>n?[...l,i-1]:l,[]);
 console.log(variant+' count='+hitCount+' staff='+minCount+'..'+maxCount+' minVisibleNecks='+minVisible+' near='+list(near).length+' strike='+list(strike).length+' recoil='+list(react).length+' active='+list(active).length);
 console.log(' S0..S9 min hero dist(m) '+seen.slice(1).map(r=>fmt(r,2)).join(' ')+' | strike '+list(strike).join(',')+' | hit '+list(react).join(','));
 console.log(' target IDs / beat '+hits.map(h=>h.beat+'→'+h.foe).join(' '));
 for(const [k,o] of Object.entries(peaks)){
  const sign=k.endsWith('Gap')?-1:1;
  const l=events[k]??[];

  console.log(' '+k+' '+fmt(o.val*sign)+' '+o.key+' @'+fmt(o.t)+' '+o.d+(l.length?'  ['+l.length+' intervals]':''));
  l.sort(k==='holdStill'?(a,b)=>b.end-b.start-a.end+a.start:(a,b)=>b.o.val-a.o.val||b.end-b.start-a.end+a.start);
  for(const e of l.slice(0,limit))console.log('   '+fmt(e.start)+'..'+fmt(e.end)+' '+e.key+' '+fmt(e.o.val*sign)+' @'+fmt(e.o.t)+' '+e.o.d);
 }
 if(A.missing.size||S.missing.size)console.error('WARNING missing clips (falls back to idle)',[...A.missing],[...S.missing]);
 if(args.includes('--strict')){
  assert.equal(minCount,10);assert.equal(maxCount,10);
  assert.equal(list(near).length,10);
  assert.ok(peaks.staffGap.val<-.58&&peaks.heroGap.val<-.70);
  assert.ok(peaks.furniture.val<.01);
  assert.ok((peaks.heroBlocked?.val||0)<5);
  assert.equal(A.missing.size+S.missing.size,0);
  if(variant==='perfect'){
    assert.ok(hits.filter(h=>h.hold&&['jab','cross'].includes(h.clip)).length===13,'not enough alternating punches');
    assert.equal(hitCount,13);
    assert.ok(hits.every(h=>!h.hold||(h.r<1.60&&(h.g===null||h.g<.012))));
  }
 }
}

// --motion runs at 240 Hz. The two successive 1/240s displacements are
// compared with the corresponding 1/120s displacement. For a true jump the
// finer displacement stays large (velocity ~doubles). Comparing successive
// displacement vectors catches changes in direction as well as speed.
function checkMotion(variant){
 const {sample}=scene(variant),hz=240,threshold=Number(param('mm',9));
 const groups={},jumps=[];
 let old,mid;
 const step=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
 const formatPose=a=>a.clip+'@'+fmt(a.time,2)+(a.mixClip?' '+a.mixClip+'×'+fmt(a.mixWeight,3):'');
 for(let frame=0;frame<=Math.floor(end*hz);frame++){
  const t=frame/hz,c=sample(t);
  const poses=[A.sample(c.hero),...c.staff.map(S.sample)];
  if(frame%2){mid=poses;continue}
  if(!old||t<start){old=poses;continue}
  for(let i=0;i<poses.length;i++){
   const a=old[i],b=mid[i],w=poses[i];
   const who=id(i);
   let worst=0,first=null;
   for(const key in a.b){
    const [x,y,z]=[a.b[key],b.b[key],w.b[key]];
    const u=step(x,y),v=step(y,z),q=step(x,z),d=Math.max(u,v);
    const h=Math.hypot(x[0]+z[0]-2*y[0],x[1]+z[1]-2*y[1],x[2]+z[2]-2*y[2]);
    const cat=(i?'S.':'A.')+(key.startsWith('Hand')?'hand':key.startsWith('Foot')?'foot':'body');
    const g=groups[cat]??={v120:0,v240:0,peak:0};
    if(!Number.isFinite(h))throw Error('non-finite '+who+' '+key+' t='+t);
    if(q*120>g.v120)g.v120=q*120;
    if(d*240>g.v240){g.v240=d*240;g.max=fmt(t-(u>v?1:0)/hz,5)+'s '+who+' '+key}
    if(h>g.peak)g.peak=h;
    if(h*1000>threshold&&h>worst){
     worst=h;
     const right=u>v?b:w,left=u>v?a:b;
     first={frame,t:t-(u>v?1:0)/hz,id:i,cat,k:key,h,v120:q*120,v240:d*240,reason:formatPose(left)+' → '+formatPose(right)};
    }
   }
   if(first)jumps.push(first);
  }
  old=poses;
 }
 console.log('MOTION '+variant+' • peak world speeds (m/s) • 240 Hz second difference threshold '+threshold+'mm • '+jumps.length+' flagged actor samples');
 const details=(e)=>fmt(e.t,5)+' '+id(e.id)+' '+e.k+' Δ²='+fmt(1000*e.h,1)+'mm '+fmt(e.v120,1)+'→'+fmt(e.v240,1)+'m/s  '+e.reason;
 for(const [k,g] of Object.entries(groups)){
  console.log(' '+k+' '+fmt(g.v120,2)+'→'+fmt(g.v240,2)+'m/s; peak at '+g.max+'; max Δ²='+fmt(g.peak*1000,1)+'mm');
 }
 // Retest suspicious transitions at 16x finer spacing. A continuous
 // high-curvature path can have a large second difference at the original
 // sampling rate, while the displacement itself shrinks after subdivision.
 const candidates=new Map();
 for(const e of jumps){
  const slot=candidates.get(e.frame)??[];slot.push(e);candidates.set(e.frame,slot);
 }
 const confirmed=[],fine=16,eps=Number(param('jump',5));
 if(candidates.size){
  const second=scene(variant);
  for(let f=0;f<=Math.floor(end*hz);f+=2){
   const targets=candidates.get(f);
   if(!targets){second.sample(f/hz);continue}
   for(let k=0;k<=fine*2;k++){
    const q=((f-2)*fine+k)/(hz*fine),c=second.sample(q);
    for(const marker of targets){
     const a=marker.id?S.sample(c.staff[marker.id-1]):A.sample(c.hero);
     const pos=a.b[marker.k];
     if(marker.prev){
      const d=step(pos,marker.prev);
      if(d>(marker.peak||0)){
       marker.fineTime=q;marker.peak=d;
      }
     }
     marker.prev=pos;
    }
   }
   for(const marker of targets)if(marker.peak*1000>eps)confirmed.push(marker);
  }
 }
 const highest=Math.max(0,...jumps.map(j=>j.peak||0));
 console.log(' 3840 Hz local recheck: '+confirmed.length+' steps >'+eps+'mm, max '+fmt(highest*1000,2)+'mm');
 confirmed.sort((a,b)=>b.peak-a.peak);
 for(const e of confirmed.slice(0,limit))console.log('  JUMP '+fmt(e.fineTime,6)+' '+id(e.id)+' '+e.k+' '+fmt(e.peak*1000,1)+'mm '+e.reason);
 if(!args.includes('--detail'))jumps.length=0;
 jumps.sort((a,b)=>b.h-a.h);
 for(const which of ['A','S'])for(const j of jumps.filter(o=>o.cat[0]===which).slice(0,limit))console.log('  '+details(j));
 if(A.missing.size||S.missing.size)console.error('WARNING missing clips', [...A.missing],[...S.missing]);
 if(args.includes('--strict')&&(confirmed.length||A.missing.size+S.missing.size))process.exitCode=1;
}
if(require.main===module){
 for(const variant of param('mode','perfect,miss').split(','))(args.includes('--motion')?checkMotion:test)(variant);
}else module.exports={scene,S,vertices,game};
