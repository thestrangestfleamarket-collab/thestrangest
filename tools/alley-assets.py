# fetches YOKOCHO's photographed surfaces and props (CC0, Poly Haven) and its sign fonts (OFL, Google Fonts): python3 -I tools/alley-assets.py [tex|m|font ...]  ->  data/alley/tex/<name>_c.jpg (colour with its occlusion) and _n.jpg (normal x, y and roughness), data/alley/m/*.glb, data/alley/font/*.woff2 (only the characters src/alley/ writes); credits in docs/alley-credits.md; then the node tools/hide-slim.cjs line it prints
import io, json, os, re, sys, glob, urllib.request, urllib.parse
from PIL import Image, ImageChops

OUT = 'data/alley/'
S = {}; exec(open('tools/sushi-assets.py').read().split('\nfor d in (')[0], S); S['OUT'] = OUT   # the model packer is RAMEN's
get, API = S['get'], S['API']
# our name: Poly Haven's; the order is the layer in the page's texture array (src/alley/tex.js LAYERS must match)
TEX = {'asphalt': 'asphalt_02', 'paving': 'concrete_tiles_02', 'wood_black': 'black_painted_planks', 'cedar': 'japanese_cedar_planks', 'siding': 'weathered_plank_siding', 'hinoki': 'hinoki_planks',
       'corrugated': 'rusty_corrugated_iron', 'iron': 'corrugated_iron_02', 'plaster': 'worn_plaster_wall', 'plaster_grey': 'grey_plaster_02', 'concrete': 'concrete_wall_008',
       'tile': 'rectangular_facade_tiles', 'shutter': 'painted_metal_shutter', 'roof': 'ceramic_roof_01', 'metal': 'rusty_painted_metal', 'bamboo': 'bamboo_wall'}
MODELS = {'exterior_aircon_unit': 512, 'plastic_crate_02': 256, 'cardboard_box_01': 256, 'trashbag': 256, 'metal_trash_can': 256, 'utility_box_01': 256,
          'potted_plant_02': 512, 'potted_plant_04': 512, 'planter_box_01': 512, 'small_lpg_tank': 256, 'wooden_bucket_01': 256, 'wooden_crate_02': 256, 'metal_stool_01': 256, 'wine_barrel_01': 256}
SLIM = {'exterior_aircon_unit': 450, 'plastic_crate_02': 350, 'cardboard_box_01': 200, 'trashbag': 400, 'metal_trash_can': 600, 'utility_box_01': 300,
        'potted_plant_02': 900, 'potted_plant_04': 500, 'planter_box_01': 700, 'small_lpg_tank': 300, 'wooden_bucket_01': 300, 'wooden_crate_02': 200, 'metal_stool_01': 300, 'wine_barrel_01': 500}
FONTS = {'brush': 'Yuji Syuku', 'fat': 'Dela Gothic One', 'round': 'Zen Maru Gothic:wght@700', 'mincho': 'Shippori Mincho B1:wght@800'}
SIZE = 1024

def img(F, key):
    return Image.open(io.BytesIO(get(F[key]['1k']['jpg']['url']))).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)

def save(im, f, q):
    im.save(f, 'JPEG', quality=q, optimize=True, subsampling=0); print(f, os.path.getsize(f) // 1024, 'KB', flush=True)

only = sys.argv[1:]
for d in ('tex', 'm', 'font'): os.makedirs(OUT + d, exist_ok=True)
if not only or 'tex' in only:
    for name, slug in TEX.items():
        F = json.loads(get(API + slug)); c = img(F, 'Diffuse')
        if 'AO' in F: a = img(F, 'AO').point(lambda v: 110 + v * 145 // 255); c = ImageChops.multiply(c, a)
        n = img(F, 'nor_gl').split(); r = img(F, 'Rough').split()[0]
        save(c, OUT + 'tex/' + name + '_c.jpg', 82); save(Image.merge('RGB', (n[0], n[1], r)), OUT + 'tex/' + name + '_n.jpg', 86)
if not only or 'm' in only:
    for s, z in MODELS.items(): S['model'](s, z)
    print("then: node tools/hide-slim.cjs data/alley/m '" + json.dumps(SLIM) + "'")
if not only or 'font' in only:
    chars = set(' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,-&!¥')
    for f in glob.glob('src/alley/*.js'): chars |= {ch for ch in open(f, encoding='utf8').read() if ord(ch) > 0x2e7f}
    text = ''.join(sorted(chars))
    for name, fam in FONTS.items():
        css = urllib.request.urlopen(urllib.request.Request('https://fonts.googleapis.com/css2?family=' + fam.replace(' ', '+') + '&text=' + urllib.parse.quote(text), headers={'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'}), timeout=60).read().decode()
        d = get(re.search(r'url\((https://[^)]+)\)', css).group(1)); open(OUT + 'font/' + name + '.woff2', 'wb').write(d); print(name, fam, len(d) // 1024, 'KB', len(text), 'characters', flush=True)
