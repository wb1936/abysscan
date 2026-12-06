import json, subprocess, urllib.request, pathlib, re

B = pathlib.Path('C:/Temp/demo-video/build')
KEY = pathlib.Path('C:/Temp/demo-video/.vik').read_text().strip()
CONTAIN = 'C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/docs/demo-video/containment-demo.mp4'

# (id, visual, narration). visual: ('img', path) or ('clip', src, [(start, end), ...], fit) where fit pads 1280x800 to 1080p.
SEG = [
    ('hook', ('img', 'slide-hook.png'),
     "What would this file do to your computer? The Detonation Ocean finds out safely, in a disposable sandbox on Vultr."),
    ('problem', ('img', 'slide-problem.png'),
     "Most people open attachments blind, and real sandbox reports are walls of logs. Agents that run code make it worse: the blast radius is whatever they can touch."),
    ('arch', ('img', 'slide-arch.png'),
     "One Vultr Cloud Compute VM runs the controller. Every file runs in throwaway gVisor containers with no network, no secrets and hard limits. "
     "DeepSeek on Vultr Serverless Inference writes the analysis code, but fixed rules, not the model, decide the verdict."),
    ('contain', ('clip', CONTAIN, [(48, 60), (66, 92), (112, 121)], True),
     "Here's the containment moment, live. This invoice script tries to steal credentials, wipe the system and fork bomb the machine. "
     "The octopus reads the evidence, and the file sinks to the Trench with five findings. The fork bomb stops at the process limit. "
     "Then the sandbox is destroyed, and the receipt confirms every container is gone and the host is unchanged."),
    ('search', ('clip', '../raw-search.webm', [(33.5, 64)], False),
     "New, in preview: threat search. Search a known threat like Zeus. Parallel checks public reporting that it's real, and the site flags that Zeus isn't in the ocean yet. "
     "DeepSeek on Vultr Serverless Inference then writes a scene script, every step checked and cited, and builds a simulated Windows desktop."),
    ('zeus', ('clip', '../raw-zeus.webm', [(17.5, 44)], False),
     "Here's Zeus. A fake overdue invoice arrives, the warning gets clicked through, and nothing seems to happen. "
     "Then the bank's real sign-in page asks for a card number and PIN it never asks for, and the details go to the attackers. Everything here is fictional, with no network."),
    ('close', ('img', 'slide-close.png'),
     "It's for small teams with no security staff, IT helpdesks and security trainers. Try it at demo dot abysscan dot com. Built on Vultr."),
]

def run(*a): subprocess.run(a, check=True)
def dur(p): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(p)]).decode().strip())

def tts(text, out):
    if out.exists(): return
    body = json.dumps({'model': 'qwen3-tts-12hz-1.7b', 'input': text, 'voice': 'ryan', 'response_format': 'mp3'}).encode()
    req = urllib.request.Request('https://api.vultrinference.com/v1/audio/speech', data=body, headers={'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json'})
    out.write_bytes(urllib.request.urlopen(req, timeout=180).read())

def ts(t):
    h, m, s = int(t // 3600), int(t % 3600 // 60), t % 60
    return f'{h}:{m:02d}:{s:05.2f}'

parts, events, t = [], [], 0.0
for i, (sid, vis, text) in enumerate(SEG):
    a = B / f'a-{sid}.mp3'; tts(text, a)
    ad = dur(a)
    target = ad + (1.0 if i < len(SEG) - 1 else 2.5)
    v = B / f'v-{sid}.mp4'
    vf_fit = 'scale=1728:1080,pad=1920:1080:96:0:color=0x040a14' if (vis[0] == 'clip' and vis[3]) else 'scale=1920:1080'
    if vis[0] == 'img':
        run('ffmpeg', '-v', 'error', '-y', '-loop', '1', '-t', f'{target:.2f}', '-i', vis[1], '-vf', 'scale=1920:1080,format=yuv420p,fps=30', '-c:v', 'libx264', '-crf', '20', str(v))
    else:
        src, cuts = vis[1], vis[2]
        raw = sum(e - s for s, e in cuts)
        speed = min(1.6, max(1.0, raw / target))
        fc = ''.join(f'[0:v]trim={s}:{e},setpts=PTS-STARTPTS[c{k}];' for k, (s, e) in enumerate(cuts))
        fc += ''.join(f'[c{k}]' for k in range(len(cuts))) + f'concat=n={len(cuts)}:v=1:a=0,setpts=PTS/{speed:.3f},{vf_fit},fps=30,format=yuv420p[o]'
        run('ffmpeg', '-v', 'error', '-y', '-i', src, '-filter_complex', fc, '-map', '[o]', '-an', '-c:v', 'libx264', '-crf', '20', str(v))
        vd = dur(v)
        if vd < target:  # hold the last frame
            v2 = B / f'v-{sid}-h.mp4'
            run('ffmpeg', '-v', 'error', '-y', '-i', str(v), '-vf', f'tpad=stop_mode=clone:stop_duration={target - vd:.2f}', '-c:v', 'libx264', '-crf', '20', str(v2)); v = v2
        target = dur(v)
    # audio padded to segment length
    sa = B / f'sa-{sid}.wav'
    run('ffmpeg', '-v', 'error', '-y', '-i', str(a), '-af', f'adelay=300|300,apad', '-t', f'{target:.3f}', '-ar', '48000', '-ac', '2', str(sa))
    sv = B / f'sv-{sid}.mp4'
    run('ffmpeg', '-v', 'error', '-y', '-i', str(v), '-i', str(sa), '-t', f'{target:.3f}', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', str(sv))
    parts.append(sv)
    # captions: sentences timed by character share
    sents = [s for s in re.split(r'(?<=[.?!:])\s+', text) if s]
    total = sum(len(s) for s in sents); cur = t + 0.3
    for s in sents:
        d = ad * len(s) / total
        events.append((cur, cur + d, s)); cur += d
    print(sid, f'audio {ad:.1f}s seg {target:.1f}s')
    t += target

(B / 'list.txt').write_text(''.join(f"file '{p.as_posix()}'\n" for p in parts))
run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(B / 'list.txt'), '-c', 'copy', str(B / 'joined.mp4'))

ass = ['[Script Info]', 'ScriptType: v4.00+', 'PlayResX: 1920', 'PlayResY: 1080', '',
       '[V4+ Styles]', 'Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV',
       'Style: D,Arial,46,&H00FFFFFF,&H00000000,&HA0000000,1,4,14,0,2,200,200,60', '',
       '[Events]', 'Format: Layer, Start, End, Style, Text']
for s, e, txt in events:
    ass.append(f'Dialogue: 0,{ts(s)},{ts(e)},D,{txt}')
(B / 'caps.ass').write_text('\n'.join(ass), encoding='utf-8')
run('ffmpeg', '-v', 'error', '-y', '-i', 'joined.mp4', '-vf', 'ass=caps.ass', '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-c:a', 'copy', '-movflags', '+faststart', 'final.mp4')
print('total', f'{dur(B / "final.mp4"):.1f}s')
