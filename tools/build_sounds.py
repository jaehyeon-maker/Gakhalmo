#!/usr/bin/env python3
"""각할모 몰입 사운드 루프를 다시 만들 때 쓰는 스크립트.

원본은 모두 퍼블릭 도메인(PD mark 1.0 / CC0 1.0) 필드 레코딩이다. 먼저 아래를 받아 이 파일과
같은 폴더(또는 경로를 맞춘 곳)에 둔 뒤 실행한다.

  # v0.3.2 rain — Lithuania, Sirutėnai "rain on leaves" (radio aporee, PD mark 1.0)
  curl -L -o rain_onleaves_lt.wav https://archive.org/download/aporee_66409_76780/rainonleaves01291340.wav
  # v0.4.1 fire — "Close Up Burning Fire" (USC Cinema / Sunset Editorial Collection,
  #               Red Library: Fire, CC0 1.0)
  curl -L -o fire_closeup_burning.wav 'https://archive.org/download/Red_Library_Fire/R09-66-Close%20Up%20Burning%20Fire.wav'
  # (v0.3.2 이전 fire — "Campfire at dusk", Rolley Lake, BC (radio aporee, PD mark 1.0) — v0.4.1 에서 더 이상 쓰지 않는다)
  # curl -L -o fire_campfire.mp3 https://archive.org/download/aporee_51228_58465/20201004RolleyLakePark.mp3
  # cafe (v0.3.1 그대로, 다시 만들 때만)
  curl -L -o cafe_munich.ogg https://archive.org/download/aporee_23295_27057/SoundMap2014051127.ogg

실행: python3 build_sounds.py rain fire        (인자 없으면 rain·fire, cafe 는 --all)
결과물: assets/sounds/{rain,fire,cafe}.mp3 (34초 무이음매 루프, 48kHz 스테레오 128kbps)

v0.3.2 사용자 청감 피드백 반영:
  · rain — 폭우(빗물이 홈통으로 쏟아지던) 소스가 "삼겹살 굽는 소리"처럼 들렸다.
    잎에 떨어지는 잔비 녹음으로 바꾸고, 3.2kHz 프레즌스 부스트를 없애 3kHz 를 살짝 눌렀으며
    200Hz 부근 몸통을 조금 살리고 6kHz 위를 완만하게 굴린다(치찰음 억제).
  · fire — 불꽃/바람 웅웅거림 위주였다. 장작이 타닥거리는 캠프파이어 녹음으로 바꾸고,
    과도음은 살리되 300Hz 의 탁함과 9kHz 위 히스를 조금 눌러 따뜻한 중저역이 살게 한다.
  · 두 트랙 모두 컴프레서로 짓누르지 않는다. 라우드니스는 정적 게인으로 맞추고,
    넘치는 피크만 짧은 리미터로 살짝 잡아 자연스러운 다이내믹을 남긴다.

v0.4.1 모닥불 전면 교체 ("아예 다른 장작 타는 녹음으로 새로 바꿔주세요"):
  · fire — v0.3.2 의 캠프파이어(Campfire at dusk)를 버리고, USC Cinema / Sunset Editorial
    Collection 의 "Red Library: Fire" 중 R09-66 Close Up Burning Fire(CC0 1.0)로 원본을 통째로 바꾼다.
    이 녹음은 120–400Hz 장작 몸통과 1.2–4kHz 타닥임에 에너지가 모여 있고 8kHz 위 히스가 거의 없다.
    65Hz 아래 웅웅거림만 덜어내고 220Hz 몸통과 1.9kHz 타닥임을 살짝 올려 따뜻하고 또렷하게 맞춘 뒤,
    빗소리·카페와 비슷한 -22.5 LUFS 로 정적 게인한다(피크는 리미터 천장 아래라 그대로 남는다).
"""

import subprocess, wave, numpy as np, os, sys, re

