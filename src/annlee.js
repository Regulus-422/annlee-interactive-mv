// Annlee, 1.69 m. Y-up / -Z facing. Every outline, joint weight and strand
// is evaluated here, with no template vertices or imported skin.
function proceduralAnnlee(){
  'use strict';
  const geo=makeGeometry();
  const {cos,sin,PI,exp,sqrt,min,max,abs}=Math;
  const {profile,bulb,pipe,patch,blend}=bodySurfaces(geo);
  const sat=t=>min(1,max(t,0)),bell=t=>exp(-t*t);
  const mint=geo.material('Scrubs',[.164,.634,.588],.01,.71);
  const edge=geo.material('Hem',[.135,.516,.475],.01,.68);
  const skin=geo.material('Porcelain',[.777,.576,.479],.005,.61);
  const lip=geo.material('Rose',[.391,.158,.162],0,.56);
  const lash=geo.material('Lid',[.095,.058,.059],0,.65);
  const eye=geo.material('Clouded iris',[.468,.548,.596],.04,.32);
  const ink=geo.material('Indigo',[.008,.010,.036],.13,.47);
  const blue=geo.material('Indigo / sheen',[.024,.032,.091],.19,.36);
  const spine=([x,y])=>blend('Hips','Spine',(y-.935)/.23);
  const neck=([x,y])=>blend('Spine','Neck',(y-1.36)/.052);
  const both=[-1,1],H='Head';
  geo.group('Body_K01');
  // V opening cut into the upper rings, two wrapped layers at the waist.
  const blouse=[
    [.867,.152,.097],[.874,.153,.10],[.91,.158,.103],[.931,.155,.107],[.953,.159,.103],
    [.978,.152,.101],[.995,.151,.098],[1.01,.144,.097],[1.032,.141,.095],[1.06,.132,.094],
    [1.096,.124,.089],[1.12,.127,.086],[1.149,.126,.085],[1.19,.14,.094],[1.235,.148,.098,0,-.007],
    [1.285,.159,.107,0,-.012],[1.336,.174,.096],[1.37,.183,.086],[1.39,.173,.078],[1.404,.12,.068],[1.414,.07,.059]];
  function drape(p,t,i){
    const y=p[1];
    if(y>.93&&y<1.21){
      p[1]+=.005*sin(2*t+i*.47);p[2]+=.0036*sin(4*t+1.28*i);
    }
    if(y>1.291&&p[2]<0){
      const depth=sat(1-abs(p[0])/.087)*sat(-p[2]/.045);
      p[1]-=(y-1.291)*depth;
      p[2]-=.052*depth*sat((y-1.315)/.10);
    }
    return p;
  }
  profile(blouse,mint,spine,48,drape,false);
  profile([[.865,.149,.099],[.869,.153,.101],[.879,.154,.102]],edge,'Hips',32);
  profile([[1.273,.014,.016,0,-.075],[1.3,.03,.024,0,-.084],[1.338,.058,.034,0,-.064],
    [1.382,.076,.058,0,-.023],[1.409,.055,.052,0,-.005],[1.442,.045,.049],[1.495,.048,.052]],skin,neck,28);
  // A separate integrated panel spans the cutout, following the neckline.
  const chest=[[1.295,.0006,-.116],[1.32,.016,-.108],[1.35,.034,-.097],[1.38,.052,-.082],[1.403,.061,-.064],[1.411,.054,-.049]];
  patch(chest.map(([y,r,z])=>Array.from({length:13},(_,i)=>{
    const x=i/6-1;return [x*r,y,z+x*x*r*.28];
  })),skin,neck,false);
  for(const s of both)pipe(chest.map(([y,r,z])=>[s*r,y,z+r*.28,.0033]),edge,neck);
  const pants=[[.065,.056,.061],[.088,.061,.067],[.107,.065,.07],[.126,.059,.064],[.151,.064,.068],
    [.182,.059,.066],[.225,.064,.069],[.365,.069,.078],[.428,.064,.074],[.459,.069,.074],[.482,.065,.078],
    [.51,.069,.079],[.536,.066,.08],[.586,.074,.082],[.696,.081,.089],[.791,.088,.095],[.855,.092,.104],[.911,.088,.10],[.937,.075,.077]];
  for(const s of both){
    const k=n=>n+(s<0?'.L':'.R'),arm=k('Arm'),fore=k('Forearm'),hand=k('Hand'),thigh=k('Thigh'),foot=k('Foot');
    const leg=([,y])=>y>.85?blend(thigh,'Hips',(y-.85)/.1):blend(k('Shin'),thigh,(y-.43)/.115);
    profile(pants.map(([y,rx,rz])=>[y,rx,rz,s*(.098-.019*sat((y-.62)/.25)),-.006*sin(y*PI)]),mint,leg,24,(p,t,j)=>{
      if(j>1&&j<17){p[1]+=.008*sin(t+j*.8);p[2]+=.0028*sin(t*4+j*.47)+.0036*cos(t*2+j*1.89)*max(bell((p[1]-.47)/.07),bell((p[1]-.123)/.04))}
      return p;
    });
    const x=.098*s;
    profile([[.002,.04,.102,x,-.053],[.009,.046,.111,x,-.054],[.026,.047,.111,x,-.053],
      [.042,.044,.103,x,-.048],[.062,.04,.083,x,-.028],[.082,.036,.049,x,-.003],[.118,.033,.034,x]],skin,foot,20);
    for(let i=0;i<5;i++)bulb([x+s*(i-2)*.017,.016,-.17+.002*i*i],.011-.0006*i,.015-.001*i,.026-.001*i,skin,foot,10,6);
    const sleeve=([x,y])=>y>1.305?blend(arm,'Spine',(.176-abs(x))/.059):blend(fore,arm,(y-1.033)/.086);
    const widths=[[.804,.033],[.822,.036],[.831,.035],[.85,.04],[.881,.038],[.946,.043],[1.02,.05],[1.042,.048],
      [1.066,.053],[1.095,.051],[1.123,.053],[1.166,.052],[1.283,.056],[1.34,.054],[1.37,.047],[1.387,.033],[1.394,.012]];
    profile(widths.map(([y,r])=>[y,r,r*1.12,s*(.225-.049*sat((y-.813)/.565))]),mint,sleeve,20,(p,t,i)=>{
      if(i>1&&i<13){
        p[1]+=.004*cos(t*2+i);
        const f=bell((p[1]-1.076)/.075)*cos(2*t+i*2)*.003;
        p[0]+=f*cos(t);p[2]-=f*sin(t);
      }
      return p;
    });
    const u=.225*s;
    profile([[.804,.035,.04,u],[.815,.037,.041,u]],edge,fore,18);
    profile([[.724,.014,.026,u],[.74,.016,.037,u],[.762,.018,.037,u],[.794,.018,.026,u],[.831,.021,.023,u]],skin,hand,14);
    for(let i=0;i<4;i++){
      const z=(1.5-i)*.016,y=.661+[.021,.007,0,.006][i];
      pipe([[u,.746,z,.009],[u-.002*s,.716,z,.0088],[u-.007*s,y+.016,z,.0074],[u-.012*s,y+.004,z,.0062],[u-.014*s,y,z,.002]],skin,hand,9);
    }
    pipe([[u,.778,-.021,.012],[u-.005*s,.751,-.038,.011],[u-.018*s,.729,-.045,.009],[u-.026*s,.714,-.043,.003]],skin,hand,9);
  }
  geo.group('Head_K01');
  // Sculpt the orbital plane, temples, chin and philtrum in radians.
  profile([[1.456,.013,.023,0,-.059],[1.463,.026,.041,0,-.043],[1.479,.046,.056,0,-.032],
    [1.501,.061,.069,0,-.019],[1.522,.071,.081,0,-.009],[1.543,.076,.086,0,-.004],[1.556,.078,.087,0,-.001],
    [1.568,.077,.087],[1.584,.076,.088],[1.604,.077,.089],[1.627,.074,.084],[1.656,.059,.069],[1.676,.03,.043],[1.68,.01,.02]],skin,H,48,(p,t)=>{
    const f=max(0,sin(t))**2;
    p[2]-=f*(.004*bell((p[1]-1.596)/.017)-.0045*bell((p[1]-1.565)/.01)+.003*bell((p[1]-1.54)/.011)*bell((abs(p[0])-.045)/.016));
    return p;
  });
  profile([[1.513,.005,.005,0,-.089],[1.519,.013,.009,0,-.094],[1.525,.01,.012,0,-.095],
    [1.54,.007,.009,0,-.091],[1.565,.006,.005,0,-.083],[1.585,.008,.003,0,-.084]],skin,H,18);
  bulb([0,1.488,-.087],.018,.004,.004,lip,H,20,6);
  for(const s of both){
    bulb([s*.076,1.538,.001],.011,.022,.012,skin,H,12,9);
    pipe([[0,1.492,-.09,.002],[s*.008,1.494,-.09,.003],[s*.02,1.49,-.085,.0004]],lip,H,9);
    const eyeLine=(u,h)=>{
      const x=.013+.042*u,curve=sin(PI*u)**.77;
      return [s*x,1.555+.010*u+(.0091*h+.0008)*curve,-.085*sqrt(1-(x/.079)**2)-.001-.004*curve*(1-h*h)];
    };
    const outline=Array.from({length:19},(_,i)=>i/18);
    patch(Array.from({length:7},(_,j)=>outline.map(u=>eyeLine(u,j/3-1))),eye,H,false);
    pipe(outline.map(u=>[...eyeLine(u,1),.0005+.0009*sin(PI*u)]),lash,H,6);
  }
  // Centre part, soft crown and separate tapered locks around both ears.
  profile([[1.537,.084,.097,0,.006],[1.565,.087,.099,0,.006],[1.606,.089,.10,0,.004],
    [1.641,.084,.092],[1.676,.065,.069],[1.69,.038,.042],[1.695,.009,.01]],ink,H,48,(p,t,i)=>{
      p[1]+=(.066*sin(t)+.012*max(sin(t),0)**8)*(1-i/6)**1.55;
      return p;
    });
  profile([[1.386,.032,.007,0,.07],[1.409,.055,.022,0,.069],[1.453,.074,.034,0,.063],
    [1.524,.084,.043,0,.057],[1.603,.082,.053,0,.047],[1.65,.06,.047,0,.026]],ink,H,32);
  for(const s of both){
    for(let i=0;i<9;i++){
      const f=i/8;
      pipe([[s*.011,1.681,.002,.012],[s*.07,1.637,.018*f,.017],[s*.081,1.558,-.043+.104*f,.012],
        [s*(.074+.008*f),1.481-.046*f,-.036+.102*f,.009],[s*(.052+.02*f),1.449-.064*f+.009*sin(i*4+s),-.023+.093*f,.0002]],i===5?blue:ink,H,8);
    }
    for(let i=0;i<8;i++){
      const f=i/7;
      pipe([[s*.005,1.688,-.029,.008],[s*(.016+.033*f),1.657,-.071+.009*f,.009],
        [s*(.031+.047*f),1.612,-.087+.037*f,.008],[s*(.046+.036*f),1.589-.036*f,-.081+.042*f,.005],
        [s*(.054+.029*f),1.58-.099*f+.004*cos(i),-.069+.04*f,.00015]],i===2||i===6?blue:ink,H,8);
    }
    for(let i=0;i<4;i++){
      const a=i*.004;
      pipe([[s*(.004+a),1.68,-.047,.004],[s*(.009+a),1.643,-.089,.006],
        [s*(.013+a),1.614,-.099,.0047],[s*(.021+a),1.594+a*.34,-.095,.0031],
        [s*(.035+a),1.584+a*.6,-.084,.00015]],i===2?blue:ink,H,8);
    }
  }
  // The colour field stays attached to the surface through joint rotations.
  // Eye socket occlusion and fine cool highlights give the face planes depth.
  function dye(material,x,y,z){
    const u=abs(x);
    if(material===skin){
      const front=sat((-z-.033)*24);
      const sclera=front*bell((u-.033)/.027)*bell((y-1.562)/.014);
      const cheek=front*bell((u-.043)/.024)*bell((y-1.54)/.018);
      const shadow=1-.32*bell((y-1.451)/.033)-.29*sclera-.20*bell((y-1.61)/.03);
      return [shadow*(1+.08*cheek),shadow*(1-.14*cheek-.09*sclera),shadow*(1-.07*cheek+.03*sclera)];
    }
    if(material===ink||material===blue){
      const k=.77+.21*cos(562*x+371*z+32*y)+.43*bell((y-1.634+z*.31)/.034);
      return [k,k,k*1.14];
    }
    if(material===mint){
      const fold=.88+.12*cos(y*84+12*x+14*z);
      const shade=1-.17*bell((u-.15)/.042)*bell((y-1.23)/.15)-.24*bell(u/.055)*bell((y-.75)/.19);
      const k=shade*(1-(1-fold)*max(bell((y-.96)/.09),bell((y-.485)/.07),bell((y-.134)/.055)));
      return [k,k,k];
    }
    return [1,1,1];
  }
  return geo.finish(proceduralRig('annlee'),dye);
}
