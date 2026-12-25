// K01 | floor team. Geometry and weights are built at runtime, in bind space.
// Use metres before the staff scale, +Y up, facing -Z. No mesh/texture input.
function proceduralStaff(){
  const geo=makeGeometry(), S=1.065, pi=Math.PI, tau=2*pi;
  geo.group('Staff');
  const {cos,sin,sqrt,abs,max,min,hypot}=Math;
  const clamp=t=>max(0,min(1,t));
  const mat=(name,col,metal,rough,emit=[0,0,0])=>{geo.material(name,col,metal,rough,emit);return name};
  const white=mat('Pearl twill',[.787,.79,.741],.04,.49);
  const shell=mat('Ceramic shell',[.864,.872,.852],.16,.30);
  const mist=mat('Fog ballistic nylon',[.502,.549,.55],.12,.52);
  const tape=mat('Graphite trim',[.025,.039,.048],.18,.4);
  const steel=mat('Satin edge',[.454,.511,.528],.82,.24);
  const lens=mat('Petrol lens',[.006,.016,.023],.52,.145);
  const skin=mat('Umber',[.312,.169,.107],.01,.49);
  const hair=mat('Brushed silver',[.51,.525,.535],.16,.4);
  const light=mat('Pilot light',[.25,.815,.83],.17,.28,[.078,.37,.43]);
  const {profile,bulb,pipe,patch,blend,wt,add,sub,mul,dot,cross,unit}=bodySurfaces(geo,S);
  const both=[-1,1],torso=([,y])=>blend('Hips','Spine',(y-.935)/.23);
  const collar=([,y])=>blend('Spine','Neck',(y-1.36)/.057);
  // Taped seams over one continuous flight jacket. The piping follows the
  // same deformed rings as the shell, with the same waist weights.
  const jacket=[
    [.868,.155,.098],[.876,.159,.103],[.899,.163,.104],[.938,.167,.107],
    [.951,.166,.106],[.976,.159,.102],[.991,.158,.101],[1.008,.154,.098],
    [1.027,.151,.097],[1.043,.145,.095],[1.059,.141,.092],[1.081,.138,.091],
    [1.111,.132,.087],[1.134,.135,.09],[1.165,.142,.095],[1.204,.154,.098,0,-.004],
    [1.242,.163,.104,0,-.009],[1.291,.173,.108,0,-.011],[1.326,.184,.102,0,-.004],
    [1.355,.193,.095],[1.373,.195,.089],[1.389,.179,.079],[1.401,.137,.069],[1.416,.067,.06]];
  const grain=([x,y,z],t,j)=>{
    const fold=sin(pi*clamp((y-.914)/.289));
    return [x+fold*.002*cos(5*t+.6*j),y+fold*.006*sin(2*t+.53*j),z+fold*.003*sin(4*t+1.32*j)];
  };
  profile(jacket,white,torso,28,grain);
  function seam(t0,t1,j0,j1,r,m){
    pipe(jacket.slice(j0,j1+1).map(([y,a,b,x=0,z=0],k)=>{
      const t=t0+(t1-t0)*k/(j1-j0);
      return [...grain([x+(a+.0008)*cos(t),y,z-(b+.0008)*sin(t)],t,k+j0),r];
    }),m,torso,5);
  }
  seam(1.57,1.57,1,23,.00245,steel);
  for(const s of both){
    seam(pi/2+s*.58,pi/2+s*.90,1,21,.00155,mist);
    seam(-pi/2+s*.24,-pi/2+s*.96,5,21,.00175,mist);
    seam(pi/2+s*.042,pi/2+s*.036,10,22,.00142,white);
    // Flush inlaid slash pockets.
    seam(pi/2+s*.43,pi/2+s*.84,3,7,.0034,mist);
  }
  profile([[.869,.157,.099],[.873,.161,.104],[.884,.163,.106],[.887,.16,.103]],mist,'Hips',24);
  profile([[1.389,.082,.074],[1.398,.081,.075],[1.434,.063,.066],[1.449,.062,.064]],shell,collar,22);
  profile([[1.441,.063,.066],[1.448,.064,.067],[1.451,.061,.064]],tape,collar,22);
  profile([[1.371,.055,.053],[1.43,.048,.051],[1.487,.05,.05],[1.525,.053,.054]],skin,collar,16);
  pipe([[0,1.39,-.077,.0023],[0,1.434,-.067,.0024],[0,1.448,-.065,.002]],steel,collar);
  pipe([[0,1.409,-.077,.0035],[0,1.427,-.074,.004]],tape,collar);
  // Heat-sealed identification plate and a cyan status inset over the left chest.
  pipe([[-.122,1.297,-.09,.0036],[-.096,1.294,-.104,.0045],[-.061,1.292,-.115,.0042]],tape,'Spine');
  pipe([[-.076,1.292,-.114,.0025],[-.061,1.291,-.118,.0024]],light,'Spine');

  // Contoured skull, cropped platinum hair, ears, lower-face respirator.
  const head='Head';
  profile([[1.455,.014,.024,0,-.058],[1.465,.031,.04,0,-.041],[1.483,.046,.057,0,-.031],
    [1.502,.062,.07,0,-.019],[1.523,.07,.08,0,-.009],[1.545,.077,.087,0,-.003],
    [1.566,.078,.087],[1.584,.077,.088],[1.598,.078,.089],[1.617,.077,.086],
    [1.637,.072,.081],[1.657,.058,.068],[1.677,.03,.042],[1.681,.009,.012]],skin,head,26,
    ([x,y,z],t)=>[x,y,z-max(0,sin(t))**3*(.004*Math.exp(-(((y-1.598)/.019)**2))-.005*Math.exp(-(((y-1.565)/.011)**2)))]);
  profile([[1.514,.007,.007,0,-.093],[1.52,.014,.011,0,-.094],[1.527,.011,.013,0,-.095],[1.541,.008,.011,0,-.09],[1.57,.006,.007,0,-.083]],skin,head,12);
  const crown=[[1.546,.079,.097,0,.004],[1.573,.083,.098,0,.005],[1.603,.085,.097,0,.004],
    [1.63,.082,.092,0,.005],[1.656,.071,.079,0,.004],[1.676,.055,.062,0,.004],
    [1.689,.033,.039,0,.003],[1.694,.006,.009,0,.003]];
  const crop=([x,y,z],t,j)=>[x,y+(.055*sin(t)+.003*sin(5*t))*((7-j)/7)**1.8,z];
  profile(crown,hair,head,32,crop,false);
  for(let i=0;i<19;i++){
    const a=tau*i/19;
    pipe(crown.slice(0,-1).map(([y,rx,rz,x,z],j)=>{
      const t=a+.024*j;
      return [...crop([x+rx*cos(t),y,z-rz*sin(t)],t,j),j===0?.00049:.00087];
    }),i%4===1?mist:hair,head,4);
  }
  for(const s of both){
    bulb([s*.0765,1.538,.001],.011,.023,.014,skin,head,10,5);
    pipe([[s*.081,1.541,-.009,.002],[s*.086,1.552,-.006,.0025],[s*.085,1.553,.005,.0025],[s*.082,1.531,.01,.002]],skin,head,5);
  }
  // Split wraparound lenses. Their cat-eye sweep stays below the hairline.
  for(const s of both){
    const points=Array.from({length:13},(_,i)=>{
      const u=i/12,q=s===1?1-u:u;
      const x=s*(.005+.078*Math.sin(1.43*q)),z=-.0995+.073*(1-cos(1.43*q));
      const h=.004+.0125*Math.sin(pi*q)**.58;
      return [x,1.561+.009*q+.006*q*q,z,h];
    });
    patch([-1,-.54,.64,1].map(k=>points.map(([x,y,z,h])=>[x,y+k*h,z+.0032*k*k])),lens,head,false,false);
    for(const k of [-1,1])pipe(points.map(([x,y,z,h])=>[x,y+k*h,z+.003,k>0?.00185:.0013]),k>0?tape:steel,head,5);
    pipe([[s*.081,1.575,-.039,.0038],[s*.085,1.571,-.029,.0045],[s*.086,1.566,-.014,.0032],[s*.084,1.56,.003,.003],[s*.082,1.545,.018,.0022]],tape,head);
    pipe([[s*.088,1.57,-.031,.0015],[s*.088,1.567,-.022,.0013]],steel,head,5);
    pipe([[s*.014,1.579,-.091,.0015],[s*.034,1.587,-.085,.0028],[s*.055,1.586,-.065,.0014]],hair,head,5);
  }
  pipe([[-.008,1.566,-.097,.0024],[0,1.563,-.101,.0027],[.008,1.566,-.097,.0024]],tape,head);
  const mask=[[1.448,.021,.081,.034],[1.455,.037,.092,.036],[1.47,.051,.097,.039],
    [1.488,.062,.104,.043],[1.516,.071,.113,.043],[1.537,.072,.108,.045]];
  const wrap=mask.map(([y,a,b,c],j)=>Array.from({length:19},(_,i)=>{
    const t=1-i/9,w=abs(t),lift=.044*(1-j/5)**2*w**1.5-.012*(j/5)**2*w;
    return [t*a,y+lift,-b+(b-c)*(.24*w+.76*w**2.55)];
  }));
  patch(wrap,white,head,false,false);
  pipe(wrap.at(-1).map(p=>[...p,.00155]),mist,head,5);
  pipe(wrap.map(row=>[...row[9],.00135]),shell,head,5);
  for(const s of both){
    const edge=wrap.map(r=>r[s>0?0:18]);
    pipe(edge.map(v=>[...v,.0013]),mist,head,5);
    pipe([[...edge.at(-1),.0017],[s*.079,1.542,-.022,.0017],[s*.08,1.554,.002,.0017],[s*.079,1.526,.011,.0017],[...edge[2],.00165]],mist,head,5);
  }
  for(const s of both){
    const k=n=>n+(s<0?'.L':'.R');
    const leg=([,y])=>y>.85?blend(k('Thigh'),'Hips',(y-.85)/.105):blend(k('Shin'),k('Thigh'),(y-.431)/.115);
    const pants=[[.092,.055,.062],[.11,.059,.064],[.129,.059,.066],[.142,.064,.069],[.163,.057,.064],
      [.196,.063,.067],[.214,.06,.068],[.32,.069,.077],[.397,.066,.078],[.435,.063,.075],
      [.46,.066,.077],[.48,.064,.076],[.51,.069,.077],[.534,.067,.078],[.57,.072,.082],
      [.69,.081,.088],[.79,.087,.094],[.853,.09,.103],[.912,.087,.099],[.946,.076,.074]]
      .map(([y,a,b])=>[y,a,b,s*(.098-.019*clamp((y-.62)/.25)),-.006*sin(y*pi)]);
    const fold=([x,y,z],t,j)=>[x,y+(j<2||j>=17?0:.006*sin(t+j*.8)),z-.0021*sin(4*t+j*.41)];
    profile(pants,white,leg,16,fold);
    pipe(pants.slice(1,18).map(([y,a,b,x,z],i)=>[...fold([x+s*(a+.0009),y,z],s>0?0:pi,i+1),.00145]),mist,leg,5);
    const ax=s*.098,foot=k('Foot');
    profile([[.097,.058,.064,ax],[.103,.062,.067,ax],[.118,.061,.066,ax],[.121,.059,.065,ax]],mist,k('Shin'),16);
    // Rockered rubber soles, moulded heel counter and wraparound boot uppers.
    const shoe=([x,y,z],t)=>[x+s*.004*sin(t)+(x-ax)*.1*sin(t),y+.004*max(0,sin(t))**9,z];
    profile([[.001,.047,.119,ax,-.06],[.004,.052,.123,ax,-.06],[.013,.052,.123,ax,-.06],[.017,.05,.122,ax,-.06]],tape,foot,18,shoe);
    profile([[.014,.05,.12,ax,-.06],[.016,.053,.122,ax,-.06],[.029,.052,.122,ax,-.06],[.034,.049,.121,ax,-.06]],shell,foot,18,shoe);
    profile([[.029,.05,.12,ax,-.059],[.041,.048,.114,ax,-.056],[.052,.045,.103,ax,-.048],[.068,.042,.087,ax,-.035],
      [.087,.04,.061,ax,-.012],[.11,.041,.051,ax],[.135,.039,.046,ax]],mist,foot,18,shoe);
    for(let j=0;j<3;j++){
      const y=.051+j*.011,z=-.112+j*.017;
      pipe([[ax-.041,y-.008,z,.002],[ax-.029,y+.007,z,.003],[ax,y+.015,z,.003],[ax+.029,y+.007,z,.003],[ax+.041,y-.008,z,.002]],white,foot,5);
    }
    pipe([[ax+s*.048,.035,.004,.0035],[ax+s*.041,.062,.019,.005],[ax+s*.039,.09,.016,.002]],steel,foot,5);
    const arm=([x,y])=>y>1.305?blend(k('Arm'),'Spine',(.176-abs(x))/.059):blend(k('Forearm'),k('Arm'),(y-1.033)/.086);
    const sleeve=[[.81,.033],[.822,.035],[.834,.036],[.847,.039],[.871,.038],[.895,.042],[.948,.045],
      [1.018,.05],[1.044,.049],[1.061,.052],[1.078,.052],[1.101,.051],[1.129,.053],[1.17,.054],[1.24,.056],
      [1.295,.059],[1.328,.06],[1.364,.057],[1.388,.046],[1.398,.032],[1.404,.011]]
      .map(([y,a])=>[y,a,a*1.12,s*(.225-.049*clamp((y-.813)/.565)),0]);
    profile(sleeve,white,arm,16,([x,y,z],t,j)=>[x,y+.003*sin(2*t+.45*j),z+.0015*cos(3*t+j*.8)]);
    pipe(sleeve.slice(2,19).map(([y,a,b,x])=>[x+s*(a+.0007),y,0,.0015]),mist,arm,5);
    const x=.225*s,hand=k('Hand');
    profile([[.805,.034,.038,x],[.813,.037,.041,x],[.828,.037,.041,x]],tape,k('Forearm'),16);
    profile([[.815,.0375,.0415,x],[.821,.0375,.0415,x]],steel,k('Forearm'),16);
    const band=y=>s*(.225-.049*clamp((y-.813)/.565));
    profile([[1.213,.057,.064,band(1.213)],[1.218,.058,.065,band(1.218)],[1.26,.059,.066,band(1.26)],[1.264,.057,.064,band(1.264)]],mist,k('Arm'),16);
    for(let j=0;j<3;j++)pipe([[s*.244,1.227+j*.009,-.026,.0019],[s*.247,1.227+j*.009,-.011,.0019]],j===2?light:tape,k('Arm'),5);
    // Preserve the palm, finger and thumb reach used for beat contacts.
    profile([[.724,.014,.026,x],[.74,.016,.037,x],[.762,.018,.037,x],[.794,.018,.026,x],[.831,.021,.023,x]],shell,hand,12);
    for(let j=0;j<4;j++){
      const z=(1.5-j)*.016,y=.661+[.021,.007,0,.006][j];
      pipe([[x,.746,z,.009],[x-.002*s,.716,z,.0088],[x-.007*s,y+.016,z,.0074],[x-.012*s,y+.004,z,.0062],[x-.014*s,y,z,.002]],shell,hand,7);
    }
    pipe([[x,.778,-.021,.012],[x-.005*s,.751,-.038,.011],[x-.018*s,.729,-.045,.009],[x-.026*s,.714,-.043,.003]],shell,hand,7);
  }
  return geo.finish(proceduralRig('staff'));
}
