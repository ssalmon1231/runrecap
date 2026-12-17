#!/usr/bin/env python3
"""
Automated Viral TikTok Video #2 Generator for RunRecap:
"Cách lấy file zip Strava trong 25 giây (làm được cả trên điện thoại)" — Save-Optimized Reply-to-Comment Tutorial.

Outputs:
  - assets/videos/runrecap-tiktok-video2-guide.mp4 (1080x1920, 30fps, H.264 + AAC 48kHz)
  - assets/videos/runrecap-tiktok-video2-guide-cover.jpg
  - assets/videos/runrecap-tiktok-video2-guide.srt

Usage:
    python tools/make_tiktok_video2.py
    python tools/make_tiktok_video2.py --voice "Trúc Ly" --speed 1.07
"""

from __future__ import annotations

import argparse
import json
import math
import pathlib
import shutil
import subprocess
import sys
import tempfile

import numpy as np

# Reuse audio DSP, VieNeu voice engine, SFX, ducking, and WAV/SRT helpers from make_tiktok_viral.py
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import make_tiktok_viral as base

ROOT = base.ROOT
SR = base.SR
MUSIC_DROP_SEC = 30.0

# Ensure "Run" / "RunRecap" always uses crisp English /ɹˈʌn/
base.PHONEME_DICT.update({
    "Run": "ɹˈʌn",
    "run": "ɹˈʌn",
    "RunRecap": "ɹˈʌn ɹᵻkˈæp",
    "runrecap": "ɹˈʌn ɹᵻkˈæp",
})

SCENES_VIDEO2 = [
    {
        "id": "hook",
        "title": "Hook: Trả lời comment — Đừng mở App Strava, mở Web!",
        "clauses": [
            {
                "tts": "Mở app Strava trên điện thoại tìm cả ngày cũng không thấy nút tải dữ liệu đâu!",
                "words": [
                    ("Mở", ""), ("APP", "hi"), ("STRAVA", "hi"), ("tìm", ""), ("cả", ""), ("ngày", ""),
                    ("không", ""), ("thấy", ""), ("nút", ""), ("tải?!", "hi"),
                ],
            },
            {
                "tts": "Lưu ngay video này lại, mình chỉ cách lấy file zip trong hai mươi lăm giây nhé!",
                "words": [
                    ("🔖", ""), ("LƯU", "lime"), ("VIDEO", "lime"), ("LẠI", "lime"),
                    ("·", ""), ("Lấy", ""), ("file", ""), ("zip", ""), ("trong", ""), ("25", "hi"), ("GIÂY!", "hi"),
                ],
            },
        ],
    },
    {
        "id": "step1",
        "title": "Bước 1: Mở Safari/Chrome gõ strava.com/account",
        "clauses": [
            {
                "tts": "Bước một: mở trình duyệt Safari hoặc Chrome, gõ thẳng strava chấm com gạch chéo account,",
                "words": [
                    ("Bước", "lime"), ("1:", "lime"), ("Mở", ""), ("Safari/Chrome", ""),
                    ("→", ""), ("strava.com/account", "hi"),
                ],
            },
            {
                "tts": "nhớ đăng nhập trên web chứ đừng để nó tự nhảy sang app nha!",
                "words": [
                    ("Đăng", ""), ("nhập", ""), ("trên", ""), ("WEB", "lime"),
                    ("·", ""), ("Đừng", ""), ("nhảy", ""), ("sang", ""), ("App!", "hi"),
                ],
            },
        ],
    },
    {
        "id": "step2",
        "title": "Bước 2: Kéo xuống bấm Get Started -> Request download",
        "clauses": [
            {
                "tts": "Bước hai: kéo xuống gần cuối trang, ở mục Download your account bấm Get Started,",
                "words": [
                    ("Bước", "lime"), ("2:", "lime"), ("Kéo", ""), ("xuống", ""), ("cuối", ""),
                    ("→", ""), ("Bấm", ""), ("Get", "hi"), ("Started", "hi"),
                ],
            },
            {
                "tts": "rồi bấm tiếp nút Request download để Strava gửi dữ liệu về mail!",
                "words": [
                    ("Bấm", ""), ("tiếp", ""), ("Request", "lime"), ("download", "lime"),
                    ("→", ""), ("Chờ", ""), ("Strava", ""), ("gửi", ""), ("Email!", "hi"),
                ],
            },
        ],
    },
    {
        "id": "step3",
        "title": "Bước 3: Mở Email từ Strava bấm Tải tệp lưu trữ xuống",
        "clauses": [
            {
                "tts": "Bước ba: mở email từ Strava, bấm nút màu cam Tải tệp lưu trữ xuống,",
                "words": [
                    ("Bước", "lime"), ("3:", "lime"), ("Mở", ""), ("Email", ""), ("Strava", ""),
                    ("→", ""), ("Tải", "hi"), ("tệp", "hi"), ("lưu", "hi"), ("trữ", "hi"),
                ],
            },
            {
                "tts": "là có ngay file zip trong máy, giữ nguyên không cần giải nén!",
                "words": [
                    ("Có", ""), ("ngay", ""), ("FILE", "lime"), ("ZIP", "lime"),
                    ("·", ""), ("KHÔNG", "hi"), ("CẦN", "hi"), ("giải", ""), ("nén!", ""),
                ],
            },
        ],
    },
    {
        "id": "step4",
        "title": "Bước 4: Thả vào runrecap.site -> 10 thẻ Story + Nhắc Lưu Video",
        "clauses": [
            {
                "tts": "Bước cuối: vào Run Recap chấm site, chọn file zip vừa tải là ba giây ra đủ mười thẻ story cực cháy!",
                "words": [
                    ("Bước", "lime"), ("4:", "lime"), ("Vào", ""), ("runrecap.site", "hi"),
                    ("→", ""), ("Ra", ""), ("ngay", ""), ("10", "lime"), ("THẺ", "lime"), ("STORY!", "lime"),
                ],
            },
            {
                "tts": "Nhớ lưu video lại để lát có mail từ Strava mở ra làm miễn phí ngay nhé!",
                "words": [
                    ("🔖", ""), ("Nhớ", ""), ("LƯU", "lime"), ("VIDEO", "lime"),
                    ("để", ""), ("có", ""), ("mail", ""), ("là", ""), ("làm", ""), ("MIỄN", "hi"), ("PHÍ", "hi"), ("ngay!", ""),
                ],
            },
        ],
    },
]


