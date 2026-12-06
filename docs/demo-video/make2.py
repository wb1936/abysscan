import json, subprocess, pathlib, re
D = pathlib.Path('C:/Temp/dv2')
al = json.loads((D / 'align.json').read_text())
lines = al['lines']; total_audio = al['duration']
VIS = {
    'hook': ('img', 'slide-hook.png'),
    'problem': ('img', 'slide-problem.png'),
    'search': ('clip', 'search3.mp4', [(33.0, 56.8)]),
    'zeus': ('clip', 'zeus.mp4', [(20.5, 58.0)]),
    'arch': ('img', 'slide-arch.png'),
    'contain': ('clip', 'contain.mp4', [(94, 101), (116, 121), (143, 151), (157, 163), (165, 170)]),
    'close': ('img', 'slide-close.png'),
}
order = [s[0] for s in json.loads((D / 'narr.json').read_text())]

def run(*a): subprocess.run(a, check=True)
def dur(p): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(p)]).decode().strip())
def ts(t): return f'{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}'

parts, events, t = [], [], 0.0
for i, sid in enumerate(order):
    a0 = max(0.0, lines[i]['start'] - 0.2)
    a1 = lines[i + 1]['start'] - 0.2 if i + 1 < len(lines) else total_audio
    seg_a = (a1 - a0) + (0.4 if i < len(order) - 1 else 2.0)
    vis = VIS[sid]; v = D / f'v2-{sid}.mp4'
    if vis[0] == 'img':
        run('ffmpeg', '-v', 'error', '-y', '-loop', '1', '-t', f'{seg_a:.3f}', '-i', str(D / vis[1]), '-vf', 'scale=1920:1080,format=yuv420p,fps=30', '-c:v', 'libx264', '-crf', '16', str(v))
    else:
        cuts = vis[2]; raw = sum(e - s for s, e in cuts)
        speed = min(1.6, max(1.0, raw / seg_a))
        fc = ''.join(f'[0:v]trim={s}:{e},setpts=PTS-STARTPTS[c{k}];' for k, (s, e) in enumerate(cuts))
        fc += ''.join(f'[c{k}]' for k in range(len(cuts))) + f'concat=n={len(cuts)}:v=1:a=0,setpts=PTS/{speed:.3f},scale=1920:1080,fps=30,format=yuv420p,tpad=stop_mode=clone:stop_duration=30[o]'
        run('ffmpeg', '-v', 'error', '-y', '-i', str(D / vis[1]), '-filter_complex', fc, '-map', '[o]', '-t', f'{max(seg_a, raw / speed):.3f}', '-an', '-c:v', 'libx264', '-crf', '16', str(v))
    seg = dur(v)
    sa = D / f'sa2-{sid}.wav'
    run('ffmpeg', '-v', 'error', '-y', '-ss', f'{a0:.3f}', '-t', f'{a1 - a0:.3f}', '-i', str(D / 'narr.wav'), '-af', 'apad', '-t', f'{seg:.3f}', '-ar', '48000', '-ac', '2', str(sa))
    sv = D / f'sv2-{sid}.mp4'
    run('ffmpeg', '-v', 'error', '-y', '-i', str(v), '-i', str(sa), '-t', f'{seg:.3f}', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', str(sv))
    parts.append(sv)
    text = lines[i]['text']; ls, le = lines[i]['start'] - a0, lines[i]['end'] - a0
    sents = [s for s in re.split(r'(?<=[.?!])\s+', text) if s]; tot = sum(len(s) for s in sents); cur = t + ls
    for s in sents:
        d = (le - ls) * len(s) / tot
        # split long sentences into two caption lines' worth
        events.append((cur, cur + d, s)); cur += d
    print(sid, f'{seg:.1f}s'); t += seg

(D / 'list2.txt').write_text(''.join(f"file '{p.as_posix()}'\n" for p in parts))
run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(D / 'list2.txt'), '-c', 'copy', str(D / 'joined2.mp4'))
ass = ['[Script Info]', 'ScriptType: v4.00+', 'PlayResX: 1920', 'PlayResY: 1080', 'WrapStyle: 0', '', '[V4+ Styles]',
       'Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV',
       'Style: D,Arial,44,&H00FFFFFF,&H00000000,&HA0000000,1,4,14,0,2,220,220,56', '', '[Events]', 'Format: Layer, Start, End, Style, Text']
ass += [f'Dialogue: 0,{ts(s)},{ts(e)},D,{x}' for s, e, x in events]
(D / 'caps2.ass').write_text('\n'.join(ass), encoding='utf-8')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'joined2.mp4', '-vf', 'ass=caps2.ass', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-c:a', 'copy', '-movflags', '+faststart', 'final2.mp4'], check=True, cwd=D)
print('total', f'{dur(D / "final2.mp4"):.1f}s')
