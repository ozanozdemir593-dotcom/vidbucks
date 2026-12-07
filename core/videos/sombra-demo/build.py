#!/usr/bin/env python
"""Build the A Sombra Parental 2-minute demo: re-time narration paragraphs (cold open, silences before rules,
end card), place horror SFX on key words, mix to -16 LUFS, and write the timeline for the Remotion composition.
  python videos/sombra-demo/build.py          (run from core/)"""
import json, pathlib, re, subprocess, unicodedata
import numpy as np
import soundfile as sf

CORE = pathlib.Path(__file__).resolve().parents[2]
VID = CORE / "videos" / "sombra-demo"
PUB = CORE / "public" / "videos" / "sombra-demo"
LIB = CORE / "public" / "audio-lib" / "horror"
SR = 48000
FPS = 30

timing = json.loads((VID / "timing.json").read_text())
paras = timing["paras"]
words = timing["words"]

COLD_OPEN = 3.0
# extra silence BEFORE paragraph i (cumulative): rules 5,6,7 get a held breath; the reveal (11) gets a beat
EXTRA = {0: COLD_OPEN, 5: 1.5, 6: 1.5, 7: 1.5, 11: 1.2}
END_CARD = 4.5
offs, acc = [], 0.0
for i in range(len(paras)):
    acc += EXTRA.get(i, 0.0); offs.append(acc)
total = paras[-1]["end"] + offs[-1] + END_CARD

def para_of(t):
    for i, p in enumerate(paras):
        if t < p["end"] + 0.5: return i
    return len(paras) - 1

def norm(w): return unicodedata.normalize("NFD", w.lower()).encode("ascii", "ignore").decode().strip(".,;:!?…\"'")

W = [{"w": w["w"], "n": norm(w["w"]), "s": w["s"] + offs[para_of(w["s"])], "e": w["e"] + offs[para_of(w["s"])]} for w in words]
P = [{"i": i, "s": p["start"] + offs[i], "e": p["end"] + offs[i]} for i, p in enumerate(paras)]

def find(phrase, para=None, nth=0):
    toks = [norm(x) for x in phrase.split()]
    hits = []
    for k in range(len(W) - len(toks) + 1):
        if all(W[k + j]["n"] == toks[j] for j in range(len(toks))):
            if para is None or P[para]["s"] - .3 <= W[k]["s"] <= P[para]["e"] + .3: hits.append(W[k])
    if len(hits) <= nth: raise SystemExit(f"cue word not found: {phrase!r} para={para}")
    return hits[nth]

# ---------- audio ----------
narr, sr = sf.read(PUB / "narration.wav", always_2d=True)
if sr != SR:
    idx = np.arange(0, len(narr), sr / SR)
    narr = np.stack([np.interp(idx, np.arange(len(narr)), narr[:, c]) for c in range(narr.shape[1])], 1)
L = int((total + 0.5) * SR)
voice = np.zeros((L, 2)); bed = np.zeros((L, 2)); fx = np.zeros((L, 2))
for i, p in enumerate(paras):
    a, b = int(p["start"] * SR), int(min(p["end"] + 0.35, (paras[i + 1]["start"] if i + 1 < len(paras) else p["end"] + .6)) * SR)
    seg = narr[a:b]; seg = np.repeat(seg, 2, 1) if seg.shape[1] == 1 else seg
    s = int(P[i]["s"] * SR); voice[s:s + len(seg)] += seg[: L - s]

cache = {}
def load(name):
    if name not in cache:
        f = LIB / f"{name}.wav"
        if not f.exists(): f = LIB / "foley" / f"{name}.wav"
        x, r = sf.read(f, always_2d=True)
        if r != SR:
            idx = np.arange(0, len(x), r / SR); x = np.stack([np.interp(idx, np.arange(len(x)), x[:, c]) for c in range(x.shape[1])], 1)
        cache[name] = np.repeat(x, 2, 1) if x.shape[1] == 1 else x
    return cache[name]

def place(buf, name, at, db=0.0, length=None, fade_out=0.3):
    x = load(name).copy()
    if length: x = x[: int(length * SR)]
    n = int(fade_out * SR)
    if n and len(x) > n: x[-n:] *= np.linspace(1, 0, n)[:, None]
    s = max(0, int(at * SR)); e = min(L, s + len(x)); buf[s:e] += x[: e - s] * 10 ** (db / 20)

def loop(buf, name, a, b, db):
    x = load(name); t = a
    while t < b:
        place(buf, name, t, db, length=min(len(x) / SR, b - t), fade_out=0.05 if t + len(x) / SR < b else 1.5); t += len(x) / SR - 0.02

cues = []  # visual cue list for Remotion: {t, kind, text?}
def cue(t, kind, **kw): cues.append({"t": round(t, 3), "kind": kind, **kw})

# cold open
place(fx, "vhs_static_02", 0.0, -8); place(fx, "tape_tear_02", 0.05, -6)
place(bed, "music_box_lullaby_02", 0.3, -14)
place(fx, "tape_tear_01", COLD_OPEN - 0.25, -6)
t = find("nao aceite", 0)["s"]; place(fx, "sub_boom_01", t, -3); place(fx, "tape_tear_03", t, -9); cue(t, "glitch")
# drone bed from the end of the hook, dropped to silence before each rule and before the reveal
silences = []
for i in (5, 6, 7):
    silences.append((P[i]["s"] - 1.4, P[i]["s"] + 0.1))