SPECS = [
    # name, src, start, loop_len, crossfade, af_chain, target_lufs
    #   target_lufs=None 이면 af_chain 의 loudnorm 이 레벨을 맡는다 (cafe, v0.3.1 그대로)
    ("rain", "rain_onleaves_lt.wav", 105, 34, 4.0,
     "highpass=f=60:poles=2,"
     "lowshelf=f=200:g=1.5,"
     "equalizer=f=3200:t=q:w=1.4:g=-3,"      # 3.2kHz 프레즌스 부스트 대신 완만한 딥 (치찰음 억제)
     "highshelf=f=3000:g=-2,"
     "lowpass=f=5500:poles=1,"
     "aresample=48000", -21.5),
    ("fire", "fire_closeup_burning.wav", 8, 34, 4.0,
     "highpass=f=65:poles=2,"                  # 65Hz 아래 바람·핸들링 웅웅거림 제거
     "lowshelf=f=220:g=1.5,"                   # 장작 타는 따뜻한 몸통
     "equalizer=f=1900:t=q:w=1.0:g=1.5,"       # 타닥거리는 소리를 또렷하게
     "highshelf=f=9000:g=-2,"
     "aresample=48000", -22.5),   # 빗소리(-21.9)·카페(-22.8)와 나란한 체감 음량
    ("cafe", "cafe_munich.ogg", 101, 34, 4.0,
     "highpass=f=95:poles=2,"
     "equalizer=f=250:t=q:w=0.9:g=-2.5,equalizer=f=2500:t=q:w=0.8:g=3,"
     "lowpass=f=12000,highshelf=f=6000:g=-1.5,"
     "loudnorm=I=-22:TP=-3:LRA=8,aresample=48000", None),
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


def measure_lufs(path):
    """EBU R128 통합 라우드니스 — ffmpeg ebur128 요약값."""
    p = subprocess.run(["ffmpeg", "-v", "info", "-i", path, "-af", "ebur128=framelog=quiet",
                        "-f", "null", "-"], capture_output=True, text=True)
    vals = re.findall(r"I:\s*(-?\d+\.?\d*)\s*LUFS", p.stderr)
    return float(vals[-1])


def soft_limit(x, sr, ceiling=0.86, release_ms=150.0, lookahead_ms=5.0):
    """피크만 잡는 리미터. 작은 소리는 손대지 않고, 큰 과도음만 앞을 살짝 내렸다가
    짧게 눌러 준다(즉시 어택 + 느린 릴리즈). 컴프레서처럼 전체를 뭉개지 않는다."""
    n = len(x)
    block = max(1, int(sr * 0.0005))            # 0.5 ms 제어 블록
    nb = n // block
    a = np.abs(x[:nb * block])
    env = a.reshape(nb, block, -1).max(axis=(1, 2)) if a.ndim == 2 else a.reshape(nb, block).max(axis=1)
    env = np.maximum(env, 1e-9)
    # 룩어헤드 창 안의 최대값으로 게인을 미리 내려 둔다
    w = max(1, int(lookahead_ms / 1000.0 * sr / block))
    padded = np.pad(env, (w, w), mode="edge")
    win = np.lib.stride_tricks.sliding_window_view(padded, 2 * w + 1)
    env_win = win.max(axis=1)[:nb]
    gain = np.minimum(1.0, ceiling / env_win)
    a_rel = np.exp(-block / (sr * release_ms / 1000))
    gs = np.empty(nb, dtype=np.float64)
    cur = 1.0
    for i, g in enumerate(gain):
        cur = g if g < cur else a_rel * cur + (1 - a_rel) * g
        gs[i] = cur
    full = np.interp(np.arange(n) / block, np.arange(nb), gs, left=gs[0], right=gs[-1])
    return x * (full[:, None] if x.ndim > 1 else full)


names = [a for a in sys.argv[1:] if not a.startswith("-")]
if "--all" in sys.argv:
    names = [s[0] for s in SPECS]
elif not names:
    names = ["rain", "fire"]

for name, src, start, L, F, af, target in [s for s in SPECS if s[0] in names]:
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
    outwav = f"loop_{name}.wav"

    if target is None:                     # cafe: v0.3.1 과 같은 loudnorm 경로 그대로
        peak = float(np.abs(loop).max())
        if peak > 0.891:
            loop *= 0.891 / peak
        write_wav(outwav, loop, sr)
    else:
        write_wav(outwav, loop, sr)         # 게인 계산용 임시 저장
        gain = 10 ** ((target - measure_lufs(outwav)) / 20)
        loop = soft_limit(loop * gain, sr, ceiling=0.95, release_ms=40)
        write_wav(outwav, loop, sr)

    mp3 = os.path.join(OUT, f"{name}.mp3")
    run(["ffmpeg", "-v", "error", "-y", "-i", outwav, "-ac", "2", "-ar", "48000",
         "-c:a", "libmp3lame", "-b:a", "128k", "-write_xing", "1", "-id3v2_version", "0", mp3])

    seam = float(np.abs(loop[-1] - loop[0]).max())
    rms = 20 * np.log10(np.sqrt((loop ** 2).mean()) + 1e-12)
    print(f"{name:5s} src={src} start={start}s dur={total/sr:.2f}s "
          f"peak={20*np.log10(np.abs(loop).max()):.1f} dBFS rms={rms:.1f} dBFS "
          f"lufs={measure_lufs(mp3):.1f} seam={seam:.4f} size={os.path.getsize(mp3)/1024:.0f} KB")
