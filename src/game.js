'use strict';
const $=id=>document.getElementById(id), show=(id,ok)=>$(id).hidden=!ok, set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text},bind=(id,f)=>$(id).onclick=()=>{$(id).blur();f()};
const PI=Math.PI,cl=(v,l=0,h=1)=>Math.max(l,Math.min(h,v)),smo=t=>cl(t)**2*(3-2*cl(t)),mix=(a,b,k)=>a+(b-a)*k,lerp=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k)),rot=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const q=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]),cam=(eye,target,fov=46)=>({eye,target,fov}),v=(x,z)=>[x,0,z],pad=i=>String(i).padStart(2,'0');
const ink=[],canvas=$('scene'),photo=$('plate'),game=$('game');
let scan='';
const shots={desk:['翻看维护记录',v(-5.6,-3.22),[-5.54,.92,-4.24],cam([-5.3,1.72,-3.72],[-5.78,.90,-5])],
 monitor:['查看屏幕阵列',v(-2.5,-4.8),[-2.5,2.33,-5.9],cam([0,2.67,-3.78],[0,2.66,-6.37],44)],
 terminal:['操作主控台',v(0,-4.02),[0,1.04,-5.2],cam([.41,1.89,-4.67],[.29,1.02,-5.53])],
 door:['检查出口',v(6,-5.32),[6,1.54,-6.3],cam([5.28,1.44,-4.03],[6,1.39,-6.93],55)],
 chair:['检查输入椅',v(-3.5,0),[-4,1.11,0],cam([-3.61,1.35,1.36],[-4.96,.83,.02],43)]};
