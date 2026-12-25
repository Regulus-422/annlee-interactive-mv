// Smooth lofts, swept tubes and joint-weighted patches in bind space.
function bodySurfaces(geo,S=1){
  const {cos,sin,hypot,abs,min,max}=Math,pi=Math.PI,tau=pi*2;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(v,f)=>v.map(q=>q*f), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
  const unit=v=>mul(v,1/(hypot(...v)||1));
  const wt=b=>typeof b==='string'?{[b]:1}:b;
  const blend=(a,b,t)=>t<=0?wt(a):t>=1?wt(b):{[a]:1-t,[b]:t};
  function patch(rows,m,b,closed=true,caps=true){
    const last=rows.length-1,n=rows[0].length;
    const grid=rows.map((row,j)=>row.map((v,i)=>{
      const ringT=sub(row[closed?(i+1)%n:min(i+1,n-1)],row[closed?(i+n-1)%n:max(i-1,0)]);
      const along=sub(rows[min(last,j+1)][i],rows[max(0,j-1)][i]);
      return {p:mul(v,S),n:unit(cross(ringT,along)),w:typeof b==='function'?b(v,i,j):wt(b)};
    }));
    const emit=(vs,cap=false)=>geo.face(vs.map(v=>v.p),m,null,cap?null:vs.map(v=>v.n),vs.map(v=>v.w));
    for(let j=1;j<=last;j++)for(let i=0;i<(closed?n:n-1);i++){
      const k=(i+1)%n;
      emit([grid[j-1][i],grid[j-1][k],grid[j][k],grid[j][i]]);
    }
    if(closed&&caps){emit([...grid[0]].reverse(),true);emit(grid[last],true)}
  }
  function profile(rows,m,b,n=16,shape=null,caps=true){
    const loops=rows.map(([y,rx,rz,x=0,z=0],j)=>Array.from({length:n},(_,i)=>{
      const t=tau*i/n,p=[x+rx*cos(t),y,z-rz*sin(t)];
      return shape?shape(p,t,j):p;
    }));
    patch(loops,m,b,true,caps);
  }
  function bulb([x,y,z],a,b,c,m,bone,n=10,h=6){
    profile(Array.from({length:h+1},(_,i)=>{
      const t=(i/h-.5)*pi*.982;return [y+b*sin(t),a*cos(t),c*cos(t),x,z];
    }),m,bone,n);
  }
  function pipe(pts,m,b,n=6){
    let u;
    const rows=pts.map(([x,y,z,r],j)=>{
      const dir=unit(sub(pts[min(j+1,pts.length-1)].slice(0,3),pts[max(0,j-1)].slice(0,3)));
      if(!u)u=abs(dir[0])>.9?[0,1,0]:[1,0,0];
      u=unit(sub(u,mul(dir,dot(u,dir))));
      const v=cross(dir,u);
      return Array.from({length:n},(_,i)=>add([x,y,z],add(mul(u,r*cos(tau*i/n)),mul(v,r*sin(tau*i/n)))));
    });
    patch(rows,m,b);
  }
  return {profile,bulb,pipe,patch,blend,wt,add,sub,mul,dot,cross,unit};
}
