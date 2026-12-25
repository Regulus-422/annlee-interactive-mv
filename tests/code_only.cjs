// Verify the released single file rather than the source directory.
const assert=require('node:assert/strict'),fs=require('node:fs');
const page=fs.readFileSync(process.argv[2],'utf8');
const scripts=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(scripts.length,3);
assert(!/\.gl[bTf]|\.fbx|\.obj\b|data:image\/|fetch\(|XMLHttpRequest|https?:\/\//i.test(page),'External or rendered asset found');
const data=new Function(scripts[0]+';return files;')();
assert.deepEqual(Object.keys(data).sort(),['formation','notes','wav']);
assert.equal(data.notes.length,13);assert.equal(data.formation.contacts.length,23);
const parts=new Function(scripts[1]+';return [proceduralLab(),proceduralAnnlee(),proceduralStaff()]')();
for(const [idx,{doc,access}] of parts.entries()){
 if(idx){
  assert.equal(doc.skins[0].joints.length,16);
  assert.equal(doc.animations.length,idx===1?12:10);
 }
 let tris=0;
 for(const m of doc.meshes)for(const p of m.primitives){
  const attrs=p.attributes,n=access(attrs.POSITION).count;
  for(const attribute of Object.values(attrs)){
   assert.equal(access(attribute).count,n);
   assert(access(attribute).data.every(Number.isFinite));
  }
  assert(access(p.indices).data.every(i=>i<n));
  tris+=access(p.indices).count/3;
  if(idx){
   const joints=access(attrs.JOINTS_0).data,w=access(attrs.WEIGHTS_0).data;
   assert(joints.every(j=>j>=0&&j<16));
   for(let j=0;j<w.length;j+=4) assert(Math.abs(w[j]+w[j+1]+w[j+2]+w[j+3]-1)<.0001);
  }
 }
 console.log(['Lab','Annlee','Staff'][idx],tris,'triangles');
}
const {scene}=require('./contact.cjs');
for(const mode of ['perfect','miss','early','late','drop']){
 const c=scene(mode),cast=new Set(),loose=[],tight=[];
 for(let i=0;i<32*60;i++){
  const {staff,hero}=c.sample(i/60);
  const ds=staff.map(({pos})=>Math.hypot(pos[0]-hero.pos[0],pos[2]-hero.pos[2]));
  loose.push(ds.filter(d=>d<=2.55).length);tight.push(ds.filter(d=>d<=1.625).length);
  ds.forEach((d,i)=>{if(d<=1.625)cast.add(i)});
 }
 assert.equal(cast.size,10);
 assert(Math.max(...loose)<=4);assert(Math.max(...tight)<=2);
 console.log(mode,'cast',cast.size,'peak',Math.max(...loose),'close',Math.max(...tight),'4s windows',Array.from({length:8},(_,i)=>Math.max(...loose.slice(i*240,(i+1)*240))).join('/'));
}