const bounds=[[-8.1,-6.4,-4.1,-4.1],[5.95,-1.63,8.32,2.35],[-8.2,2.5,-5.88,6.48],[-7.25,-1.22,-3.83,1.22],[-1.32,-6.5,1.32,-4.88],[2.22,-2.41,3.24,-1.39]];
const valid=p=>Math.abs(p[0])<8.38&&p[2]<6.3&&p[2]>-5.97&&!bounds.some(([a,b,c,d])=>p[0]>a-.22&&p[0]<c+.22&&p[2]>b-.22&&p[2]<d+.22);
const home=v(-5,0),booth=v(2.7,-1.9),A=v(-.680,0),B=v(.680,0),topView=cam([0,10.6,2.9],[0,.2,0],62);
const crew=Array.from({length:9},(_,i)=>{const k=(i%3-1)*1.05;return i<3?[v(-6.1+k,-5.87),PI]:i<6?[v(7.7,.35+k),PI/2]:[v(-7.62,4.5+k),-PI/2]});
const exitRow=files.formation.frames.at(-1);
const resting=Array.from({length:10},(_,i)=>v(exitRow[11+6*i],exitRow[12+6*i]));
const clearPath=point=>valid(point)&&(mode!=='exit'||resting.every(man=>q(point,man)>.53));
const marks=files.notes.map(([beat,key,tail])=>({beat,key,tail:tail||beat,t:beat*.5-.005,end:(tail||beat)*.5-.005,long:!!tail}));
const keys={ArrowLeft:'L',ArrowRight:'R',Space:'S'},labels={L:'←',R:'→',S:'SPACE'},audio=new Audio(files.wav);
audio.preload='auto';audio.volume=.77;
let mode='boot',elapsed=0,total=0,pause=false,muted=false,demo=false,loaded=false,render,broken=false,prev=performance.now(),p=home,yaw=-PI/2,heading=0,gait=0,spot='',page=0,pull=0,drag=null,orbit=null,from=home,source=null,view=null,held=new Set(),path=[],target='',near='',heldNote=null,feedback='',until=0,sec=0,count=0,flawless=0,hitStreak=0,gate=0;
// Bound MSAA storage and fragment cost even on Retina / 4K screens.
// Keep the original budget on memory-constrained devices.
function fit(){
 const w=Math.max(1,game.clientWidth),h=Math.max(1,game.clientHeight);
 const lean=(window.navigator?.deviceMemory??8)<=4;
 const r=Math.min(window.devicePixelRatio||1,lean?1.25:1.5,(lean?1440:1920)/w,(lean?900:1200)/h);
 const width=Math.ceil(w*r),height=Math.ceil(h*r);
 if(canvas.width!==width)canvas.width=width;
 if(canvas.height!==height)canvas.height=height;
}
window.addEventListener('resize',fit);fit();
function fall(){broken=true;show('fallback',true);show('plate',true);render=null}
canvas.addEventListener('webglcontextlost',fall);
let warmed=false;
function unlock(){
 warmed=true;
 for(const id of ['begin','rehearse','show','finale'])$(id).disabled=false;
 set('readyLabel',broken?'扫描档案 · 需启用 WebGL 2':'白色实验室　/　纯代码版');
}
async function load(){
 if(loaded)return;loaded=true;
 try{
   await document.fonts?.ready;
   const screen=proceduralMonitor();
   scan=screen.toDataURL();photo.src=scan;
   for(let i=1;i<=3;i++)ink.push(proceduralMonitor(i).toDataURL());
   render=await createLab(canvas,{screen,lab:proceduralLab(),annlee:proceduralAnnlee(),staff:proceduralStaff()});
   fit();
 // Allocate both render targets before releasing the controls or starting the song.
 paint(0);
 }catch(err){console.warn(err);fall()} finally{unlock()}
}
function setmode(next,startTime=0){
 const last=mode;
 if(last==='battle'){audio.pause();pause=false;show('rest',false);set('pause','暂停');set('resume','继续　P')}
 mode=next;elapsed=0;drag=orbit=null;path=[];target='';held.clear();source=view;from=p;
 show('menu',mode==='boot');show('hud',['seat','roam','exit'].includes(mode));show('intro',mode==='alert');show('rail',mode==='battle');show('end',mode==='fail');show('detail',mode==='detail');show('pause',mode==='battle');show('fallback',broken&&mode!=='boot');
 show('plate',!render||mode==='boot');show('nav',mode==='roam'||mode==='exit');show('pin',false);show('cue',false);$('flash').style.opacity=0;
 set('state',({boot:'K01',seat:'K01　/　苏醒',rise:'K01',roam:'K01　/　白色实验室',alert:'K01　/　警戒',battle:demo?'K01　/　放映':'K01　/　冷启动',exit:'K01　/　门锁解除',end:'K01　/　通过',fail:'K01　/　回收',detail:'K01　/　调查'})[next]);
 if(next==='boot'){photo.src=scan;p=home;view=null;heading=0;yaw=-PI/2;demo=false}
 else load();
 if(next==='seat'||next==='fail'){p=home;yaw=-PI/2;heading=0;spot='';demo=false}
 if(next==='roam'||next==='exit'){
  if(last!=='detail'){p=next==='exit'?A:v(-3.5,0);heading=0;spot='';yaw=-PI/2}
  $('nav').replaceChildren();
  for(const id of (next==='exit'?['door']:['desk','monitor','terminal','door','chair'])){
   const b=document.createElement('button');b.textContent=({chair:'输入椅',door:'出口',monitor:'屏幕阵列',terminal:'主控台',desk:'记录台'})[id]+' ↗';b.onclick=()=>{b.blur();navigate(id)};b.dataset.id=id;$('nav').append(b)
  }
 }
 if(next==='detail'){page=0;pull=0;objectUI()}
 if(next==='alert'){demo=false;set('intro','注意两侧。长按空格，每拍一击。')}
 if(next==='battle'){
  for(const n of marks){n.status='open';n.pressed=null;n.broke=null}
  count=flawless=hitStreak=until=sec=0;heldNote=null;feedback='';heading=0;p=A;
  audio.currentTime=startTime;
  if(demo&&startTime>0){sec=startTime;settle(sec);set('state','K01　/　大招试映')}
  playSong()
 }
 if(next==='fail'||next==='end'){
  set('tape',next==='fail'?'E':'M');$('again').classList.toggle('display',next==='end');
  set('folio',(demo?'AUTOPLAY':'K01')+'   /   '+pad(count)+' OF 13');
  set('result',next==='fail'?'重新接入':'门的另一边');
  set('line',next==='fail'?'又是这把椅子。完成 8 次判定，出口就会开启。':'过道里传来第二组脚步声。　K02  /  追缉');
  set('again',next==='fail'?'再次离椅　E':'返回主菜单')
 }
}
function playSong(){audio.play().catch(err=>{if(mode==='battle'&&!pause&&err.name!=='AbortError'){togglePause();set('resume','点击继续播放')}})}
function start(auto=false){demo=auto;setmode('battle')}
function togglePause(){
 if(mode!=='battle')return;
 pause=!pause;if(pause){audio.pause();held.clear();if(heldNote){const current=heldNote;heldNote=null;verdict(current,false,sec)}}else playSong();
 show('rest',pause);set('pause',pause?'继续':'暂停')
}
function objectUI(){
 const desk=spot==='desk',mon=spot==='monitor';
 show('card',desk);show('view',mon);show('plug',spot==='terminal');show('caption',['chair','door'].includes(spot));show('prev',mon);show('next',mon);show('turn',desk);set('turn',page?'空格　正面':'空格　翻面');
 if(desk){
  $('card').innerHTML=page?'<h3>INTERNAL　 /　31</h3><small>仅供值班人员阅读</small><p>若她询问上一次的事，<br>请告诉她，这是第一次。</p><div class="code"></div>':'<h3>ANNLEE　 /　0031</h3><img alt="识别照"><small>维护记录　 /　K01</small><p>对象　ANNLEE<br>回收　30 次<br>状态　等待输入</p><div class="code" style="margin-left:44%"></div>';
  if(!page)$('card').querySelector('img').src=scan
 }
 if(mon){$('record').src=ink[page];set('timecode','0'+(page+1)+' / 03　'+['左转','低头','眼部扫描'][page])}
 if(spot==='chair'||spot==='door')set('caption',spot==='chair'?'扶手上有三十道浅痕。':'门锁仍连接着屏幕墙下的主控台。')
}
function turn(n=1){page=spot==='desk'?1-page:(page+n+3)%3;objectUI()}
function interact(){
 if(mode==='seat'||mode==='fail'){if(mode==='fail')setmode('seat');setmode('rise')}
 else if(mode==='detail')setmode('roam');
 else if(mode==='roam'&&spot)setmode('detail');
 else if(mode==='exit'&&spot==='door')setmode('end')
}
function navigate(id){
 target=id;heading=0;
 // Dijkstra with clearance around equipment. Every waypoint stays on the lab floor.
 const nodes=[p,shots[id][1]];
 for(const [a,b,c,d] of bounds)for(const x of [a-.27,c+.27])for(const z of [b-.27,d+.27])if(valid(v(x,z)))nodes.push(v(x,z));
 if(mode==='exit')for(const man of resting)for(let j=0;j<8;j++){
  const node=v(man[0]+.64*Math.cos(j*PI/4),man[2]+.64*Math.sin(j*PI/4));
  if(clearPath(node))nodes.push(node)
 }
 const ds=nodes.map(()=>Infinity),back=[],todo=new Set(nodes.keys());ds[0]=0;
 while(todo.size){
  const i=[...todo].sort((a,b)=>ds[a]-ds[b])[0];todo.delete(i);if(i===1||!Number.isFinite(ds[i]))break;
  for(const j of todo){
   const dist=q(nodes[i],nodes[j]);if(ds[i]+dist>=ds[j])continue;
   let ok=true;for(let s=0;s<dist;s+=.06)if(!clearPath(lerp(nodes[i],nodes[j],s/dist))){ok=false;break}
   if(ok){ds[j]=ds[i]+dist;back[j]=i}
  }
 }
 path=[];if(!Number.isFinite(ds[1])){target='';return}
 for(let i=1;i>0;i=back[i])path.unshift(nodes[i])
}
function walk(dt){
 const h=heading,dx=Number(held.has('KeyD'))-Number(held.has('KeyA')),dz=Number(held.has('KeyS'))-Number(held.has('KeyW')),l=Math.hypot(dx,dz);
 let old=p;
 if(l){
  demo=false;path=[];target='';
  const x0=(dx*Math.cos(h)+dz*Math.sin(h))/l,z0=(-dx*Math.sin(h)+dz*Math.cos(h))/l;
  for(const pp of [v(x0,0),v(0,z0)]){const n=p.map((a,i)=>a+pp[i]*dt*2.85);if(clearPath(n))p=n}
 }else if(path.length){
  const gap=q(p,path[0]);p=lerp(p,path[0],cl(dt*3.35/Math.max(.001,gap)));
  if(gap<.04)path.shift()
 }
 const dist=q(old,p);
 if(dist>.0001){gait=(gait+dist/1.21)%1;yaw=rot(yaw,Math.atan2(old[0]-p[0],old[2]-p[2]),1-Math.exp(-15*dt))}
 spot=Object.keys(shots).filter(k=>(mode!=='exit'||k==='door')&&q(p,shots[k][2])<({chair:1.5,door:1.88,desk:1.79,monitor:1.96,terminal:1.97})[k]).sort((a,b)=>q(p,shots[a][2])-q(p,shots[b][2]))[0]||'';
 if(!path.length&&target&&spot===target){target='';yaw=Math.atan2(p[0]-shots[spot][2][0],p[2]-shots[spot][2][2])}
 return dist>.0001
}
function feedbackNow(msg,t){feedback=msg;until=t+.55}
function verdict(n,ok,t){
 n.status=ok?'ok':'miss';if(!ok){n.broke=t;hitStreak=0;feedbackNow(n.long&&n.pressed!==null?'提前松开':'错过',t);return}
 count++;hitStreak++;const perfect=Math.abs(n.pressed-n.t)<=.080;
 if(perfect)flawless++;
 feedbackNow(n.long?(n.tail-n.beat+1)+' 连击':(perfect?'PERFECT':'GOOD')+'　× '+hitStreak,t)
}
function press(code,t){
 if(heldNote||mode!=='battle'||pause)return;
 const n=marks.find(n=>n.status==='open'&&Math.abs(n.t-t)<=.220001);
 if(!n){feedbackNow('等下一拍',t);return}
 if(n.key!==code){feedbackNow('按键不符',t);return}
 n.pressed=t;if(n.long){n.status='held';heldNote=n;feedbackNow('按住空格，每拍一击',t)}else verdict(n,true,t)
}
function release(t){
 const n=heldNote;if(!n)return;
 if(t<n.end-.120001){heldNote=null;verdict(n,false,t)}
}
function settle(t){
 for(const n of marks){
  if(n.status==='open'&&demo&&t>=n.t)press(n.key,n.t);
  if(n.status==='open'&&t>n.t+.220001)verdict(n,false,n.t+.22);
  if(n.status==='held'&&t>=n.end){heldNote=null;verdict(n,true,n.end)}
 }
}
const tickNodes=[];
for(let i=0;i<64;i++){
 const n=marks.find(a=>a.beat===i);
 const tag=document.createElement(n?'b':'i');
 if(n){if(n.key!=='S')tag.className='dir';tag.textContent=n.long?'HOLD × '+(n.tail-n.beat):labels[n.key];if(n.long){tag.className='long';tag.style.width=(n.tail-n.beat)*15+'%'}}
 $('ticks').append(tag);tickNodes.push([i,n,tag])
}
const stamps=[...document.querySelectorAll('[data-k]')],beatLeds=[...document.querySelectorAll('[data-pulse]')];
function battleUI(t,pos){
 const b=(t+.005)*2, n=heldNote||marks.find(n=>n.status==='open');
 set('transport','120 BPM　/　00:'+pad(Math.floor(t)));
 for(const el of beatLeds)el.classList.toggle('hot',Number(el.dataset.pulse)===Math.floor(b)%4);
 set('mission',count>=8?'门锁解除':'还需 '+(8-count)+' 次');
 $('rail').style.setProperty('--kick',String(1-smo((b%1)/.42)));
 if($('score').dataset.value!==String(count)){
  $('score').dataset.value=String(count);$('score').innerHTML='<b>'+pad(count)+'</b>　/　13';
 }
 for(const [i,n,tag] of tickNodes){
  const left=20+(i-b)*15;
  tag.hidden=left< -66||left>113;if(!tag.hidden){tag.style.left=left+'%';if(n)tag.classList.toggle('ok',n.status==='ok')}
 }
 set('verdict',t<until?feedback:t<1.55?(demo?'自动放映　·　按节拍键接手':'圆环合拢时按键'):!n?(count>=8?'门锁解除':'回收程序启动'):'');
 show('sig',!!n&&n.t-t<1.82);
 if(n){
  const q0=render?render.project([pos[0],1.28,pos[2]]):[.42,.49],sig=$('sig');
  // Stay on the outside shoulder, using a vertical arc when the actors cross.
  const side=cl((q0[0]-.45)/.1),margin=canvas.width < canvas.height ? .226 : .119;
  const x=cl(q0[0]+(2*smo(side)-1)*margin,.135,.865);
  const y=cl(q0[1]-.025-.18*Math.sin(side*PI),.23,.63);
  sig.style.left=(x*100)+'%';sig.style.top=(100*y)+'%';sig.classList.toggle('now',Math.abs(t-n.t)<.22||!!heldNote);sig.classList.toggle('holding',!!heldNote);
  sig.style.setProperty('--ring',1+.80*cl((n.t-t)/1.85));
  sig.style.setProperty('--progress',(heldNote?cl((t-n.t)/(n.end-n.t))*100:0)+'%');
  $('glyph').classList.toggle('dir',n.key!=='S');set('glyph',labels[n.key]);
  const span=n.tail-n.beat;
  // The downbeat and tail both land a strike. Only the tail scores the note.
  const hits=cl(1+Math.floor(b-n.beat+1e-8),0,span);
  const chain=hits?'连击 '+hits+'/'+(span+1):'按住空格';
  set('task',n.long?(heldNote?chain:'长按 '+span+' 拍'):n.key==='L'?'左闪':n.key==='R'?'右闪':'格挡')
 }
 stamps.forEach(btn=>btn.classList.toggle('on',held.has(btn.dataset.k)||!!heldNote&&btn.dataset.k==='S'))
}
const actor=(pos,yaw,clip,time,kind='staff')=>({pos,yaw,clip,time:cl(time),kind});
// The shot codes are still used by the storyboard fallback. In 3D, a single
// camera rides a monotone cubic path, sampled from audio time, through them all.
// Beat, yaw on the line of action, radius, height, FOV, focus height, lead.
const railKeys=[
 [0,0,2.9,10.6,62,0.2,0],
 [2,-0.39,5.7,6.72,53,0.59,0.25],
 [4.1,-0.31,4.65,3.35,44,0.93,0.45],
 [6.25,0.26,4.25,3.02,43,0.96,0.47],
 [8.25,0.81,5.12,5.52,43,0.86,0.37],
 [10.6,1.77,5.06,4.86,44,0.81,0.39],
 [12.9,2.31,4.02,3.73,41,0.99,0.42],
 [15.6,3.7,4.71,4.17,43,0.83,0.44],
 [18.7,4.15,5.21,4.43,45,0.75,0.38],
 [22.1,3.56,4.54,3.74,42,0.86,0.33],
 [24.55,2.82,4.29,3.39,41,0.96,0.41],
 [26.3,2.24,5.06,4.96,41,0.85,0.45],
 [28.1,1.33,4.66,4.39,42,0.83,0.41],
 [30.5,0.33,4.04,4.14,42,0.93,0.42],
 [32.6,-0.27,4.32,3.48,42,0.86,0.35],
 [34.6,-0.46,5.36,4.92,43,0.84,0.37],
 [38.3,-1.28,4.73,4.12,42,0.84,0.46],
 [40.8,-2.4,4.22,3.76,43,0.89,0.44],
 [43.45,-3.39,4.87,4.57,43,0.98,0.47],
 [45.85,-4.67,4.21,3.65,41,0.91,0.41],
 [48,-5.76,4.32,3.96,42,0.87,0.36],
 [49.75,-5.81,4.55,3.98,44,0.8,0.34],
 [52.2,-6.52,4.26,3.48,42,0.86,0.41],
 [56,-7.17,4.9,4.23,44,0.84,0.34],
 [58.1,-7.04,4.42,5.76,52,0.71,0.12],
 [61,-6.39,3.78,8.55,61,0.44,0.0],
 [64,-6.2832,2.9,10.6,62,0.2,0]
];
function railTangent(i,j){
 if(!i||i===railKeys.length-1)return 0;
 const a=railKeys[i-1],b=railKeys[i],c=railKeys[i+1];
 const l=(b[j]-a[j])/(b[0]-a[0]),r=(c[j]-b[j])/(c[0]-b[0]);
 return l*r<=0?0:2*l*r/(l+r)
}
const slopes=railKeys.map((key,i)=>key.map((_,j)=>railTangent(i,j)));
function trackLens(b,angle,sec,x,zz,light){
 if(b<=.01||b>=64)return topView;
 let i=0;while(i+2<railKeys.length&&railKeys[i+1][0]<b)i++;
 const a=railKeys[i],z=railKeys[i+1],duration=z[0]-a[0],t=cl((b-a[0])/duration),ease=smo(t);
 const curve=j=>mix(a[j],z[j],ease)+t*(1-t)*duration*((1-t)*slopes[i][j]-t*slopes[i+1][j]);
 const superMove=marks.find(m=>m.beat===44).status==='ok'&&b>=48;
 // Rise as the lens crosses the line so neither actor is hidden. Continue
 // around the far side, returning to the same changeover pose and heading.
 const arc=superMove?smo((b-48)/3.82):0;
 const unwind=superMove?smo((b-55.4)/8.6):0;
 let punch=0,retreat=0;
 for(const note of marks){
  if(note.t>sec)break;
  if(sec-note.end>.94)continue;
  if(note.status==='miss'){
   const u=sec-(note.broke??note.t+.22);
   retreat+=smo(u/.27)*(1-smo((u-.27)/.41));
  }else if(note.status!=='open'){
   const u=sec-Math.max(note.t,note.pressed??note.t);
   punch+=.089*smo(u/.106)*(1-smo((u-.106)/.25));
   if(note.long&&note.status==='ok'){
    const tail=sec-note.end;punch+=.146*smo(tail/.145)*(1-smo((tail-.145)/.36));
   }
  }
 }
 const climb=Math.sin(PI*arc),az=curve(1)-2.72*(arc-unwind);
 const r=curve(2)-punch+.22*retreat-.30*climb-.065*light;
 const y=curve(3)+1.47*climb+.34*retreat;
 const follow=smo(b/2)*(1-smo((b-59)/5));
 const tx=x*follow+curve(6)*Math.cos(angle),tz=zz*follow-curve(6)*Math.sin(angle);
 return cam([tx+Math.sin(az)*r,y,tz+Math.cos(az)*r],[tx,curve(5)+.10*punch,tz],curve(4))
}
// Shared 24 Hz blocking, interpolated at display rate. Only locomotion is
// precomputed. Contact, recoil, misses, keys and lens follow the live score.
const formation=files.formation;
const lanes=formation.contacts.map(([beat,id,head])=>({beat,id,n:marks.find(m=>m.beat===head)}));
function layout(b){
 const {frames,zero,res}=formation,t=cl((b+zero)*res,0,frames.length-1);
 const i=Math.min(Math.floor(t),frames.length-2);
 return lerp(frames[i],frames[i+1],t-i)
}
const gather=(item,clip,time,weight)=>Object.assign(item,{mixClip:clip,mixTime:cl(time),mixWeight:cl(weight)});
const dropAt=n=>n.status==='miss'?Math.max(n.t,n.broke??n.t+.22):Infinity;
function company(row,b){
 const staff=[];
 for(let i=0;i<10;i++){
  const j=11+i*6,[x,z,yaw,gait,travel,feint]=row.slice(j,j+6);
  let p=v(x,z),base=actor(p,yaw,'strike',.075+.052*Math.cos(i*1.72+b*PI));
  const lead=lanes.find(k=>k.id===i&&b-k.beat>=-.94&&b-k.beat<=1.32);
  const stamp=i%3*.1+i*.021;
  const fade=lanes.find(k=>k.id===i&&b-k.beat>=.94&&b-k.beat<1.68);
  if(fade)base.time*=smo((b-fade.beat-1.32)/.36);
  const idlePhase=base.time;
  if(b<0&&i){
   const u=cl((b+3.79-stamp)/1.47);
   base=actor(p,yaw,'stand',u);
   gather(base,'walk',gait%1,smo((u-.7)/.3))
  }else if(lead){
   const {beat,n}=lead,d=b-beat,tail=n.tail===beat;
   const valid=n.pressed!=null&&dropAt(n)>beat*.5-.005;
   const since=d-2*Math.max(0,(n.pressed??n.t)-(beat*.5-.005));
   const span=tail&&n.beat===44?1.3:tail?1.02:.86;
   if(n.long){
    // Intercept the next opponent on every beat. Already landed blows survive
    // a broken hold. Cancel future hits immediately, with no teleported poses.
    const miss=b-(dropAt(n)+.005)*2;
    if(valid&&since>=0){
     const u=cl(since/span),phase=u<.34?.5*u/.34:.5+.5*(u-.34)/.66;
     const knock=(tail?(beat===48?.65:.44):.28)*smo(u/.56)*(1-smo((u-.56)/.44));
     p=v(x+Math.sin(yaw)*knock,z+Math.cos(yaw)*knock);
     base=actor(p,yaw,'hit',phase)
    }else{
     const guard=1-smo((d+.83)/.72);
     const counter=n.status==='miss'&&!valid?smo(miss/.34):0;
     base=actor(p,yaw,'strike',mix(.159*guard,cl(.5+d*.74),counter))
    }
   }else{
    base=actor(p,yaw,'strike',d<0?.5*cl(1+d/.68)**1.38:.5+.5*cl(d/.91));
    if(n.key==='S'&&valid&&since>=0){
     const u=cl(since/1.02);
     gather(base,'hit',u,.66*smo(u/.27)*(1-smo((d-.62)/.32)))
    }
   }
   const blendIn=1-smo((d+.94)/.26),blendOut=smo((d-.96)/.36);
   // Fold the resting guard back into the interception without resetting elbows.
   if(base.clip==='strike'){
    base.time=mix(base.time,idlePhase,blendIn);
    if(d>.96)base.time=mix(base.time,1-idlePhase,blendOut)
   }else if(d>.96){
    base.time=mix(base.time,1,blendOut)
   }
   const gaitMix=travel*(blendIn+blendOut);
   if(gaitMix>0)gather(base,'walk',(gait%1+1)%1,gaitMix)
  }else if(feint>0){
   base.time=mix(idlePhase,.43,smo(feint));
   gather(base,'walk',(gait%1+1)%1,travel*(1-.33*feint))
  }else{
   gather(base,'walk',(gait%1+1)%1,travel)
  }
  const ending=b-59.6-(i%5)*.13;
  if(ending<0&&base.mixWeight>0)base.mixWeight*=smo(-ending/.46);
  if(b>59.6){
   const u=smo(ending/1.18);
   const passed=count>=8;
   const move=passed?'hit':'strike',take=passed?.44+.016*(i%6)+.42*smo((ending-1.12)/2):.26;
   if(u===1)base=actor(p,yaw,move,take);
   else if(u>0)gather(base,move,take,u)
  }
  staff.push(base)
 }
 return staff
}
function combat(t){
 const b=cl((t+.005)*2,0,64),row=layout(b);
 let [x,z,angle]=row,light=0,power=0,dodge=0,shift=0;
 const e=lanes.reduce((a,k)=>Math.abs(b-k.beat)<Math.abs(b-a.beat)?k:a);
 const {beat,n,id}=e,d=b-beat,last=beat===n.tail,first=beat===n.beat;
 const final=last&&n.long&&n.beat===44;
 const broken=dropAt(n),miss=(t-broken)*2,drain=smo(miss/.36);
 const heldBefore=n.pressed!=null&&broken>beat*.5-.005;
 const since=d-2*Math.max(0,(n.pressed??n.t)-(beat*.5-.005));
 const slip=n.key!=='S';
 const index=lanes.indexOf(e);
 const limit=((lanes[index+1]?.beat??72)-beat)*.5;
 const fall=n.long?(last?(final?1.55:1.05):.5):Math.min(1.06,limit);
 const rise=n.long?(first?.72:.5):.68;
 // Every neighbouring stroke shares the same neutral phase at its handoff.
 const margin=Math.min(limit-d,d+(beat-(lanes[index-1]?.beat??-2))*.5);
 const free=(smo((d-fall)/.35)+smo((-rise-d)/.35))*smo(margin/.24);
 let phase=d<0?.5*cl(1+d/rise):.5+.5*cl(d/fall);
 const body=actor(v(x,z),angle-PI/2,'guard',0,'annlee');
 if(n.long){
  const lead=(beat-n.beat)%2===0;
  body.clip=lead?'jab':'cross';
  body.time=phase;
  if(drain>0&&!heldBefore)gather(body,'guard',.5*(1-Math.abs(2*phase-1)),drain);
  if(heldBefore&&since>=0){
   light=(last?1:.80)*(1-smo(since/(final?.64:.37)));
   power=1-smo(since/(final?.77:.50))
  }
 }else{
  body.clip=slip?'dodge':'guard';
  body.time=phase;
  if(slip){
   dodge=(n.key==='L'?1:-1)*.174*(d<0?smo(1+d/rise):1-smo(d/fall));
   shift=-.073*Math.sin(2*PI*phase)**2;
  }
  if(heldBefore&&since>=0)light=(slip?.38:.78)*(1-smo(since/.41))
 }
 if(free>0){
  const w=.31+.13*Math.cos(b*PI*2+.66)+.11*Math.sin(b*PI-.56);
  body.clip='guard';body.time=.13*free*(.54+.46*Math.cos(b*2*PI-.51));
  gather(body,'dodge',.382,w*free*(1-smo((b-60)/4))*(miss>=0?smo((miss-1.06)/.22):1))
 }
 if(miss>=0&&miss<1.06){
  const recoil=smo(miss/.48)*(1-smo((miss-.48)/.58))*(n.long?1:smo((limit-d)/.47));
  if(recoil>0){
   if(!heldBefore&&n.long&&miss>=.48){
    body.clip='guard';body.time=.5*(1-Math.abs(2*phase-1))
   }
   gather(body,'hit',.5,recoil);shift-=.148*recoil;dodge*=1-recoil
  }
 }
 if(b>57.2&&count>=8){
  const out=b-57.2;light=Math.max(light,.79*smo(out/.48)*(1-smo((out-.48)/.8)))
 }
 body.pos=v(x+shift*Math.cos(angle)+dodge*Math.sin(angle),z-shift*Math.sin(angle)+dodge*Math.cos(angle));
 body.yaw+=dodge*1.37;
 body.feetIK=[row.slice(3,7),row.slice(7,11)];
 for(let i=0;i<2;i++){
  const stepping=(i?1:-1)*dodge>0;
  body.feetIK[i][0]-=(stepping?.12:.63)*dodge;
  if(stepping)body.feetIK[i][1]+=.04*Math.sin(PI*cl(Math.abs(dodge)/.174))**2
 }
 const staff=company(row,b),lens=trackLens(b,angle,t,x,z,light);
 const cut=b>=60||n.status==='miss'?'A':slip?'C':'B';
 return {hero:body,foe:staff[id],staff,lens,cut,light,power}
}
function paint(dt){
 if(pause||mode==='boot'&&!render)return;
 const idle=(total*.54)%1;
 let staff=null;
 let lens=topView,hero=actor(p,yaw,'sit',idle,'annlee'),foe=actor(booth,.7,'idle',idle),power=0,alert=0,flash=0,open=0,cut='A';
 if(mode==='boot'){
  // The title and the first playable shot share the real rig, lens and room.
  const angle=.075*Math.sin(total*.28);
  lens=cam([-1.52+angle,1.62,1.37-angle],[-4.8,1.00,1.01],36);
 }else if(['seat','rise','fail'].includes(mode)){
  const k=mode==='rise'?smo((elapsed-.80)/.70):0;
  p=mode==='rise'?v(-5+.385*smo((elapsed-.20)/.60)+1.115*k,0):home;
  if(mode==='rise')hero=actor(p,-PI/2,elapsed<.8?'stand':'walk',elapsed<.8?elapsed/.8:k,'annlee');
  lens=cam(lerp([-1.7,1.8,3.4],[-2.95,2.10,3.44],k),[p[0]+.56*(1-k),1,0],42+k*11);
  if(mode==='seat'&&source&&elapsed<1.28){const a=smo(elapsed/1.28);lens=cam(lerp(source.eye,lens.eye,a),lerp(source.target,lens.target,a),mix(source.fov,lens.fov,a))}
  if(mode==='rise'&&elapsed>=1.5){setmode('roam');return}
 }else if(mode==='roam'||mode==='exit'){
  const moving=walk(dt),win=mode==='exit';
  hero=actor(p,yaw,moving?'walk':'idle',moving?gait:idle,'annlee');
  const x=3.44*Math.sin(heading)+.55*Math.cos(heading),z=3.44*Math.cos(heading)-.55*Math.sin(heading);
  const ratio=Math.min(1,x>0?(8.7-p[0])/x:x<0?(-8.7-p[0])/x:1,z<0?(-6.24-p[2])/z:1);
  const lift=1-ratio;
  lens=cam([p[0]+x*ratio,2.15+lift*2.4,p[2]+z*ratio],[p[0]+.3*Math.cos(heading)-(.65+lift*.6)*Math.sin(heading),1.07,p[2]-.3*Math.sin(heading)-(.65+lift*.6)*Math.cos(heading)],53+10*lift);
  if(win){alert=1;open=smo(elapsed/1.2);foe=actor(B,PI/2,'hit',.52);
   if(demo&&elapsed>.95&&!target&&!path.length){if(spot==='door'&&q(p,shots.door[1])<.10){setmode('end');return}else navigate('door')}
  }
 }else if(mode==='detail'){
  hero=foe=null;lens=shots[spot][3];
  if(spot==='terminal'){
   if(held.has('Space'))pull=cl(pull+dt/.85);else if(!drag)pull=cl(pull-dt*1.9);
   $('handle').style.left=(1.4+71.2*pull)+'%';set('signal',pull>.03?'断开　'+Math.round(pull*100)+'%':'连接中');power=pull;
   if(pull>=.998){setmode('alert');return}
  }
 }else if(mode==='alert'){
  const k=smo((elapsed-.03)/1.65),u=smo((elapsed-.45)/1.45);
  alert=smo(elapsed/.94);p=lerp(from,A,k);
  hero=actor(p,rot(Math.atan2(from[0]-A[0],from[2]),-PI/2,smo((elapsed-1.2)/.53)),k<1?'walk':'ready',k*4%1,'annlee');
  foe=actor(lerp(booth,B,k),rot(2.31,PI/2,smo((elapsed-1.08)/.5)),k<1?'walk':'ready',k*2%1);
  lens=cam(lerp([-2.1,2.78,-2.6],topView.eye,u),lerp([p[0],1,p[2]],topView.target,u),53+9*u);
  flash=cl(1-elapsed*2);power=1-u;
  if(elapsed>=1.9){start(false);return}
 }else if(mode==='battle'){
  sec=audio.currentTime;settle(sec);alert=1;
  ({lens,hero,foe,staff,power,light:flash,cut}=combat(sec));
 }else if(mode==='end'){
  const k=smo(elapsed/1.28);
  p=lerp(from,v(6,-6.78),k);
  lens=cam([5.42+.58*k,1.5,-2.85-k],[6,1.06,-7],43);
  hero=k<.998?actor(p,rot(Math.atan2(from[0]-6,from[2]+6.78),0,k),'walk',k*q(from,v(6,-6.78))/1.21%1,'annlee'):null;
  alert=1;open=1;foe=actor(B,PI/2,'hit',.52);flash=smo((k-.68)/.32);
  show('end',elapsed>=1.28);
  if(demo&&elapsed>=1.28)demo=false;
 }
 const transit=mode==='exit'?1.2:.5;
 if(source&&['roam','detail','alert','exit','end'].includes(mode)&&elapsed<transit){
  const k=smo(elapsed/transit);lens=cam(lerp(source.eye,lens.eye,k),lerp(source.target,lens.target,k),mix(source.fov,lens.fov,k))
 }
 view=lens;
 if(render){
  if(mode==='alert'){
   const b=cl(elapsed/1.9)*4-4;
   staff=company(layout(b),b);
   staff[0]=actor(lerp(booth,staff[0].pos,smo((elapsed-.16)/1.65)),rot(2.31,staff[0].yaw,smo(elapsed/1.9)),"walk",smo((elapsed-.03)/1.65)*.86)
  }
  if(mode==='exit'||mode==='end')staff=company(layout(64),64);
  const actors=staff||crew.map(([pos,a],i)=>actor(pos,rot(a,Math.atan2(pos[0],pos[2]),alert),'sit',(total*.56+.112*i)%1));
  if(hero)actors.push(hero);if(!staff&&foe)actors.push(foe);
  const aspect=canvas.width/canvas.height;
  const fov=aspect<1.2?Math.min(99,lens.fov*(1.15+.3/aspect)):lens.fov;
  try{render({...lens,fov,actors,open,flash,pullKey:mode==='detail'&&spot==='terminal'?pull:['alert','battle','exit','end'].includes(mode)?1:0,heroLight:power,monitor:.48+.15*Math.sin(total*2)+.29*power,ceiling:lens.eye[1]<5.68});show('plate',false)}catch(e){console.error(e);fall()}
 }
 if(!render&&mode!=='boot'){
  const art=mode==='battle'?ink['ABC'.indexOf(cut)]||scan:scan;
  if(art&&photo.src!==art)photo.src=art;
  show('plate',true)
 }
 $('flash').style.opacity=.115*flash;
 if(mode==='battle')battleUI(sec,hero.pos);
 if(['roam','exit','seat'].includes(mode)){
  const sitting=mode==='seat',success=mode==='exit',at=sitting?'chair':spot;
  show('cue',!!at&&!path.length);
  if(at){const name=sitting?'按下扶手释放扣':success?'离开实验室':shots[at][0];if(near!==name){near=name;$('hint').innerHTML='<kbd>E</kbd>'+name}}
  const goal=target||(success?'door':'terminal');
  for(const b of $('nav').children)b.classList.toggle('active',b.dataset.id===goal);
  const [x,y]=render?render.project(shots[goal][2]):[.52,.37];
  show('pin',!sitting&&spot!==goal&&x>.085&&x<.915&&y>.15&&y<.8);
  if(!sitting){$('pin').style.left=x*100+'%';$('pin').style.top=y*100+'%';set('pin',({door:'出口',terminal:'主控台',chair:'输入椅',desk:'记录台',monitor:'屏幕阵列'})[goal]+'　'+q(p,shots[goal][2]).toFixed(1)+' m')}
  set('note',success&&demo?'正在前往出口　·　WASD 接手':sitting?'墙上的每一块屏幕，都是我。':success?'门开了。前往出口，再按 E 离开。':target?'正在靠近　·　WASD 可随时接管':broken?'选择左侧地点靠近，按 E 调查':'WASD 移动　·　拖动观察　·　靠近后按 E 调查')
 }
}
function tick(now){const dt=Math.min(.08,(now-prev)*.001);prev=now;if(!pause&&!document.hidden){elapsed+=dt;total+=dt;paint(dt)}requestAnimationFrame(tick)}
audio.onended=()=>{if(mode==='battle'){settle(32);setmode(count>=8?'exit':'fail')}};
function down(k){
 if(!warmed&&mode==='boot')return;
 if(k==='Escape'){setmode(mode==='detail'?'roam':'boot');return}
 if(k==='KeyP'&&mode==='battle'){togglePause();return}
 if(pause)return;
 if(k==='KeyR'&&['boot','battle','fail','end'].includes(mode)){start();return}
 if(k==='Enter'&&mode==='boot'){setmode('seat');return}
 if(k==='Enter'&&mode==='end'){setmode('boot');return}
 if(k==='KeyE'){interact();return}
 if(mode==='battle'&&keys[k]){
  if(held.has(keys[k]))return;
  if(demo){demo=false;set('state','K01　/　冷启动')}
  held.add(keys[k]);press(keys[k],audio.currentTime);return
 }
 held.add(k);
 if(mode==='detail'){
  if(spot==='desk'&&k==='Space')turn();
  if(spot==='monitor'&&keys[k]&&k!=='Space')turn(k==='ArrowLeft'?-1:1)
 }
}
function up(k){held.delete(k);if(keys[k])held.delete(keys[k]);if(!pause&&mode==='battle'&&k==='Space')release(audio.currentTime)}
window.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey)return;
 if(keys[e.code]||e.code==='Enter')e.preventDefault();
 if(!e.repeat)down(e.code)
});
window.addEventListener('keyup',e=>up(e.code));
window.addEventListener('blur',()=>{held.clear();drag=orbit=null;if(mode==='battle'&&!pause)togglePause()});
for(const btn of stamps){
 const key=Object.keys(keys).find(k=>keys[k]===btn.dataset.k);
 btn.onpointerdown=e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);down(key)};
 btn.onpointerup=btn.onpointercancel=()=>up(key)
}
$('handle').onpointerdown=e=>{drag={x:e.clientX,pull};$('handle').setPointerCapture(e.pointerId)};
$('handle').onpointermove=e=>{if(!drag)return;pull=cl(drag.pull+(e.clientX-drag.x)/($('socket').clientWidth*.712));if(pull>=.998)setmode('alert')};
$('handle').onpointerup=$('handle').onpointercancel=()=>{drag=null};
game.addEventListener('pointerdown',e=>{if(!e.target.closest('button')&&['roam','exit'].includes(mode)){orbit={x:e.clientX,h:heading};game.setPointerCapture(e.pointerId)}});
game.addEventListener('pointermove',e=>{if(orbit)heading=orbit.h-(e.clientX-orbit.x)*.005});
game.addEventListener('pointerup',()=>orbit=null);game.addEventListener('pointercancel',()=>orbit=null);
bind('home',()=>setmode('boot'));bind('begin',()=>setmode('seat'));bind('rehearse',()=>start());bind('show',()=>start(true));bind('finale',()=>{demo=true;setmode('battle',20)});
bind('card',()=>turn());bind('turn',()=>turn());bind('prev',()=>turn(-1));bind('next',()=>turn(1));
bind('close',interact);bind('hint',interact);bind('pin',()=>navigate(target||(mode==='exit'?'door':'terminal')));
bind('pause',togglePause);bind('resume',togglePause);bind('back',()=>setmode('boot'));
bind('again',()=>mode==='fail'?interact():setmode('boot'));bind('retry',()=>start());
bind('sound',()=>{muted=!muted;audio.muted=muted;set('sound',muted?'声音 关':'声音 开')});
bind('fs',async()=>{try{document.fullscreenElement?await document.exitFullscreen():await game.requestFullscreen()}catch{set('fs','窗口模式')}});
setmode('boot');requestAnimationFrame(tick);
load();
