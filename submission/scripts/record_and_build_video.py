import os
import re
import shutil
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import imageio_ffmpeg
from playwright.sync_api import sync_playwright

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
BASE_URL = "http://localhost:5173"
BRAVE_PATH = "/usr/bin/brave-browser"

OUT_DIR = Path("submission/video")
RAW_DIR = OUT_DIR / "raw_clips"
TEMP_DIR = OUT_DIR / "tmp_segments"
RAW_DIR.mkdir(parents=True, exist_ok=True)
TEMP_DIR.mkdir(parents=True, exist_ok=True)

FINAL_MP4 = OUT_DIR / "EduPredict_Final_Project_Demonstration.mp4"
SRT_PATH = OUT_DIR / "subtitles.srt"


def get_font(size: int, bold: bool = False):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for c in candidates:
        if os.path.exists(c):
            return ImageFont.truetype(c, size)
    return ImageFont.load_default()


def make_card_png(path: Path, tag: str, title: str, subtitle: str, footer: str):
    img = Image.new("RGB", (1280, 720), (13, 21, 38))
    draw = ImageDraw.Draw(img)
    # Left accent bar
    draw.rectangle([0, 0, 22, 720], fill=(37, 99, 235))
    draw.rectangle([22, 0, 28, 720], fill=(5, 150, 105))

    f_tag = get_font(22, bold=True)
    f_title = get_font(56, bold=True)
    f_sub = get_font(28, bold=False)
    f_foot = get_font(20, bold=False)

    draw.text((90, 180), tag, fill=(110, 231, 183), font=f_tag)
    draw.text((90, 230), title, fill=(255, 255, 255), font=f_title)
    draw.text((90, 325), subtitle, fill=(147, 197, 253), font=f_sub)
    draw.text((90, 620), footer, fill=(148, 163, 184), font=f_foot)
    img.save(str(path))


def make_lower_third_png(path: Path, label: str, sublabel: str):
    img = Image.new("RGBA", (1280, 720), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    # Subtle lower-third pill at bottom-left
    draw.rounded_rectangle([28, 626, 620, 696], radius=12, fill=(13, 21, 38, 215), outline=(37, 99, 235, 230), width=2)
    draw.rectangle([28, 626, 36, 696], fill=(5, 150, 105, 255))
    f_lbl = get_font(20, bold=True)
    f_sub = get_font(15, bold=False)
    draw.text((52, 636), label, fill=(255, 255, 255, 255), font=f_lbl)
    draw.text((52, 666), sublabel, fill=(147, 197, 253, 255), font=f_sub)
    img.save(str(path))


def get_duration(video_path: Path) -> float:
    res = subprocess.run([FFMPEG, "-i", str(video_path)], capture_output=True, text=True)
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+\.\d+)", res.stderr)
    if not m:
        return 0.0
    h, mins, secs = int(m.group(1)), int(m.group(2)), float(m.group(3))
    return h * 3600 + mins * 60 + secs


