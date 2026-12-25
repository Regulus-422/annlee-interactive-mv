"""K01 blocking in metres, seconds specified by the music. Bake both runtimes
from the same paths: python3 src/formation.py. Clips, input, interruptible
hits, lighting and camera feedback are evaluated live in the game."""
import json, math
from pathlib import Path
from math import pi, sin, cos, atan2, hypot, exp, ceil
out=Path(__file__).resolve().parents[1]/'src/formation.json'
RES=12 # 24 motion samples per second, continuous subframe interpolation
# Downbeat, unwrapped position in the circle, Annlee's planted point.
# Never reverse the order of the crew in a sweep. The middle phrase mirrors
# the first, the final one breaks out of the circle and back towards the door.
path=[
(0,0,-.68,0),(4,0,-.46,.26),(8,1,-.12,.51),
(12,3,-.01,-.08),(13,4,-.14,-.22),(14,5,-.32,-.27),(15,6,-.50,-.20),
(18,7,-.78,.38),(22,5,-.52,.90),(26,4,-.68,.47),
(28,3,-.92,.24),(29,2,-.87,.03),(30,1,-.67,-.13),(31,0,-.48,-.12),
(34,-1,.13,.22),(38,-2,.18,.62),(42,-4,-.17,.78),
(44,-5,-.49,.59),(45,-6,-.66,.49),(46,-7,-.77,.30),(47,-8,-.73,.14),(48,-9,-.54,.05),
(52,-10,-.14,.20),(56,-12,-.16,.67),(60,-11,-.67,.32),(64,-10,-.68,0)]
tap=(4,8,18,22,26,34,38,42,52,56)
holds={12:15,28:31,44:48}
dodge=(8,22,34,42,56)
def key(b):
 for k,v in holds.items():
  if k<=b<=v:return k
 return b
events=[[b,l%10,key(b)] for b,l,x,z in path if b in tap or key(b) in holds]
def cl(t):return min(1.,max(0.,t))
def s(t):
 t=cl(t)
 return t*t*(3-2*t)
def mix(a,b,t):return a+(b-a)*t
def L(a,b,t):return tuple(mix(x,y,t) for x,y in zip(a,b))
def add(a,b):return (a[0]+b[0],a[1]+b[1])
def sub(a,b):return (a[0]-b[0],a[1]-b[1])
def vec(angle,length):return (length*cos(angle),-length*sin(angle))
def angle(a):return atan2(-a[1],a[0])
def delta(a,b):return (b-a+pi)%(2*pi)-pi
def smoothkeys(keys,b):
 # Monotone cubic track with continuous velocity and flat end stops.
 if b<=keys[0][0]:return keys[0][1:]
 if b>=keys[-1][0]:return keys[-1][1:]
 i=next(k for k in range(len(keys)-1) if keys[k+1][0]>=b)
 a,z=keys[i:i+2];span=z[0]-a[0];t=(b-a[0])/span
 def slope(k,j):
  if k==0 or k==len(keys)-1:return 0.
  l,m,r=keys[k-1:k+2]
  u=(m[j]-l[j])/(m[0]-l[0]); v=(r[j]-m[j])/(r[0]-m[0])
  return 2*u*v/(u+v) if u*v>0 else 0.
 return [mix(a[j],z[j],s(t))+t*(1-t)*span*((1-t)*slope(i,j)-t*slope(i+1,j)) for j in range(1,len(a))]
def hero(b):
 # Step-turn, instead of spinning both feet together at each change of line.
 b=max(0,b)
 i=next((i for i in range(len(path)-1) if b<path[i+1][0]),len(path)-2)
 k,m,x,z=path[i];n,l,X,Z=path[i+1]
 dur=n-k
 a=m*pi/5;turn=(l-m)*pi/5
 t=cl((b-k)/dur)
 u=cl((t-.092)/.816)
 h=s(u)
 p=L((x,z),(X,Z),h)
 yaw=a+turn*h
 ik=[]
 # Alternate left and right in world space. Retain the knee plane.
 for sign in [-1,1]:
  step=cl((u-(0 if sign*turn>0 else .32))/.68)
  advance=s(step)
  diff=turn*(advance-h)
  dx,dz=sub(L((x,z),(X,Z),advance),p)
  localX=sin(yaw)*dx+cos(yaw)*dz
  localZ=-cos(yaw)*dx+sin(yaw)*dz
  xx=.274*sign;zz=.19*sign
  ix=localX+(cos(diff)-1)*xx+sin(diff)*zz
  iz=localZ-sin(diff)*xx+(cos(diff)-1)*zz
  size=max(1,hypot(ix,iz)/.143)
  ik.extend([ix/size,.063*sin(step*pi)**2,iz/size,diff])
 return [*p,yaw,*ik]
