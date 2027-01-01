import subprocess
F="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
GREEN="0x7FC98A"; WHITE="0xF7FAF8"; DIM="0x9AA6B2"; BG="0x0E1014"; CARD="0x161B22"
DUR=15; FPS=30
f=[]; cur=None
f.append(f"color=c={BG}:s=1080x1920:r={FPS}:d={DUR}[bg]")
f.append("[bg]scale=1188:2112,zoompan=z='min(zoom+0.00035,1.09)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=%d[base]" % FPS)
cur="base"
def add(e):
    global cur
    n=f"v{len(f)}"; f.append(f"[{cur}]{e}[{n}]"); cur=n
# soft green glow band behind the title
add(f"drawbox=x=0:y=250:w=1080:h=560:color={GREEN}@0.045:t=fill:enable='between(t,0,15)'")
add(f"drawbox=x=140:y=330:w=800:h=4:color={GREEN}@0.85:t=fill:enable='between(t,0.1,15)'")
# title
add(f"drawtext=fontfile={F}:text='ShirAmiram':fontcolor={WHITE}:fontsize=168:x=(w-text_w)/2:y=400:alpha='min(1,max(0,(t-0.25)/0.7))'")
add(f"drawtext=fontfile={F}:text='אנגלית דרך שירים':fontcolor={GREEN}:fontsize=78:x=(w-text_w)/2:y=610:alpha='min(1,max(0,(t-0.9)/0.7))'")
# word chips motif
chips=[("peace",160,900,1.8),("comfort",470,900,2.05),("brave",790,900,2.3)]
for txt,x,y,t0 in chips:
    add(f"drawbox=x={x}:y={y}:w=0:h=0:color={GREEN}@0:t=fill:enable='between(t,{t0},{t0})'")
    add(f"drawtext=fontfile={F}:text='{txt}':fontcolor={GREEN}:fontsize=46:x={x}:y={y}:alpha='min(1,max(0,(t-{t0})/0.5))'")
add(f"drawtext=fontfile={F}:text='113 מילים מאמיר״ם':fontcolor={WHITE}:fontsize=88:x=(w-text_w)/2:y=990:alpha='min(1,max(0,(t-2.9)/0.7))'")
add(f"drawtext=fontfile={F}:text='בדרך שקל לזכור':fontcolor={DIM}:fontsize=60:x=(w-text_w)/2:y=1110:alpha='min(1,max(0,(t-3.4)/0.7))'")
# numbered cards
cards=[("01","השלם את השורה",5.4),("02","מרוץ זיהוי",6.4),("03","דו־קרב חפיסות",7.4)]
for i,(num,txt,t0) in enumerate(cards):
    y=1230+i*180
    add(f"drawbox=x=100:y={y}:w=880:h=145:color={CARD}@0.96:t=fill:enable='between(t,{t0},15)'")
    add(f"drawbox=x=100:y={y}:w=6:h=145:color={GREEN}@1:t=fill:enable='between(t,{t0},15)'")
    add(f"drawtext=fontfile={F}:text='{num}':fontcolor={GREEN}:fontsize=54:x=140:y={y+45}:alpha='min(1,max(0,(t-{t0})/0.45))'")
    add(f"drawtext=fontfile={F}:text='{txt}':fontcolor={WHITE}:fontsize=68:x=240:y={y+42}:alpha='min(1,max(0,(t-{t0}-0.15)/0.45))'")
# closing
add(f"drawbox=x=90:y=1742:w=900:h=150:color={GREEN}@1:t=fill:enable='between(t,11.8,15)'")
add(f"drawtext=fontfile={F}:text='swissystem7.github.io/ShirAmiram':fontcolor=0x0E1014:fontsize=40:x=(w-text_w)/2:y=1772:alpha='min(1,max(0,(t-12.0)/0.5))'")
add(f"drawtext=fontfile={F}:text='חינם. בלי פרסומות. בלי חשבון.':fontcolor=0x14402A:fontsize=38:x=(w-text_w)/2:y=1832:alpha='min(1,max(0,(t-12.1)/0.5))'")
add("fade=t=out:st=14.35:d=0.65")
fc=";".join(f)
# original ambient bed: slow chord pad, ours, no licence
music=("aevalsrc=0.05*sin(2*PI*220*t)*(0.6+0.4*sin(2*PI*0.25*t))+0.045*sin(2*PI*277.18*t)*(0.6+0.4*sin(2*PI*0.2*t+1))+0.04*sin(2*PI*329.63*t)*(0.6+0.4*sin(2*PI*0.15*t+2)):s=48000:d=%d,"
       "afade=t=in:st=0:d=1.2,afade=t=out:st=13.2:d=1.8,volume=0.9[a]" % DUR)
cmd=["ffmpeg","-y","-filter_complex",fc+";"+music,"-map",f"[{cur}]","-map","[a]",
     "-t",str(DUR),"-c:v","libx264","-pix_fmt","yuv420p","-r",str(FPS),
     "-c:a","aac","-b:a","128k","-shortest","/downloads/shiramiram-story-v2.mp4"]
r=subprocess.run(cmd,capture_output=True,text=True)
print("rc",r.returncode); print(r.stderr[-700:] if r.returncode else "ok")
