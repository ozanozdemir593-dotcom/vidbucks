#!/usr/bin/env python
"""Turn an external voice-over (one file per paragraph, or one joined file + paragraph starts) into the
timing.json + narration.wav that build.py expects. Word times come from faster-whisper and are aligned to the
script's own words (difflib), so cue words keep the script's spelling even when Whisper hears them differently.
  python videos/sombra-demo/prep_voice.py --lines l01.mp3 l02.mp3 ...   (run from core/, one file per paragraph)"""
import argparse, difflib, json, pathlib, subprocess, tempfile, unicodedata
import numpy as np
import soundfile as sf

CORE = pathlib.Path(__file__).resolve().parents[2]
VID = CORE / "videos" / "sombra-demo"
PUB = CORE / "public" / "videos" / "sombra-demo"
SR = 48000
GAP = 1.0

ap = argparse.ArgumentParser()
ap.add_argument("--lines", nargs="+", required=True, help="one audio file per script paragraph, in order")
a = ap.parse_args()

paras_txt = [p.strip() for p in (VID / "script.txt").read_text().strip().split("\n\n")]
if len(paras_txt) != len(a.lines):
    raise SystemExit(f"{len(a.lines)} audio files for {len(paras_txt)} paragraphs")

def norm(w): return unicodedata.normalize("NFD", w.lower()).encode("ascii", "ignore").decode().strip(".,;:!?…\"'[]")

def load(path):
    with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", str(SR), tmp.name], check=True)
        x, _ = sf.read(tmp.name)
    # trim leading/trailing silence (keep 60 ms)
    thr = 10 ** (-45 / 20); idx = np.where(np.abs(x) > thr)[0]
    if len(idx): x = x[max(0, idx[0] - int(.06 * SR)): idx[-1] + int(.12 * SR)]
    return x

from faster_whisper import WhisperModel
model = WhisperModel("small", device="cpu", compute_type="int8")

out, t, paras, words, sents = [], 0.0, [], [], []
for i, (txt, f) in enumerate(zip(paras_txt, a.lines)):
    x = load(f)
    with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
        sf.write(tmp.name, x, SR)
        segs, _ = model.transcribe(tmp.name, language="pt", word_timestamps=True)
        hw = [w for s in segs for w in (s.words or [])]
    heard = [norm(w.word.strip()) for w in hw]
    sw = txt.replace("[whispers]", "").split()
    want = [norm(w) for w in sw]
    sm = difflib.SequenceMatcher(a=want, b=heard, autojunk=False)
    times = [None] * len(sw)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal" or (tag == "replace" and i2 - i1 == j2 - j1):
            for k in range(i2 - i1): times[i1 + k] = (hw[j1 + k].start, hw[j1 + k].end)
    # fill gaps by interpolation
    known = [k for k, v in enumerate(times) if v]
    for k in range(len(times)):
        if times[k] is None:
            prev = max([j for j in known if j < k], default=None); nxt = min([j for j in known if j > k], default=None)
            s0 = times[prev][1] if prev is not None else 0.0
            s1 = times[nxt][0] if nxt is not None else len(x) / SR
            times[k] = (s0, max(s0 + 0.05, s1))
    matched = len(known) / max(1, len(sw))
    print(f"para {i + 1:2d}: {len(x) / SR:5.1f}s  words matched {matched:.0%}  heard: {' '.join(w.word.strip() for w in hw)}")
    for w, (s, e) in zip(sw, times): words.append({"w": w, "s": round(t + s, 3), "e": round(t + e, 3)})
    paras.append({"start": round(t, 3), "end": round(t + len(x) / SR, 3)})
    sents.append({"text": txt.replace("[whispers]", "").strip(), "start": round(t, 3), "end": round(t + len(x) / SR, 3)})
    out.append(x); out.append(np.zeros(int(GAP * SR)))
    t += len(x) / SR + GAP

audio = np.concatenate(out[:-1])
PUB.mkdir(parents=True, exist_ok=True)
sf.write(PUB / "narration.wav", audio, SR, subtype="PCM_24")
(VID / "timing.json").write_text(json.dumps({"duration": round(len(audio) / SR, 3), "paras": paras, "sentences": sents, "words": words}, ensure_ascii=False, indent=1))
print(f"narration {len(audio) / SR:.1f}s -> {PUB / 'narration.wav'}")
