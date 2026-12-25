// K01 standalone renderer. Runtime geometry only. Y up, metres.
async function createLab(canvas, assets) {
  'use strict';
  const gl = canvas.getContext('webgl2', {antialias:true,alpha:false,premultipliedAlpha:false,preserveDrawingBuffer:false});
  if(!gl) throw Error('WebGL 2 unavailable');
  const I = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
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
  const diff=(a,b)=>a.map((x,i)=>x-b[i]);
  const norm=a=>{const len=Math.hypot(...a)||1;return a.map(x=>x/len)};
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  let vp=I;
  function camera(eye,target,fov,aspect){
    const z=norm(diff(eye,target)),x=norm(cross(Math.abs(z[1])>.99999?[0,0,-1]:[0,1,0],z)),y=cross(z,x);
    const f=1/Math.tan(fov*Math.PI/360),near=.04,far=80;
    return mul([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)/(near-far),-1, 0,0,2*near*far/(near-far),0],
      [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
  }
  const bonesMax=Math.min(110,Math.floor((gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS)-20)/4));
  const vs=`#version 300 es
    precision highp float;
    layout(location=0) in vec3 vertex;
    layout(location=1) in vec3 normIn;
    layout(location=2) in vec2 st;
    layout(location=3) in vec4 joint;
    layout(location=4) in vec4 weight;
    layout(location=5) in vec4 tint;
    uniform mat4 viewProj,model,palette[${bonesMax}];
    uniform bool skin;
    out vec3 p,n;
    out vec2 uv;
    out vec3 color;
    void main(){
      mat4 M=model;
      if(skin){
        ivec4 j=ivec4(joint);
        M=M*(weight.x*palette[j.x]+weight.y*palette[j.y]+weight.z*palette[j.z]+weight.w*palette[j.w]);
      }
      p=(M*vec4(vertex,1.)).xyz;
      n=normalize(mat3(M)*normIn);uv=st;color=tint.rgb;
      gl_Position=viewProj*vec4(p,1.);
    }`;
  const fs=`#version 300 es
    precision highp float;
    in vec3 p,n,color;
    in vec2 uv;
    uniform vec3 eye,base,emit;
    uniform vec4 surf; // metal, roughness, material family, actor
    uniform vec4 cues; // flash, monitor, door, hero
    uniform sampler2D albedo,litMap,mirror;
    uniform vec2 invSize;
    uniform bool reflection;
    out vec4 frag;
    float noise(vec2 st){
      return fract(52.982*fract(dot(st,vec2(.06711056,.00583715))));
    }
    float band(float v,float w){return 1.-smoothstep(w*.35,w,abs(fract(v)-.5));}
    vec3 lightRig(vec3 r,float gloss){
      // Analytic strips and soft boxes reflected in metal and glass.
      vec3 ray=p+r*((5.8-p.y)/max(.08,r.y));
      vec2 d=abs(fract(ray.xz*vec2(.73,.91))-.5);
      float panel=1.-smoothstep(.12+.18*gloss,.58-.08*gloss,max(d.x,d.y));
      float ceiling=smoothstep(-.05,.56,r.y)*(.28+.65*panel);
      float az=r.x/(abs(r.x)+abs(r.z)+.001);
      float stripe=band(az*7.5+.38,.07+.19*(1.-gloss));
      float rim=1.-smoothstep(.06,.52,abs(r.y-.13));
      return vec3(.77,.95,1.)*(.08+ceiling+rim*(.18+stripe*1.32));
    }
    void main(){
      if(reflection && p.y<-.02)discard;
      vec3 V=normalize(eye-p),N=normalize(n);
      if(dot(N,V)<0.)N=-N;
      float metal=surf.x,rough=max(.12,surf.y),actor=surf.w;
      int family=int(surf.z+.1);
      vec3 tex=texture(albedo,uv).rgb;
      vec3 al=base*color*tex*tex;
      vec3 em=emit*texture(litMap,uv).rgb;
      float nv=max(0.,dot(N,V));
      float edge=pow(1.-nv,3.);
      vec3 R=reflect(-V,N);
      float key=max(0.,dot(N,vec3(-.375,.823,.42)));
      float fill=max(0.,dot(N,vec3(.883,.34,-.32)));
      float bounce=.235+.13*N.y;
      vec3 c=al*(.95-.63*metal)*(bounce+.69*key+.24*fill)*vec3(.925,1.01,1.04);
      c+=lightRig(R,1.-rough)*mix(vec3(.036),al,metal)*(.26+.69*(1.-rough)+edge*.7);
      c+=vec3(.44,.83,.97)*edge*(.037+.075*metal+.04*actor);
      if(actor>.1){
        // Softbox opposite the monitor bank, with cool spill from the scanner.
        float contour=pow(1.-nv,2.)*max(0.,dot(N,vec3(.12,.54,-.83)));
        c+=al*(.065+.09*actor+cues.w*.19+.135*max(0.,-N.z));
        c+=vec3(.43,.86,.97)*contour*(.22+.28*actor);
        float halo=exp(-1.28*dot(p.xz-vec2(-5.,0.),p.xz-vec2(-5.,0.)));
        c+=halo*vec3(.52,.81,1.)*(.26*al+.11*edge)*smoothstep(.74,1.53,p.y);
        c*=.83+.17*smoothstep(.01,.49,p.y);
        c+=vec3(.66,.87,.98)*pow(max(0.,dot(N,normalize(vec3(-.4,.85,.35)+V))),24.)*.06;
      }
      c+=em*.98;
      if(family==1){
        // Anisotropic reflection from a real mirrored pass; no reflected lettering baked in.
        vec2 f=gl_FragCoord.xy*invSize;
        float brushed=noise(floor(p.xz*vec2(8.,390.)))-.5;
        vec2 q=f+vec2(.001,.004)*brushed;
        vec2 off=vec2(0.,.0025+.004*edge);
        vec3 refl=texture(mirror,q).rgb*.5+texture(mirror,q-off).rgb*.25+texture(mirror,q+off).rgb*.25;
        c=mix(c,refl*refl*.95,.31+.37*edge)+brushed*.015;
        c*=.54+.46*smoothstep(.02,.95,min(9.-abs(p.x),7.-abs(p.z)));
        float pulse=exp(-abs(length(p.xz)-3.1)*4.);
        c+=vec3(.25,.63,.59)*pulse*cues.w*.65;
        if(cues.x>.02||cues.w>.03) {
          float radius=cues.x>.02?.51+1.92*(1.-cues.x):2.5-cues.w*1.98;
          float dist=abs(length(p.xz)-radius);
          c+=vec3(.61,1.,.92)*max(.78*cues.x,.5*cues.w)*(1.22*exp(-dist*52.)+.48*exp(-dist*6.));
        }
      }
      if(family==2){
        float hor=1.-smoothstep(.02,.28,abs(R.y-.25));
        c=c*.60+vec3(.018,.06,.058)*hor;
        c*=.58+.42*smoothstep(0.,.72,p.y);
      }
      if(family==3){
        // Each cell samples a different area of the live procedural scan.
        vec2 center=vec2(.5,.5),extent=vec2(1.);
        if(abs(p.x)>1.27){
          vec2 cell=round(vec2((abs(p.x)-1.77)/.92,(p.y-2.66)/.727));
          if(mod(cell.x+cell.y,2.)>.5){
            center=vec2(.5,.49);extent=vec2(.70,.93);
          }else if(cell.x==1.){
            center=vec2(.50,.43);extent=vec2(.32,.425);
          }else{
            center=vec2(.546,.43);extent=vec2(.185,.245);
          }
        }
        // Match the mip footprint to the size of each cropped display in this shot.
        vec3 frame=textureGrad(albedo,center+(uv-.5)*extent,dFdx(uv)*extent,dFdy(uv)*extent).rgb;
        float energy=dot(frame,vec3(.26,.59,.15));
        vec2 v=uv-.5;
        float gate=1.-smoothstep(.45,.51,max(abs(v.x),abs(v.y)));
        float scan=.97+.03*cos(uv.y*380.);
        c=vec3(.005,.012,.019)+vec3(.65,.87,1.)*(.007+energy*energy)*scan*gate*(.21+cues.y*.99);
        c+=vec3(.12,.27,.28)*edge;
      }
      if(family==4){
        c+=vec3(.14,.74,.79)*cues.z;
      }
      if(family==5){
        vec2 v=uv*2.-1.;
        float z=max(0.,1.-dot(v,v));
        frag=vec4(.005,.019,.024,.57*z*z);return;
      }
      float door=exp(-.47*dot(p.xz-vec2(6.,-6.9),p.xz-vec2(6.,-6.9)));
      c+=vec3(.19,.91,.95)*door*cues.z;
      float dist=length(eye-p);
      c=mix(c,vec3(.25,.46,.5),smoothstep(4.,22.,dist)*.137);
      c+=cues.x*vec3(.09,.16,.17)*(.32+.68*edge);
      if(!reflection){
        vec2 pane=gl_FragCoord.xy*invSize-.5;
        c*=1.075-.93*dot(pane,pane);
      }
      c=max(c,vec3(.001));
      vec3 rgb=sqrt((1.28*c)/(.98+c*.75));
      rgb=(rgb-.5)*1.085+.493;
      frag=vec4(rgb+(noise(gl_FragCoord.xy)-.5)*.012,1.);
    }`;
  function compile(stage,source){
    const s=gl.createShader(stage);
    gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const program=gl.createProgram();
  gl.attachShader(program,compile(gl.VERTEX_SHADER,vs));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const U={};
  for(const k of 'viewProj model palette skin eye base emit surf cues invSize reflection albedo litMap mirror'.split(' '))U[k]=gl.getUniformLocation(program,k);
  ['albedo','litMap','mirror'].forEach((n,i)=>gl.uniform1i(U[n],i));
  function bind(unit,texture){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture)}
  // Limit sampling on grazing views. Unavailable extensions retain trilinear filtering.
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
  const taps=aniso?Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
  function texture(image){
    const t=gl.createTexture();bind(0,t);
    if(image)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    if(image&&taps>1)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,taps);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  const white=texture(null);
  const newBuffer=(key,data)=>{const b=gl.createBuffer();gl.bindBuffer(key,b);gl.bufferData(key,data,gl.STATIC_DRAW);return b};
  const vertexAttrs=['POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0','COLOR_0'];
  function mat(base=[1,1,1],emit=[0,0,0],family=0,metal=0,rough=.6,diffuse=white,lum=white,actor=0){
    return {base,emit,diffuse,lum,family,prop:[metal,rough,family,actor]};
  }
  function mesh(attrs,indices,material){
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    vertexAttrs.forEach((key,slot)=>{
      const a=attrs[key];if(!a)return;
      newBuffer(gl.ARRAY_BUFFER,a.data);gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot,a.n,a.componentType,!!a.normalized,0,0);
    });
    if(indices)newBuffer(gl.ELEMENT_ARRAY_BUFFER,indices.data);
    gl.bindVertexArray(null);
    return {vao,count:indices?indices.count:attrs.POSITION.count,indexType:indices?.componentType,material};
  }
  gl.vertexAttrib4f(5,1,1,1,1);
  function submit(m) {
    const v=m.material;
    gl.uniform3fv(U.base,v.base);gl.uniform3fv(U.emit,v.emit);gl.uniform4fv(U.surf,v.prop);
    bind(0,v.diffuse);bind(1,v.lum);gl.bindVertexArray(m.vao);
    if(m.indexType)gl.drawElements(gl.TRIANGLES,m.count,m.indexType,0);
    else gl.drawArrays(gl.TRIANGLES,0,m.count);
  }
  // Linear rotations and inter-clip fades both use the short arc.
  // Read inputs first: the destination may alias the first quaternion.
  function slerp(out,a,i,b,j,mix){
    const x=a[i],y=a[i+1],z=a[i+2],w=a[i+3];
    const h=b[j],k=b[j+1],l=b[j+2],r=b[j+3];
    const dot=x*h+y*k+z*l+w*r,cos=Math.abs(dot);
    let u=1-mix,v=mix;
    if(cos<.9995){
      const theta=Math.acos(cos),inv=1/Math.sin(theta);
      u=Math.sin(u*theta)*inv;v=Math.sin(v*theta)*inv;
    }
    if(dot<0)v=-v;
    const qx=u*x+v*h,qy=u*y+v*k,qz=u*z+v*l,qw=u*w+v*r;
    const d=1/(Math.sqrt(qx*qx+qy*qy+qz*qz+qw*qw)||1);
    out[0]=qx*d;out[1]=qy*d;out[2]=qz*d;out[3]=qw*d;
  }
  // Apply the shortest swing to the three basis columns, keeping the twist
  // and translation of this pose. Inputs are the two equal-length bone vectors.
  function swing(m,x,y,z,X,Y,Z,len){
    let qx=y*Z-z*Y,qy=z*X-x*Z,qz=x*Y-y*X,qw=len*len+x*X+y*Y+z*Z;
    if(qw<1e-12){ // The antipodal case needs a nonzero perpendicular axis.
      if(Math.abs(x)<Math.abs(y)){qx=0;qy=z;qz=-y}
      else{qx=-z;qy=0;qz=x}
      qw=0;
    }
    const d=2/(qx*qx+qy*qy+qz*qz+qw*qw);
    for(let i=0;i<12;i+=4){
      const a=m[i],b=m[i+1],c=m[i+2];
      const dx=(qy*c-qz*b)*d,dy=(qz*a-qx*c)*d,dz=(qx*b-qy*a)*d;
      m[i]=a+qw*dx+qy*dz-qz*dy;
      m[i+1]=b+qw*dy+qz*dx-qx*dz;
      m[i+2]=c+qw*dz+qx*dy-qy*dx;
    }
  }
  // Offsets are metres in actor space, before the root's yaw and position.
  // Solve from the freshly sampled FK pose, never last frame's correction.
  function placeFoot(leg,offset){
    if(!offset||!leg)return;
    const {hip:h,knee:k,ankle:a,side}=leg;
    const dx=offset[0],dy=offset[1],dz=offset[2],yaw=offset[3]||0;
    if(dx||dy||dz){
      const x=k[12]-h[12],y=k[13]-h[13],z=k[14]-h[14];
      const u=a[12]-k[12],v=a[13]-k[13],w=a[14]-k[14];
      const upper=Math.hypot(x,y,z),lower=Math.hypot(u,v,w);
      const ox=x+u,oy=y+v,oz=z+w;
      const tx=ox+dx,ty=oy+dy,tz=oz+dz,len=Math.hypot(tx,ty,tz);
      if(len<1e-8||upper<1e-8||lower<1e-8)return;
      const d=Math.max(Math.abs(upper-lower)+1e-6,Math.min(upper+lower-1e-6,len));
      const nx=tx/len,ny=ty/len,nz=tz/len;
      // Keep the sampled bend direction on the original leg, then project
      // it onto the new bend plane so a large stride cannot flip the knee.
      const proj=(x*ox+y*oy+z*oz)/Math.max(1e-12,ox*ox+oy*oy+oz*oz);
      let px=x-ox*proj,py=y-oy*proj,pz=z-oz*proj;
      let dot=px*nx+py*ny+pz*nz;
      px-=nx*dot;py-=ny*dot;pz-=nz*dot;
      let size=Math.hypot(px,py,pz);
      if(size<1e-6){
        dot=side*.12*nx-nz;px=side*.12-nx*dot;py=-ny*dot;pz=-1-nz*dot;
        size=Math.hypot(px,py,pz);
        if(size<1e-6){px=-nz;py=0;pz=nx;size=Math.hypot(px,pz)}
      }
      const along=(upper*upper-lower*lower+d*d)/(2*d);
      const scale=Math.sqrt(Math.max(0,upper*upper-along*along))/size;
      const X=along*nx+px*scale,Y=along*ny+py*scale,Z=along*nz+pz*scale;
      swing(h,x,y,z,X,Y,Z,upper);
      swing(k,u,v,w,d*nx-X,d*ny-Y,d*nz-Z,lower);
      k[12]=h[12]+X;k[13]=h[13]+Y;k[14]=h[14]+Z;
      a[12]=h[12]+d*nx;a[13]=h[13]+d*ny;a[14]=h[14]+d*nz;
    }
    // Both parent corrections are global. Leave the foot level unless an
    // explicit pivot was authored; yaw rotates its basis about world up.
    if(yaw){
      const c=Math.cos(yaw),s=Math.sin(yaw);
      for(let i=0;i<12;i+=4){
        const x=a[i],z=a[i+2];a[i]=x*c+z*s;a[i+2]=z*c-x*s;
      }
    }
  }
  function assemble({doc,access,canvases},actor) {
    const pics=canvases.map(texture);
    const img=slot=>slot?pics[doc.textures[slot.index].source]:white;
    const materials=(doc.materials||[]).map(m=>{
      const a=m.pbrMetallicRoughness||{},name=m.name||'';
      const em=(m.emissiveFactor||[0,0,0]).map(x=>x*(m.extensions?.KHR_materials_emissive_strength?.emissiveStrength||1));
      return mat((a.baseColorFactor||[1,1,1]).slice(0,3),em,/^Floor/i.test(name)?1:/^Wall/i.test(name)?2:0,
        a.metallicFactor??1,a.roughnessFactor??1,img(a.baseColorTexture),img(m.emissiveTexture),actor);
    });
    const meshes=(doc.meshes||[]).map(m=>m.primitives.map(p=>{
      const attrs={};for(const [name,index] of Object.entries(p.attributes))attrs[name]=access(index);
      return mesh(attrs,access(p.indices),materials[p.material]||mat());
    }));
    const nodes=doc.nodes.map(n=>({...n,t:new Float32Array(n.translation||[0,0,0]),q:new Float32Array(n.rotation||[0,0,0,1]),
      s:new Float32Array(n.scale||[1,1,1]),local:new Float32Array(n.matrix||I),world:new Float32Array(I)}));
    const skins=(doc.skins||[]).map(s=>{
      if(s.joints.length>bonesMax)throw Error('Skin exceeds device joint limit');
      const bindPose=access(s.inverseBindMatrices)?.data;
      return {joints:s.joints,ibm:s.joints.map((_,i)=>bindPose?bindPose.subarray(i*16,i*16+16):I)};
    });
    const flat=[];
    function visit(i,parent) {
      const node=nodes[i];node.parent=parent;flat.push(node);
      for(const child of node.children||[])visit(child,node);
    }
    for(const i of doc.scenes[doc.scene||0].nodes)visit(i,null);
    const anim=new Map(),properties=new Map();
    for(const a of doc.animations||[]) {
      let len=0;
      const curves=[];
      for(const channel of a.channels){
        const path=({translation:'t',rotation:'q',scale:'s'})[channel.target.path];
        if(!path)continue;
        const sampler=a.samplers[channel.sampler],t=access(sampler.input).data,out=access(sampler.output);
        len=Math.max(len,t[t.length-1]);
        const base=nodes[channel.target.node][path];
        if(!properties.has(base))properties.set(base,{
          base,other:new Float32Array(base.length),rest:base.slice(),rotation:path==='q',covered:0
        });
        const binding=properties.get(base);binding.covered++;
        curves.push({t,binding,v:out.data,kind:sampler.interpolation||'LINEAR'});
      }
      const name=(a.name||'idle').toLowerCase();
      const simple=name.match(/(?:^|[^a-z])(walk|sit|stand|idle|ready|guard|push|strike|dodge|hit)(?:$|[^a-z])/);
      anim.set(simple?simple[1]:name,{curves,len});
    }
    const channels=[...properties.values()];
    // Full tracks overwrite all sampled channels. Clear only sparse channels.
    const sparse=channels.filter(p=>p.covered!==anim.size);
    const fallback=anim.get('idle')||anim.values().next().value;
    function sample(action,phase,layer){
      const factor=Math.min(1,Math.max(0,phase)),time=action.len*factor;
      for(const p of sparse)(layer?p.other:p.base).set(p.rest);
      for(const {t,binding,v,kind} of action.curves){
        const out=layer?binding.other:binding.base,n=out.length;
        let j=Math.floor(factor*(t.length-1));
        while(j>0&&t[j]>time)j--;
        while(j<t.length-1&&t[j+1]<=time)j++;
        const k=Math.min(j+1,t.length-1);
        const f=j===k||kind==='STEP'?0:Math.max(0,(time-t[j])/(t[k]-t[j]));
        const i0=n*(kind==='CUBICSPLINE'?j*3+1:j),i1=n*(kind==='CUBICSPLINE'?k*3+1:k);
        if(!f){for(let b=0;b<n;b++)out[b]=v[i0+b]}
        else if(binding.rotation)slerp(out,v,i0,v,i1,f);
        else for(let b=0;b<n;b++)out[b]=v[i0+b]+(v[i1+b]-v[i0+b])*f;
      }
    }
    const drawable=flat.filter(n=>n.mesh!=null);
    const ankles=flat.filter(n=>/^Foot[.][LR]/.test(n.name||''));
    const legs=['L','R'].map((id,i)=>{
      const ankle=ankles.find(n=>n.name==='Foot.'+id),knee=ankle?.parent,hip=knee?.parent;
      if(hip?.name==='Thigh.'+id&&knee.name==='Shin.'+id)
        return {hip:hip.world,knee:knee.world,ankle:ankle.world,side:i?1:-1};
    });
    const staticModel=new Float32Array(16),soleLocal=new Float32Array(16);
    const staticPose=()=>({
      palettes:skins.map(s=>new Float32Array(16*s.joints.length)),
      models:drawable.map(n=>n.skin==null?new Float32Array(16):null),
      feet:ankles.map(()=>new Float32Array(16))
    });
    function update(pose,root,clip='',factor=0,mixClip='',mixTime=0,mixWeight=0,feetIK=null){
      if(anim.size){
        const second=mixWeight>0&&mixClip&&anim.get(mixClip);
        if(second&&mixWeight>=1)sample(second,mixTime,false);
        else{
          sample(anim.get(clip)||fallback,factor,false);
          if(second){
            sample(second,mixTime,true);
            for(const {base,other,rotation} of channels){
              if(rotation)slerp(base,base,0,other,0,mixWeight);
              else for(let j=0;j<3;j++)base[j]+=(other[j]-base[j])*mixWeight;
            }
          }
        }
      }
      for(const n of flat){
        if(!n.matrix)trs(n.t,n.q,n.s,n.local);
        if(n.parent)mul(n.parent.world,n.local,n.world);else n.world.set(n.local);
      }
      if(feetIK){placeFoot(legs[0],feetIK[0]);placeFoot(legs[1],feetIK[1])}
      for(let j=0;j<skins.length;j++){
        const s=skins[j];
        for(let i=0;i<s.joints.length;i++)mul(nodes[s.joints[i]].world,s.ibm[i],pose.palettes[j],16*i);
      }
      for(let j=0;j<drawable.length;j++)if(pose.models[j])pose.models[j].set(drawable[j].world);
      for(let j=0;j<ankles.length;j++){
        const b=ankles[j].world;
        soleLocal.set(soleBase);
        soleLocal[12]=b[12]+.069*b[4];soleLocal[14]=b[14]+.069*b[6];
        mul(root,soleLocal,pose.feet[j]);
      }
    }
    const soleBase=trs([0,.026,0],undefined,[.34,1,.54]);
    const still=staticPose();
    if(!actor)update(still,I);
    return {update,makePose:staticPose,draw(root,reflection,eye,ceiling,pose=still){
      let prev=null;
      for(let i=0;i<drawable.length;i++) {
        const n=drawable[i];
        if(!actor) {
          const name=n.name||'';
          if((!ceiling||eye[1]>5.72)&&/ceiling/i.test(name))continue;
          if(eye[0]<-8.8&&/walll/i.test(name)||eye[0]>8.8&&/wallr/i.test(name)||eye[2]<-6.35&&/wallback/i.test(name)||eye[2]>6.86&&/wallfront/i.test(name))continue;
          if(reflection&&/^floor/i.test(name))continue;
        }
        const s=skins[n.skin];
        if(s){
          if(prev!==s){gl.uniform1i(U.skin,1);gl.uniformMatrix4fv(U.palette,false,pose.palettes[n.skin]);gl.uniformMatrix4fv(U.model,false,root)}
        }else{
          gl.uniform1i(U.skin,0);gl.uniformMatrix4fv(U.model,false,mul(root,pose.models[i],staticModel));
        }
        prev=s;
        for(const m of meshes[n.mesh])submit(m);
      }
    }};
  }
  const lab=assemble(assets.lab,0),annlee=assemble(assets.annlee,1),staff=assemble(assets.staff,.45);
  function quad(material,flat=false) {
    const a=v=>({data:new Float32Array(v),componentType:gl.FLOAT,n:v.length/4,count:4});
    return mesh({
      POSITION:a(flat?[-.5,0,.5, .5,0,.5, .5,0,-.5, -.5,0,-.5]:[-.5,-.5,0, .5,-.5,0, .5,.5,0, -.5,.5,0]),
      NORMAL:a(Array(4).fill(flat?[0,1,0]:[0,0,1]).flat()),TEXCOORD_0:a([0,1,1,1,1,0,0,0])
    },{data:new Uint16Array([0,1,2,0,2,3]),count:6,componentType:gl.UNSIGNED_SHORT},material);
  }
  // Identical workstation dimensions and positions to stage.gd.
  const terminal=[];
  function block(pos,size,material){
    const p=[],n=[],indices=[];
    for(let d=0;d<3;d++)for(const sign of [-1,1]){
      const j=p.length/3;
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
        const vertex=[0,0,0],normal=[0,0,0];
        vertex[d]=normal[d]=sign;vertex[(d+1)%3]=u*sign;vertex[(d+2)%3]=v;
        n.push(...normal);p.push(...vertex.map((x,i)=>x*.5*size[i]+pos[i]));
      }
      indices.push(j,j+1,j+2,j,j+2,j+3);
    }
    const arr=data=>({data:new Float32Array(data),componentType:gl.FLOAT,n:3,count:data.length/3});
    terminal.push(mesh({POSITION:arr(p),NORMAL:arr(n)},{data:new Uint16Array(indices),count:indices.length,componentType:gl.UNSIGNED_SHORT},material));
  }
  // Slider follows the actual drag on the instrument rail.
  block([.25,1.083,-5.499],[.14,.063,.16],mat([.036,.084,.081],[0,0,0],0,.64,.25));
  block([.25,1.117,-5.499],[.128,.006,.151],mat([.411,.73,.67],[.19,.48,.43],0,.48,.31));
  for(const k of [-1,0,1])block([.25+.024*k,1.122,-5.499],[.01,.01,.114],mat([.09,.19,.17],[.024,.054,.051],0,.6,.29));
  const slider=trs();
  const screen=assets.screen?quad(mat([1,1,1],[0,0,0],3,0,.5,texture(assets.screen))):null;
  const screens=[trs([0,2.66,-6.393],undefined,[2.48,1.395,1])];
  for(const s of [-1,1])for(let j=0;j<3;j++)for(let k=-1;k<=1;k++)screens.push(trs([s*(1.77+j*.92),2.66+k*.727,-6.393],undefined,[.822,.620,1]));
  const metal=quad(mat([.24,.345,.364],[0,0,0],0,.68,.21)),line=quad(mat([.24,.39,.42],[.29,.6,.67],4));
  const door=quad(mat([.31,.42,.48],[.67,.92,1.],4));
  const shadow=quad(mat([0,0,0],[0,0,0],5),true);
  const sx=gl.createTexture();bind(0,sx);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  const fb=gl.createFramebuffer(),depth=gl.createRenderbuffer();
  let ww=0,hh=0;
  function prepReflection(w,h) {
    const rw=Math.max(8,Math.min(580,Math.round(w*.45))),rh=Math.max(8,Math.round(rw*h/w));
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    if(rw!==ww||rh!==hh) {
      ww=rw;hh=rh;
      bind(0,sx);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,ww,hh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,ww,hh);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sx,0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Reflection surface unavailable');
    }
  }
  const flipY=trs([0,0,0],undefined,[1,-1,1]);
  const mirrored=new Float32Array(16),rotation=new Float32Array(4),unit=[1,1,1];
  const shadowBase=trs([0,.022,0],undefined,[1.74,1,1.29]);
  const ensemble=[];
  const put=(item,m)=>{gl.uniformMatrix4fv(U.model,false,m);submit(item)};
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  function draw({eye,target,fov=50,actors=[],open=0,pullKey=0,heroLight=0,flash=0,monitor=.5,ceiling=true}){
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;if(!w||!h)return;
    gl.useProgram(program);gl.uniform4f(U.cues,flash,monitor,open,heroLight);
    vp=camera(eye,target,fov,w/h);
    // One skeleton evaluation per instance. Reuse the same matrices for
    // the mirrored pass, main pass and the shadows. No per-frame pose copies.
    for(let i=0;i<actors.length;i++){
      const a=actors[i],yaw=(a.yaw||0)*.5,rig=a.kind==='annlee'?annlee:staff;
      if(!ensemble[i]||ensemble[i].rig!==rig)ensemble[i]={
        rig,m:new Float32Array(16),pose:rig.makePose(),shadow:new Float32Array(16)
      };
      const slot=ensemble[i];
      rotation[1]=Math.sin(yaw);rotation[3]=Math.cos(yaw);
      trs(a.pos,rotation,unit,slot.m);mul(slot.m,shadowBase,slot.shadow);
      rig.update(slot.pose,slot.m,a.clip,a.time,a.mixClip,a.mixTime,a.mixWeight,a.feetIK);
    }
    for(const reflection of [true,false]) {
      if(reflection) {
        prepReflection(w,h);bind(2,white);gl.viewport(0,0,ww,hh);
      }else{
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);bind(2,sx);gl.viewport(0,0,w,h);
      }
      gl.clearColor(.16,.235,.25,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(U.viewProj,false,reflection?mul(vp,flipY,mirrored):vp);
      gl.uniform3f(U.eye,eye[0],reflection?-eye[1]:eye[1],eye[2]);
      gl.uniform2f(U.invSize,1/w,1/h);gl.uniform1i(U.reflection,+reflection);
      lab.draw(I,reflection,eye,ceiling);
      gl.uniform1i(U.skin,0);
      slider[12]=.55*pullKey;for(const m of terminal)put(m,slider);
      if(eye[2]>-6.37){
        if(screen)for(const screenMat of screens)put(screen,screenMat);
        put(door,trs([6,1.6,-7.11],undefined,[2.4,3.2,1]));
        for(const s of [-1,1]){
          put(metal,trs([6+s*(.6+open*1.23),1.6,-6.93],undefined,[1.20,3.2,1]));
          put(line,trs([6+s*(.04+open*1.23),1.6,-6.92],undefined,[.016,3.15,1]));
        }
      }
      for(let i=0;i<actors.length;i++){
        const a=ensemble[i];
        a.rig.draw(a.m,reflection,eye,ceiling,a.pose);
      }
      if(!reflection){
        gl.uniform1i(U.skin,0);gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
        for(let i=0;i<actors.length;i++){
          const a=ensemble[i];
          put(shadow,a.shadow);
          for(const sole of a.pose.feet)put(shadow,sole);
        }
        gl.depthMask(true);gl.disable(gl.BLEND);
      }
    }
    gl.bindVertexArray(null);
  }
  draw.project=point=>{
    const [x,y,z]=point,c=i=>vp[i]*x+vp[i+4]*y+vp[i+8]*z+vp[i+12],w=c(3);
    return [.5+.5*c(0)/w,.5-.5*c(1)/w];
  };
  return draw;
}