def build_video2(
    out_mp4: pathlib.Path,
    tts_mode: str = "vieneu",
    voice_name: str = "Hải Đăng",
    speed: float = 1.07,
    fps: int = 30,
) -> None:
    music_path = ROOT / "music" / "tech-house.mp3"
    if not music_path.exists():
        raise FileNotFoundError(f"Missing background track: {music_path}")

    with tempfile.TemporaryDirectory(prefix="runrecap_tiktok_v2_") as tmp_str:
        tmp_dir = pathlib.Path(tmp_str)
        print(f"[1/4] Synthesizing Video #2 voiceover (voice='{voice_name}', speed={speed:.2f}x, 5 tutorial scenes)...")

        scene_pcms: list[tuple[float, np.ndarray]] = []
        timeline_scenes: list[dict] = []
        timeline_clauses: list[dict] = []

        cursor = 0.14
        c_idx = 0
        for s_idx, sc in enumerate(SCENES_VIDEO2):
            sc_visual_start = cursor if s_idx > 0 else 0.0
            clause_texts = [cl["tts"] for cl in sc["clauses"]]
            full_scene_text = " ".join(clause_texts)

            pcm = base.synthesize_scene_pcm(full_scene_text, tmp_dir, s_idx, tts_mode, voice_name, speed)
            dur = len(pcm) / SR
            rel_bounds = base.find_clause_boundaries(pcm, clause_texts)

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
            cursor = cursor + dur + 0.20
            sc_end = cursor if s_idx < len(SCENES_VIDEO2) - 1 else cursor + 0.70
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

        s2_start = timeline_scenes[1]["start"]
        s3_start = timeline_scenes[2]["start"]
        s4_start = timeline_scenes[3]["start"]
        s5_start = timeline_scenes[4]["start"]

        music_offset = max(0.0, MUSIC_DROP_SEC - s2_start)
        print(f"[2/4] Mastering 48kHz stereo audio (Tech House drop synced at Step 1 t={s2_start:.2f}s)...")

        music_st = base.load_music_stereo(music_path, total_dur, music_offset)
        duck_gain = base.compute_ducking_gain(voice_mono, s2_start)
        music_st *= duck_gain[:, None]

        sfx_st = np.zeros((total_samples, 2), dtype=np.float32)
        # Scene 1: Reply sticker pop, app red slash stamp, save banner pop
        base._mix_stereo(sfx_st, base.sfx_pop(580.0), 0.02, gain=0.34)
        base._mix_stereo(sfx_st, base.sfx_stamp(), 0.48, gain=0.34, pan=-0.2)
        base._mix_stereo(sfx_st, base.sfx_pop(680.0), timeline_clauses[1]["start"] - 0.05, gain=0.36)

        # Scene 2 (Step 1): Beat drop impact + swoosh + tip pop
        base._mix_stereo(sfx_st, base.sfx_impact(0.52), s2_start, gain=0.42)
        base._mix_stereo(sfx_st, base.sfx_swoosh(0.26), s2_start, gain=0.30)
        base._mix_stereo(sfx_st, base.sfx_pop(640.0), timeline_clauses[3]["start"] - 0.1, gain=0.32)

        # Scene 3 (Step 2): Get Started tap + Request download tap + chime
        base._mix_stereo(sfx_st, base.sfx_swoosh(0.25), s3_start, gain=0.28)
        c3b_start = timeline_clauses[5]["start"]
        dur_3a = c3b_start - s3_start
        dur_3b = s4_start - c3b_start
        base._mix_stereo(sfx_st, base.sfx_pop(560.0), s3_start + dur_3a * 0.60, gain=0.38)
        base._mix_stereo(sfx_st, base.sfx_swoosh(0.22), c3b_start, gain=0.26, pan=0.2)
        base._mix_stereo(sfx_st, base.sfx_pop(660.0), c3b_start + dur_3b * 0.50, gain=0.38)
        base._mix_stereo(sfx_st, base.sfx_chime(), c3b_start + dur_3b * 0.58, gain=0.28)

        # Scene 4 (Step 3): Email download tap + zip ready toast chime
        base._mix_stereo(sfx_st, base.sfx_swoosh(0.25), s4_start, gain=0.28)
        dur_4 = s5_start - s4_start
        base._mix_stereo(sfx_st, base.sfx_pop(580.0), s4_start + dur_4 * 0.39, gain=0.38)
        base._mix_stereo(sfx_st, base.sfx_chime(), s4_start + dur_4 * 0.46, gain=0.28)

        # Scene 5 (Step 4): runrecap.site 100% + 5-card fan burst
        base._mix_stereo(sfx_st, base.sfx_swoosh(0.26), s5_start, gain=0.30)
        c5b_start = timeline_clauses[9]["start"]
        base._mix_stereo(sfx_st, base.sfx_chime(), s5_start + (c5b_start - s5_start) * 0.62, gain=0.30)
        base._mix_stereo(sfx_st, base.sfx_impact(0.42), c5b_start, gain=0.34)
        base._mix_stereo(sfx_st, base.sfx_swoosh(0.28), c5b_start, gain=0.30)

        mix = np.zeros((total_samples, 2), dtype=np.float32)
        mix[:, 0] = voice_mono * 1.15 + music_st[:, 0] + sfx_st[:, 0]
        mix[:, 1] = voice_mono * 1.15 + music_st[:, 1] + sfx_st[:, 1]
        mix = np.tanh(mix * 1.08) * 0.89

        master_wav = tmp_dir / "master_audio.wav"
        base.write_wav_stereo(master_wav, mix)

        timeline = {
            "fps": fps,
            "totalDuration": total_dur,
            "musicOffset": round(music_offset, 4),
            "coverTime": round(timeline_clauses[1]["start"] + 0.45, 3),  # Reply comment + App vs Web + Save banner!
            "scenes": timeline_scenes,
            "clauses": timeline_clauses,
        }
        timeline_json = tmp_dir / "timeline.json"
        timeline_json.write_text(json.dumps(timeline, ensure_ascii=False, indent=2), encoding="utf-8")

        out_mp4.parent.mkdir(parents=True, exist_ok=True)
        srt_path = out_mp4.with_suffix(".srt")
        cover_path = out_mp4.with_name(out_mp4.stem + "-cover.jpg")
        base.write_srt(srt_path, timeline_clauses)

        print(f"[3/4] Rendering 1080x1920 @ {fps}fps Video #2 via Headless Chrome CDP -> {out_mp4}...")
        renderer_js = ROOT / "tools" / "render_tiktok_frames.mjs"
        subprocess.run(
            [
                "node", str(renderer_js),
                "--stage", "tools/tiktok_guide_stage.html",
                "--timeline", str(timeline_json),
                "--audio", str(master_wav),
                "--out", str(out_mp4),
                "--cover", str(cover_path),
                "--fps", str(fps),
            ],
            check=True,
        )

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
    ap = argparse.ArgumentParser(description="Build viral TikTok Video #2 (Strava Zip Export Guide) for RunRecap.")
    ap.add_argument(
        "--out",
        default=str(ROOT / "assets" / "videos" / "runrecap-tiktok-video2-guide.mp4"),
        help="Output MP4 path",
    )
    ap.add_argument("--tts", choices=["auto", "vieneu", "gtts", "edge"], default="vieneu", help="TTS engine")
    ap.add_argument("--voice", default="Hải Đăng", help="VieNeu preset voice name")
    ap.add_argument("--speed", type=float, default=1.07, help="Voiceover pacing multiplier (default: 1.07)")
    ap.add_argument("--fps", type=int, default=30, help="Frames per second (default: 30)")
    args = ap.parse_args()

    if not shutil.which("ffmpeg") or not shutil.which("node"):
        print("Error: `ffmpeg` and `node` must be available in PATH.", file=sys.stderr)
        sys.exit(1)

    build_video2(
        pathlib.Path(args.out).resolve(),
        tts_mode=args.tts,
        voice_name=args.voice,
        speed=args.speed,
        fps=args.fps,
    )


if __name__ == "__main__":
    main()
