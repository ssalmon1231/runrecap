#!/usr/bin/env python3
"""
Automated Viral TikTok Video Generator for RunRecap (1080x1920, 30fps, H.264 + AAC).

Pipeline:
1. Synthesizes natural, human-sounding Vietnamese voiceover scene-by-scene using VieNeu-TTS v3 ONNX
   (default voice: 'Hải Đăng', full-sentence prosody with custom English IPA for 'RunRecap', fallback to Google TTS).
2. Locates natural punctuation breath valleys inside each scene to align kinetic karaoke clauses to the millisecond.
3. Aligns `music/tech-house.mp3` so its 30.0s bass drop lands on the exact frame RunRecap smashes the paywall, with dynamic voiceover auto-ducking.
4. Synthesizes custom stereo 48 kHz sound effects (impacts, swooshes, sticker pops, theme clicks, success chimes).
5. Renders deterministic 1080x1920 frames from RunRecap's live card engine (`tools/tiktok_stage.html`) via Headless Chrome CDP + FFmpeg.

Usage:
    python tools/make_tiktok_viral.py
    python tools/make_tiktok_viral.py --voice "Trúc Ly" --speed 1.05
"""

from __future__ import annotations

import argparse
import asyncio
import json
import math
import pathlib
import shutil
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
import wave

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
SR = 48000
MUSIC_DROP_SEC = 30.0  # Exact bass drop timestamp in music/tech-house.mp3

# Custom IPA overrides for VieNeu's sea-g2p so "Run" isn't read as the Vietnamese verb "run" (/zun/)
PHONEME_DICT = {
    "RunRecap": "ɹˈʌn ɹᵻkˈæp",
    "runrecap": "ɹˈʌn ɹᵻkˈæp",
}