def png_to_mp4(png_path: Path, out_mp4: Path, seconds: int = 5):
    subprocess.run([
        FFMPEG, "-y", "-loop", "1", "-i", str(png_path),
        "-t", str(seconds), "-r", "25",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-vf", "scale=1280:720",
        str(out_mp4)
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def transcode_with_overlay(webm_path: Path, overlay_png: Path, out_mp4: Path):
    subprocess.run([
        FFMPEG, "-y", "-i", str(webm_path), "-i", str(overlay_png),
        "-filter_complex", "[0:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,fps=25[base];[base][1:v]overlay=0:0",
        "-c:v", "libx264", "-preset", "fast", "-crf", "22", "-pix_fmt", "yuv420p",
        str(out_mp4)
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def do_login(page, username, password):
    page.goto(BASE_URL, wait_until="domcontentloaded")
    page.wait_for_timeout(1200)
    btn = page.locator("button:has-text('Sign in'), a:has-text('Sign in')").first
    if btn.is_visible():
        btn.click()
        page.wait_for_timeout(800)
    page.locator("input[placeholder*='STU1000'], input[type='text']").first.fill(username)
    page.locator("input[type='password']").first.fill(password)
    page.wait_for_timeout(500)
    page.locator("button[type='submit']").first.click()
    page.wait_for_timeout(2000)


def record_clip(p, name: str, actions_fn):
    clip_dir = RAW_DIR / name
    if clip_dir.exists():
        shutil.rmtree(clip_dir)
    clip_dir.mkdir(parents=True, exist_ok=True)
    browser = p.chromium.launch(
        executable_path=BRAVE_PATH,
        headless=True,
        args=["--no-sandbox", "--disable-gpu"],
    )
    context = browser.new_context(
        viewport={"width": 1280, "height": 720},
        record_video_dir=str(clip_dir),
        record_video_size={"width": 1280, "height": 720},
    )
    page = context.new_page()
    actions_fn(page)
    video_path = Path(page.video.path())
    context.close()
    browser.close()
    return video_path


def clip1_landing_and_auth(page):
    page.goto(BASE_URL, wait_until="domcontentloaded")
    page.wait_for_timeout(3000)
    # Scroll smoothly to show live simulator
    page.evaluate("window.scrollTo({top: 420, behavior: 'smooth'})")
    page.wait_for_timeout(3500)
    # Toggle theme
    theme_btn = page.locator("button[aria-label*='theme' i], button[title*='theme' i], button[aria-label*='light' i], button[aria-label*='dark' i]").first
    if theme_btn.is_visible():
        theme_btn.click()
        page.wait_for_timeout(2500)
        theme_btn.click()
        page.wait_for_timeout(1500)
    page.evaluate("window.scrollTo({top: 0, behavior: 'smooth'})")
    page.wait_for_timeout(1500)
    # Open Sign In screen
    page.locator("button:has-text('Sign in'), a:has-text('Sign in')").first.click()
    page.wait_for_timeout(3000)
    # Show Create Account tab briefly
    page.locator("button:has-text('Create account')").first.click()
    page.wait_for_timeout(3000)


def clip2_admin_switcher_and_kpis(page):
    do_login(page, "admin", "admin123")
    page.wait_for_timeout(2500)
    page.locator("[role='button']:has-text('Karachi Model Collegiate'), button:has-text('Karachi Model Collegiate')").first.click()
    page.wait_for_timeout(3500)
    page.evaluate("window.scrollTo({top: 450, behavior: 'smooth'})")
    page.wait_for_timeout(3500)
    page.evaluate("window.scrollTo({top: 850, behavior: 'smooth'})")
    page.wait_for_timeout(4000)


def clip3_admin_students_chat_alerts(page):
    do_login(page, "admin", "admin123")
    page.locator("[role='button']:has-text('Karachi Model Collegiate'), button:has-text('Karachi Model Collegiate')").first.click()
    page.wait_for_timeout(1800)
    page.locator("nav button:has-text('All Students'), aside button:has-text('All Students')").first.click()
    page.wait_for_timeout(2500)
    row = page.locator("table tbody tr").first
    if row.is_visible():
        row.click()
        page.wait_for_timeout(3500)
        page.keyboard.press("Escape")
        page.wait_for_timeout(1000)
    page.locator("nav button:has-text('Messages'), aside button:has-text('Messages')").first.click()
    page.wait_for_timeout(3500)
    page.locator("nav button:has-text('Notifications'), aside button:has-text('Notifications')").first.click()
    page.wait_for_timeout(3000)


def clip4_teacher_whatif(page):
    do_login(page, "TCH100", "teacher123")
    page.wait_for_timeout(3000)
    page.locator("nav button:has-text('What-If Calculators'), aside button:has-text('What-If Calculators')").first.click()
    page.wait_for_timeout(3500)
    # Adjust first range slider if visible
    slider = page.locator("input[type='range']").first
    if slider.is_visible():
        slider.fill("92")
        page.wait_for_timeout(2500)
    page.evaluate("window.scrollTo({top: 350, behavior: 'smooth'})")
    page.wait_for_timeout(3500)


def clip5_student_portal(page):
    do_login(page, "STU1000", "student123")
    page.wait_for_timeout(4000)
    page.locator("nav button:has-text('What-If Calculators'), aside button:has-text('What-If Calculators')").first.click()
    page.wait_for_timeout(4000)
    page.evaluate("window.scrollTo({top: 300, behavior: 'smooth'})")
    page.wait_for_timeout(3000)


def clip6_analyst_intelligence(page):
    do_login(page, "ANL100", "analyst123")
    page.wait_for_timeout(3500)
    page.locator("nav button:has-text('Model Lab'), aside button:has-text('Model Lab')").first.click()
    page.wait_for_timeout(4000)
    page.locator("nav button:has-text('Cohorts'), aside button:has-text('Cohorts')").first.click()
    page.wait_for_timeout(3500)
    page.locator("nav button:has-text('Progress & Risk Trends'), aside button:has-text('Progress & Risk Trends')").first.click()
    page.wait_for_timeout(3500)


def fmt_srt_time(seconds: float) -> str:
    ms = int(round((seconds - int(seconds)) * 1000))
    total = int(seconds)
    s = total % 60
    m = (total // 60) % 60
    h = total // 3600
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def main():
    segments_spec = [
        ("00_title", None, None,
         "Welcome to EduPredict, an institution-centric Big Data and Machine Learning academic intelligence platform."),
        ("01_landing", clip1_landing_and_auth, ("01  Public Landing & Auth", "Live Risk Simulator, Dark/Light UI & Institution Signup"),
         "Visitors can test the live dropout risk simulator, toggle themes, and sign in or register under their institution."),
        ("02_admin_kpis", clip2_admin_switcher_and_kpis, ("02  School Admin Dashboard", "Institution Switcher (INST-101) & Course Demand Forecast"),
         "School Admin selects Karachi Model Collegiate (INST-101) to view KPIs, risk distributions, and Course Demand Forecast."),
        ("03_admin_collab", clip3_admin_students_chat_alerts, ("03  Students, Chat & Alerts", "Student Detail Modal, WhatsApp-Style Chat & Notifications"),
         "Admins inspect individual student profiles, moderate WhatsApp-style direct and group chats, and review notifications."),
        ("04_teacher", clip4_teacher_whatif, ("04  Class Teacher Workspace", "Scoped Roster & Plain-English What-If Calculators"),
         "Class Teacher TCH100 views only their assigned class and uses plain-English What-If calculators for early intervention."),
        ("05_student", clip5_student_portal, ("05  Student Portal", "Personal Academic Snapshot & What-If GPA Calculator"),
         "Student STU1000 checks their institution, class, teacher, and GPA snapshot, and simulates next-term GPA gains."),
        ("06_analyst", clip6_analyst_intelligence, ("06  Data Analyst Intelligence", "Cohort Overview, Model Lab (75.8% / 0.889 R2) & Trends"),
         "Data Analyst ANL100 explores cohort comparisons, risk trends, and Model Lab metrics across all four ML models."),
        ("07_closing", None, None,
         "EduPredict combines Hadoop HDFS, Impala, PySpark, MongoDB, and 53 passing tests. Thank you for watching."),
    ]

    title_png = TEMP_DIR / "00_title.png"
    closing_png = TEMP_DIR / "07_closing.png"
    make_card_png(
        title_png,
        "APTECH ADSE II BIG DATA ePROJECT",
        "EduPredict",
        "Academic Big Data & Predictive ML Intelligence Platform",
        "Authored by Muhammad Habban Madani  |  2 Institutions  |  100 Students  |  4 ML Models",
    )
    make_card_png(
        closing_png,
        "VERIFIED SUBMISSION SUMMARY",
        "Thank You",
        "53/53 Backend Tests  |  Clean Vite Build  |  4 Role-Scoped Portals",
        "Hadoop HDFS  |  Apache Impala  |  PySpark  |  MongoDB  |  Flask  |  React",
    )

    mp4_parts = []
    with sync_playwright() as p:
        for seg_id, fn, overlay_info, _ in segments_spec:
            out_mp4 = TEMP_DIR / f"{seg_id}.mp4"
            if seg_id == "00_title":
                png_to_mp4(title_png, out_mp4, seconds=6)
            elif seg_id == "07_closing":
                png_to_mp4(closing_png, out_mp4, seconds=6)
            else:
                webm = record_clip(p, seg_id, fn)
                ov_png = TEMP_DIR / f"{seg_id}_ov.png"
                make_lower_third_png(ov_png, overlay_info[0], overlay_info[1])
                transcode_with_overlay(webm, ov_png, out_mp4)
            mp4_parts.append(out_mp4)
            print(f"Prepared segment {out_mp4} ({get_duration(out_mp4):.2f}s)")

    # Build subtitles.srt from exact segment durations
    srt_lines = []
    t_cursor = 0.0
    for idx, (seg_id, _, _, sub_text) in enumerate(segments_spec, start=1):
        dur = get_duration(TEMP_DIR / f"{seg_id}.mp4")
        start_s = t_cursor + 0.3
        end_s = max(start_s + 1.0, t_cursor + dur - 0.3)
        srt_lines.append(f"{idx}\n{fmt_srt_time(start_s)} --> {fmt_srt_time(end_s)}\n{sub_text}\n")
        t_cursor += dur

    SRT_PATH.write_text("\n".join(srt_lines), encoding="utf-8")
    print(f"Wrote {SRT_PATH} (total duration ~{t_cursor:.2f}s)")

    # Concat mp4 parts
    concat_txt = TEMP_DIR / "concat.txt"
    concat_txt.write_text("\n".join(f"file '{p.resolve()}'" for p in mp4_parts), encoding="utf-8")
    merged_mp4 = TEMP_DIR / "merged_no_sub.mp4"
    subprocess.run([
        FFMPEG, "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt),
        "-c", "copy", str(merged_mp4)
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # Mux English subtitles as mov_text
    subprocess.run([
        FFMPEG, "-y", "-i", str(merged_mp4), "-i", str(SRT_PATH),
        "-c:v", "copy", "-c:s", "mov_text", "-metadata:s:s:0", "language=eng",
        str(FINAL_MP4)
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    final_dur = get_duration(FINAL_MP4)
    print(f"Built {FINAL_MP4} ({final_dur:.2f}s, {FINAL_MP4.stat().st_size / (1024*1024):.2f} MB)")


if __name__ == "__main__":
    main()
