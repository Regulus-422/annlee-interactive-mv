// A local scan is synthesized from the same landmark set on each page.
// Canvas pixels only: no fetch, model, bitmap, or font file is loaded.
function proceduralMonitor(page=0){
  const v=(page|0)&3,W=960,H=540,cv=document.createElement('canvas');
  cv.width=W;cv.height=H;
  const c=cv.getContext('2d',{alpha:false}),tau=2*Math.PI,{sin,cos,abs}=Math;
  const [turn,roll,zoom,cy,cut,scan]=[
    [0,0,1.02,236,0,282],[-.54,.066,1.16,229,1,190],
    [.58,-.098,1.10,260,2,344],[.06,-.042,2.15,254,3,254]
  ][v];
  let state=49275;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  function grad(g,stops){stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g}
  const linear=(x,y,X,Y,...colors)=>grad(c.createLinearGradient(x,y,X,Y),colors);
  function path(d,fill,stroke,width=1){
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p)}
    return p;
  }
  function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function spot(x,y,w,h,col,a=1,angle=0){
    c.save();c.globalAlpha*=a;c.translate(x,y);c.rotate(angle);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,col);g.addColorStop(1,col+'00');rect(-1,-1,2,2,g);c.restore();
  }
  const line=(x,y,X,Y,col,w=1)=>path('M'+x+' '+y+'L'+X+' '+Y,null,col,w);
  const cyan='#b3ffeb',white='#e4fff9',black='#08181f',dark='#051019';
  c.lineCap='round';c.lineJoin='round';
  rect(0,0,W,H,linear(0,0,W,H,'#08191f','#23494e','#0a171e'));
  spot(484,240,350,520,'#c1ede1',.81);spot(440,20,424,94,'#5faeaf',.19);
  for(let i=0;i<32;i++){
    const x=rand()*W;rect(x,0,2+27*rand(),H,'rgba(161,248,242,.018)');
  }
  c.save();c.translate(480,cy);c.scale(zoom,zoom);c.rotate(roll);
  // Oversized rear crown, followed by depth-ordered strands at the nape.
  const rear=linear(-149,0,149,0,'#426474','#182c40','#101826','#060f1c','#0a1523','#325665');
  path('M-113 158C-127 108 -121 73 -142 3C-167 -96 -121 -205 -23 -208C75 -229 169 -130 144 -7C138 38 124 105 110 175L91 142L90 185L54 139L-53 137L-90 170L-93 142Z',rear);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    for(let j=0;j<124;j++){
      const x=93+rand()*44;
      path('M'+x+' -67 Q'+(x+12)+' 39 '+(x-28+rand()*16)+' '+(111+rand()*76),null,j%7?'#05121b44':'#6d95a745',rand()+.15);
    }
    c.restore();
  }
  // Bared neck, clavicles, and the approved plain mint V-neck.
  path('M-56 77 C-49 152 -44 166 -78 183 L-136 201 L0 289 L136 204 L79 182 C43 169 49 149 56 77Z',
    linear(-74,0,74,0,'#5e837f','#90aea5','#e3f0da','#b6ccba','#557471'));
  spot(3,122,82,80,'#122428',.93);
  for(const s of [-1,1]){
    c.save();c.scale(s,1);spot(42,174,8,62,'#eaffea',.46,.32);
    spot(32,192,8,39,'#486d69',.5,.33);
    spot(55,203,45,5,'#527772',.58,-.09);
    spot(54,208,38,5,'#f2fff0',.74,-.09);c.restore();
  }
  spot(0,207,24,9,'#517169',.73);
  const shirt=path('M-293 355Q-289 258 -243 230Q-198 209 -85 183 Q-31 230 0 258 Q36 227 84 183 Q206 209 244 231 Q285 254 305 355Z',
    linear(-213,236,228,331,'#5cbab1','#bae8d9','#81c5b9','#4e9993','#91d8ce'));
  c.save();c.clip(shirt);
  path('M-94 184Q-62 212 0 269Q59 214 93 184',null,'#477975',3);
  path('M-91 184Q-61 212 0 266Q59 214 91 184',null,'#ccfff1',3.3);
  for(const s of [-1,1]){
    c.save();c.scale(s,1);spot(189,266,11,56,'#427578',.57,.36);
    spot(199,257,14,49,'#d2fff4',.61,.39);
    spot(143,211,85,13,'#eafffd',.62,.22);c.restore();
  }
  c.restore();
  // Two cheek halves share the landmarks. Perspective compresses the far side.
  c.translate(43*turn,cut===2?8:0);
  for(const s of [-1,1]){
    c.save();c.scale(s*(1-s*turn*.44),1);
    path('M96 -16 C109 -50 128 -48 124 -23L112 15Q99 39 96 13Z',
      linear(94,0,126,0,'#486662','#bdcbbd','#728b7f','#e3f4e6'));
    spot(111,-13,9,19,'#5a756f',.88,.2);
    path('M104 -15Q123 -49 119 -23L110 4',null,'#effeea9e',1.6);
    c.restore();
  }
  const l=1+turn*.44,r=1-turn*.44;
  const border='M0 -170 C'+(-90*l)+' -172 '+(-124*l)+' -107 '+(-107*l)+' -17 C'+(-105*l)+' 17 '+(-94*l)+' 52 '+(-82*l)+' 74 C'+(-67*l)+' 104 '+(-27*l)+' 142 0 143 C'+(27*r)+' 142 '+(66*r)+' 102 '+(82*r)+' 74 C'+(94*r)+' 52 '+(105*r)+' 17 '+(107*r)+' -17 C'+(124*r)+' -107 '+(90*r)+' -172 0 -170Z';
  c.save();c.clip(path(border,linear(-112*l,-32,112*r,5,'#6d8988','#b2c9bd','#eaf7e6','#c7dacc','#729392')));
  spot(0,-80,108,99,'#fafdeb',.79);
  spot(-12,-116,150,74,'#152c34',.72);
  spot(1,120,39,23,'#f3ffe9',.9);
  spot(4,105,32,7,'#4f6b65',.62);
  spot(19,136,61,18,'#4e7371',.55,-.26);
  for(const s of [-1,1]){
    c.save();c.scale(s*(1-s*turn*.44),1);
    spot(92,-29,23,95,'#304c51',.45);
    spot(60,27,48,22,'#f5ffec',.8,-.3);
    spot(74,56,22,45,'#4e706d',.33,.51);
    spot(41,68,37,21,'#8ca59e',.29);
    spot(48,3,53,23,'#314c52',.53,-.17);
    spot(45,14,43,12,'#6a817d',.55,-.11);
    spot(43,-11,46,25,'#334952',.88,-.34);
    spot(45,-29,45,13,'#f8ffea',.84,-.13);
    spot(18,3,13,34,'#2d5055',.68,.29);
    // Bleached eyebrows, a deep orbital fold and pupil-less porcelain eyes.
    path('M24 -27 Q54 -48 81 -33 Q59 -43 27 -24Z','#6d827d68');
    for(let j=0;j<38;j++){
      const u=rand();
      const x=24+51*u,y=-26-10*sin(u*2.7)+rand()*3;
      line(x,y,x+2+u*4,y-5+u*4,'#819a913e',.55);
    }
    path('M17 5 C30 -18 59 -17 80 -13 Q65 9 32 9Z','#263e40bd');
    const eye=path('M18 4 C29 -10 46 -14 75 -11 C63 4 53 9 32 8 Q24 8 18 4Z',
      linear(45,-12,46,10,'#546c74','#9db6bd','#b7ced2','#6a8788'));
    c.save();c.clip(eye);
    spot(53,-4,30,10,'#e8f5f3',.48,-.17);
    spot(38,-7,5,2,'#f5ffff',.76,-.17);
    spot(66,-8,8,6,'#162a33',.68);c.restore();
    path('M15 6 C34 -18 55 -8 88 -20 Q77 -11 68 -7 C65 -15 33 -7 15 6Z','#10222b');
    path('M18 5 C36 16 64 6 75 -9',null,'#456367',1.1);
    path('M22 8 C39 15 60 9 75 -6',null,'#efffed8c',.88);
    for(let j=0;j<19;j++){
      const u=j/19,x=27+45*u,y=9+3*u-15*u*u;
      line(x,y,x+u*3,y+rand()*4+1,'#283b3e9d',.4+rand()*.38);
    }
    for(let j=0;j<20;j++){
      const u=rand(),x=51+27*u,y=-11-3*u;
      line(x,y,x+3+5*u,y-2-4*u,'#1a2937aa',.65);
    }
    spot(10,35,9,32,'#557273',s===1?.6:.35,.16*s*turn);
    spot(12,54,9,7,'#fffeec',.55);
    spot(12,60,7,4,'#284344',.91,.1);
    spot(18,56,6,10,'#698580',.46);
    spot(6,76,5,13,'#f5fff0',.47,-.1);c.restore();
  }
  // Specular bridge and mobile tip offset by the scan angle.
  c.save();c.transform(1,0,turn*.245,1,0,0);
  spot(-1,24,9,48,'#f8fff2',.83);
  spot(1,62,21,6,'#314747',.52);
  spot(-2,52,13,13,'#e0efdc',1);
  spot(-3,49,5,4,'#ffffed',.89);
  spot(0,61,4,4,'#e8f4e3',.82);
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    path('M5 61Q10 57 16 59 Q13 56 8 58Z','#3e5953');
    c.restore();
  }
  c.restore();
  spot(0,75,6,11,'#405956',.4);
  path('M-32 91Q-23 89 -10 86 Q-6 85 0 88 Q6 85 11 86 Q23 89 32 91 C20 96 -20 96 -32 91Z',
       linear(0,86,0,95,'#899b90','#6b817e','#40555d'));
  path('M-31 91Q-18 99 -12 100 Q9 105 19 98L31 91 Q15 93 0 92 Q-14 93 -31 91Z',
       linear(0,92,0,103,'#67817c','#b3bcaa','#7f998f'));
  path('M-31 91Q-23 91 -10 92Q-5 91 0 93Q7 91 14 92L31 91',null,'#344644',1.05);
  spot(-6,96,11,2,'#fcffeb',.77);
  for(const [x,y] of [[8,-45],[-33,37],[16,75],[-1,45],[14,127],[-72,71]]){
    spot(x,y,1.65,1.6,'#193432',.96);
  }
  for(let i=0;i<590;i++){
    const a=rand()*tau,r=Math.sqrt(rand());
    rect(90*r*cos(a),50+74*r*sin(a),rand()*1.3+.28,rand()+.2,'rgba(27,45,44,'+(.05+.2*rand())+')');
  }
  c.restore();
  // Root-to-tip filaments. Hairline splits at the middle and crosses the lids.
  for(const s of [-1,1]){
    c.save();c.scale(s*(1-s*turn*.31),1);
    const darkHair=linear(0,-174,113,23,'#284356','#0a1626','#1c3444','#071425','#193346');
    path('M-4 -197 C96 -226 157 -105 133 -19 Q116 -68 106 -21 Q96 -79 69 -88 C41 -109 21 -128 3 -105 Q-8 -136 -4 -197Z',darkHair);
    const locks=[
      [[0,-192],[2,-140],[4,-92],[49,-37],18],
      [[4,-190],[37,-127],[17,-112],[80,-49],16],
      [[11,-186],[38,-106],[61,-102],[91,-35],16],
      [[10,-187],[77,-123],[85,-54],[102,13],17],
      [[11,-188],[116,-146],[121,-39],[100,93],15],
      [[16,-194],[143,-131],[123,9],[91,134],14],
      [[8,-197],[150,-162],[155,-10],[114,95],19],
      [[9,-198],[139,-177],[169,-58],[129,12],12]
    ];
    for(const [a,b,d,e,r] of locks){
      const ex=e[0]+7*turn*s,ey=e[1]+8*turn*s;
      const curve=(u)=>'M'+a.join(' ')+' C'+(b[0]+r*u)+' '+b[1]+' '+(d[0]+r*u)+' '+d[1]+' '+ex+' '+ey;
      path(curve(-.58)+' C'+(d[0]+r)+' '+d[1]+' '+(b[0]+r)+' '+b[1]+' '+a.join(' ')+'Z',darkHair);
      for(let j=0;j<43;j++){
        const u=rand()*2-.83;
        path(curve(u),null,j%5?'#0514275d':'#7193a55b',.3+rand()*.93);
      }
    }
    for(let i=0;i<110;i++){
      const u=rand();
      path('M'+(35*u-15)+' -194 Q'+(46+114*u)+' -220 '+(103+41*u)+' '+(-117+rand()*64),null,'#8eaebb34',.39+rand()*.48);
    }
    c.restore();
  }
  c.restore();
  // Soft silver-halide grain and a low-contrast halftone screen.
  const pic=c.getImageData(0,0,W,H),a=pic.data;
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const k=(j*W+i)*4,grain=(rand()+rand()-1)*20;
    const dot=((i+(j&2))%4===0&&j%2===0)?8:0;
    const f=(j%3===0?.922:1.018)*(1-.16*((i-480)/480)**2);
    for(let ch=0;ch<3;ch++)a[k+ch]=a[k+ch]*f+grain-dot;
  }
  c.putImageData(pic,0,0);
  rect(0,scan-41,W,42,linear(0,scan-41,0,scan,'#68fbe300','#78ffe328'));
  line(0,scan,W,scan,'#befff0cf',.9);
  const mono=(text,x,y,size=10,col=cyan)=>{
    c.fillStyle=col;c.font=size+'px "ANNLEE Signal","SFMono-Regular",monospace';c.fillText(text,x,y);
  };
  for(const s of [-1,1]){
    const x=480+s*278;
    for(let i=-21;i<=21;i++){
      const y=270+i*10;line(x,y,x+s*(i%5?4:12),y,'#b8e7df7c',.8);
    }
    for(const y of [43,497]){
      const sy=y>270?-1:1;
      line(x,y,x-27*s,y,cyan,1.3);line(x,y,x,y+16*sy,cyan,1.3);
    }
    for(const y of [cy,scan]){
      line(x-7,y,x+7,y,white,1.2);line(x,y-6,x,y+6,white,.9);
    }
  }
  const label=['FRONTAL','PROFILE L','PROFILE R','OCULAR'][v];
  rect(32,45,7,7,cyan);mono('K01   /   ANNLEE',50,53,13,white);
  mono('SUBJECT   0031',33,80,11);mono('FACIAL SCAN',33,98,11);
  mono('0'+(v+1),26,174,75,white);mono(label,34,196,12);
  mono('B  •  120.000',801,53,11);mono('00:00:'+['00','06','14','22'][v]+':00',801,74,13,white);
  mono('ANG. '+['+00.0','−28.4','+31.2','+03.1'][v],801,97,11);
  for(let i=0;i<47;i++){
    const x=801+2.5*i,h=4+rand()*8+28*Math.exp(-(((i-21-cut*3)/4)**2));
    line(x,239-h,x,239+h,cyan,1.2);
  }
  for(let i=0;i<12;i++){
    const x=807+10*i;
    for(let j=0;j<6;j++)rect(x,364+9*j,2,2,rand()<.35?white:'#76afa6');
  }
  mono('OPTICAL FIELD',801,439,11);mono('MEMORY     0'+cut,801,457,11);
  for(let x=33;x<157;x+=4)rect(x,439,rand()> .5?1:3,31,cyan);
  mono('A 02   0031  0'+v,33,493,11,white);mono('FRAME   0'+(v+1)+'/04',800,493,11,white);
  return cv;
}
