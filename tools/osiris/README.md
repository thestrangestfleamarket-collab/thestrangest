# The Legend of Osiris

A two minute film told on one carved Egyptian wall. Not part of any game or of the site's build.

- `lib.js` the drawing kit (figures, heads, crowns, wings), `gl.js` the stone and its light, `scenes.js` the nine panels, captions and camera
- `node render.cjs k n folder` frames k, k+n, ... of 2880 (run k = 0..3 with n = 4); `node shot.cjs name 12 40` stills
- `python3 score.py` the music and sounds (numpy, scipy); `glyphs.py` the signs' outlines (fonttools)
- `ffmpeg -framerate 24 -i folder/%04d.jpg -i score.wav -c:v libx264 -crf 19 -pix_fmt yuv420p -c:a aac -shortest osiris.mp4`

Fonts, SIL Open Font License: Noto Sans Egyptian Hieroglyphs (`glyph.ttf`), Forum (`caption.ttf`).
