/* Headless K01 camera continuity test. Each frame uses the actual score and combat solver.
   Positions use metres and degrees. Projected root anchors assume a 1280x720 viewport.
   Run node tests/camera_test.cjs [old-game.js new-game.js] [--strict]. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),game=root;
const args=process.argv.slice(2).filter(x=>!x.startsWith('--'));
const config=fs.readFileSync(path.join(game,'src/scene_demo.gd'),'utf8').split('"K01": {')[1].split('"K02":')[0];
const tails=Object.fromEntries([...config.matchAll(/(\d+):(\d+)/g)].map(m=>[m[1],+m[2]]));
const notes=[...config.matchAll(/(\d+):"([LSR])"/g)].map(m=>[+m[1],m[2],tails[m[1]]||null]);
assert.equal(notes.length,13);
const fps=60,frames=32*fps;
function build(file,variant){
 const node=()=>({style:{setProperty(){}},dataset:{},classList:{toggle(){}},clientWidth:1280,clientHeight:720,children:[],addEventListener(){},append(){},replaceChildren(){}});
 const ids=new Map();
 const document={createElement:node,querySelectorAll:()=>[],getElementById:k=>{if(!ids.has(k))ids.set(k,node());return ids.get(k)}};
 const sandbox={document,window:node(),console,performance,Image:class{},Audio:class{pause(){}play(){return Promise.resolve()}},requestAnimationFrame(){},files:{notes,shots:[0,1,2],formation:JSON.parse(fs.readFileSync(path.join(game,'src/formation.json'),'utf8'))},variant};
 const js=fs.readFileSync(file,'utf8').replace(/^load\(\);\s*$/m,'');
 vm.runInNewContext(js+`
  loaded=true;unlock();start(variant==='perfect');
  this.sample=t=>{
   sec=audio.currentTime=t;
   if(variant==='late')for(const m of marks)if(m.status==='open'&&t>=m.t+.199)press(m.key,m.t+.199);
   settle(t);
   return {...combat(t),count}
  }
 `,sandbox,{filename:file});
 return sandbox.sample;
}
const sub=(a,b)=>a.map((x,i)=>x-b[i]), len=v=>Math.hypot(...v),unit=v=>v.map(x=>x/len(v)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
function view({lens:{eye,target,fov},hero,foe}){
 const z=unit(sub(eye,target)),x=unit(cross(Math.abs(z[1])>.99999?[0,0,-1]:[0,1,0],z)),y=cross(z,x);
 const d=360/Math.tan(fov*Math.PI/360);
 const project=([px,py,pz],h)=>{const v=sub([px,py+h,pz],eye),w=-dot(z,v);assert(w>.04);return [640+d*dot(x,v)/w,360-d*dot(y,v)/w]};
 return {basis:[x,y,z],eye,fov,hero:project(hero.pos,1.28),foe:project(foe.pos,1.28),project,bounds:[project(hero.pos,0),project(hero.pos,1.69),project(foe.pos,0),project(foe.pos,1.8)]};
}
function test(file,variant){
 const sample=build(file,variant);
 let prev=null,count=0,clip=0,outliers=0,peaks={};
 for(let frame=0;frame<=frames;frame++){
  const t=frame/fps,c=sample(t),now=view(c);count=c.count;
  if(now.bounds.some(([x,y])=>x<0||y<0||x>1280||y>720))clip++;
  if(prev){
   const angle=Math.acos(Math.max(-1,Math.min(1,(now.basis.reduce((s,v,i)=>s+dot(v,prev.basis[i]),0)-1)*.5)))*180/Math.PI;
   const m={eyeM:len(sub(now.eye,prev.eye)),axisDeg:angle,fovDeg:Math.abs(now.fov-prev.fov),heroPx:len(sub(now.hero,prev.hero)),foePx:len(sub(now.foe,prev.lanes[c.staff.indexOf(c.foe)]))};
   for(const [key,value] of Object.entries(m)){assert(Number.isFinite(value));if(!peaks[key]||value>peaks[key].value)peaks[key]={value,t}}
   if(m.eyeM>.5||m.axisDeg>5||m.fovDeg>2||m.heroPx>30||m.foePx>30)outliers++;
  }
  now.lanes=c.staff.map(foe=>now.project(foe.pos,1.28));prev=now;
 }
 assert.equal(count,variant==='miss'?0:13);
 console.log(variant,'hits',count,'outliers',outliers,'offscreen',clip,'|',Object.entries(peaks).map(([k,{value,t}])=>k+' '+value.toFixed(3)+'@'+t.toFixed(3)).join('  '));
 if(process.argv.includes('--strict'))assert.equal(clip,0,'a lead actor left the frame');
 return outliers;
}
const sources=args.length?args:[path.join(game,'src/game.js')];
for(const file of sources){
 console.log(path.relative(root,file),'32s, 1920 frame steps @ 60Hz. Peaks: units/frame @ s');
 for(const variant of ['perfect','miss','late']){
  const jumps=test(file,variant);
  if(file===sources.at(-1)&&process.argv.includes('--strict'))assert.equal(jumps,0,'camera discontinuities');
 }
}
