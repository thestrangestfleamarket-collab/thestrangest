# bakes IONFALL ARENA's OpenArena files: python3 -I tools/ionfall-assets.py [OpenArena's baseoa folder]  ->  data/ionfall/ (its maps, the pictures and models they name, sounds; OpenArena 0.8.8, GPL v2, docs/ionfall-credits.md; needs Pillow and ffmpeg). The folder comes from https://download.sourceforge.net/oarena/openarena-0.8.8.zip, kept in data/full/ionfall/, not in git.
import sys, os, re, io, json, struct, zipfile, subprocess, shutil, tempfile
from PIL import Image
BASE = sys.argv[1] if len(sys.argv) > 1 else 'data/full/ionfall/openarena-0.8.8/baseoa'
OUT = 'data/ionfall/'
MAPS = ['aggressor', 'oa_shine', 'suspended']
PLAYERS = ['assassin', 'beret', 'kyonshi', 'tony']
MODELS = {
    'weapon_machinegun': 'models/weapons2/machinegun/machinegun.md3', 'weapon_shotgun': 'models/weapons2/shotgun/shotgun.md3',
    'weapon_grenadelauncher': 'models/weapons2/grenadel/grenadel.md3', 'weapon_rocketlauncher': 'models/weapons2/rocketl/rocketl.md3',
    'weapon_lightning': 'models/weapons2/lightning/lightning.md3', 'weapon_railgun': 'models/weapons2/railgun/railgun.md3',
    'weapon_plasmagun': 'models/weapons2/plasma/plasma.md3',
    'item_health_small': 'models/powerups/health/small_cross.md3', 'item_health': 'models/powerups/health/medium_cross.md3',
    'item_health_large': 'models/powerups/health/large_cross.md3', 'item_health_mega': 'models/powerups/health/mega_cross.md3',
    'item_armor_shard': 'models/powerups/armor/shard.md3', 'item_armor_combat': 'models/powerups/armor/armor_yel.md3', 'item_armor_body': 'models/powerups/armor/armor_red.md3',
    'ammo_bullets': 'models/powerups/ammo/machinegunam.md3', 'ammo_shells': 'models/powerups/ammo/shotgunam.md3', 'ammo_grenades': 'models/powerups/ammo/grenadeam.md3',
    'ammo_rockets': 'models/powerups/ammo/rocketam.md3', 'ammo_lightning': 'models/powerups/ammo/lightningam.md3', 'ammo_slugs': 'models/powerups/ammo/railgunam.md3',
    'ammo_cells': 'models/powerups/ammo/plasmaam.md3', 'item_quad': 'models/powerups/instant/quad.md3',
    'rocket': 'models/ammo/rocket/rocket.md3', 'grenade': 'models/ammo/grenade1.md3',
}
SOUNDS = {
    'machinegun': 'weapons/machinegun/machgf1b', 'shotgun': 'weapons/shotgun/sshotf1b', 'grenade': 'weapons/grenade/grenlf1a', 'bounce': 'weapons/grenade/hgrenb1a',
    'rocket': 'weapons/rocket/rocklf1a', 'boom': 'weapons/rocket/rocklx1a', 'lightning': 'weapons/lightning/lg_fire', 'railgun': 'weapons/railgun/railgf1a',
    'plasma': 'weapons/plasma/hyprbf1a', 'plasmahit': 'weapons/plasma/plasmx1a', 'ric': 'weapons/machinegun/ric1', 'noammo': 'weapons/noammo', 'change': 'weapons/change',
    'weapon': 'misc/w_pkup', 'ammo': 'misc/am_pkup', 'armor': 'misc/ar2_pkup', 'shard': 'misc/ar1_pkup', 'health': 'items/n_health', 'health_small': 'items/s_health',
    'health_large': 'items/l_health', 'health_mega': 'items/m_health', 'quad': 'items/quaddamage', 'quadfire': 'items/damage3', 'respawn': 'items/respawn1',
    'telein': 'world/telein', 'teleout': 'world/teleout', 'pad': 'world/jumppad', 'hit': 'feedback/hit', 'fight': 'feedback/fight', 'frag1': 'feedback/1_frag',
    'frag3': 'feedback/3_frags', 'excellent': 'feedback/excellent', 'win': 'feedback/youwin', 'lose': 'feedback/youlose', 'land': 'player/land1', 'gib': 'player/gibsplt1',
}
files = {}
for p in sorted(f for f in os.listdir(BASE) if f.endswith('.pk3')):
    z = zipfile.ZipFile(os.path.join(BASE, p))
    for i in z.infolist(): files[i.filename.lower()] = (z, i)
