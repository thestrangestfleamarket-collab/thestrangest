// builds SODIUM LOOP's page: node tools/sodium.cjs  ->  dist/sodium.html (src/sodium/: the owner's page with his built script put in; it has no other files)
const fs = require('fs');
const html = fs.readFileSync('src/sodium/sodium.html', 'utf8').replace('__SODIUM__', () => fs.readFileSync('src/sodium/game.js', 'utf8').replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/sodium.html', html); console.log('dist/sodium.html', html.length, 'bytes');
