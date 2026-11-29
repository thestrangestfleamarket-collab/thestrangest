# fetches FOURTH & LONG's own surfaces (CC0; credits in docs/football-credits.md): python3 -I tools/football-assets.py  ->  data/football/tex/grass.jpg (ambientCG's Grass001, a mown lawn, 1024 px), snow.jpg (ambientCG's Snow006, lying snow, 512 px)
import io, os, urllib.request, zipfile
from PIL import Image
OUT = 'data/football/tex/'; os.makedirs(OUT, exist_ok=True)
z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(urllib.request.Request('https://ambientcg.com/get?file=Grass001_1K-JPG.zip', headers={'User-Agent': 'asset-fetch'}), timeout=300).read()))
im = Image.open(io.BytesIO(z.read('Grass001_1K-JPG_Color.jpg'))).convert('RGB'); im.save(OUT + 'grass.jpg', quality=82); print('grass.jpg', os.path.getsize(OUT + 'grass.jpg') // 1024, 'KB', 'mean', [round(sum(c) / len(c)) for c in (list(im.getdata(b)) for b in range(3))])
z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(urllib.request.Request('https://ambientcg.com/get?file=Snow006_1K-JPG.zip', headers={'User-Agent': 'asset-fetch'}), timeout=300).read()))
im = Image.open(io.BytesIO(z.read('Snow006_1K-JPG_Color.jpg'))).convert('RGB').resize((512, 512), Image.LANCZOS); im.save(OUT + 'snow.jpg', quality=84); print('snow.jpg', os.path.getsize(OUT + 'snow.jpg') // 1024, 'KB')
