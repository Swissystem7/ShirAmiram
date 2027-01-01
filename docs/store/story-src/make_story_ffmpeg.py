import subprocess
F="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
GREEN="0x7FC98A"; WHITE="white"; DIM="0xB9C2CC"; BG="0x0F1115"
DUR=15; FPS=30
f=[]
f.append(f"color=c={BG}:s=1080x1920:r={FPS}:d={DUR}[bg]")
f.append("[bg]scale=1188:2112,zoompan=z='min(zoom+0.0004,1.10)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=%d[base]" % FPS)
cur="base"
def add(expr):
    global cur
    n=f"v{len(f)}"
    f.append(f"[{cur}]{expr}[{n}]")
    cur=n
add(f"drawbox=x=90:y=300:w=900:h=6:color={GREEN}@0.9:t=fill:enable='between(t,0.2,15)'")
add(f"drawtext=fontfile={F}:text='ShirAmiram':fontcolor={WHITE}:fontsize=150:x=(w-text_w)/2:y=430:alpha='min(1,max(0,(t-0.3)/0.8))'")
add(f"drawtext=fontfile={F}:text='אנגלית דרך שירים':fontcolor={GREEN}:fontsize=76:x=(w-text_w)/2:y=620:alpha='min(1,max(0,(t-1.0)/0.8))'")
add(f"drawtext=fontfile={F}:text='300 מילות אמיר״ם':fontcolor={WHITE}:fontsize=96:x=(w-text_w)/2:y=790:alpha='min(1,max(0,(t-2.6)/0.8))'")
add(f"drawtext=fontfile={F}:text='בדרך שקל לזכור':fontcolor={DIM}:fontsize=64:x=(w-text_w)/2:y=910:alpha='min(1,max(0,(t-3.2)/0.8))'")
cards=[("השלם את השורה",5.2),("מרוץ זיהוי",6.2),("דו־קרב חפיסות",7.2)]
for i,(txt,t0) in enumerate(cards):
    y=1080+i*190
    add(f"drawbox=x=110:y={y}:w=860:h=150:color=0x1A1F27@0.95:t=fill:enable='between(t,{t0},15)'")
    add(f"drawbox=x=110:y={y}:w=8:h=150:color={GREEN}@1:t=fill:enable='between(t,{t0},15)'")
    add(f"drawtext=fontfile={F}:text='{txt}':fontcolor={WHITE}:fontsize=66:x=160:y={y+42}:alpha='min(1,max(0,(t-{t0})/0.5))'")
add(f"drawtext=fontfile={F}:text='חינם. בלי פרסומות. בלי חשבון.':fontcolor={WHITE}:fontsize=62:x=(w-text_w)/2:y=1660:alpha='min(1,max(0,(t-11.2)/0.8))'")
add(f"drawbox=x=90:y=1720:w=900:h=110:color={GREEN}@1:t=fill:enable='between(t,12,15)'")
add(f"drawtext=fontfile={F}:text='swissystem7.github.io/ShirAmiram':fontcolor=0x0F1115:fontsize=38:x=(w-text_w)/2:y=1758:alpha='min(1,max(0,(t-12.2)/0.5))'")
add(f"fade=t=out:st=14.4:d=0.6")
fc=";".join(f)
cmd=["ffmpeg","-y","-filter_complex",fc,"-map",f"[{cur}]","-t",str(DUR),"-c:v","libx264","-pix_fmt","yuv420p","-r",str(FPS),"docs/store/shiramiram-story.mp4"]
subprocess.run(cmd,check=True)
