// Standalone shell logic on a simulated DOM and deterministic audio clock.
// node tests/test.cjs /path/to/K01.html
const fs=require('node:fs'),assert=require('node:assert/strict')
const raw=fs.readFileSync(process.argv[2],'utf8')
const ids=[...raw.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1])
const script=[...raw.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])
assert.equal(script.length,3);script.forEach(s=>new Function(s))
class Elem {
 constructor(){Object.assign(this,{style:{setProperty(){}},dataset:{},classList:{toggle(){}},children:[],clientWidth:1280,clientHeight:720})}
 replaceChildren(){this.children=[]}
 addEventListener(){}
 append(el){this.children.push(el)}
 querySelector(){return new Elem()}
 blur(){}
 setPointerCapture(){}
}
const nodes=Object.fromEntries(ids.map(i=>[i,new Elem()]))
const document={createElement:()=>new Elem(),querySelectorAll:()=>[],getElementById(k){assert(k in nodes,k);return nodes[k]}}
const window={addEventListener(){}}
class Audio {pause(){} play(){return Promise.resolve()}}
class Image {decode(){return Promise.resolve()}}
const tests=()=>{
 assert.equal(mode,'boot'); down('KeyR');assert.equal(mode,'boot');unlock();
 loaded=true;render=null;
 const pass=(s)=>{for(let n=0;n<Math.round(s*50);n++){elapsed+=.02;total+=.02;paint(.02)}}
 const tap=k=>{down(k);up(k)}
 const go=id=>{navigate(id);pass(7);assert.equal(spot,id);tap('KeyE')}
 tap('Enter');pass(1.9);assert.equal(mode,'seat');tap('KeyE');pass(2);assert.equal(mode,'roam')
 for(const id of ['chair','desk','monitor','door','terminal']){
  go(id);assert.equal(mode,'detail')
  if(id==='desk'){tap('Space');assert.equal(page,1);assert($('card').innerHTML.includes('第一次'))}
  if(id==='monitor'){tap('ArrowLeft');assert.equal(page,2);tap('ArrowRight');assert.equal(page,0)}
  if(id!=='terminal')tap('KeyE')
 }
 down('Space');pass(3);up('Space');assert.equal(mode,'battle');tap('KeyP');assert(pause);tap('KeyP');assert(!pause)
 const beatKeys={L:'ArrowLeft',R:'ArrowRight',S:'Space'}
 const perform=(limit,early=false)=>{
   let i=0;
   for(const n of marks){
    audio.currentTime=n.t;paint(.01)
    if(i++<limit){const code=beatKeys[n.key];down(code);if(n.long&&!early){audio.currentTime=n.end;paint(.01)}up(code)}
   }
   audio.currentTime=32;audio.onended()
 }
 perform(13);assert.equal(count,13);assert.equal(mode,'exit');go('door');assert.equal(mode,'end')
 tap('Enter');tap('KeyR');perform(7);assert.equal(mode,'fail');assert.equal(count,7);tap('KeyE');pass(2);assert.equal(mode,'roam')
 go('terminal');$('handle').onpointerdown({clientX:0,pointerId:1});$('handle').onpointermove({clientX:1200});pass(2.3);assert.equal(mode,'battle')
 perform(8);assert.equal(mode,'exit');tap('Escape');tap('KeyR');perform(13,true);assert.equal(count,10)
 tap('Escape');$('show').onclick()
 const angles=new Set();let peak=0;render=Object.assign(args=>{assert.equal(args.actors.length,11);assert(args.eye.every(Number.isFinite));peak=Math.max(peak,args.heroLight)}, {project:()=>[.5,.45]})
 for(let i=0;i<1920;i++){audio.currentTime=i/60;paint(1/60);angles.add(combat(audio.currentTime).cut)}
 audio.onended();assert.equal(count,13);assert.equal(mode,'exit');assert.equal(angles.size,3);assert(peak>.99)
 render=null;pass(6.3);assert.equal(mode,'end');assert(!$('end').hidden)
 tap('Enter');tap('KeyR');perform(0);$('again').onclick();assert.equal(mode,'rise');pass(1.51);assert.equal(mode,'roam')
 tap('Escape');$('finale').onclick();assert.equal(audio.currentTime,20);assert.equal(count,9)
 audio.currentTime=22;paint(.01);assert(heldNote);audio.currentTime=24.2;paint(.01);assert.equal(count,11)
 audio.currentTime=32;audio.onended();assert.equal(count,13);assert.equal(mode,'exit')
 tap('Escape');tap('KeyR')
 for(const n of marks.filter(a=>a.long)){
  audio.currentTime=n.t;down('Space');const prev=count;const faces=new Set()
  for(let i=0;i<=n.tail-n.beat;i++){
   audio.currentTime=n.t+.5*i;paint(.01)
   const shot=combat(audio.currentTime)
   assert.equal(shot.staff.length,10);assert.equal(shot.hero.clip,i%2?'cross':'jab')
   assert(Math.abs(shot.hero.time-.5)<.0001);assert(shot.light>=.78)
   faces.add(shot.staff.indexOf(shot.foe))
   assert.equal(count,prev+Number(i===n.tail-n.beat))
  }
  assert.equal(faces.size,n.tail-n.beat+1);up('Space')
 }
 assert.equal(count,3)
 tap('Escape');tap('KeyR')
 audio.currentTime=21.995;down('Space');audio.currentTime=22.6;paint(.01);up('Space')
 for(let i=46;i<=48;i++){
  audio.currentTime=i*.5-.005;paint(.01)
  const shot=combat(audio.currentTime)
  assert.equal(shot.light,0);assert.equal(shot.power,0);assert.notEqual(shot.foe.clip,'hit')
 }
 assert.equal(count,0)
 console.log('Held chains 4/4/5, target handoffs and real keyup interruption OK')
 console.log('Finale 20s seek, charge and release OK')
 console.log('Preload lock, automatic exit, failure retry OK')
 console.log('Logic OK • 5 props • pull / hold • 7, 8 and 13 hits • early release • 1920 simulated frames • shots A / B / C')
}
const logic=script[2].replace(/\nload\(\);/,'').replace(/\}\)\(\);\s*$/,';('+tests.toString()+')()})();')
new Function('document','window','requestAnimationFrame','Image','Audio','assert',script[0]+script[1]+logic)(document,window,()=>{},Image,Audio,assert)
