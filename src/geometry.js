// Direct vertex streams. A room or an actor is assembled once on page load.
// Shared index and vertex buffers drive both the main and reflected passes.
function makeGeometry(){
  'use strict';
  function mul(a,b,o=new Float32Array(16),j=0) {
    for(let i=0;i<16;i+=4) {
      const x=b[i],y=b[i+1],z=b[i+2],w=b[i+3];
      for(let u=0;u<4;u++)o[j+i+u]=a[u]*x+a[u+4]*y+a[u+8]*z+a[u+12]*w;
    }
    return o;
  }
  function trs(t=[0,0,0],q=[0,0,0,1],s=[1,1,1],m=new Float32Array(16)){
    const [x,y,z,w]=q;
    m[0]=(1-2*(y*y+z*z))*s[0];m[1]=2*(x*y+w*z)*s[0];m[2]=2*(x*z-w*y)*s[0];m[3]=0;
    m[4]=2*(x*y-w*z)*s[1];m[5]=(1-2*(x*x+z*z))*s[1];m[6]=2*(y*z+w*x)*s[1];m[7]=0;
    m[8]=2*(x*z+w*y)*s[2];m[9]=2*(y*z-w*x)*s[2];m[10]=(1-2*(x*x+y*y))*s[2];m[11]=0;
    m[12]=t[0];m[13]=t[1];m[14]=t[2];m[15]=1;
    return m;
  }
  const doc={nodes:[],scenes:[{nodes:[]}],animations:[],skins:[],materials:[],meshes:[],textures:[]};
  const batches=[],streams=[],ids=new Map(),canvases=[],roots=doc.scenes[0].nodes;
  let batch;
  function group(name){
    batch=new Map();
    batches.push([name,batch]);
  }
  function material(name,rgb,metal=0,rough=.5,em=[0,0,0],map){
    if(ids.has(name))throw Error('Duplicate material '+name);
    const pbr={baseColorFactor:[...rgb,1],metallicFactor:metal,roughnessFactor:rough};
    const mat={name,emissiveFactor:em,pbrMetallicRoughness:pbr};
    if(map){
      const index=canvases.push(map)-1;
      doc.textures.push({source:index});
      pbr.baseColorTexture={index};
      mat.emissiveTexture={index};
    }
    ids.set(name,doc.materials.push(mat)-1);
    return name;
  }
  function face(points,name,uv,normals,weights){
    if(!batch)group('Surface');
    if(!ids.has(name))throw Error('Unknown material '+name);
    if(!batch.has(name))batch.set(name,{p:[],uv:[],n:[],w:[],i:[]});
    const a=batch.get(name),idx=a.p.length/3;
    let flat;
    if(!normals){
      const p=points[0],u=points[1],v=points.at(-1);
      const x=u[0]-p[0],y=u[1]-p[1],z=u[2]-p[2],X=v[0]-p[0],Y=v[1]-p[1],Z=v[2]-p[2];
      const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X,k=1/(Math.hypot(nx,ny,nz)||1);
      flat=[nx*k,ny*k,nz*k];
    }
    for(let i=0;i<points.length;i++){
      a.p.push(...points[i]);a.n.push(...(flat||normals[i]));
      a.uv.push(uv?uv[i][0]:0,uv?uv[i][1]:0);
      if(weights)a.w.push(Array.isArray(weights)?weights[i]:weights);
      if(i>=2)a.i.push(idx,idx+i-1,idx+i);
    }
  }
  function stream(data,n=1,bounds=false){
    if(!ArrayBuffer.isView(data))data=new Float32Array(data);
    const componentType=data instanceof Uint16Array?5123:data instanceof Uint32Array?5125:5126;
    const v={data,n,count:data.length/n,componentType};
    if(bounds){
      v.min=[Infinity,Infinity,Infinity];v.max=[-Infinity,-Infinity,-Infinity];
      for(let i=0;i<data.length;i++){
        const j=i%3;v.min[j]=Math.min(v.min[j],data[i]);v.max[j]=Math.max(v.max[j],data[i]);
      }
    }
    return streams.push(v)-1;
  }
  function finish(rig,dye){
    const bone=new Map();
    if(rig){
      const {joints,clips}=rig,world=[],inv=[];
      joints.forEach(({name,parent,translation,rotation},j)=>{
        bone.set(name,j);
        doc.nodes.push({name,translation,rotation,children:[]});
        (parent<0?roots:doc.nodes[parent].children).push(j);
        const local=trs(translation,rotation);
        const t=world[j]=parent<0?local:mul(world[parent],local);
        // Inverse of a rigid bind transform.
        for(let i=0;i<3;i++)inv.push(t[i],t[4+i],t[8+i],0);
        for(let i=0;i<12;i+=4)inv.push(-t[12]*t[i]-t[13]*t[i+1]-t[14]*t[i+2]);
        inv.push(1);
      });
      doc.skins.push({joints:joints.map((_,i)=>i),inverseBindMatrices:stream(inv,16)});
      for(const clip of clips){
        const anim={name:clip.name,samplers:[],channels:[]},clock=new Map();
        for(const {joint,path,times,values} of clip.channels){
          if(!clock.has(times))clock.set(times,stream(times));
          anim.channels.push({sampler:anim.samplers.length,target:{node:joint,path}});
          anim.samplers.push({input:clock.get(times),output:stream(values,path==='rotation'?4:3)});
        }
        doc.animations.push(anim);
      }
    }
    for(const [name,chunks] of batches){
      const primitives=[];
      for(const [mat,a] of chunks){
        const count=a.p.length/3,attributes={POSITION:stream(a.p,3,true),NORMAL:stream(a.n,3),TEXCOORD_0:stream(a.uv,2)};
        if(dye){
          const colors=new Float32Array(count*3);
          for(let k=0;k<a.p.length;k+=3)colors.set(dye(mat,a.p[k],a.p[k+1],a.p[k+2]),k);
          attributes.COLOR_0=stream(colors,3);
        }
        if(rig){
          if(a.w.length!==count)throw Error('Missing weights on '+mat);
          const j=new Uint16Array(count*4),w=new Float32Array(count*4);
          a.w.forEach((binding,i)=>{
            let n=i*4,sum=0;
            for(const key in binding){
              if(!bone.has(key)||n>=i*4+4)throw Error('Invalid joint '+key);
              j[n]=bone.get(key);w[n++]=binding[key];sum+=binding[key];
            }
            if(Math.abs(1-sum)>.0001)throw Error('Invalid weight on '+mat);
          });
          attributes.JOINTS_0=stream(j,4);attributes.WEIGHTS_0=stream(w,4);
        }
        const indices=stream(count<65536?new Uint16Array(a.i):new Uint32Array(a.i));
        primitives.push({attributes,indices,material:ids.get(mat)});
      }
      if(primitives.length){
        const node={name,mesh:doc.meshes.push({name,primitives})-1};
        if(rig)node.skin=0;
        roots.push(doc.nodes.push(node)-1);
      }
    }
    batches.length=0;batch=null;
    const access=idx=>streams[idx];
    return {doc,access,canvases,procedural:true};
  }
  return {group,face,material,finish};
}
