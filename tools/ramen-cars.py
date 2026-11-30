# RAMEN's own two cars: python3 tools/ramen-cars.py  ->  data/sushi/cars.json. Polyfork's yellow cab and police cruiser (fetched into .polyfork/, never committed), baked by
# THE MARKET's traffic bake (tools/traffic-bake.py) into its form: {id: {name, size, parts: {NAME: {b, p, c, at}}}}, the wheels parts of their own. The rest of RAMEN's cars are the market's (tools/sushi.cjs).
import os, json, base64
src = open('tools/traffic-bake.py').read().split('OUT={}')[0].split('MODELS=[')
tb = {}; exec(compile(src[0] + 'MODELS=[]\nFWD' + src[1].split('\nFWD', 1)[1], 'traffic-bake', 'exec'), tb)
OUT = {k: {'name': nm, **tb['bake'](tb['get'](i), None, 0)} for k, i, nm in [('cab', 'yellow-cab-8df4a0', 'YELLOW CAB'), ('cruiser', 'police-cruiser-a2d25e', 'POLICE CRUISER')]}
OUT['license'] = 'Polyfork (polyfork.dev/licensing): use in games, no reselling the files'
json.dump(OUT, open('data/sushi/cars.json', 'w'), separators=(',', ':'))
print({k: (v['size'], list(v['parts'])) for k, v in OUT.items() if k != 'license'}, os.path.getsize('data/sushi/cars.json') // 1024, 'KB')