# Behind each workbench, file out by its ends. Positions refer to actor pivots,
# not chairs. Stagger the middle seats until the neighbour has cleared the aisle.
paths=[
 [(0,2.44,-.98),(2.3,1.63,-.05)],
 [(-4,7.7,-.7),(-2.45,7.7,-.7),(-1,7.76,-2.27),(.10,6.63,-2.94),(2.5,3.17,-3.25),(3.82,1.72,-2.96),(5,1.45,-1.73)],
 [(-4,-5.05,-5.87),(-2.54,-5.05,-5.87),(-1.35,-3.68,-5.76),(.4,-2.5,-4.43),(2.5,-.55,-3.28),(4.6,.10,-3.78)],
 [(-4,-6.10,-5.87),(-2.22,-6.10,-5.87),(-.24,-3.61,-5.88),(1.7,-2.72,-3.86),(4.2,-2.09,-3.55)],
 [(-4,-7.15,-5.87),(-2.5,-7.15,-5.87),(-1.3,-8.45,-5.82),(.42,-8.48,-3.76),(2.9,-5.78,-2.85),(5.4,-4.16,-2.79)],
 [(-4,-7.62,3.45),(-2.5,-7.62,3.45),(-1.25,-7.53,2.12),(.6,-5.58,2.04),(2.4,-3.56,1.86),(4.55,-3.10,.88)],
 [(-4,-7.62,4.5),(-2.1,-7.62,4.5),(-.14,-7.65,2.1),(1.5,-5.77,2.03),(3.3,-3.95,2.36),(5.3,-3.56,2.81)],
 [(-4,-7.62,5.55),(-2.55,-7.62,5.55),(-1.41,-7.6,6.75),(.45,-5.53,6.73),(3,-3.3,5.35),(5.4,-1.53,4.29)],
 [(-4,7.7,1.40),(-2.54,7.7,1.40),(-1.34,7.65,2.75),(.35,5.85,2.84),(3.25,2.76,3.88),(5.15,1.39,4.20)],
 [(-4,7.7,.35),(-2.08,7.7,.35),(-.23,7.7,2.76),(1.53,5.84,2.86),(3.20,4.02,2.04),(5.4,3.91,2.33)]
]
def entry(paths):
 for i in (3,6,9):
  start=paths[i][0]
  t0=-2.43
  paths[i][1]=(t0,*start[1:])
  x0,z0=start[1:]
  u,v={3:(1,0),6:(0,-1),9:(0,1)}[i]
  pts=[(t0+.36,.400,.092),(t0+.88,.447,-.715),(t0+1.28,1.09,-.724),(t0+1.72,1.81,-.35)]
  paths[i]=paths[i][:2]+[(t,x0+x*u-z*v,z0+x*v+z*u) for t,x,z in pts]+paths[i][2:]
 paths[7][2]=(-1.41,-7.6,6.58)
 paths[7][3]=(.45,-5.13,6.51)
 paths[7].insert(3,(-.91,-7.32,6.58))
 paths[7].insert(4,(-.51,-6.76,6.665))
 paths[7].insert(5,(-.22,-6.10,6.575))
 paths[7].insert(6,(0,-5.61,6.56))
 for i in (1,2,4,5,7,8):
  u,v={1:(0,-1),2:(1,0),4:(-1,0),5:(0,-1),7:(0,1),8:(0,1)}[i]
  sx,sz={1:(-1,0),2:(0,1),4:(0,1),5:(1,0),7:(1,0),8:(-1,0)}[i]
  t,x,z=paths[i][1]
  paths[i].insert(2,(t+.4,x+.38*u+.085*sx,z+.38*v+.085*sz))

entry(paths)

# Each interval marks the beats at fighting distance. Walk in ahead of the
# hand-off; make room for the next shoulder, drift back toward the workstation.
# No support lunges requiring input. Each scored beat has one legible lead.
wings=[
 (4.33,.10),(2.38,-3.49),(.15,-4.01),(-2.06,-4.02),(-4.76,-2.81),
 (-3.28,1.78),(-4.02,3.21),(-1.4,4.42),(1.27,4.79),(4.32,2.55)]
calls=[
 [(1,6.9),(29.75,31.7),(50,54.1)],
 [(4.65,8.55),(28.52,30.75),(47.12,48.48)],
 [(24.25,29.38),(44.3,47.55)],
 [(10.1,12.42),(25.95,28.45),(43.65,46.5)],
 [(11,13.6),(20.5,26.4),(42.56,45.65)],
 [(12.65,14.37),(19.2,22.64),(40.85,44.24)],
 [(14.05,16.35),(39.53,42.34)],
 [(15.68,18.62),(35.4,38.22)],
 [(36.56,38.83),(52.48,56.24)],
 [(32.1,34.6),(54.72,56.3)]]
