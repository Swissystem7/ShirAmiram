"""Store/social stills for ShirAmiram — code-composed, re-runnable.

Companion to make_story_v2_music.py (the story video). Same visual
language (volt dark green, numbered game cards, green URL strip),
rendered as stills with ffmpeg drawtext/drawbox only — no design
tool, no manual steps:

  post-square-1080.png  1080x1080  social post
  share-1200x630.png    1200x630   link-share / OG image

The story version (1080x1920) is the video next to this script's
output: docs/store/shiramiram-story.mp4.

Run:  python3 docs/store/story-src/make_store_images.py
Outputs land in docs/store/ (resolved from this file's location).
Nothing here publishes anything — files only.
"""
import subprocess
from pathlib import Path

F = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BG = "0x0B110C"; CARD = "0x131A14"; GREEN = "0x78B685"
WHITE = "0xEEF4EE"; DIM = "0x9DB29D"; INK = "0x0B110C"; DEEP = "0x14402A"
STORE = Path(__file__).resolve().parents[1]
GAMES = [("01", "השלם את השורה"), ("02", "מרוץ זיהוי"), ("03", "דו־קרב חפיסות")]
URL = "swissystem7.github.io/ShirAmiram"


def card(f, x, y, w, h, num, name, num_size, name_size):
    f.append(f"drawbox=x={x}:y={y}:w={w}:h={h}:color={CARD}@0.96:t=fill")
    f.append(f"drawbox=x={x}:y={y}:w=6:h={h}:color={GREEN}@1:t=fill")
    f.append(f"drawtext=fontfile={F}:text='{num}':fontcolor={GREEN}:fontsize={num_size}:x={x + 36}:y={y + (h - num_size) // 2}")
    f.append(f"drawtext=fontfile={F}:text='{name}':fontcolor={WHITE}:fontsize={name_size}:x={x + 128}:y={y + (h - name_size) // 2}")


def render(w, h, filters, out):
    fc = ",".join(filters)
    cmd = ["ffmpeg", "-y", "-f", "lavfi", "-i", f"color=c={BG}:s={w}x{h}",
           "-vf", fc, "-frames:v", "1", str(out)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    print(out.name, "rc", r.returncode)
    if r.returncode:
        print(r.stderr[-600:])


def square():
    f = []
    f.append("drawbox=x=0:y=80:w=1080:h=360:color=" + GREEN + "@0.045:t=fill")
    f.append("drawbox=x=140:y=110:w=800:h=4:color=" + GREEN + "@0.85:t=fill")
    f.append(f"drawtext=fontfile={F}:text='ShirAmiram':fontcolor={WHITE}:fontsize=150:x=(w-text_w)/2:y=150")
    f.append(f"drawtext=fontfile={F}:text='אנגלית דרך שירים':fontcolor={GREEN}:fontsize=64:x=(w-text_w)/2:y=322")
    for txt, x in [("peace", 160), ("comfort", 470), ("brave", 790)]:
        f.append(f"drawtext=fontfile={F}:text='{txt}':fontcolor={GREEN}:fontsize=46:x={x}:y=428")
    f.append(f"drawtext=fontfile={F}:text='113 מילים מאמיר״ם':fontcolor={WHITE}:fontsize=78:x=(w-text_w)/2:y=500")
    for i, (num, name) in enumerate(GAMES):
        card(f, 100, 610 + i * 100, 880, 88, num, name, 46, 56)
    f.append("drawbox=x=90:y=922:w=900:h=118:color=" + GREEN + "@1:t=fill")
    f.append(f"drawtext=fontfile={F}:text='{URL}':fontcolor={INK}:fontsize=40:x=(w-text_w)/2:y=942")
    f.append(f"drawtext=fontfile={F}:text='חינם. בלי פרסומות. בלי חשבון.':fontcolor={DEEP}:fontsize=32:x=(w-text_w)/2:y=992")
    render(1080, 1080, f, STORE / "post-square-1080.png")


def share():
    f = []
    f.append("drawbox=x=0:y=40:w=1200:h=300:color=" + GREEN + "@0.045:t=fill")
    f.append("drawbox=x=200:y=60:w=800:h=4:color=" + GREEN + "@0.85:t=fill")
    f.append(f"drawtext=fontfile={F}:text='ShirAmiram':fontcolor={WHITE}:fontsize=104:x=(w-text_w)/2:y=92")
    f.append(f"drawtext=fontfile={F}:text='אנגלית דרך שירים':fontcolor={GREEN}:fontsize=50:x=(w-text_w)/2:y=222")
    for i, (num, name) in enumerate(GAMES):
        card(f, 150, 296 + i * 86, 900, 76, num, name, 38, 48)
    f.append(f"drawtext=fontfile={F}:text='{URL}':fontcolor={GREEN}:fontsize=38:x=(w-text_w)/2:y=562")
    render(1200, 630, f, STORE / "share-1200x630.png")


if __name__ == "__main__":
    square()
    share()
