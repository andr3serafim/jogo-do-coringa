// Junta o `fonte.html` com a arte e as fontes do jogo num `prototipo.html` que abre sozinho, sem servidor.
// Uso, na raiz do repositório: node docs/superpowers/specs/2026-12-22-busca-casual-direcoes/montar.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, '../../../../packages/web');
const require = createRequire(join(web, 'package.json'));
const b64 = (file) => readFileSync(file).toString('base64');
const font = (id) => `data:font/woff2;base64,${b64(require.resolve(id))}`;

const ART = {
  bestiario: { '04': '04-lobo', '07': '07-fenix', '08': '08-hidra', '09': '09-kraken', 10: '10-dragao' },
  celestial: { '02': '02-borboleta', '07': '07-leao-alado', '08': '08-aguia-gigante', 10: '10-arcanjo' },
  humano: { '07': '07-alta-sacerdotisa', '08': '08-arquimago', '09': '09-paladino', 10: '10-imortal' },
  egipcio: { J: 'j-khopesh', Q: 'q-escudo', K: 'k-mascara', A: 'a-adaga', WILD: 'coringa-anubis' },
  real: { J: 'j-espada', Q: 'q-escudo', K: 'k-coroa', A: 'a-laminas', WILD: 'coringa-bufao-real' },
};
const art = Object.fromEntries(
  Object.entries(ART).map(([pack, files]) => [
    pack,
    Object.fromEntries(
      Object.entries(files).map(([key, name]) => [key, `data:image/webp;base64,${b64(join(web, 'src/looks', pack, `${name}.webp`))}`]),
    ),
  ]),
);

const out = readFileSync(join(here, 'fonte.html'), 'utf8')
  .replace('__ALFA__', () => font('@fontsource/alfa-slab-one/files/alfa-slab-one-latin-400-normal.woff2'))
  .replace('__ARCHIVO__', () => font('@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2'))
  .replace('__CINZEL__', () => font('@fontsource/cinzel/files/cinzel-latin-900-normal.woff2'))
  .replace('__ART__', () => JSON.stringify(art));
writeFileSync(join(here, 'prototipo.html'), out);
console.log(`prototipo.html: ${Math.round(out.length / 1024)} KB`);
