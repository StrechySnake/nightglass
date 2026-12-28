import { build } from 'esbuild'; import fs from 'node:fs';
const v = Date.now().toString(36), o = { bundle: true, format: 'esm', minify: !process.env.DEV, target: 'es2022', legalComments: 'none' };
await build({ ...o, entryPoints: ['src/main.js'], outfile: 'docs/game.js' }); fs.writeFileSync('docs/index.html', fs.readFileSync('index.html', 'utf8').replace('src="game.js"', `src="game.js?v=${v}"`)); console.log((fs.statSync('docs/game.js').size / 1024 | 0) + ' KB');
