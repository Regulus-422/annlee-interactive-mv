extends RefCounted
## 每个键是一段独立的音频、输入谱和机位集合。时间单位为秒，拍号从 0 起。
const DEFAULT := "K01"
const INPUT := {"S":[KEY_SPACE], "L":[KEY_LEFT], "R":[KEY_RIGHT],
    "RS":[KEY_RIGHT,KEY_SPACE], "LS":[KEY_LEFT,KEY_SPACE]}
const STAGES := {
    "K01": {
        "title":"冷启动", "bpm":120, "lead":0.005, "length":32.0,
        "keys":{4:"S",8:"L",12:"S",18:"S",22:"R",26:"S",28:"S",
            34:"L",38:"S",42:"R",44:"S",52:"S",56:"L"},
        "holds":{12:15,28:31,44:48}
    },
    "K02": {
        "title":"追缉", "bpm":136, "lead":0.001, "length":28.2,
        "keys":{4:"R",6:"L",8:"S",12:"S",18:"R",20:"S",24:"L",26:"R",28:"S",
            34:"S",36:"L",38:"R",40:"S",44:"S",50:"L",52:"S",56:"R",58:"L",60:"S"},
        "holds":{12:16,28:32,44:48}
    },
    "K03": {
        "title":"重击", "bpm":128, "lead":0.0, "length":30.0,
        "keys":{4:"S",8:"L",12:"S",18:"R",20:"S",24:"L",28:"S",
            34:"RS",38:"LS",42:"RS",46:"LS",50:"S",54:"S",62:"R"},
        "holds":{12:16,28:32,54:60}
    },
    "K04": {
        "title":"失声", "bpm":116, "lead":-0.049, "length":33.1,
        "keys":{4:"R",8:"S",12:"S",20:"L",24:"R",28:"S",36:"S",40:"R",44:"S",48:"L",52:"S"},
        "holds":{12:16,28:32,52:56}
    }
}

static func shot_for(stage: String, slot: int, hit: bool) -> String:
    var chart: Dictionary = STAGES[stage]
    if not hit: return "A"
    var key: String = chart["keys"][slot]
    if stage == "K02":
        if chart.holds.has(slot): return "C"
        return "A" if key == "R" else "B"
    if key == "L" or key == "R":
        return "A" if stage == "K04" else "C"
    return "B"

static func cut(stage: String, b: float, hits: Dictionary, beats: Array) -> Array:
    var prefix := "T" + stage.right(2)
    if stage == "K04":
        if b >= 56: return ["T04C",56,64]
        if b >= 32 and b < 36: return ["T04C",32,36]
    if stage == "K03" and b >= 42 and b < 48 and hits.get(42,false):
        return ["T03B_orbit",42,48]
    # 当前音符命中才切至对应动作机位。落空回本场 A，保留机位至下一次输入。
    var start := 0
    var end := 64
    for at in beats:
        if b < at:
            end = at
            break
        start = at
    if stage == "K03":
        if b >= 48 and b < 50: return ["T03A",48,50]
        if start >= 34 and start <= 46:
            if b >= start + 1: return ["T03C",start+1,mini(start+4,48)]
            end = start + 1
    if stage == "K04" and start in [28,52]: end = start + 4
    return [prefix + shot_for(stage,start,start > 0 and hits.get(start,false)),start,end]
