import gzip, json, glob, re
kw = re.compile(r'\b(car|cars|sports ?car|coupe|muscle|supercar|hypercar|hatchback|sedan|tuner|drift|rally|police|pickup|van|minivan|taxi|bus|truck|suv|jdm|roadster|vehicle|automobile)\b', re.I)
bad = re.compile(r'low ?poly|lowpoly|toy|cartoon|wreck|destroy|abandon|rust|interior|scan|photogram|stylized|voxel|pixel|concept|futur|sci-?fi|cyber|kart|f1|formula|tank|train|trailer|diorama|scene|garage|wheel only|rim|tire|engine|lego|minecraft|roblox|hot ?wheels|zombie|apocal|post-apo|military|army|cardboard|paper|clay|sketch|drawing|kid|chibi|mini\b', re.I)
out = []
for f in sorted(glob.glob('meta/*.json.gz')):
    d = json.load(gzip.open(f))
    for u, m in d.items():
        if m.get('license') not in ('by', 'cc0'): continue
        fc = m.get('faceCount') or 0
        if not (6000 <= fc <= 200000): continue
        tags = ' '.join(t['name'] for t in m.get('tags', []))
        cats = [c['name'] for c in m.get('categories', [])]
        txt = m['name'] + ' ' + tags
        if not kw.search(txt): continue
        if 'cars-vehicles' not in cats: continue
        if bad.search(txt): continue
        if (m.get('animationCount') or 0) > 0: continue
        th = sorted(m['thumbnails']['images'], key=lambda i: abs(i['width'] - 256))[0]['url'] if m.get('thumbnails', {}).get('images') else ''
        out.append(dict(uid=u, name=m['name'], tags=tags[:200], lic=m['license'], user=m['user']['username'], disp=m['user'].get('displayName'), fc=fc, vc=m.get('vertexCount'), likes=m.get('likeCount'), views=m.get('viewCount'), url=m['viewerUrl'], th=th, shard=f[5:12]))
out.sort(key=lambda o: -o['likes'])
json.dump(out, open('cands.json', 'w'))
print(len(out))
for o in out[:150]: print(o['uid'][:8], o['likes'], o['fc'], o['lic'], o['name'][:60], '|', o['user'])