def read(n):
    z, i = files[n.lower()]; return z.read(i)
def put(n, data):
    os.makedirs(os.path.dirname(OUT + n), exist_ok=True); open(OUT + n, 'wb').write(data)

SH = {}
BL = {'add': ('one', 'one'), 'blend': ('src_alpha', 'one_minus_src_alpha'), 'filter': ('dst_color', 'zero')}
for n in sorted(files):
    if not (n.startswith('scripts/') and n.endswith('.shader')): continue
    txt = re.sub(r'//[^\n]*', '', read(n).decode('latin1')).replace('{', '\n{\n').replace('}', '\n}\n')
    depth, cur, st = 0, None, None
    for ln in txt.split('\n'):
        t = ln.split()
        if not t: continue
        k = t[0].lower()
        if k == '{':
            depth += 1
            if depth == 2 and cur is not None: st = {}; cur['stages'].append(st)
        elif k == '}': depth = max(0, depth - 1)
        elif depth == 0: cur = SH[k.replace('\\', '/')] = {'parm': set(), 'stages': []}
        elif depth == 1 and cur is not None:
            if k == 'surfaceparm' and len(t) > 1: cur['parm'].add(t[1].lower())
            elif k == 'cull' and len(t) > 1 and t[1].lower() in ('none', 'disable', 'twosided'): cur['two'] = 1
            elif k == 'skyparms': cur['sky'] = t[1].lower() if len(t) > 1 else '-'
        elif depth == 2 and st is not None:
            if k in ('map', 'clampmap') and len(t) > 1: st['map'] = t[1].lower().replace('\\', '/').lstrip('/')
            elif k == 'animmap' and len(t) > 2: st['map'] = t[2].lower().replace('\\', '/').lstrip('/')
            elif k == 'blendfunc' and len(t) > 1: st['blend'] = BL.get(t[1].lower()) or (t[1].lower().replace('gl_', ''), (t[2] if len(t) > 2 else '').lower().replace('gl_', ''))
            elif k == 'alphafunc': st['alpha'] = 1
            elif k == 'tcgen' and len(t) > 1 and t[1].lower().startswith('env'): st['env'] = 1

imgs, shaders, missing = {}, {}, set()
def image(name, alpha):
    name = re.sub(r'\.(tga|jpg|jpeg|png)$', '', name.lower())
    key = (name, alpha)
    if key in imgs: return imgs[key]
    src = next((name + e for e in ('.tga', '.jpg', '.jpeg', '.png') if name + e in files), None)
    if not src: imgs[key] = None; return None
    try: im = Image.open(io.BytesIO(read(src))); im.load()
    except Exception: imgs[key] = None; return None
    if max(im.size) > 512: s = 512 / max(im.size); im = im.resize((max(1, round(im.size[0] * s)), max(1, round(im.size[1] * s))), Image.LANCZOS)
    b = io.BytesIO()
    if alpha and im.mode in ('RGBA', 'LA', 'P') and im.convert('RGBA').getextrema()[3][0] < 250: im.convert('RGBA').save(b, 'PNG', optimize=True); out = name + '.png'
    else: im.convert('RGB').save(b, 'JPEG', quality=84); out = name + '.jpg'
    put(out, b.getvalue()); imgs[key] = out; return out
def shader(name):
    name = re.sub(r'\.(tga|jpg|jpeg|png)$', '', name.lower().replace('\\', '/'))
    if name in shaders: return name
    o = {}; s = SH.get(name)
    if name in ('noshader', '') or name.startswith('common/') or name.startswith('textures/common/'): o['nd'] = 1
    elif s:
        if 'nodraw' in s['parm']: o['nd'] = 1
        if 'sky' in s['parm'] or 'sky' in s: o['sky'] = 1
        if s.get('two'): o['two'] = 1
        real = [(i, st) for i, st in enumerate(s['stages']) if st.get('map') and not st['map'].startswith('$')]
        pick = next((x for x in real if not x[1].get('env')), real[0] if real else None)
        if pick and not o.get('nd') and not o.get('sky'):
            i, st = pick; bl = st.get('blend') if i == 0 else None; kind = ''
            if bl: kind = 'alpha' if bl == ('src_alpha', 'one_minus_src_alpha') else 'add' if bl[1] in ('one', 'one_minus_src_color') else ''
            if kind: o['b'] = kind
            if st.get('alpha'): o['a'] = 1
            if not any(x.get('map') == '$lightmap' for x in s['stages']): o['nl'] = 1
            m = image(st['map'], kind == 'alpha' or st.get('alpha'))
            if m: o['m'] = m
        elif not real and not o.get('sky'): o['nd'] = 1
    else:
        m = image(name, False)
        if m: o['m'] = m
    if not o.get('m') and not o.get('nd') and not o.get('sky'): missing.add(name)
    shaders[name] = o; return name

