extends RefCounted
## K01 blocking, lighting and edits. The caller advances the score from the
## audio playhead, including compensation for the device, before calling frame.
## No interpolation here uses engine frame counters or a second song clock.
const Demo = preload("res://src/scene_demo.gd")
const CHART = Demo.STAGES["K01"]
const START_EYE = Vector3(0,10.6,2.9)
const START_FOCUS = Vector3(0,.2,0)
const REACH = .680 # Exploration anchor at the start and end of the take.
const TABLE = preload("res://src/formation.json")
const BOOTH := Vector3(2.7,0,-1.9)
const NEED := 8

# The ten tracks have independent gait, facing and approach timing. Index 0
# belongs to Annlee on stage; the score uses zero-based IDs for the ten staff.
var _frames:Array = TABLE.data["frames"]
var _lanes:Array = TABLE.data["contacts"]
var _res:float = TABLE.data["res"]
var _zero:float = TABLE.data["zero"]

static func _smooth(x:float) -> float:
    var u := clampf(x,0.,1.)
    return u*u*(3.-2.*u)

func layout(b:float) -> PackedFloat64Array:
    var t:=clampf((b+_zero)*_res,0.,_frames.size()-1.)
    var i:=mini(floori(t),_frames.size()-2)
    var row:PackedFloat64Array=[]
    var a:Array=_frames[i]
    var z:Array=_frames[i+1]
    row.resize(a.size())
    for k in a.size():
        row[k]=lerpf(a[k],z[k],t-i)
    return row

# An interrupted hold keeps all its already-landed strokes. Never infer
# the interruption time from frame order: seeking and pause must agree.
static func _drop(score,head:int,sec:float) -> float:
    if score.hits.has(head):return INF
    var start:float=score.target(head)
    if score.broken_at.has(head):return maxf(start,score.broken_at[head])
    return start+score.tolerance() if sec>start+score.tolerance() else INF

static func _phase(score,head:int,beat:int,d:float) -> float:
    var pressed:float=score.pressed_at.get(head,score.target(head))
    return d-maxf(0.,pressed-score.target(beat))/score.spb

func _lead(i:int,b:float) -> Array:
    for lane in _lanes:
        var d:float=b-lane[0]
        if d<-.94:break
        if lane[1]==i and d<=1.32:return lane
    return []

# Four beats before the track for the alarm, beat 64 while leaving the room.
func company(stage,score,row:PackedFloat64Array,b:float,alert:float=-1.) -> void:
    for i in 10:
        var j:=11+i*6
        var p:=Vector3(row[j],0.,row[j+1])
        var yaw:=row[j+2]
        var gait:=fposmod(row[j+3],1.)
        var travel:=row[j+4]
        var feint:=row[j+5]
        var clip:="strike"
        var time:=.075+.052*cos(i*1.72+b*PI)
        for k in _lanes:
            if k[1]!=i:continue
            var dt:float=b-k[0]
            if dt>=.94 and dt<1.68:
                time*=_smooth((dt-1.32)/.36)
                break
        var idle_phase:=time
        var other:=""
        var sample:=0.
        var weight:=0.
        var lead:=_lead(i,b)
        if alert>=0. and i==0:
            p=BOOTH.lerp(p,smoothstep(.16,1.81,alert))
            yaw=lerp_angle(2.31,yaw,_smooth(alert/1.9))
            clip="walk"
            time=smoothstep(.03,1.68,alert)*.86
        elif b<0. and i>0:
            var stamp:=i%3*.1+i*.021
            clip="stand"
            time=clampf((b+3.79-stamp)/1.47,0.,1.)
            other="walk"
            sample=gait
            weight=_smooth((time-.7)/.3)
        elif not lead.is_empty():
            var beat:=int(lead[0])
            var head:=int(lead[2])
            var d:=b-beat
            var tail:bool=score.strike_beat(head)==beat
            var drop:=_drop(score,head,score.target(0)+b*score.spb)
            var valid:bool=score.pressed_at.has(head) and drop>score.target(beat)
            var since:=_phase(score,head,beat,d)
            if score.hold_tails.has(head):
                if valid and since>=0.:
                    var span:=1.30 if tail and head==44 else (1.02 if tail else .86)
                    var u:=clampf(since/span,0.,1.)
                    var knock:=((.65 if beat==48 else .44) if tail else .28)*_smooth(u/.56)*(1.-_smooth((u-.56)/.44))
                    p+=Vector3(sin(yaw),0.,cos(yaw))*knock
                    clip="hit"
                    time=.5*u/.34 if u<.34 else .5+.5*(u-.34)/.66
                else:
                    var guard:=1.-_smooth((d+.83)/.72)
                    var miss:float=b-(drop-score.target(0))/score.spb
                    var counter:=_smooth(miss/.34) if not valid else 0.
                    time=lerpf(.159*guard,clampf(.5+d*.74,0.,1.),counter)
            else:
                time=.5*pow(clampf(1.+d/.68,0.,1.),1.38) if d<0 else .5+.5*clampf(d/.91,0.,1.)
                if CHART["keys"][head]=="S" and valid and since>=0.:
                    var u:=clampf(since/1.02,0.,1.)
                    other="hit"
                    sample=u
                    weight=.66*_smooth(u/.27)*(1.-_smooth((d-.62)/.32))
            var blend_in:=1.-_smooth((d+.94)/.26)
            var blend_out:=_smooth((d-.96)/.36)
            if clip=="strike":
                time=lerpf(time,idle_phase,blend_in)
                if d>.96:time=lerpf(time,1.-idle_phase,blend_out)
            elif d>.96:time=lerpf(time,1.,blend_out)
            var gait_mix:=travel*(blend_in+blend_out)
            if gait_mix>0.:
                other="walk"
                sample=gait
                weight=gait_mix
        else:
            time=lerpf(idle_phase,.43,_smooth(feint))
            other="walk"
            sample=gait
            weight=travel*(1.-.33*feint)
        var ending:=b-59.6-(i%5)*.13
        if ending<0. and weight>0.:weight*=_smooth(-ending/.46)
        if b>59.6:
            var u:=_smooth(ending/1.18)
            var passed:bool=score.confirmed.size()>=NEED
            var move:="hit" if passed else "strike"
            var take:=.44+.016*(i%6)+.42*_smooth((ending-1.12)/2.) if passed else .26
            if u>=1.:
                clip=move
                time=take
                weight=0.
            elif u>0.:
                other=move
                sample=take
                weight=u
        stage.body_at(i+1,p,wrapf(yaw,-PI,PI),clip,clampf(time,0.,1.),other,sample,clampf(weight,0.,1.))

