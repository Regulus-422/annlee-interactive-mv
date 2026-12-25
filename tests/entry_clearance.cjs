// K01: examine the 1.9 s alert before the first frame covered by contact.cjs.
// node tests/entry_clearance.cjs
// node tests/entry_clearance.cjs --formation=/tmp/candidate.json --strict
// Optional: --fps=120, --game=/path/to/K01.
// This is a lower bound on seat penetration, not a general collision solver.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),vm=require('node:vm');
const args=process.argv.slice(2);
const option=(name,fallback)=>{
 const flag='--'+name;
 const index=args.findIndex(s=>s===flag||s.startsWith(flag+'='));
 if(index<0)return fallback;
 const value=args[index]===flag?args[index+1]:args[index].slice(flag.length+1);
 assert(value&&!value.startsWith('--'),'Missing value for '+flag);
 return value;
};
assert(!args.includes('--motion'),'Entry clearance needs skinned vertices. Omit --motion.');
const {scene,S,vertices,game}=require('./contact.cjs');
const fps=Number(option('fps',60)),seconds=1.9;
assert(Number.isInteger(fps)&&fps>=1,'Expected a positive integer --fps');
const formation=path.resolve(option('formation',path.join(game,'src/formation.json')));
const ctx=scene('perfect',formation);
const data=ctx.files.formation;
assert(data.zero===4&&Number.isInteger(data.res)&&data.res>0,'Expected K01 four-beat alert');
assert(data.frames.length>data.zero*data.res,'Missing entry frames');
for(const row of data.frames.slice(0,data.zero*data.res+1))
 assert(row.length===71&&row.every(Number.isFinite),'Invalid K01 entry row');

// Sample the actual alert branch including its start offsets and walk blend.
// Replace just the WebGL draw call. Fixed seat coordinates come from the
// original room, independently of the motion file being tested.
const {chairs,sample}=vm.runInContext(`(()=>{
 let queue;
 render=frame=>{queue=frame.actors};
 p=shots.terminal[1];
 setmode('alert');
 return {
  chairs:crew.map(([pos])=>pos),
  sample(t){
   queue=null;
   total=elapsed=t;
   paint(0);
   return queue?.filter(a=>a.kind==='staff');
  }
 };
})()`,ctx);
const owner=[4,3,2,1,9,8,5,6,7]; // desk A, B, C, three chairs each
assert.equal(chairs.length,owner.length);
// tools/lab.py seat(): 489 × 450 × 68 mm rounded pad. Use a smaller
// cylinder fully inside it so bevels and touching the surface don't count.
const rad=.195,mid=.456,half=.029;
function penetration(parts,[x,,z]){
 let inside=0;
 for(const {v,lo,hi} of parts){
  if(lo[0]>x+rad||hi[0]<x-rad||lo[2]>z+rad||hi[2]<z-rad)continue;
  for(let j=0;j<v.length;j+=3){
   if(Math.abs(v[j+1]-mid)>=half)continue;
   if((v[j]-x)**2+(v[j+2]-z)**2<rad*rad)inside++;
  }
 }
 return inside;
}
const events=new Map();
let frames=0,blocked=0;
for(let frame=0;frame/fps<seconds;frame++){
 const t=frame/fps,staff=sample(t);
 assert.equal(staff?.length,10,'Incomplete alert render at '+t);
 frames++;
 let hit=false;
 for(const [i,actor] of staff.entries()){
  const parts=vertices(S.sample(actor));
  assert(parts.length&&parts.every(p=>p.lo.every(Number.isFinite)&&p.hi.every(Number.isFinite)),'Bad staff mesh S'+i);
  for(const [k,chair] of chairs.entries()){
   if(i===owner[k])continue; // seated actors start in contact with their own pad
   const n=penetration(parts,chair);
   if(!n)continue;
   hit=true;
   const key='S'+i+' → Desk'+'ABC'[Math.floor(k/3)]+' seat S'+owner[k];
   const e=events.get(key)||{first:t,count:0,peak:0};
   e.last=t;e.count++;
   if(n>e.peak){e.peak=n;e.time=t}
   events.set(key,e);
  }
 }
 if(hit)blocked++;
}
assert.equal(S.missing.size,0,'Missing staff animation: '+[...S.missing].join(', '));
console.log('Formation:',formation);
console.log('K01 alert, '+fps+' Hz, '+blocked+'/'+frames+' frames with other-seat penetration, '+events.size+' pairs');
for(const [key,e] of events)
 console.log(key+': '+e.count+' frames, first '+e.first.toFixed(3)+'s, last '+e.last.toFixed(3)+'s, peak '+e.peak+' vertices at '+e.time.toFixed(3)+'s');
if(args.includes('--strict')&&events.size)process.exitCode=1;
