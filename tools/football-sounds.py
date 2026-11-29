# builds FOURTH & LONG's sounds from recordings (all CC0 or the repo's own; one row each in docs/football-sounds.md): python3 tools/football-sounds.py [name ...]  ->  data/football/snd/<name>.mp3 (mono, levelled)
# nothing is synthesised: each is a cut of a recording, faded and levelled. The recordings are fetched into a scratch folder (FB_RAW, default /tmp/fb-snd) and are not kept. Needs ffmpeg and numpy. `python3 tools/football-sounds.py look <file>` prints a recording's loud moments, to choose cuts by.
import os, shutil, subprocess, sys, urllib.request, urllib.parse, numpy as np
RAW, OUT, SR = os.environ.get('FB_RAW', '/tmp/fb-snd') + '/', 'data/football/snd/', 44100
USC = 'https://archive.org/download/SSE_Library_'   # the USC Optical Sound Effects Library on the Internet Archive, every item CC0
CROWD, CHEERS, FIELD = USC + 'CROWDS/SPORT/CRWDSprt_Football crowd_CS_USC.wav', USC + 'CROWDS/SPORT/CRWDSprt_Football cheers; huge excited crowd responds_CS_USC.wav', USC + 'SPORTS/FIELD/SPRTField_Football grunts and hits on field; bits &_CS_USC.wav'
WHISTLE = 'https://upload.wikimedia.org/wikipedia/commons/7/7d/218318_splicesound_referee-whistle-blow-gymnasium.wav'   # SpliceSound, CC0 (freesound 218318)
# name: (where from, (start s, length s), how loud (dB, its loudest third of a second), 'loop' or 'hit', sample rate, bit rate)
KEN = 'https://media.githubusercontent.com/media/series-ai/jam-ready-assets/main/kenney-impact-sounds/audio/Audio/'   # an unchanged copy of Kenney's Impact Sounds (CC0; kenney.nl refuses automated downloads)
S = {
 'bed': (CROWD, (44, 15), -27, 'loop', 32000, '40k'),          # the crowd between plays: a murmur
 'roar': (CHEERS, (100, 11), -20, 'loop', 32000, '40k'),       # the crowd up: a held roar, swelled and let go by the page
 'cheer': (CHEERS, (4.3, 9.5), -18, 'hit', 32000, '48k'),      # a touchdown: the crowd rising to its feet
 'groan': (USC + 'CROWDS/SPORT/CRWDSprt_Unhappy baseball crowd_CS_USC.wav', (0.2, 3.8), -21, 'hit', 32000, '48k'),
 'whistle': (WHISTLE, (0.06, 1.5), -15, 'hit', 44100, '64k'),
 'call': (FIELD, (8.52, 1.3), -19, 'hit', 44100, '64k'),       # the quarterback's shouts before the snap
 'hit0': (FIELD, (16.74, 0.36), -21, 'hit', 44100, '64k'), 'hit1': (FIELD, (44.98, 0.4), -20, 'hit', 44100, '64k'),      # pads and helmets, light to heavy
 'hit2': (FIELD, (30.66, 0.62), -19, 'hit', 44100, '64k'), 'hit3': (FIELD, (21.92, 0.68), -18, 'hit', 44100, '64k'),
 'hit4': (FIELD, (66.94, 0.48), -17, 'hit', 44100, '64k'), 'down': (FIELD, (85.94, 1.0), -18, 'hit', 44100, '64k'),      # the heaviest, and a body brought to the ground
 'kick': (KEN + 'impactPunch_heavy_002.ogg', (0, 0.5), -17, 'hit', 44100, '64k'),
 'catch': (KEN + 'impactSoft_medium_001.ogg', (0, 0.3), -23, 'hit', 44100, '64k'),
 'snap': (KEN + 'impactSoft_heavy_003.ogg', (0, 0.3), -23, 'hit', 44100, '64k'),
}
# the repo's own, copied as they are
OWN = {'rain': 'data/sniper/snd/rain.mp3', 'wind': 'data/sniper/snd/wind.mp3', 'thunder': 'data/hide/snd/thunder.mp3'}

def fetch(url):
    f = RAW + urllib.parse.quote(url.split('/')[-1], safe='')[:120]
    if not os.path.exists(f):
        os.makedirs(RAW, exist_ok=True); q = urllib.request.Request(urllib.parse.quote(url, safe=':/'), headers={'User-Agent': 'sound-fetch/1.0'})
        with urllib.request.urlopen(q, timeout=600) as r, open(f, 'wb') as o: shutil.copyfileobj(r, o)
    return f
def pcm(f, sr=SR): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).copy()
def put(a, sr, name, br):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, OUT + name + '.mp3'], input=a.astype(np.float32).tobytes(), check=True)
    print(name, round(len(a) / sr, 2), 's', os.path.getsize(OUT + name + '.mp3') // 1024, 'KB', flush=True)
def rms(a, sr, w=0.33): n = max(1, int(sr * w)); k = np.convolve(a * a, np.ones(n) / n, 'same'); return np.sqrt(np.maximum(k, 1e-12))
def level(a, sr, db): a = a * (10 ** (db / 20) / rms(a, sr).max()); p = np.abs(a).max(); return a * min(1, 0.9 / p)
def fade(a, sr, i=0.004, o=0.05): n, m = int(sr * i), int(sr * o); a = a.copy(); a[:n] *= np.linspace(0, 1, n); a[-m:] *= np.linspace(1, 0, m); return a
def loop(a, sr, x=1.5):   # its end crossfaded into its start, so it repeats without a seam
    n = int(sr * x); t = np.linspace(0, 1, n); head = a[:n] * np.sqrt(t) + a[-n:] * np.sqrt(1 - t); return np.concatenate([head, a[n:-n]])
def look(f, w=0.05, top=40):
    a = pcm(f); r = rms(a, SR, w); step = int(SR * w); e = r[::step]; db = 20 * np.log10(e + 1e-9); print('length', round(len(a) / SR, 1), 's; median', round(float(np.median(db)), 1), 'dB')
    pk = [i for i in range(2, len(e) - 2) if e[i] == e[i - 2:i + 3].max() and db[i] > np.median(db) + 8]; pk.sort(key=lambda i: -e[i])
    for i in sorted(pk[:top]): print(round(i * w, 2), 's', round(float(db[i]), 1), 'dB')
    for s in range(0, len(e), int(5 / w)): print('  %4d s  %s' % (s * w, ' '.join('%3d' % v for v in db[s:s + int(5 / w):int(0.5 / w)])))

if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'look': look(fetch({'crowd': CROWD, 'cheers': CHEERS, 'field': FIELD, 'whistle': WHISTLE}.get(sys.argv[2], sys.argv[2]))); sys.exit()
    os.makedirs(OUT, exist_ok=True); only = sys.argv[1:]
    for name, src in OWN.items():
        if not only or name in only: shutil.copyfile(src, OUT + name + '.mp3'); print(name, 'copied', os.path.getsize(OUT + name + '.mp3') // 1024, 'KB')
    for name, (url, (t0, T), db, kind, sr, br) in S.items():
        if only and name not in only: continue
        a = pcm(fetch(url), sr)[int(t0 * sr):int((t0 + T) * sr)]; a = loop(a, sr) if kind == 'loop' else fade(a, sr, 0.004, min(0.25, T * 0.3)); put(level(a, sr, db), sr, name, br)