func frame(stage,score,sec:float) -> void:
    var b:float=score.beat_at(sec)
    var row:=layout(b)
    var x:=row[0]
    var z:=row[1]
    var angle:=row[2]
    var lane:Array=_lanes[0]
    for candidate in _lanes:
        if absf(b-candidate[0])<absf(b-lane[0]):lane=candidate
    var beat:=int(lane[0])
    var head:=int(lane[2])
    var d:=b-beat
    var last:bool=beat==score.strike_beat(head)
    var long_note:bool=score.hold_tails.has(head)
    var final:bool=last and long_note and head==44
    var drop:=_drop(score,head,sec)
    var miss:float=(sec-drop)/score.spb
    var drain:=_smooth(miss/.36)
    var valid:bool=score.pressed_at.has(head) and drop>score.target(beat)
    var since:=_phase(score,head,beat,d)
    var key:String=CHART["keys"][head]
    var slip:=key!="S"
    var idx:=_lanes.find(lane)
    var after:=int(_lanes[idx+1][0]) if idx+1<_lanes.size() else 72
    var before:=int(_lanes[idx-1][0]) if idx>0 else -2
    var limit:=(after-beat)*.5
    var fall:=((1.55 if final else 1.05) if last else .5) if long_note else minf(1.06,limit)
    var rise:=(.72 if beat==head else .5) if long_note else .68
    var margin:=minf(limit-d,d+(beat-before)*.5)
    var free_motion:=(_smooth((d-fall)/.35)+_smooth((-rise-d)/.35))*_smooth(margin/.24)
    var phase:=.5*clampf(1.+d/rise,0.,1.) if d<0 else .5+.5*clampf(d/fall,0.,1.)
    var clip:="dodge" if slip else "guard"
    var other:=""
    var sample:=0.
    var weight:=0.
    var flash:=0.
    var power:=0.
    var dodge:=0.
    var shift:=0.
    if long_note:
        clip="jab" if (beat-head)%2==0 else "cross"
        if drain>0. and not valid:
            other="guard"
            sample=.5*(1.-absf(2.*phase-1.))
            weight=drain
        if valid and since>=0.:
            flash=(1. if last else .80)*(1.-_smooth(since/(.64 if final else .37)))
            power=1.-_smooth(since/(.77 if final else .50))
    else:
        if slip:
            dodge=(1. if key=="L" else -1.)*.174*(_smooth(1.+d/rise) if d<0. else 1.-_smooth(d/fall))
            shift=-.073*pow(sin(TAU*phase),2.)
        if valid and since>=0.:flash=(.38 if slip else .78)*(1.-_smooth(since/.41))
    if free_motion>0.:
        var w:=.31+.13*cos(b*TAU+.66)+.11*sin(b*PI-.56)
        clip="guard"
        phase=.13*free_motion*(.54+.46*cos(b*TAU-.51))
        other="dodge"
        sample=.382
        weight=w*free_motion*(1.-_smooth((b-60.)/4.))*(_smooth((miss-1.06)/.22) if miss>=0. else 1.)
    if miss>=0. and miss<1.06:
        var recoil:=_smooth(miss/.48)*(1.-_smooth((miss-.48)/.58))*(1. if long_note else _smooth((limit-d)/.47))
        if recoil>0.:
            if long_note and not valid and miss>=.48:
                clip="guard"
                phase=.5*(1.-absf(2.*phase-1.))
            other="hit"
            sample=.5
            weight=recoil
            shift-=.148*recoil
            dodge*=1.-recoil
    if b>57.2 and score.confirmed.size()>=NEED:
        var out:=b-57.2
        flash=maxf(flash,.79*_smooth(out/.48)*(1.-_smooth((out-.48)/.8)))
    var pos:=Vector3(x,0.,z)+Vector3(shift,0.,dodge).rotated(Vector3.UP,angle)
    stage.body_at(0,pos,wrapf(angle-PI*.5+dodge*1.37,-PI,PI),clip,phase,other,sample,weight)
    var feet:=[]
    for i in 2:
        var j:=3+i*4
        var offset:=Vector4(row[j],row[j+1],row[j+2],row[j+3])
        var stepping:bool=(1 if i else -1)*dodge>0.
        offset.x-=(.12 if stepping else .63)*dodge
        if stepping:offset.y+=.04*pow(sin(PI*clampf(absf(dodge)/.174,0.,1.)),2.)
        feet.append(offset)
    stage.plant_feet(0,feet)
    company(stage,score,row,b)
    stage.light(sec,flash,power,0.)
    _lens(stage,score,b,sec,angle,x,z,flash)