# ---------------------------------------------------------------------------
# Viral Script Definition (6 Scenes, 14 Clauses — Hook -> Turn -> Flex -> Viral -> Features -> CTA)
# Word styles: "" = normal white, "hi" = Strava neon orange (#FC4C02), "lime" = electric lime (#C6F432)
# ---------------------------------------------------------------------------
SCENES_SPEC = [
    {
        "id": "hook",
        "title": "Hook: Nỗi đau khóa tổng kết năm",
        "clauses": [
            {
                "tts": "Chạy cả năm trời trên Strava,",
                "words": [
                    ("Chạy", ""), ("cả", ""), ("năm", ""), ("trời", ""),
                    ("trên", ""), ("STRAVA,", "hi"),
                ],
            },
            {
                "tts": "mà cuối năm xem tổng kết lại bắt trả phí?",
                "words": [
                    ("mà", ""), ("cuối", ""), ("năm", ""), ("xem", ""),
                    ("tổng", ""), ("kết", ""), ("lại", ""),
                    ("BẮT", "hi"), ("TRẢ", "hi"), ("PHÍ?!", "hi"),
                ],
            },
        ],
    },
    {
        "id": "turn",
        "title": "Giải pháp miễn phí 3 giây: RunRecap",
        "clauses": [
            {
                "tts": "Khoan mua vội! Chỉ cần thả file zip vào RunRecap,",
                "words": [
                    ("Khoan", "lime"), ("mua!", "lime"),
                    ("Thả", ""), ("file", ""), ("zip", ""), ("vào", ""),
                    ("RUNRECAP", "hi"),
                ],
            },
            {
                "tts": "miễn phí một trăm phần trăm!",
                "words": [
                    ("MIỄN", "lime"), ("PHÍ", "lime"), ("100%", "lime"),
                    ("·", ""), ("Không", ""), ("cần", ""), ("đăng", ""), ("nhập!", ""),
                ],
            },
        ],
    },
    {
        "id": "showcase",
        "title": "Lướt nhanh 10 thẻ Story & Bản đồ GPS",
        "clauses": [
            {
                "tts": "Chưa tới ba giây, nhận trọn mười thẻ story cực cháy:",
                "words": [
                    ("Chưa", ""), ("tới", ""), ("3", "lime"), ("GIÂY", "lime"),
                    ("→", ""), ("10", "hi"), ("THẺ", "hi"), ("STORY", "hi"), ("cực", ""), ("cháy!", ""),
                ],
            },
            {
                "tts": "từ tổng số ki lô mét, bản đồ cung đường dài nhất,",
                "words": [
                    ("Tổng", ""), ("số", ""), ("3.491", "hi"), ("KM", "hi"),
                    ("+", ""), ("Bản", ""), ("đồ", ""), ("GPS", "lime"), ("tự", ""), ("vẽ", ""),
                ],
            },
            {
                "tts": "đến lịch chuỗi ngày tập liên tiếp!",
                "words": [
                    ("Lịch", ""), ("tập", ""), ("365", "lime"), ("NGÀY", "lime"),
                    ("&", ""), ("Chuỗi", ""), ("streak!", "hi"),
                ],
            },
        ],
    },
    {
        "id": "viral_stats",
        "title": "Chỉ số độc lạ kích thích bình luận",
        "clauses": [
            {
                "tts": "Đỉnh nhất là mấy chỉ số độc lạ mà Strava không có:",
                "words": [
                    ("Đỉnh", ""), ("nhất:", ""), ("chỉ", ""), ("số", ""),
                    ("ĐỘC", "hi"), ("LẠ", "hi"), ("Strava", ""), ("không", ""), ("có!", ""),
                ],
            },
            {
                "tts": "xem bạn thuộc hệ Chim Sớm hay Cú Đêm,",
                "words": [
                    ("Bạn", ""), ("hệ", ""), ("CHIM", "lime"), ("SỚM", "lime"),
                    ("hay", ""), ("CÚ", "hi"), ("ĐÊM?", "hi"),
                ],
            },
            {
                "tts": "năm qua đốt bao nhiêu tô phở, chạy bằng mấy lần xuyên Việt!",
                "words": [
                    ("Đốt", ""), ("330", "hi"), ("TÔ", "hi"), ("PHỞ", "hi"),
                    ("·", ""), ("Chạy", ""), ("2×", "lime"), ("XUYÊN", "lime"), ("VIỆT!", "lime"),
                ],
            },
        ],
    },
    {
        "id": "features",
        "title": "5 Theme màu + Xuất MP4 có nhạc + Bảo mật",
        "clauses": [
            {
                "tts": "Đổi năm theme màu một chạm, gắn thêm ảnh cá nhân,",
                "words": [
                    ("Đổi", ""), ("5", "lime"), ("THEME", "lime"), ("MÀU", "lime"),
                    ("1", ""), ("chạm", ""), ("+", ""), ("Ảnh", "hi"), ("cá", "hi"), ("nhân", "hi"),
                ],
            },
            {
                "tts": "rồi tải thẳng video kèm nhạc nền, xử lý ngay trên máy cực bảo mật!",
                "words": [
                    ("Tải", ""), ("VIDEO", "hi"), ("MP4", "hi"), ("+", ""), ("NHẠC", "hi"),
                    ("·", ""), ("Bảo", ""), ("mật", ""), ("100%!", "lime"),
                ],
            },
        ],
    },
    {
        "id": "cta",
        "title": "Kêu gọi hành động & Loop",
        "clauses": [
            {
                "tts": "Vào ngay RunRecap chấm site,",
                "words": [
                    ("Vào", ""), ("ngay:", ""),
                    ("runrecap.site", "lime"),
                ],
            },
            {
                "tts": "làm miễn phí và khoe ngay với hội chạy bộ nhé!",
                "words": [
                    ("Làm", ""), ("MIỄN", "hi"), ("PHÍ", "hi"), ("&", ""),
                    ("gửi", ""), ("ngay", ""), ("cho", ""), ("HỘI", "lime"), ("CHẠY", "lime"), ("BỘ!", "lime"),
                ],
            },
        ],
    },
]


# ---------------------------------------------------------------------------
# Natural Human Voiceover Engine (VieNeu-TTS v3 ONNX + Gentle Condenser Mastering)
# ---------------------------------------------------------------------------
_VIENEU_ENGINE = None


def _get_vieneu():
    global _VIENEU_ENGINE
    if _VIENEU_ENGINE is None:
        from vieneu import Vieneu
        _VIENEU_ENGINE = Vieneu()
    return _VIENEU_ENGINE


async def _try_edge_tts(text: str, out_mp3: pathlib.Path, voice: str = "en-US-BrianMultilingualNeural") -> bool:
    try:
        import edge_tts
        comm = edge_tts.Communicate(text, voice)
        await comm.save(str(out_mp3))
        return out_mp3.exists() and out_mp3.stat().st_size > 512
    except Exception:
        return False


