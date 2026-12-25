// K01 performance in metres, +Y up, -Z forward, +X to the actor's right.
// Analytic rig and motion only. No asset reads, pose dumps or mesh dependencies.
// The blocking follows K01's actors and combo choreography. Clips retain their
// original timing: normalized actions last 1 s, each alternating strike 0.5 s.
function proceduralRig(kind) {
  'use strict';
  if (kind !== 'staff' && kind !== 'annlee') throw Error('Unknown rig: ' + kind);
  const scale = kind === 'staff' ? 1.065 : 1;
  const {sin,cos,PI,sqrt,min,max,hypot} = Math;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), norm=a=>mul(a,1/hypot(...a));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const plane=(v,n)=>norm(sub(v,mul(n,dot(v,n))));
  const clamp=t=>max(0,min(1,t));
  const ident=[0,0,0,1], inv=([x,y,z,w])=>[-x,-y,-z,w];
  const product=([x,y,z,w],[a,b,c,d])=>[
    w*a+x*d+y*c-z*b, w*b+y*d+z*a-x*c, w*c+z*d+x*b-y*a, w*d-x*a-y*b-z*c];
  const rot=(...qs)=>qs.reduce(product);
  const apply=(q,v)=>product(product(q,[...v,0]),inv(q)).slice(0,3);
  const rx=a=>[sin(a*.5),0,0,cos(a*.5)], ry=a=>[0,sin(a*.5),0,cos(a*.5)];
  const rz=a=>[0,0,sin(a*.5),cos(a*.5)];
  function swing(a,b){
    a=norm(a); b=norm(b);
    const w=1+dot(a,b);
    if(w<1e-10) return [...norm(cross(a,Math.abs(a[0])<.9?[1,0,0]:[0,1,0])),0];
    return norm([...cross(a,b),w]);
  }
  function slerp(a,b,t) {
    let d=dot(a,b);
    if(d<0){ d=-d; b=mul(b,-1); }
    if(d>.9995) return norm(mix(a,b,t));
    const u=Math.acos(d);
    return norm(add(mul(a,sin((1-t)*u)),mul(b,sin(t*u))));
  }
  // Bones point along local Y. Derive twist-free rest frames from endpoints.
  // Body dimensions below stay unscaled for the two-link solves.
  const joints=[], origins=[], axes=[], bind=[];
  function bone(name,parent,a,b){
    const i=joints.length;
    origins.push(a);
    axes.push(sub(b,a));
    const basis=rot(swing([0,0,-1],axes[i]),rx(-PI/2));
    bind.push(basis);
    const local=parent<0?ident:inv(bind[parent]);
    joints.push({name,parent,
      translation:mul(apply(local,parent<0?a:sub(a,origins[parent])),scale),
      rotation:norm(rot(local,basis))});
  }
  bone('Hips',-1,[0,.92,0],[0,1.03,0]);
  bone('Spine',0,[0,1.03,0],[0,1.37,0]);
  bone('Neck',1,[0,1.37,0],[0,1.47,0]);
  bone('Head',2,[0,1.47,0],[0,1.68,0]);
  const sides=[[-1,'.L',4,10],[1,'.R',7,13]];
  for (const [s,suffix,i] of sides) {
    const elbow=[s*.205,1.076,0], wrist=[s*.225,.813,0];
    bone('Arm'+suffix,1,[s*.176,1.37,0],elbow);
    bone('Forearm'+suffix,i,elbow,wrist);
    bone('Hand'+suffix,i+1,wrist,[s*.228,.663,0]);
  }
  for (const [s,suffix,,i] of sides) {
    const knee=[s*.095,.49,-.005], ankle=[s*.098,.077,0];
    bone('Thigh'+suffix,0,[s*.092,.92,0],knee);
    bone('Shin'+suffix,i,knee,ankle);
    bone('Foot'+suffix,i+1,ankle,[s*.098,.032,-.171]);
  }
  // Solve a bent chain without stretching. During a combination, transport the
  // previous elbow/knee plane to the new target before blending in the guide.
  function solve(q,i,start,end,guide,neutral=null,bend=1,twist=0) {
    const a=neutral?sub(neutral.p[i+1],neutral.p[i]):axes[i];
    const b=neutral?sub(neutral.p[i+2],neutral.p[i+1]):axes[i+1];
    const l=hypot(...a), m=hypot(...b), ray=sub(end,start), u=norm(ray);
    const d=max(.04,min(hypot(...ray),l+m-.0001));
    let pole=plane(guide,u);
    if (neutral) {
      const prev=norm(add(a,b));
      pole=norm(mix(apply(swing(prev,u),plane(a,prev)),pole,bend));
    }
    const along=(l*l-m*m+d*d)/(2*d);
    const first=add(mul(u,along),mul(pole,sqrt(max(0,l*l-along*along))));
    const second=sub(mul(u,d),first);
    q[i]=rot(swing(a,first),neutral?neutral.q[i]:bind[i]);
    q[i+1]=rot(swing(b,second),neutral?neutral.q[i+1]:bind[i+1],ry(twist));
  }
  function action(name,t){
    const u=t*2*PI, wave=sin(u), impact=sin(t*PI)**2;
    const combat=+['ready','guard','push','hit','dodge','strike'].includes(name);
    const walk=+(name==='walk'), stand=+(name==='stand');
    const seat=name==='sit'?1:stand*(1-cos(PI*clamp((1-t)*1.33)))*.5;
    const on=key=>key===name?impact:0;
    const guard=on('guard'), shove=on('push'), punch=on('strike'), lean=guard+shove+punch;
    const hit=on('hit'), slip=on('dodge');
    const root=[.005*wave+.03*walk*cos(u)+.172*slip,
      .912-.33*seat-.023*walk*Math.abs(wave)-.079*combat-.105*slip-.037*hit-.009*lean+.003*wave,
      -.048*lean+.09*hit+.08*slip-(1-seat)*impact*.17*stand];
    const q=[ident,
      rot(rx(-.055*combat-.155*lean+.30*hit-.23*slip-.42*impact*stand+.008*wave),
          ry(-.17*walk*wave-.23*(guard+punch)+.11*shove+.48*slip),rz(-.16*slip)),
      rx(-.055*combat-.1*seat+.04*hit-.13*slip),
      rot(ry(.028*wave+.11*hit),rx(-.06*combat-.15*seat+.18*hit-.16*slip))];
    for (const [s,,arm,leg] of sides) {
      const swingPhase=s*wave, step=max(-s*cos(u),0)*walk;
      const ankle=[s*(.098+.176*combat+.032*seat+.072*slip*(s===1)),
        .077+.115*step,.231*s*walk*wave-.385*seat+.19*s*combat];
      solve(q,leg,add(root,[s*.092,0,0]),ankle,[s*(.14+.62*combat),0,-1]);
      q[leg+2]=rot(ry(-s*(.085+.255*combat)),rx(-.23*step),bind[leg+2]);
      const shoulder=add(add(root,[0,.11,0]),apply(q[1],[s*.176,.34,0]));
      let wrist=add(shoulder,[s*.042,-.547+.064*walk*swingPhase*swingPhase,-.027-.212*walk*swingPhase]);
      let hand=[0,-1,-.07-.48*walk*swingPhase];
      if (seat) {
        wrist=mix(wrist,[s*.209,.713,-.28],seat);
        hand=mix(hand,[0,-.4,-.88],seat);
      }
      if (combat) {
        wrist=add(root,[s*.118,.436-.026*s+.004*wave,-.271+.038*s]);
        hand=[0,1,-.37];
        if(hit) {
          wrist=mix(wrist,add(shoulder,[s*.184,-.32,-.284]),hit);
          hand=mix(hand,[0,-.6,-.5],hit);
        }
        if(slip) wrist=mix(wrist,add(shoulder,[s*.174,.065,-.202]),slip);
        const power=shove+(s<0?guard:punch);
        if(power) {
          // Both performers use a common contact target in physical metres.
          const goal=punch?[s*.102,1.241,-.562]:[s*.103,1.173,-.58];
          wrist=mix(wrist,mul(goal,1/scale),power);
          hand=mix(hand,punch?[0,.015,-1]:[0,.96,-.52],power);
        }
      }
      solve(q,arm,shoulder,wrist,combat||seat?[s*.55,-1,.69]:[s*.15,0,1]);
      q[arm+2]=rot(swing(axes[arm+2],hand),bind[arm+2]);
    }
    return {root:mul(root,scale),q};
  }
  const ready=action('guard',0);
  ready.p=[ready.root];
  for (let i=1;i<joints.length;i++){
    const {parent,translation}=joints[i];
    ready.p[i]=add(ready.p[parent],apply(ready.q[parent],translation));
  }
  function strike(name,t){
    if(t===0||t===1) return ready;
    const jab=name==='jab', side=jab?-1:1;
    const bump=(a,b,c)=>{
      const v=clamp(t<=b?(t-a)/(b-a):(t-c)/(b-c));
      return v*v*(3-2*v);
    };
    const drive=bump(0,.386,.975), turn=bump(.058,.459,.932), lunge=bump(.080,.50,.954);
    const draw=bump(0,.136,.37), cover=bump(.008,.44,1), shift=bump(0,.21,.53);
    const elbow=bump(.009,.56,.994), recover=bump(.536,.78,1);
    const root=add(ready.root,[side*(.013*drive-.018*shift-.014*recover),
      -.014*drive-.020*shift-.020*recover,-.080*drive+.025*shift-.009*recover]);
    const q=ready.q.slice();
    q[0]=ry(side*((jab?.116:.215)*drive-.056*draw));
    q[1]=rot(rx(-.055-.176*turn-.016*recover),rz(side*(.104*turn-.030*recover)),ry(side*((jab?.481:.315)*turn-.072*draw)));
    q[2]=rot(rx(-.055-.075*turn),ry(side*.052*turn),rz(.038*side*turn));
    q[3]=rot(rx(-.060-.073*turn),ry(side*.046*turn),rz(.035*side*turn));
    const spine=add(root,apply(q[0],joints[1].translation));
    for(const [s,,arm,leg] of sides) {
      const hip=add(root,apply(q[0],joints[leg].translation));
      solve(q,leg,hip,ready.p[leg+2],[s*.39,0,-1],ready,.45*drive);
      const shoulder=add(spine,apply(q[1],joints[arm].translation));
      const wrist=ready.p[arm+2];
      if(s===side){
        const goal=[s*.118,jab?1.331:1.255,jab?-.76744:-.722793];
        const end=add(mix(wrist,goal,lunge),[s*(.027*draw+.043*recover),-.022*draw-.043*recover,.019*draw]);
        solve(q,arm,shoulder,end,[s*(jab?.38:.52),-1,0],ready,elbow,-s*.86*elbow);
        q[arm+2]=slerp(ready.q[arm+2],rot(rx(jab?-.212:-.286),ry(-s*1.34)),bump(.103,.5,.958));
      }else{
        const end=mix(wrist,[s*.119,1.331,-.322],cover);
        solve(q,arm,shoulder,end,[s*.52,-1,0],ready,.35*cover);
        q[arm+2]=rot(rx(-.08*cover),ready.q[arm+2]);
      }
    }
    return {root,q};
  }
  const names=['dodge','guard','hit','idle','push','ready','sit','stand','strike','walk'];
  if(kind==='annlee') names.push('jab','cross');
  const clips=names.map(name=>{
    const combo=name==='jab'||name==='cross', count=combo?60:24;
    const times=Array.from({length:count+1},(_,i)=>i/(combo?120:24));
    const channels=[{joint:0,path:'translation',times,values:[]},
      ...joints.map((_,joint)=>({joint,path:'rotation',times,values:[]}))];
    const previous=[];
    for(let frame=0;frame<=count;frame++){
      const {root,q}=(combo?strike:action)(name,frame/count);
      channels[0].values.push(...root);
      for(let i=0;i<joints.length;i++){
        const parent=joints[i].parent;
        let local=norm(parent<0?q[i]:rot(inv(q[parent]),q[i]));
        if(frame && dot(local,previous[i])<0) local=mul(local,-1);
        previous[i]=local;
        channels[i+1].values.push(...local);
      }
    }
    return {name,channels};
  });
  return {joints,clips};
}
