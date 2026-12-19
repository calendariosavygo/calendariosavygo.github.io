// Põe ?v=<hash do arquivo> nos scripts locais de index.html, para o navegador baixar a versão nova.
const fs = require('fs'), c = require('crypto'), D = __dirname + '/';
let h = fs.readFileSync(D + 'index.html', 'utf8');
h = h.replace(/<script src="([\w-]+\.js)(?:\?v=\w+)?"><\/script>/g, (m, f) => `<script src="${f}?v=${c.createHash('md5').update(fs.readFileSync(D + f)).digest('hex').slice(0, 8)}"></script>`);
h = h.replace(/<meta name="dexmais" content="([\w-]+\.js)(?:\?v=\w+)?">/g, (m, f) => `<meta name="dexmais" content="${f}?v=${c.createHash('md5').update(fs.readFileSync(D + f)).digest('hex').slice(0, 8)}">`);
fs.writeFileSync(D + 'index.html', h); console.log(h.match(/<script src="[^"]+"/g).join('\n'));