silences.append((P[11]["s"] - 1.1, P[11]["s"] + 0.2))
segs, start = [], P[1]["s"] - 0.8
for a, b in silences + [(P[12]["s"] - 0.2, total)]:
    segs.append((start, a)); start = b
for a, b in segs:
    if b - a > 0.5: loop(bed, "drone_bed_01" if a < P[8]["s"] else "drone_bed_03", a, b, -1)
place(bed, "tape_hiss_roomtone", 0, 6); place(bed, "tape_hiss_roomtone", 29.5, 6); place(bed, "tape_hiss_roomtone", 59, 6); place(bed, "tape_hiss_roomtone", 88.5, 6)

t = find("culpa tambem era sua", 1)["s"]; place(fx, "sub_boom_03", t + .2, -10)
t = find("conta", 2)["s"]; place(fx, "cold_piano_03", t, -12)
t = find("passos", 3)["s"]; place(fx, "footsteps_shuffle_hall", t - .2, -12, length=3.2)
t = find("chave", 3)["s"]; place(fx, "keys_jingle", t, -10)
t = find("bater na porta", 4)["s"]; place(fx, "door_knock_slow", t + .3, -4); place(fx, "door_knock_slow", t + 1.0, -5)
t = find("me desculpa filho", 4)["s"]; place(fx, "heartbeat_slow", t - .5, -12); place(fx, "whispers_layered", t + .9, -18, length=3)
for i, rid in ((5, 1), (6, 2), (7, 3)):
    place(fx, "riser_01", P[i]["s"] - 2.0, -14, fade_out=0.02)
    place(fx, "sub_boom_02" if rid != 2 else "sub_boom_04", P[i]["s"], -2); place(fx, "cold_piano_0%d" % rid, P[i]["s"] + .05, -12)
    cue(P[i]["s"], "rule", n=rid)
t = find("ela quer ver", 5)["s"]; place(fx, "breathing_close", t - .3, -14, length=3)
t = find("tudo bem", 6)["s"]; place(fx, "tape_tear_03", t, -10); cue(t, "glitch")
t = find("dedos", 7)["s"]; place(fx, "metal_shriek_01", t, -20, length=1.4)
t = find("deveria ter", 7)["e"]; place(fx, "sub_boom_03", t, -8)
a = P[8]["s"]; loop(fx, "clock_tick_loop", a, P[9]["s"] - .1, -6)
t = find("tres vezes", 8)["e"]
for k in range(3): place(fx, "cold_piano_02", t + .25 + k * .55, -16, length=1.0)
t = find("porta da frente", 9)["s"]; place(fx, "door_creak_open", t, -6)
t = find("gritando", 9)["s"]; place(fx, "braam_01", t, -6); cue(t, "glitch")
t = find("sorrindo", 10)["s"]; place(fx, "heartbeat_fast", t - .3, -10, length=5); place(fx, "whispers_layered", t, -16, length=3)
place(fx, "tape_stop_01", P[11]["s"] - 1.2, -8)
t = find("pediu desculpas", 11)["s"]; place(fx, "braam_02", t, -3); place(fx, "tape_tear_04", t, -8); place(fx, "sub_boom_02", t, -4); cue(t, "glitch")
place(bed, "music_box_wind_down", P[12]["s"] + .2, -16)
place(fx, "vhs_static_03", P[12]["e"] + 0.4, -10); place(fx, "tape_tear_05", total - 0.6, -8)

# duck bed under voice (side-chain style, 120 ms attack / 400 ms release)
env = np.abs(voice).max(1); k = int(0.05 * SR)
env = np.convolve(env, np.ones(k) / k, "same")
duck = np.where(env > 0.02, 10 ** (-6 / 20), 1.0)
for i in range(1, len(duck)):  # smooth
    a = 0.0006 if duck[i] < duck[i - 1] else 0.00006
    duck[i] = duck[i - 1] + (duck[i] - duck[i - 1]) * a * 48
mix = voice * 1.0 + bed * 0.55 * duck[:, None] + fx * 0.8
mix = np.tanh(mix * 0.9) / 0.9
pre = PUB / "mix_pre.wav"; sf.write(pre, mix.astype(np.float32), SR)
out = PUB / "mix.wav"
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(pre), "-af",
                "loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.85:level=false", "-ar", str(SR), str(out)], check=True)
pre.unlink()

# ---------- timeline for Remotion ----------
sents = []
for s in timing["sentences"]:
    o = offs[para_of(s["start"])]
    sents.append({"text": s["text"].strip(), "s": round(s["start"] + o, 3), "e": round(s["end"] + o, 3)})
tl = {"fps": FPS, "duration": round(total, 3), "frames": int(round(total * FPS)), "coldOpen": COLD_OPEN,
      "paras": [{"i": p["i"], "s": round(p["s"], 3), "e": round(p["e"], 3)} for p in P],
      "words": [{"w": w["w"], "s": round(w["s"], 3), "e": round(w["e"], 3)} for w in W], "sentences": sents, "cues": sorted(cues, key=lambda c: c["t"])}
src = CORE / "src" / "sombra"
src.mkdir(exist_ok=True)
(src / "timeline.ts").write_text("// generated by videos/sombra-demo/build.py - do not edit\nexport const TL = " + json.dumps(tl) + " as const;\n")
print(f"total {total:.1f}s  frames {tl['frames']}  cues {len(cues)}  -> {out}")