def _fetch_google_tts(text: str, out_mp3: pathlib.Path) -> None:
    params = urllib.parse.urlencode({"ie": "UTF-8", "client": "tw-ob", "tl": "vi", "q": text})
    req = urllib.request.Request(
        f"https://translate.google.com/translate_tts?{params}",
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"},
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = resp.read()
    out_mp3.write_bytes(data)


def _trim_and_level_pcm(pcm: np.ndarray) -> np.ndarray:
    win = int(0.014 * SR)
    if len(pcm) > win * 4:
        abs_env = np.convolve(np.abs(pcm), np.ones(win, dtype=np.float32) / win, mode="same")
        peak = max(float(abs_env.max()), 1e-4)
        active = np.where(abs_env > peak * 0.028)[0]
        if len(active) > 0:
            i0 = max(0, int(active[0]) - int(0.028 * SR))
            i1 = min(len(pcm), int(active[-1]) + int(0.065 * SR))
            pcm = pcm[i0:i1]

    fade = min(int(0.015 * SR), len(pcm) // 4)
    if fade > 4:
        ramp = 0.5 - 0.5 * np.cos(np.linspace(0, math.pi, fade, dtype=np.float32))
        pcm[:fade] *= ramp
        pcm[-fade:] *= ramp[::-1]

    rms = float(np.sqrt(np.mean(pcm ** 2)) + 1e-6)
    pcm = pcm * (0.235 / rms)
    return np.clip(pcm, -0.95, 0.95)


def synthesize_scene_pcm(
    full_text: str,
    tmp_dir: pathlib.Path,
    s_idx: int,
    tts_mode: str,
    voice_name: str,
    speed: float,
) -> np.ndarray:
    raw_audio = tmp_dir / f"scene_{s_idx:02d}.wav"
    used_vieneu = False

    if tts_mode in ("auto", "vieneu"):
        try:
            tts = _get_vieneu()
            v = tts.get_preset_voice(voice_name)
            wav_np = tts.infer(
                full_text,
                voice=v,
                temperature=0.72,
                phoneme_dict=PHONEME_DICT,
            )
            tts.save(wav_np, str(raw_audio))
            used_vieneu = True
        except Exception as exc:
            if tts_mode == "vieneu":
                raise
            print(f"      [warn] VieNeu fallback on scene {s_idx}: {exc}")

    if not used_vieneu:
        raw_audio = tmp_dir / f"scene_{s_idx:02d}.mp3"
        if tts_mode == "edge":
            if not asyncio.run(_try_edge_tts(full_text, raw_audio, voice_name)):
                raise RuntimeError("Edge TTS failed.")
        else:
            _fetch_google_tts(full_text, raw_audio)

    # Gentle studio condenser vocal chain: preserves natural human timbre & breath
    spd = max(0.85, min(1.35, speed))
    af_chain = (
        f"atempo={spd:.3f},"
        "highpass=f=80,"
        "equalizer=f=185:t=q:w=1.1:g=1.3,"
        "equalizer=f=4100:t=q:w=1.2:g=2.0,"
        "acompressor=threshold=-18dB:ratio=2.3:attack=8:release=90:makeup=2.2dB"
    )
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(raw_audio), "-af", af_chain, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True,
        check=True,
    )
    pcm = np.frombuffer(proc.stdout, dtype=np.float32).copy()
    return _trim_and_level_pcm(pcm)


def find_clause_boundaries(pcm: np.ndarray, clause_texts: list[str]) -> list[tuple[float, float]]:
    """
    Splits a single continuous human scene take into exact [start, end] offsets (seconds)
    by finding the natural punctuation breath valleys near syllable-proportional ratios.
    """
    dur = len(pcm) / SR
    k = len(clause_texts)
    if k <= 1:
        return [(0.0, dur)]

    # Smoothed RMS energy envelope (25ms window, 5ms hop)
    hop = int(0.005 * SR)
    win = int(0.025 * SR)
    abs_sq = pcm ** 2
    rms_full = np.sqrt(np.convolve(abs_sq, np.ones(win, dtype=np.float32) / win, mode="same") + 1e-9)
    rms_hop = rms_full[::hop]
    rms_norm = rms_hop / (float(np.percentile(rms_hop, 90)) + 1e-6)
    times = np.arange(len(rms_hop), dtype=np.float32) * (hop / SR)

    # Syllable weights (every space-separated Vietnamese token = 1 syllable; multisyllable English counted fairly)
    weights = []
    for txt in clause_texts:
        w = sum(2.2 if len(tok) >= 7 else 1.0 for tok in txt.split())
        weights.append(max(1.0, w))
    total_w = sum(weights)

    splits = [0.0]
    acc_w = 0.0
    for j in range(k - 1):
        acc_w += weights[j]
        exp_t = (acc_w / total_w) * dur
        lo = max(splits[-1] + 0.40, exp_t - 0.42)
        hi = min(dur - 0.40, exp_t + 0.42)
        mask = (times >= lo) & (times <= hi)
        if np.any(mask):
            cand_t = times[mask]
            cand_cost = rms_norm[mask] + 0.32 * np.abs(cand_t - exp_t)
            best_t = float(cand_t[int(np.argmin(cand_cost))])
        else:
            best_t = exp_t
        splits.append(best_t)
    splits.append(dur)
    return [(splits[i], splits[i + 1]) for i in range(k)]


# ---------------------------------------------------------------------------
# Procedural Stereo SFX (48 kHz)
# ---------------------------------------------------------------------------
def _mix_stereo(dst: np.ndarray, sig: np.ndarray, t_sec: float, gain: float = 1.0, pan: float = 0.0) -> None:
    i0 = int(round(t_sec * SR))
    if i0 < 0:
        sig = sig[-i0:]
        i0 = 0
    if i0 >= dst.shape[0] or len(sig) == 0:
        return
    n = min(len(sig), dst.shape[0] - i0)
    gl = gain * math.sqrt(0.5 * (1.0 - pan))
    gr = gain * math.sqrt(0.5 * (1.0 + pan))
    dst[i0:i0 + n, 0] += sig[:n] * gl
    dst[i0:i0 + n, 1] += sig[:n] * gr


def sfx_impact(dur: float = 0.48) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    freq = 42.0 + 95.0 * np.exp(-t * 24.0)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    sub = np.sin(phase) * np.exp(-t * 6.5)
    rng = np.random.default_rng(42)
    snap = rng.standard_normal(n).astype(np.float32) * np.exp(-t * 55.0) * 0.45
    return (sub * 0.85 + snap).astype(np.float32)


def sfx_stamp() -> np.ndarray:
    n = int(0.24 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    phase = 2.0 * np.pi * np.cumsum(70.0 + 180.0 * np.exp(-t * 45.0)) / SR
    thud = np.sin(phase) * np.exp(-t * 15.0)
    click = np.sin(2.0 * np.pi * 1450.0 * t) * np.exp(-t * 85.0) * 0.35
    return (thud * 0.8 + click).astype(np.float32)


def sfx_swoosh(dur: float = 0.28) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    rng = np.random.default_rng(99)
    noise = rng.standard_normal(n).astype(np.float32)
    env = np.sin(np.pi * (t / dur)) ** 1.6
    sweep = np.sin(2.0 * np.pi * np.cumsum(220.0 + 900.0 * (t / dur)) / SR) * 0.25
    kernel = np.hanning(31).astype(np.float32)
    kernel /= kernel.sum()
    airy = np.convolve(noise, kernel, mode="same")
    return ((airy * 0.65 + sweep) * env).astype(np.float32)


def sfx_pop(freq0: float = 520.0) -> np.ndarray:
    n = int(0.11 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    freq = freq0 * (1.0 + 1.35 * (1.0 - np.exp(-t * 42.0)))
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    env = (1.0 - np.exp(-t * 280.0)) * np.exp(-t * 34.0)
    return (np.sin(phase) * env).astype(np.float32)


def sfx_chime() -> np.ndarray:
    n = int(0.75 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    notes = [1046.5, 1318.5, 1568.0, 2093.0]
    out = np.zeros(n, dtype=np.float32)
    for idx, f in enumerate(notes):
        d = idx * 0.045
        mask = (t >= d).astype(np.float32)
        tm = np.maximum(np.float32(0.0), t - np.float32(d))
        out += (mask * np.sin(np.float32(2.0 * np.pi * f) * tm) * np.exp(-tm * np.float32(5.2)) * np.float32(0.28)).astype(np.float32)
    return out


# ---------------------------------------------------------------------------
# Music Loading, Beat-Drop Alignment & Dynamic Auto-Ducking
# ---------------------------------------------------------------------------
def load_music_stereo(music_path: pathlib.Path, total_dur: float, start_offset: float) -> np.ndarray:
    proc = subprocess.run(
        [
            "ffmpeg", "-v", "error",
            "-ss", f"{max(0.0, start_offset):.4f}",
            "-i", str(music_path),
            "-t", f"{total_dur + 1.0:.4f}",
            "-ac", "2", "-ar", str(SR), "-f", "f32le", "-",
        ],
        capture_output=True,
        check=True,
    )
    raw = np.frombuffer(proc.stdout, dtype=np.float32)
    stereo = raw.reshape(-1, 2).copy()
    target_n = int(round(total_dur * SR))
    if stereo.shape[0] < target_n:
        reps = math.ceil(target_n / max(1, stereo.shape[0]))
        stereo = np.tile(stereo, (reps, 1))
    return stereo[:target_n]


def compute_ducking_gain(voice_mono: np.ndarray, s2_start: float) -> np.ndarray:
    n = len(voice_mono)
    abs_v = np.abs(voice_mono)
    win = int(0.020 * SR)
    smooth_v = np.convolve(abs_v, np.ones(win, dtype=np.float32) / win, mode="same")

    env = np.zeros(n, dtype=np.float32)
    att = math.exp(-1.0 / (0.022 * SR))
    rel = math.exp(-1.0 / (0.280 * SR))
    cur = 0.0
    for i in range(n):
        x = min(1.0, float(smooth_v[i]) * 5.5)
        cur = att * cur + (1.0 - att) * x if x > cur else rel * cur + (1.0 - rel) * x
        env[i] = cur

    gain = 0.43 - 0.24 * np.clip(env, 0.0, 1.0)

    drop_idx = int(round(s2_start * SR))
    punch_w = int(0.32 * SR)
    if 0 < drop_idx < n:
        i1 = min(n, drop_idx + punch_w)
        boost = np.linspace(0.16, 0.0, i1 - drop_idx, dtype=np.float32)
        gain[drop_idx:i1] += boost

    fi = min(int(0.14 * SR), n // 4)
    fo = min(int(0.65 * SR), n // 4)
    gain[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)
    gain[-fo:] *= np.linspace(1.0, 0.12, fo, dtype=np.float32)
    return gain


def write_wav_stereo(path: pathlib.Path, stereo: np.ndarray) -> None:
    pcm16 = (np.clip(stereo, -0.99, 0.99) * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm16.tobytes())


def fmt_srt_time(sec: float) -> str:
    ms = int(round(max(0.0, sec) * 1000))
    h, rem = divmod(ms, 3600000)
    m, rem = divmod(rem, 60000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def write_srt(path: pathlib.Path, clauses: list[dict]) -> None:
    lines = []
    for i, c in enumerate(clauses, 1):
        txt = " ".join(w["text"] for w in c["words"])
        lines.append(f"{i}\n{fmt_srt_time(c['start'])} --> {fmt_srt_time(c['end'])}\n{txt}\n")
    path.write_text("\n".join(lines), encoding="utf-8")


# ---------------------------------------------------------------------------
# Main Orchestrator
# ---------------------------------------------------------------------------
def build_video(
    out_mp4: pathlib.Path,
    tts_mode: str = "auto",
    voice_name: str = "Hải Đăng",
    speed: float = 1.05,
    fps: int = 30,
) -> None:
    music_path = ROOT / "music" / "tech-house.mp3"
    if not music_path.exists():
        raise FileNotFoundError(f"Missing background track: {music_path}")

    with tempfile.TemporaryDirectory(prefix="runrecap_tiktok_") as tmp_str:
        tmp_dir = pathlib.Path(tmp_str)
        print(f"[1/4] Synthesizing natural Vietnamese voiceover (voice='{voice_name}', speed={speed:.2f}x, 6 full-sentence takes)...")

        scene_pcms: list[tuple[float, np.ndarray]] = []
        timeline_scenes: list[dict] = []
        timeline_clauses: list[dict] = []

        cursor = 0.14
        c_idx = 0
        for s_idx, sc in enumerate(SCENES_SPEC):
            sc_visual_start = cursor if s_idx > 0 else 0.0
            clause_texts = [cl["tts"] for cl in sc["clauses"]]
            full_scene_text = " ".join(clause_texts)

            pcm = synthesize_scene_pcm(full_scene_text, tmp_dir, s_idx, tts_mode, voice_name, speed)
            dur = len(pcm) / SR
            rel_bounds = find_clause_boundaries(pcm, clause_texts)

            for cl, (r0, r1) in zip(sc["clauses"], rel_bounds):
                timeline_clauses.append({
                    "index": c_idx,
                    "scene": sc["id"],
                    "tts": cl["tts"],
                    "start": round(cursor + r0, 4),
                    "end": round(cursor + r1, 4),
                    "words": [{"text": w, "style": st} for w, st in cl["words"]],
                })
                c_idx += 1

            scene_pcms.append((cursor, pcm))
            cursor = cursor + dur + 0.22
            sc_end = cursor if s_idx < len(SCENES_SPEC) - 1 else cursor + 0.70
            timeline_scenes.append({
                "id": sc["id"],
                "title": sc["title"],
                "start": round(sc_visual_start, 4),
                "end": round(sc_end, 4),
            })

        total_dur = round(timeline_scenes[-1]["end"], 3)
        total_samples = int(round(total_dur * SR))
        print(f"      Total measured video duration: {total_dur:.2f}s ({math.ceil(total_dur * fps)} frames @ {fps}fps)")

        voice_mono = np.zeros(total_samples, dtype=np.float32)
        for s_audio_start, pcm in scene_pcms:
            i0 = int(round(s_audio_start * SR))
            n = min(len(pcm), total_samples - i0)
            if n > 0:
                voice_mono[i0:i0 + n] += pcm[:n]

        # [2/4] Procedural SFX + Beat-Aligned Tech House Music Mix
        s2_start = timeline_scenes[1]["start"]
        s3_start = timeline_scenes[2]["start"]
        s4_start = timeline_scenes[3]["start"]
        s5_start = timeline_scenes[4]["start"]
        s6_start = timeline_scenes[5]["start"]

        music_offset = max(0.0, MUSIC_DROP_SEC - s2_start)
        print(f"[2/4] Mastering 48kHz stereo audio (Tech House drop synced at t={s2_start:.2f}s, music seek={music_offset:.2f}s)...")

        music_st = load_music_stereo(music_path, total_dur, music_offset)
        duck_gain = compute_ducking_gain(voice_mono, s2_start)
        music_st *= duck_gain[:, None]

        sfx_st = np.zeros((total_samples, 2), dtype=np.float32)
        _mix_stereo(sfx_st, sfx_impact(0.45), 0.0, gain=0.36)
        _mix_stereo(sfx_st, sfx_stamp(), timeline_clauses[1]["start"] - 0.05, gain=0.34)
        _mix_stereo(sfx_st, sfx_stamp(), s2_start - 0.92, gain=0.40)

        _mix_stereo(sfx_st, sfx_impact(0.55), s2_start, gain=0.44)
        _mix_stereo(sfx_st, sfx_swoosh(0.26), s2_start, gain=0.30)
        _mix_stereo(sfx_st, sfx_pop(540.0), s2_start + 1.12, gain=0.34, pan=-0.15)
        _mix_stereo(sfx_st, sfx_chime(), s2_start + 1.55, gain=0.28, pan=0.15)

        c3b = timeline_clauses[5]
        mid3b = c3b["start"] + (c3b["end"] - c3b["start"]) * 0.48
        c3c = timeline_clauses[6]
        for sw_t, pan in [(s3_start, -0.2), (c3b["start"], 0.2), (mid3b, -0.2), (c3c["start"], 0.2)]:
            _mix_stereo(sfx_st, sfx_swoosh(0.24), sw_t, gain=0.28, pan=pan)

        _mix_stereo(sfx_st, sfx_swoosh(0.26), s4_start, gain=0.30)
        c4c_start = timeline_clauses[9]["start"]
        for i, f0 in enumerate([480.0, 600.0, 740.0]):
            _mix_stereo(sfx_st, sfx_pop(f0), c4c_start + i * 0.34, gain=0.38, pan=(-0.2 + i * 0.2))

        _mix_stereo(sfx_st, sfx_swoosh(0.25), s5_start, gain=0.28)
        c5b_start = timeline_clauses[11]["start"]
        span_5a = max(1.2, (c5b_start - s5_start) * 1.05)
        for idx in range(5):
            _mix_stereo(sfx_st, sfx_pop(620.0 + idx * 55.0), s5_start + (idx / 5.0) * span_5a, gain=0.26, pan=0.25)
        _mix_stereo(sfx_st, sfx_chime(), c5b_start + 0.55, gain=0.30)

        _mix_stereo(sfx_st, sfx_swoosh(0.30), s6_start, gain=0.32)
        _mix_stereo(sfx_st, sfx_impact(0.42), s6_start, gain=0.30)

        mix = np.zeros((total_samples, 2), dtype=np.float32)
        mix[:, 0] = voice_mono * 1.15 + music_st[:, 0] + sfx_st[:, 0]
        mix[:, 1] = voice_mono * 1.15 + music_st[:, 1] + sfx_st[:, 1]
        mix = np.tanh(mix * 1.08) * 0.89

        master_wav = tmp_dir / "master_audio.wav"
        write_wav_stereo(master_wav, mix)

        timeline = {
            "fps": fps,
            "totalDuration": total_dur,
            "musicOffset": round(music_offset, 4),
            "coverTime": round(c4c_start + 0.95, 3),
            "scenes": timeline_scenes,
            "clauses": timeline_clauses,
        }
        timeline_json = tmp_dir / "timeline.json"
        timeline_json.write_text(json.dumps(timeline, ensure_ascii=False, indent=2), encoding="utf-8")

        out_mp4.parent.mkdir(parents=True, exist_ok=True)
        srt_path = out_mp4.with_suffix(".srt")
        cover_path = out_mp4.with_name(out_mp4.stem + "-cover.jpg")
        write_srt(srt_path, timeline_clauses)

        # [3/4] Render 1080x1920 frames via Headless Chrome CDP + FFmpeg
        print(f"[3/4] Rendering 1080x1920 @ {fps}fps video via Headless Chrome CDP -> {out_mp4}...")
        renderer_js = ROOT / "tools" / "render_tiktok_frames.mjs"
        subprocess.run(
            [
                "node", str(renderer_js),
                "--timeline", str(timeline_json),
                "--audio", str(master_wav),
                "--out", str(out_mp4),
                "--cover", str(cover_path),
                "--fps", str(fps),
            ],
            check=True,
        )

        # [4/4] Verify streams & loudness with ffprobe
        print("[4/4] Verifying final MP4 streams...")
        probe = subprocess.run(
            ["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(out_mp4)],
            capture_output=True,
            text=True,
            check=True,
        )
        info = json.loads(probe.stdout)
        v_stream = next(s for s in info["streams"] if s["codec_type"] == "video")
        a_stream = next(s for s in info["streams"] if s["codec_type"] == "audio")
        size_mb = int(info["format"]["size"]) / (1024 * 1024)
        print(
            f"Done!\n"
            f"  Video : {out_mp4} ({v_stream['width']}x{v_stream['height']}, {v_stream['codec_name']}, "
            f"{float(info['format']['duration']):.2f}s, {size_mb:.2f} MB)\n"
            f"  Audio : {a_stream['codec_name']} {a_stream['sample_rate']}Hz {a_stream['channels']}ch\n"
            f"  Cover : {cover_path}\n"
            f"  Subs  : {srt_path}"
        )


def main() -> None:
    ap = argparse.ArgumentParser(description="Build viral TikTok 9:16 promo video for RunRecap.")
    ap.add_argument("--out", default=str(ROOT / "assets" / "videos" / "runrecap-tiktok-viral.mp4"), help="Output MP4 path")
    ap.add_argument("--tts", choices=["auto", "vieneu", "gtts", "edge"], default="auto", help="TTS engine (default: auto -> vieneu)")
    ap.add_argument("--voice", default="Hải Đăng", help="VieNeu preset voice name (e.g., 'Hải Đăng', 'Trúc Ly', 'Adam bựa', 'Thiện Minh')")
    ap.add_argument("--speed", type=float, default=1.05, help="Voiceover pacing multiplier (default: 1.05)")
    ap.add_argument("--fps", type=int, default=30, help="Frames per second (default: 30)")
    args = ap.parse_args()

    if not shutil.which("ffmpeg") or not shutil.which("node"):
        print("Error: `ffmpeg` and `node` must be available in PATH.", file=sys.stderr)
        sys.exit(1)

    build_video(
        pathlib.Path(args.out).resolve(),
        tts_mode=args.tts,
        voice_name=args.voice,
        speed=args.speed,
        fps=args.fps,
    )


if __name__ == "__main__":
    main()
