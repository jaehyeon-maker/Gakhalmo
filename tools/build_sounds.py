#!/usr/bin/env python3
"""각할모 몰입 사운드 루프를 다시 만들 때 쓰는 스크립트.

원본은 모두 퍼블릭 도메인(PD mark 1.0) 필드 레코딩이다. 먼저 아래를 받아 이 파일과
같은 폴더(또는 경로를 맞춘 곳)에 둔 뒤 실행한다.

  curl -L -o rain_martinique.mp3 https://archive.org/download/aporee_71056_82869/MartiniqueHeavyRainatBungalows1.mp3
  curl -L -o fp_mierki.mp3       https://archive.org/download/aporee_54707_62564/843ABMIERKIfireplaceinthewoods2114102045438.mp3
  curl -L -o cafe_munich.ogg     https://archive.org/download/aporee_23295_27057/SoundMap2014051127.ogg

결과물: assets/sounds/{rain,fire,cafe}.mp3 (34초 무이음매 루프, 48kHz 스테레오 128kbps)
"""

import subprocess, wave, numpy as np, os, sys

SPECS = [
    # name, src, start, loop_len, crossfade, af_chain
    ("rain", "rain_martinique.mp3", 134, 34, 4.0,
     "highpass=f=55:poles=2,"
     "equalizer=f=260:t=q:w=1.0:g=-1.5,lowshelf=f=150:g=1,"
     "equalizer=f=3200:t=q:w=0.9:g=1.5,"
     "loudnorm=I=-20:TP=-2:LRA=9,aresample=48000"),
    ("fire", "fp_mierki.mp3", 7, 34, 4.0,
     "highpass=f=75:poles=2,"
     "equalizer=f=150:t=q:w=0.9:g=-2.5,lowshelf=f=110:g=1,"
     "equalizer=f=2000:t=q:w=0.8:g=2,highshelf=f=7000:g=-2,"
     "loudnorm=I=-21:TP=-2:LRA=8,aresample=48000"),
    ("cafe", "cafe_munich.ogg", 101, 34, 4.0,
     "highpass=f=95:poles=2,"
     "equalizer=f=250:t=q:w=0.9:g=-2.5,equalizer=f=2500:t=q:w=0.8:g=3,"
     "lowpass=f=12000,highshelf=f=6000:g=-1.5,"
     "loudnorm=I=-22:TP=-3:LRA=8,aresample=48000"),
]

OUT = "../assets/sounds"
os.makedirs(OUT, exist_ok=True)


def run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode != 0:
        print(" ".join(cmd)); print(p.stderr[-3000:]); sys.exit(1)


def read_wav(path):
    w = wave.open(path)
    n, sr, ch = w.getnframes(), w.getframerate(), w.getnchannels()
    x = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
    if ch > 1:
        x = x.reshape(-1, ch)
    return x, sr


def write_wav(path, x, sr):
    w = wave.open(path, "wb")
    w.setnchannels(1 if x.ndim == 1 else x.shape[1])
    w.setsampwidth(2)
    w.setframerate(sr)
    w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
    w.close()


for name, src, start, L, F, af in SPECS:
    raw = f"proc_{name}.wav"
    run(["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-t", str(L + F), "-i", src,
         "-map", "0:a", "-af", af, "-ac", "2", "-ar", "48000", "-c:a", "pcm_s16le", raw])
    x, sr = read_wav(raw)
    total = int(round(L * sr))
    fade = int(round(F * sr))
    seg = x[:total + fade]
    if len(seg) < total + fade:
        raise SystemExit(f"{name}: short read {len(seg)}")
    head = seg[:fade].copy()
    tail = seg[total:total + fade].copy()
    # equal-power crossfade: the tail is folded over the head so the loop closes on itself
    t = np.linspace(0, 1, fade, endpoint=False, dtype=np.float32)[:, None]
    w_in = np.sin(t * np.pi / 2)
    w_out = np.cos(t * np.pi / 2)
    seg[:fade] = head * w_in + tail * w_out
    loop = seg[:total]
    # safety: remove DC and guarantee the seam is continuous
    loop = loop - loop.mean(axis=0, keepdims=True)
    peak = float(np.abs(loop).max())
    if peak > 0.891:  # only ever turn it down; loudness targets stay where loudnorm put them
        loop *= 0.891 / peak
    outwav = f"loop_{name}.wav"
    write_wav(outwav, loop, sr)

    mp3 = os.path.join(OUT, f"{name}.mp3")
    run(["ffmpeg", "-v", "error", "-y", "-i", outwav, "-ac", "2", "-ar", "48000",
         "-c:a", "libmp3lame", "-b:a", "128k", "-write_xing", "1", "-id3v2_version", "0", mp3])

    seam = float(np.abs(loop[-1] - loop[0]).max())
    rms = 20 * np.log10(np.sqrt((loop ** 2).mean()) + 1e-12)
    print(f"{name:5s} dur={total/sr:.2f}s peak={np.abs(loop).max():.3f} ({20*np.log10(np.abs(loop).max()):.1f} dBFS) "
          f"rms={rms:.1f} dBFS seam={seam:.4f} size={os.path.getsize(mp3)/1024:.0f} KB")