def md3(path):
    d = read(path); put(path, d)
    ns, os_ = struct.unpack_from('<i', d, 84)[0], struct.unpack_from('<i', d, 100)[0]; names = {}
    for _ in range(ns):
        sname = d[os_ + 4:os_ + 68].split(b'\0')[0].decode().lower()
        nsh, osh, oend = struct.unpack_from('<i', d, os_ + 76)[0], struct.unpack_from('<i', d, os_ + 92)[0], struct.unpack_from('<i', d, os_ + 104)[0]
        for k in range(nsh): names[sname] = shader(d[os_ + osh + k * 68:os_ + osh + k * 68 + 64].split(b'\0')[0].decode())
        os_ += oend
    return names

nav = {f: open(OUT + 'nav/' + f, 'rb').read() for f in (os.listdir(OUT + 'nav') if os.path.isdir(OUT + 'nav') else [])}
shutil.rmtree(OUT, ignore_errors=True); maps = []
for f, d in nav.items(): put('nav/' + f, d)
for m in MAPS:
    d = read('maps/%s.bsp' % m); put('maps/%s.bsp' % m, d)
    o, n = struct.unpack_from('<ii', d, 8 + 8)
    for i in range(n // 72): shader(d[o + i * 72:o + i * 72 + 64].split(b'\0')[0].decode())
    eo, en = struct.unpack_from('<ii', d, 8); ent = d[eo:eo + en].decode('latin1')
    msg = re.search(r'"message"\s+"([^"]*)"', ent); maps.append({'id': m, 'name': (msg.group(1) if msg else m).strip() or m})
models = {k: v for k, v in MODELS.items() if v in files}
for k, v in models.items(): md3(v)
players = {}
for p in PLAYERS:
    d = 'models/players/%s/' % p; P = players[p] = {'anim': read(d + 'animation.cfg').decode('latin1'), 'skin': {}}
    for part in ('lower', 'upper', 'head'):
        md3(d + part + '.md3'); sk = {}
        for ln in read(d + part + '_default.skin').decode('latin1').split('\n'):
            a = ln.strip().split(',')
            if len(a) == 2 and a[1].strip() and not a[0].lower().startswith('tag_'): sk[a[0].strip().lower()] = shader(a[1].strip())
        P['skin'][part] = sk
snd = dict(SOUNDS)
for p in PLAYERS:
    for s in ('death1', 'pain50_1', 'jump1'): snd['%s_%s' % (p, s.split('_')[0].rstrip('1') or s)] = 'player/%s/%s' % (p, s)
tmp = tempfile.mkdtemp(); got = []
for k, v in sorted(snd.items()):
    src = next(('sound/' + v + e for e in ('.wav', '.ogg') if 'sound/' + v + e in files), None)
    if not src: print('no sound', v); continue
    f = os.path.join(tmp, 'in' + src[-4:]); open(f, 'wb').write(read(src)); os.makedirs(OUT + 'snd', exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-ac', '1', '-ar', '32000', '-b:a', '64k', OUT + 'snd/' + k + '.mp3'], check=True); got.append(k)
shutil.rmtree(tmp)
json.dump({'maps': maps, 'models': models, 'players': players, 'sounds': got, 'shaders': shaders}, open(OUT + 'index.json', 'w'), separators=(',', ':'))
tot = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT) for f in fs)
print(len(maps), 'maps,', len(shaders), 'shaders,', len([1 for v in imgs.values() if v]), 'pictures,', len(models), 'models,', len(got), 'sounds,', tot // 1024, 'KB')
if missing: print('no picture for:', ', '.join(sorted(missing)))