def space(i,p):
 x,z=p
 # Clear the portable console and the treatment chair during diagonal runs.
 if i==1: x=min(x,1.86+.85*s((-z-2.76)/.83))
 if i==5: x=max(x,-3.29)
 return x,z
def crew(i,b,h):
 phi=i*pi/5
 # Keep the background alive without mimicking a ten-spoke moving wheel.
 shift=.23*sin(.47*b+1.73*i)+.09*cos(.83*b+.91*i)
 stand=add(wings[i],vec(phi+pi/2,shift))
 engage=max(s((b-lo+3.2)/3.2)*(1.-s((b-hi)/3.1)) for lo,hi in calls[i])
 a=phi+.07*sin(b*.59+i*1.45)+.045*sin(b*.93-i)
 d=2.08+.083*cos(b*.93+i*1.15)+.045*sin(b*1.7+i)
 stage=add(h,vec(a,d))
 p=L(stand,stage,engage)
 # Transfer one contact per beat. A fading striker gives up the contact lane.
 pressure=0.
 for t,lane,k in events:
  if i!=lane or abs(b-t)>3:continue
  gap=b-t
  r=1.14 if k in holds else 1.17 if k in dodge else 1.36
  f=s((gap+1.82)/1.82)*(1-s(gap/1.68))
  p=L(p,add(h,vec(phi,r)),f)
  pressure=max(pressure,f)
 p=space(i,p)
 track=paths[i]
 enter=s((b-track[-1][0]+.8)/2.15)
 if i==0:enter=s((b-1.1)/2.52)
 if enter<1:
  initial=smoothkeys(track,b)
  if i==0 and b<=0:initial=(2.44,-.98)
  p=L(initial,p,enter)
 # Close out the song without compressing ten bodies into the exit corridor.
 end=space(i,add(wings[i],vec(phi+pi/2,.07*cos(i))))
 # After the last dodge leave a clear walking lane across the console.
 if i==2:end=(.31,-3.21)
 if i==1:end=(2.26,-3.34)
 p=L(p,end,s((b-57.15-.13*(i%5))/3.5))
 return p,enter,pressure,0.

def quant(row):return [round(float(x),5) for x in row]
def bake():
 total=68*RES+1
 beats=[k/RES-4 for k in range(total)]
 heroes=[hero(b) for b in beats]
 frames=[quant(h) for h in heroes]
 for i in range(10):
  rows=[crew(i,b,h[:2]) for b,h in zip(beats,heroes)]
  walk=0.;last=rows[0][0];last_yaw=None
  for j,((p,enter,pressure,feint),b,h) in enumerate(zip(rows,beats,heroes)):
   # signed travel → real stride phase. Keep hands raised when backpedalling.
   motion=sub(rows[min(total-1,j+2)][0],rows[max(0,j-2)][0])
   speed=hypot(*motion)*RES*.5
   towards=angle(sub(h[:2],p))-pi/2
   walk_yaw=angle(motion)-pi/2
   first=pi/2 if i in [1,8,9] else -pi/2 if i in [5,6,7] else pi
   d=delta(towards,walk_yaw)
   if i!=0 and b<paths[i][1][0]+.21:
    walk_yaw=angle(sub(paths[i][2][1:],p))-pi/2
    heading=first+delta(first,walk_yaw)*s((b-paths[i][1][0]+.55)/.70)
   else:
    heading=towards+d*(1-enter) if i else towards
   if last_yaw==None:last_yaw=heading
   # Limit angular speed through aisle turns.
   yaw=last_yaw+max(-.143,min(.143,delta(last_yaw,heading)))
   last_yaw=yaw
   walk+=hypot(*sub(p,last))*(1 if cos(walk_yaw-yaw)>0 else -1)/1.12
   last=p
   ramp=(.82 if i==0 else s((b-paths[i][1][0]+.32)/.6))
   gait=mix(ramp,.52*s(speed/1.39),enter)*(1-s((pressure-.61)/.36))*(1-s((b-57)/2))
   if i==0:gait*=.68
   frames[j]+=quant([*p,yaw,walk,gait,cl(feint)])
 payload=dict(res=RES,zero=4,contacts=events,frames=frames)
 out.write_text(json.dumps(payload,separators=(',',':')))
 print(out,len(frames),len(frames[0]),out.stat().st_size)
if __name__=='__main__':bake()
