// K01 • a procedural set in metres, Y up. No external geometry, image or font fetch.
function proceduralLab(){
  'use strict';
  const geo=makeGeometry(),{cos,sin,PI,min,max,abs,hypot}=Math, tau=2*PI, step=PI/180;
  const each=(n,f)=>{for(let i=0;i<n;i++)f(i)}, seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  let seed=271899;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const neg=[-1,1], O=[0,0,0],X=[1,0,0],Y=[0,1,0];
  const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
  const unit=a=>add(O,a,1/(hypot(...a)||1));
  const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
  const pitch=deg=>{const c=cos(deg*step),s=sin(deg*step);return ([x,y,z])=>[x,y*c-z*s,y*s+z*c]};
  const yaw=deg=>{const c=cos(deg*step),s=sin(deg*step);return ([x,y,z])=>[x*c+z*s,y,z*c-x*s]};
  const id=p=>p;
  let origin=O,rotate=id;
  function group(name,o=O,a=0){origin=o;rotate=a?yaw(a):id;geo.group(name)}
  const face=(p,m,uv,n)=>geo.face(p.map(v=>add(origin,rotate(v))),m,uv,n&&n.map(rotate));
  function quad(c,u,v,m,uv=[[0,1],[1,1],[1,0],[0,0]]){
    face([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([a,b])=>add(add(c,u,a),v,b)),m,uv)
  }
  function bridge(a,b,m,A,B){
    each(a.length,i=>{const j=(i+1)%a.length;face([a[i],a[j],b[j],b[i]],m,undefined,A&&[A[i],A[j],B[j],B[i]])})
  }
  function box(c,[w,h,d],m,R=id){
    const u=R([w,0,0]),v=R([0,h,0]),z=R([0,0,d]);
    for(const [A,B,H] of [[u,v,z],[v,z,u],[z,u,v]]){
      quad(add(c,H,.5),A,B,m);quad(add(c,H,-.5),B,A,m);
    }
  }
  function shell(c,[w,h,d],m,r=.045,R=id,n=3,bevel=.009){
    const x=w*.5,y=h*.5,z=d*.5;
    r=min(x*.999,y*.999,r);
    const b=min(z*.48,r*.8,bevel);
    const pts=[];
    each(4,k=>each(n+1,i=>{
      const a=(k+i/n)*PI/2;
      pts.push([(k===1||k===2?r-x:x-r),(k>=2?r-y:y-r),cos(a),sin(a)]);
    }));
    let prev;
    for(const [t,s] of [[-z,r-b],[b-z,r],[z-b,r],[z,r-b]]){
      const ring=pts.map(([i,j,p,q])=>add(c,R([i+s*p,j+s*q,t])));
      if(prev)bridge(prev,ring,m);else face(ring.slice().reverse(),m);
      prev=ring;
    }
    face(prev,m);
  }
  function slab(x,y,z,w,d,h,m,r=.035,tilt=0,n=3,b=.008){shell([x,y,z],[w,d,h],m,r,pitch(tilt-90),n,b)}
  function tube(points,r,m,n=7,endR=r){
    let u,prev,prevN;
    each(points.length,i=>{
      const c=points[i],d=unit(add(points[min(i+1,points.length-1)],points[max(i-1,0)],-1));
      const ref=u|| (abs(d[0])<.83?X:Y), v=unit(cross(d,ref));
      u=cross(v,d);
      const normals=seq(n,k=>add(add(O,u,cos(k*tau/n)),v,sin(k*tau/n)));
      const ring=normals.map(a=>add(c,a,r+(endR-r)*i/(points.length-1)));
      if(prev)bridge(prev,ring,m,prevN,normals);else face(ring.slice().reverse(),m);
      prev=ring;prevN=normals;
    });
    face(prev,m)
  }
  function rod(a,b,r,m,n=8,r2=r){tube([a,b],r,m,n,r2)}
  function arc(y,r,w,m,start,end,n){
    const p=(a,r)=>[r*cos(a*step),y,r*sin(a*step)];
    each(n,i=>{const a=start+(end-start)*i/n,b=start+(end-start)*(i+1)/n;
      face([p(a,r),p(b,r),p(b,r+w),p(a,r+w)],m)});
  }

  // Draw irradiance, expansion joints and equipment occlusion into the deck.
  // Albedo only. Dynamic reflections and moving shadows come from the renderer.
  function canvas(w,h,fn){
    if(typeof document==='undefined'||typeof document.createElement!=='function')return;
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext?.('2d');if(!ctx?.createLinearGradient)return;
    fn(ctx,w,h);return c;
  }
  function gradient(g,x,y,w,h,colors){
    const v=g.createLinearGradient(x,y,x,y+h);
    colors.forEach((col,i)=>v.addColorStop(i/(colors.length-1),col));
    g.fillStyle=v;g.fillRect(x,y,w,h);
  }
  function haze(g,x,y,w,h,rgb){
    g.save();g.translate(x,y);g.scale(w,h);
    const a=g.createRadialGradient(0,0,0,0,0,1);a.addColorStop(0,rgb);a.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=a;g.fillRect(-1,-1,2,2);g.restore()
  }
  const deck=canvas(1800,1400,(g,w,h)=>{
    gradient(g,0,0,w,h,['#39505a','#8ea6b0','#a3b9c1','#7e979f','#364852']);
    each(h,y=>{g.fillStyle='rgba(15,31,41,'+rand()*.07+')';g.fillRect(0,y,w,1)});
    each(24,i=>each(19,j=>{
      const x=(i+.5)*75,y=25+j*75;
      haze(g,x,y,49,50,'rgba(240,255,255,.25)');
    }));
    each(19,i=>{g.fillStyle='#526671';g.fillRect(i*100-1,0,2,h);g.fillStyle='#b9cdd0';g.fillRect(i*100+1,0,1,h)});
    each(15,i=>{g.fillStyle='#526671';g.fillRect(0,i*100-1,w,2);g.fillStyle='#b9cdd0';g.fillRect(0,i*100+1,w,1)});
    for(const [x,z,W,H] of [[-5.42,0,1.96,1.26],[-6.10,-5.42,2.68,1.66],[7.28,.35,1.66,2.68],[-7.19,4.5,1.66,2.68],[0,-6.82,5.84,.84],[0,-5.61,1.69,.82]]){
      haze(g,900+x*100,700+z*100,W*108,H*115,'rgba(0,13,20,.92)');
      haze(g,900+x*100,700+z*100,W*95,H*98,'rgba(0,13,20,.88)');
    }
    haze(g,1500,8,128,206,'rgba(216,255,251,.48)');
    each(2,i=>{const x=i*217+1392;
      g.fillStyle='#526873';g.fillRect(x-3,0,7,181);g.fillStyle='#bccfd3';g.fillRect(x-1,0,2,180);
      each(16,j=>g.fillRect(x-6,35+j*9,12,2));
    });
    g.lineWidth=1.5;g.strokeStyle='#c9e4e8';
    each(4,i=>{g.beginPath();g.arc(900,700,345,(.055+i*.5)*PI,(.445+i*.5)*PI);g.stroke()});
  });
  const glass=canvas(512,768,(g,w,h)=>{
    gradient(g,0,0,w,h,['#293f4d','#76909b','#627d86','#8ca2ab','#344c58','#79939d','#243543']);
    each(w,i=>{g.fillStyle='rgba(219,237,247,'+rand()*.056+')';g.fillRect(i,0,1,h)});
    for(const y of [55,64,124,268,621,705]) {
      g.fillStyle='#35525d';g.fillRect(0,y,w,2);g.fillStyle='#9ab5bd';g.fillRect(0,y+2,w,1);
    }
    each(8,i=>{g.fillStyle='#415965';g.fillRect(i*64+23,79,44,19);g.fillStyle='#6b828d';g.fillRect(i*64+23,88,44,2)});
    each(3,i=>haze(g,52+i*157,113,24,568,'rgba(225,241,255,.30)'));
  });
  const lamp=canvas(128,128,(g,w,h)=>{
    gradient(g,0,0,w,h,['#799ca4','#d8e9eb','#f3fdff','#dce8eb','#9eacb8']);
    each(32,i=>{g.fillStyle='#28354220';g.fillRect(0,i*4,128,1)})
  });
  const trace=canvas(384,208,(g,w,h)=>{
    g.fillStyle='#152f39';g.fillRect(0,0,w,h);
    g.fillStyle='#356372';each(18,i=>g.fillRect(18+16*i,27,1,157));each(10,i=>g.fillRect(18,27+16*i,270,1));
    g.fillStyle='#65bdc8';g.fillRect(16,11,160,4);g.fillRect(316,11,52,4);
    each(4,i=>{
      g.strokeStyle=['#92e5ea','#91bfc8','#effeff','#96dedc'][i];g.lineWidth=2;g.beginPath();
      each(270,x=>{const spike=Math.exp(-(((x%90-50)*.12)**2));g.lineTo(18+x,46+i*39+2*sin(.21*x)+13*spike*sin(.4*x+i))});
      g.stroke();
    });
    each(22,i=>{g.fillStyle=i>16?'#ecc9a4':'#8bd6dd';g.fillRect(305,179-i*7,10+rand()*53,4)});
  });
  const M=(s,c,k,t,e=0,map)=>geo.material(s,c,k,t,c.map(v=>v*e),map);
  M('Floor',deck?[.87,.976,.99]:[.26,.36,.37],.32,.28,0,deck);
  M('Wall',glass?[.86,.98,1]:[.21,.32,.37],.5,.28,0,glass);
  M('Monitor',[.65,.9,.96],.08,.3,.028,trace);
  M('Ceiling',[.74,.90,.93],.16,.25,.71,lamp);
  M('Chrome',[.49,.57,.61],.83,.196);
  M('Steel',[.30,.38,.405],.52,.31);
  M('Pearl',[.73,.77,.76],.19,.29);
  M('Matte',[.057,.086,.106],.46,.42);
  M('Rubber',[.013,.025,.032],.02,.55);
  M('Led',[.80,.93,.95],.12,.18,1.34);
  M('Amber',[1,.38,.12],.12,.28,.75);
  M('Cyan',[.25,.85,.81],.09,.2,.78);
  M('Seats',[.58,.616,.59],.03,.69);
  group('Floor');
  quad([0,0,0],[18,0,0],[0,0,-14],'Floor');
  arc(.002,3.03,.135,'Matte',0,360,160);
  for(const r of [3.01,3.16])arc(.003,r,.014,'Chrome',0,360,160);
  each(48,i=>arc(.005,3.067,.061,'Led',i*7.5+.45,i*7.5+7.05,5));
  each(4,i=>{
    arc(.006,3.19,.012,'Steel',i*90-7,i*90+7,12);
    each(7,j=>arc(.007,3.21,j===3?.08:.035,'Chrome',i*90+(j-3)*1.4-.12,i*90+(j-3)*1.4+.12,1));
  });
  group('Ceiling');
  quad([0,5.8,0],[18,0,0],[0,0,14],'Matte');
  each(24,i=>each(18,j=>{
    const x=(i-11.5)*.75,z=(j-8.5)*.75;
    if((j===3||j===14)&&i>1&&i<22){
      each(4,k=>quad([x,5.76,z+(k-1.5)*.124],[.715,0,0],[0,0,.054],'Steel'));return;
    }
    for(const [y,w,m] of [[5.79,.701,'Steel'],[5.78,.679,'Rubber'],[5.77,.62,'Ceiling']])quad([x,y,z],[w,0,0],[0,0,w],m)
  }));
  for(const s of neg)for(const x of [3.76,8.75])box([s*x,5.728,0],[.055,.07,14],'Chrome');

  // Service ribs, toe lights and insulated observation panels. Local +Z faces in.
  function wall(x,w,y=0,h=5.8){
    const count=max(1,Math.round(w/2.04)),d=w/count;
    each(count,i=>{
      const a=x-w*.5+d*i;
      quad([a+d*.5,y+h*.5,0],[d,0,0],[0,h,0],'Wall');
      for(const k of [0,.5]){
        box([a+d*k,y+h*.5,.016],[k?.022:.052,h,.034],'Chrome');
        box([a+d*k+.009,y+h*.5,.036],[.008,h,.006],'Matte')
      }
    });
    for(const [t,r,m] of [[0,.093,'Matte'],[.09,.061,'Chrome'],[.16,.014,'Led'],[h-.26,.08,'Chrome'],[h-.15,.05,'Steel']]){
      box([x,y+t+r*.5,.05],[w,r,.055],m)
    }
  }
  for(const s of neg){
    group(s<0?'WallL':'WallR',[s*9,0,0],-90*s);wall(0,14);
    for(const x of [-6,-2,2,6]){
      box([x,2.85,.074],[.088,5.36,.046],'Matte');
      box([x,2.85,.107],[.029,5.21,.015],'Led')
    }
    for(const y of [1.39,3.79])box([0,y,.068],[13.92,.043,.062],'Chrome');
  }
  group('WallFront',[0,0,7],180);wall(0,18);
  for(const x of [-5.8,-2.9,0,2.9,5.8]){
    shell([x,2.62,.058],[2.703,2.72,.085],'Chrome',.168,id,5);
    shell([x,2.62,.107],[2.652,2.67,.03],'Matte',.15,id,5);
    quad([x,2.62,.126],[2.448,0,0],[0,2.49,0],'Wall');
    box([x,3.78,.129],[2.35,.022,.005],'Led');
    for(const y of [1.62,1.655])box([x,y,.129],[2.44,.011,.005],'Steel');
  }
  group('WallBack',[0,0,-7]);
  wall(-2.1,13.8);wall(8.1,1.8);wall(6,2.4,3.2,2.6);
  box([0,2.67,.217],[8.16,2.81,.372],'Matte');
  for(const y of [1.27,4.07])box([0,y,.402],[8.22,.045,.123],'Chrome');
  function display(x,y,w,h){
    shell([x,y,.467],[w+.089,h+.088,.184],'Rubber',.052,id,3,.017);
    shell([x,y,.558],[w+.028,h+.027,.024],'Steel',.025);
    quad([x,y,.574],[w,0,0],[0,h,0],'Monitor');
    box([x+w*.45,y-h*.5-.027,.566],[.028,.007,.005],'Cyan')
  }
  display(0,2.66,2.48,1.395);
  for(const s of neg){
    each(3,i=>each(3,k=>display(s*(1.77+i*.92),2.66+(k-1)*.727,.822,.620)));
    for(const k of neg){
      box([s*.645,2.66+k*.96,.48],[1.226,.29,.086],'Steel');
      each(7,j=>box([s*.645,2.66+k*.96+(j-3)*.029,.526],[1.143,.013,.01],'Matte'))
    }
    for(const [w,h,m,d] of [[.38,3.55,'Steel',.135],[.185,3.36,'Matte',.165],[.045,3.26,'Led',.182]])
      box([6+s*(1.2+w*.5),h*.5,d*.5],[w,h,d],m);
    box([6+s*1.49,1.12,.16],[.127,.37,.04],'Rubber');
    each(8,j=>box([6+s*1.49,1+j*.032,.182],[.067,.009,.005],j<5?'Cyan':'Steel'));
  }
  for(const [w,h,d,m] of [[3.16,.35,.135,'Steel'],[2.77,.16,.17,'Matte'],[2.47,.033,.193,'Led']])
    box([6,3.2+h*.5,d*.5],[w,h,d],m);
  for(const [y,d] of [[.224,.126],[.40,.135],[.565,.16],[.758,.18]]){
    box([0,y,d*.5],[8.1,.154,d],'Steel');
    box([0,y+.06,d+.006],[8.1,.024,.018],'Chrome');
    each(9,j=>box([(j-4)*.86,y-.02,d+.005],[.47,.011,.01],'Led'));
  }
  // Nine operators in three identical bays. Preserve a clear knee well and open sides.
  function seat(x){
    each(5,j=>{
      const a=tau*j/5,p=[x+.267*cos(a),.073,.267*sin(a)];
      rod([x,.135,0],p,.022,'Chrome',6,.016);
      rod([p[0],.044,p[2]-.019],[p[0],.044,p[2]+.019],.041,'Rubber');
    });
    for(const [a,b,r,m] of [[.083,.195,.073,'Matte'],[.195,.34,.046,'Chrome'],[.34,.386,.085,'Rubber'],[.385,.408,.16,'Steel']])
      rod([x,a,0],[x,b,0],r,m,12);
    slab(x,.413,0,.495,.446,.045,'Chrome',.094);
    slab(x,.456,0,.489,.45,.068,'Matte',.094,0,4,.012);
    for(const s of neg)box([x+s*.15,.585,-.248],[.034,.35,.024],'Steel',pitch(-6));
    shell([x,.786,-.291],[.485,.445,.04],'Chrome',.082,pitch(-6),4);
    shell([x,.786,-.26],[.478,.435,.035],'Matte',.08,pitch(-6),4);
    shell([x,.814,-.318],[.158,.075,.02],'Steel',.018,id,2);
  }
  function consoleUnit(x){
    slab(x,.793,1.019,.298,.207,.025,'Chrome');
    const R=pitch(12),C=[x,1.074,1.047];
    box([x,.938,1.069],[.057,.289,.053],'Matte',R);
    shell(C,[.623,.395,.042],'Steel',.029,R);
    shell(add(C,R([0,0,-.024])),[.599,.371,.018],'Rubber',.02,R);
    quad(add(C,R([0,.013,-.035])),[-.565,0,0],R([0,.308,0]),'Monitor');
    each(9,i=>box(add(C,R([-.25+.039*i,-.166,-.037])),[.02,.004,.003],i?'Chrome':'Cyan',R));
    slab(x,.787,.677,.85,.355,.019,'Matte',.034,0,2);
    box([x-.075,.799,.653],[.38,.262,.013],'Steel');
    each(8,i=>each(4,j=>box([x-.225+.043*i,.812,.578+j*.047],[.036,.014,.039],
      (i===4&&j===1)?'Cyan':j?'Chrome':i<4?'Pearl':'Matte')));
    each(3,i=>{
      const k=x+.17+i*.066;
      box([k,.799,.637],[.008,.013,.214],'Rubber');
      box([k,.819,.573+rand()*.124],[.041,.027,.037],'Pearl');
      box([k,.799,.784],[.019,.007,.013],i?'Amber':'Cyan');
      for(const xx of [x-.34,x+.362]){
        const z=.564+i*.09;
        rod([xx,.796,z],[xx,.816,z],.035,'Chrome');
        rod([xx,.816,z],[xx,.844,z],.027,'Rubber');
        box([xx-.004,.845,z+.01],[.005,.004,.022],'Pearl',yaw(i*20));
      }
    });
    each(6,j=>box([x+.375,.783,.935+j*.04],[.17,.012,.022],j?'Steel':'Cyan'));
  }
  for(const [n,p,a] of [['DeskA',[-6.1,0,-5.87],0],['DeskB',[7.7,0,.35],-90],['DeskC',[-7.62,0,4.5],90]]){
    group(n,p,a);
    for(const s of neg)for(const [y,h,w,d,m] of [[.055,.10,.31,.87,'Rubber'],[.382,.56,.394,.97,'Steel'],[.686,.05,.403,.98,'Chrome']])
      slab(s*1.61,y,.889,w,d,h,m,.189,0,6);
    for(const [y,h,m] of [[.10,.12,'Chrome'],[.377,.44,'Steel'],[.65,.11,'Matte']])box([0,y,1.214],[3.01,h,.09],m);
    each(18,i=>box([(i-8.5)*.163,.346,1.265],[.012,.321,.006],'Matte'));
    for(const [y,h,w,d,m] of [[.701,.054,3.706,1.02,'Matte'],[.735,.019,3.753,1.052,'Chrome'],[.758,.029,3.732,1.041,'Steel']])
      slab(0,y,.878,w,d,h,m,.466,0,8);
    for(const x of [-1.05,0,1.05]){seat(x);consoleUnit(x)}
  }

  // The isolation switch itself is rendered by the live interaction.
  group('MasterPanel',[0,0,-5.58]);
  for(const [y,w,d,h,m,r] of [[.05,1.92,.57,.10,'Rubber',.062],[.13,1.98,.60,.062,'Chrome',.079],
    [.518,2.04,.64,.74,'Steel',.096],[.87,2.08,.66,.05,'Rubber',.073],[.915,2.14,.70,.055,'Chrome',.072],
    [.964,2.22,.77,.102,'Pearl',.092],[1.017,2.11,.715,.012,'Steel',.074],[1.026,2.05,.66,.012,'Matte',.067]])
    slab(0,y,0,w,d,h,m,r,0,6);
  for(const s of neg){
    shell([.491*s,.52,.321],[.927,.626,.023],'Matte',.034);
    each(8,i=>box([.5*s,.295+.026*i,.334],[.741,.010,.009],'Rubber'));
    for(const k of neg)for(const y of [.246,.79])rod([s*.491+k*.417,y,.333],[s*.491+k*.417,y,.338],.009,'Chrome');
    each(3,j=>{
      const x=s*(.62+j*.064);
      tube([[x,.70,-.31],[x,.70,-.384],[x,.55,-.60],[x,.49,-.84],[x,.58,-1.06],[x,.58,-1.28]],.018,'Rubber');
      rod([x,.70,-.32],[x,.70,-.38],.032,'Chrome',10);
    })
  }
  slab(-.542,1.038,.001,.787,.517,.018,'Rubber',.024);
  each(3,j=>each(9,i=>slab(-.842+.075*i,1.056,.017+.059*j,.061,.043,.025,i===4&&j===1?'Cyan':j===2?'Pearl':'Steel',.007,0,2)));
  each(35,i=>box([-.851+i*.018,1.05,-.103],[.008,.009,.021+abs(sin(i*1.63)*cos(i*.35))*.093],i%5?'Cyan':'Led'));
  for(const x of [-.044,.039,.122]){
    rod([x,1.03,-.135],[x,1.073,-.135],.036,'Chrome',16);
    rod([x,1.073,-.135],[x,1.086,-.135],.031,'Matte',16);
    box([x,1.087,-.156],[.004,.003,.013],'Led')
  }
  slab(.494,1.037,.081,.90,.206,.018,'Rubber',.025);
  for(const z of [.016,.147])rod([.10,1.056,z],[.90,1.056,z],.009,'Chrome',12);
  slab(.115,1.070,.081,.172,.163,.074,'Steel',.022);
  each(9,i=>box([.242+.077*i,1.037,.226],[.014,.008,i%4?.012:.028],i===8?'Amber':'Chrome'));
  each(3,i=>slab(.293+.182*i,1.038,-.16,.154,.022,.012,i?'Steel':'Cyan',.005,0,2));

  // Instrument chassis. The patient faces local +Z, i.e. +X in world space.
  group('Apparatus',[-5,0,0],90);
  for(const [y,w,d,h,m] of [[.001,1.86,3.014,.0015,'Matte'],[.002,1.83,2.99,.001,'Chrome'],[.003,1.77,2.927,.001,'Steel']])
    slab(0,y,-.437,w,d,h,m,.813,0,10);
  for(const x of [-.132,.132]){
    slab(x,.0045,.454,.229,.453,.0012,'Matte',.084,0,6);
    slab(x,.0058,.454,.221,.445,.0012,'Seats',.081,0,6);
    each(4,j=>box([x,.0069,.605+.016*j],[.089,.001,.004],'Steel'));
  }
  slab(0,.005,.803,.489,.18,.002,'Chrome',.053,0,6);
  slab(0,.0068,.803,.479,.171,.001,'Seats',.05,0,6);
  for(const [y,w,d,h,m] of [[.101,.72,1.065,.064,'Matte'],[.166,.669,1.01,.075,'Chrome'],[.26,.602,.76,.144,'Pearl'],[.365,.625,.887,.071,'Matte']])
    slab(0,y,-.145,w,d*.72,h,m,.176,0,6);
  for(const s of neg){
    each(5,i=>box([s*.304,.272,-.228+i*.043],[.008,.076,.021],'Matte'));
    for(const [y,w] of [[.38,.078],[.464,.047],[.58,.035]])box([s*.35,y,.14],[w,.119,.101],y>.4?'Steel':'Chrome');
    for(const [x,a,r,m] of [[.313,.377,.121,'Steel'],[.377,.386,.086,'Chrome'],[.386,.393,.048,'Matte']])
      rod([s*x,.355,-.161],[s*a,.355,-.161],r,m,24);
    each(8,i=>{const y=.355+.07*cos(i*PI/4),z=-.161+.07*sin(i*PI/4);
      rod([s*.386,y,z],[s*.394,y,z],.006,'Rubber',5)});
    box([s*.347,.288,.207],[.025,.13,.214],'Matte');
    each(4,i=>box([s*.363,.286,.14+i*.039],[.011,.049,.025],i<2?'Amber':'Cyan'));
    for(const [y,h,w,d,m] of [[.638,.063,.107,.452,'Pearl'],[.676,.024,.092,.436,'Chrome'],[.704,.036,.105,.414,'Matte']])
      slab(s*.351,y,.081,w,d,h,m,.047,0,6);
    box([s*.35,.638,.31],[.042,.013,.006],'Cyan');
    rod([s*.32,.22,.206],[s*.32,.023,.412],.019,'Steel',10);
    box([s*.324,.514,.14],[.019,.231,.089],'Chrome');
    rod([s*.127,1.054,-.525],[s*.127,1.36,-.579],.018,'Chrome');
    rod([s*.234,.375,-.186],[s*.234,1.159,-.509],.025,'Matte');
    box([s*.241,.765,-.321],[.034,.65,.029],'Pearl',pitch(-13));
  }
  function pad(c,w,d,a,h){
    for(const [y,t,W,D,m] of [[-.069,.035,w+.022,d+.02,'Chrome'],[-.040,.024,w+.017,d+.012,'Matte'],[0,h,w,d,'Seats']]){
      const p=add(c,pitch(a)([0,y,0]));
      slab(...p,W,D,t,m,.055,a,7,.017);
    }
  }
  pad([0,.456,.041],.571,.492,0,.068);
  pad([0,.821,-.352],.585,.787,72,.072);
  pad([0,1.294,-.504],.436,.185,72,.096);
  pad([0,.24,.214],.533,.291,88,.048);
  for(const [y,h,r,m] of [[.004,.087,.434,'Rubber'],[.091,.029,.431,'Steel'],[.12,.032,.421,'Chrome'],[.153,.043,.392,'Steel'],
      [.196,.317,.395,'Pearl'],[.52,.049,.405,'Chrome'],[.569,.052,.266,'Matte'],[.625,.054,.239,'Steel']])
    rod([0,y,-1.357],[0,y+h,-1.357],r,m,36);
  each(25,i=>{
    const a=tau*(i-12)/48;
    box([.397*sin(a),.349,-1.357-.397*cos(a)],[.018,.235,.011],i%3?'Steel':'Chrome',yaw(-a/step))
  });
  for(const s of neg){
    box([s*.398,.38,-1.349],[.027,.209,.233],'Matte');
    each(5,j=>box([s*.415,.331+j*.023,-1.348],[.009,.009,.19],'Rubber'));
    box([s*.415,.465,-1.284],[.009,.019,.054],'Cyan')
  }

  const joints=[[0,.704,-1.357],[0,1.397,-1.621],[0,1.998,-1.101],[0,1.711,-.746]];
  each(3,j=>{
    const a=joints[j],b=joints[j+1],d=unit(add(b,a,-1)),u=[0,-d[2],d[1]];
    rod(a,b,.106-j*.015,'Pearl',14,.087-j*.014);
    for(const s of neg){
      const v=[s*(.086-j*.013),0,0];
      for(const [l,r,m] of [[.102,.026,'Steel'],[.152,.027,'Chrome']])rod(add(add(a,v),d,l),add(add(b,v),d,-l),r,m,10);
    }
    rod(add(add(a,u,.105),d,.035),add(add(b,u,.088),d,-.041),.023,'Chrome');
  });
  joints.forEach((p,j)=>{
    const r=.146-j*.012;
    for(const [w,k,m] of [[1,1,'Pearl'],[1.08,.76,'Chrome'],[1.10,.55,'Matte'],[1.14,.28,'Steel'],[1.18,.177,'Chrome']])
      rod(add(p,X,-w*r),add(p,X,w*r),r*k,m,24);
  });
  each(2,j=>{
    const R=.51-.097*j,Y=1.249-j*.053,Z=-.636+j*.15;
    const ring=(a,r,t=0)=>[r*cos(a*step),Y+r*sin(a*step),Z+t];
    for(const [o,t,r,m] of [[0,0,.041,'Pearl'],[-.018,.014,.022,'Chrome'],[.009,.04,.012,'Steel']])
      tube(seq(48,i=>ring(-9+198*i/47,R+o,t)),r,m,10);
    each(22,k=>tube(seq(3,i=>ring(-8.4+k*9+i*3.9,R-.025,.033)),.013,k===0||k===21?'Amber':'Led',6));
    for(const s of neg){
      rod([s*R,Y-.081,Z],[s*R,Y-.10,Z],.044,'Steel',12);
      rod([s*.064,1.691,-.746],[s*.117,Y+R,Z],.031,'Chrome');
    }
  });
  each(3,i=>{
    const a=.083*(i-1);
    tube(seq(26,j=>{const t=j/25;return [a+.084*sin(t*PI),.64+1.18*t,-1.546-.414*sin(t*PI*.87)]}),.019,'Rubber');
    tube(seq(16,j=>{const t=j/15;return [a+.037*sin(t*PI),1.82+.201*sin(t*PI),-1.710+.579*t]}),.019,'Rubber');
  });
  for(const s of neg)tube(seq(21,j=>{const t=j/20;return [s*(.17+.08*sin(t*PI)),.131+.06*t,-1.145+t*.913]}),.017,'Rubber');
  return geo.finish();
}
