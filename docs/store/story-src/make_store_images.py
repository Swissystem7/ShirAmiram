"""Store/social stills for ShirAmiram — code-composed, re-runnable.

Companion to make_story_v2_music.py (the story video). Same visual
language (volt dark green, numbered game cards, green URL strip),
rendered with ffmpeg only — no design tool, no manual steps:

  post-square-1080.png  1080x1080  social post
  share-1200x630.png    1200x630   link-share / OG image

The story version (1080x1920) is the video next to this script's
output: docs/store/shiramiram-story.mp4.

The word count on the square is DERIVED, exactly like the home-screen
counter: bank words present in the Amiram dictionary
(data/amiram-source-words.json) out of the dictionary size, computed
from data/imports/amiram_vocab_full.json at render time. It is never
typed here — if the data files are missing the script fails instead
of printing a stale number.

The visual panel is a crop of the app's own home screenshot
(docs/store/assets/screenshot-1-home.png — the song card with the
album art and vinyl disc), so the stills show the product, not only
type. The crop deliberately takes the song-card area only.

Run:  python3 docs/store/story-src/make_store_images.py
Outputs land in docs/store/ (resolved from this file's location).
Nothing here publishes anything — files only.
"""
import json
import subprocess
from pathlib import Path

F = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BG = "0x0B110C"; CARD = "0x131A14"; GREEN = "0x78B685"
WHITE = "0xEEF4EE"; DIM = "0x9DB29D"; INK = "0x0B110C"; DEEP = "0x14402A"
HERE = Path(__file__).resolve()
STORE = HERE.parents[1]
ROOT = HERE.parents[3]
SHOT = STORE / "assets" / "screenshot-1-home.png"
GAMES = [("01", "השלם את השורה"), ("02", "מרוץ זיהוי"), ("03", "דו־קרב חפיסות")]
URL = "swissystem7.github.io/ShirAmiram"


def coverage_line():
    bank = json.loads((ROOT / "data/imports/amiram_vocab_full.json").read_text(encoding="utf8"))
    src = json.loads((ROOT / "data/amiram-source-words.json").read_text(encoding="utf8"))
    dict_words = {str(w).lower().strip() for w in src["words"]}
    in_dict = sum(1 for e in bank if str(e.get("word", "")).lower().strip() in dict_words)
    return in_dict, len(src["words"])


def card(f, x, y, w, h, num, name, num_size, name_size):
    f.append(f"drawbox=x={x}:y={y}:w={w}:h={h}:color={CARD}@0.96:t=fill")
    f.append(f"drawbox=x={x}:y={y}:w=6:h={h}:color={GREEN}@1:t=fill")
    f.append(f"drawtext=fontfile={F}:text='{num}':fontcolor={GREEN}:fontsize={num_size}:x={x + 36}:y={y + (h - num_size) // 2}")
    f.append(f"drawtext=fontfile={F}:text='{name}':fontcolor={WHITE}:fontsize={name_size}:x={x + 128}:y={y + (h - name_size) // 2}")


def render(w, h, panel, filters, out):
    """panel = (x, y, w, h) where the screenshot crop lands."""
    px, py, pw, ph = panel
    fc = [f"color=c={BG}:s={w}x{h}[bg]",
          f"[1:v]crop=1080:1050:0:400,scale={pw}:{ph}[shot]",
          f"[bg][shot]overlay={px}:{py}[base]",
          f"[base]drawbox=x={px}:y={py}:w={pw}:h={ph}:color={GREEN}@0.9:t=3[v0]"]
    cur = "v0"
    for i, flt in enumerate(filters):
        nxt = f"v{i + 1}"
        fc.append(f"[{cur}]{flt}[{nxt}]")
        cur = nxt
    cmd = ["ffmpeg", "-y", "-f", "lavfi", "-i", f"color=c={BG}:s={w}x{h}",
           "-i", str(SHOT), "-filter_complex", ";".join(fc),
           "-map", f"[{cur}]", "-frames:v", "1", str(out)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    print(out.name, "rc", r.returncode)
    if r.returncode:
        print(r.stderr[-600:])


def square():
    in_dict, total = coverage_line()
    f = []
    f.append("drawbox=x=0:y=40:w=1080:h=300:color=" + GREEN + "@0.045:t=fill")
    f.append("drawbox=x=140:y=64:w=800:h=4:color=" + GREEN + "@0.85:t=fill")
    f.append(f"drawtext=fontfile={F}:text='ShirAmiram':fontcolor={WHITE}:fontsize=118:x=(w-text_w)/2:y=88")
    f.append(f"drawtext=fontfile={F}:text='אנגלית דרך שירים':fontcolor={GREEN}:fontsize=52:x=(w-text_w)/2:y=224")
    # right column: the derived dictionary counter, then the games
    f.append(f"drawtext=fontfile={F}:text='{in_dict} מתוך {total:,}':fontcolor={WHITE}:fontsize=58:x=548:y=316")
    f.append(f"drawtext=fontfile={F}:text='מילות אמיר״ם':fontcolor={DIM}:fontsize=40:x=548:y=392")
    for i, (num, name) in enumerate(GAMES):
        card(f, 548, 462 + i * 92, 468, 80, num, name, 38, 44)
    f.append("drawbox=x=90:y=856:w=900:h=130:color=" + GREEN + "@1:t=fill")
    f.append(f"drawtext=fontfile={F}:text='{URL}':fontcolor={INK}:fontsize=42:x=(w-text_w)/2:y=884")
    f.append(f"drawtext=fontfile={F}:text='חינם. בלי פרסומות. בלי חשבון.':fontcolor={DEEP}:fontsize=32:x=(w-text_w)/2:y=938")
    render(1080, 1080, (64, 310, 452, 428), f, STORE / "post-square-1080.png")


def share():
    f = []
    f.append("drawbox=x=0:y=30:w=1200:h=270:color=" + GREEN + "@0.045:t=fill")
    f.append(f"drawtext=fontfile={F}:text='ShirAmiram':fontcolor={WHITE}:fontsize=88:x=392:y=64")
    f.append(f"drawtext=fontfile={F}:text='אנגלית דרך שירים':fontcolor={GREEN}:fontsize=46:x=392:y=172")
    for i, (num, name) in enumerate(GAMES):
        card(f, 392, 238 + i * 82, 752, 72, num, name, 36, 46)
    f.append(f"drawtext=fontfile={F}:text='{URL}':fontcolor={GREEN}:fontsize=38:x=(w-text_w)/2:y=522")
    render(1200, 630, (56, 88, 300, 290), f, STORE / "share-1200x630.png")


if __name__ == "__main__":
    square()
    share()