# One audio-clock camera for all results. The table also feeds the web build.
# Beat, azimuth, radius, height, vertical FOV, focus height and lead.
const RAIL := [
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
]

static func _tangent(i:int,j:int) -> float:
    if i<=0 or i>=RAIL.size()-1:return 0.
    var a:Array=RAIL[i-1]
    var b:Array=RAIL[i]
    var c:Array=RAIL[i+1]
    var l:float=(float(b[j])-a[j])/(b[0]-a[0])
    var r:float=(float(c[j])-b[j])/(c[0]-b[0])
    return 0.0 if l*r<=0.0 else 2.*l*r/(l+r)

static func _curve(i:int,j:int,t:float,duration:float)->float:
    var pos:=lerpf(float(RAIL[i][j]),float(RAIL[i+1][j]),_smooth(t))
    return pos+t*(1.-t)*duration*((1.-t)*_tangent(i,j)-t*_tangent(i+1,j))

func _lens(stage,score,b:float,sec:float,angle:float,x:float,z:float,flash:float) -> void:
    if b<=.010001 or b>=64.0:
        stage.lens(START_EYE,START_FOCUS,62.0)
        return
    var i:=0
    while i+2<RAIL.size() and RAIL[i+1][0]<b:i+=1
    var duration:=float(RAIL[i+1][0])-float(RAIL[i][0])
    var t:=clampf((b-float(RAIL[i][0]))/duration,0.,1.)
    var finisher:bool=score.confirmed.has(44) and b>=48.
    var arc:=_smooth((b-48.)/3.82) if finisher else 0.
    var unwind:=_smooth((b-55.4)/8.6) if finisher else 0.
    var punch:=0.
    var retreat:=0.
    for beat in score.player_beats:
        var start:float=score.target(beat)
        if start>sec:break
        var tail:float=score.target(score.strike_beat(beat))
        if sec-tail>.94:continue
        if score.hits.has(beat):
            var u:=sec-maxf(start,score.pressed_at.get(beat,start))
            punch+=.089*_smooth(u/.106)*(1.-_smooth((u-.106)/.25))
            if score.hold_tails.has(beat) and score.confirmed.has(beat):
                var release_time:=sec-tail
                punch+=.146*_smooth(release_time/.145)*(1.-_smooth((release_time-.145)/.36))
        else:
            var u:=sec-_drop(score,beat,sec)
            retreat+=_smooth(u/.27)*(1.-_smooth((u-.27)/.41))
    var climb:=sin(PI*arc)
    var az:=_curve(i,1,t,duration)-2.72*(arc-unwind)
    var r:=_curve(i,2,t,duration)-punch+.22*retreat-.30*climb-.065*flash
    var y:=_curve(i,3,t,duration)+1.47*climb+.34*retreat
    var lead:=_curve(i,6,t,duration)
    var follow:=_smooth(b/2.)*(1.-_smooth((b-59.)/5.))
    var tx:=x*follow+lead*cos(angle)
    var tz:=z*follow-lead*sin(angle)
    var eye:=Vector3(tx+sin(az)*r,y,tz+cos(az)*r)
    stage.lens(eye,Vector3(tx,_curve(i,5,t,duration)+.10*punch,tz),_curve(i,4,t,duration))
