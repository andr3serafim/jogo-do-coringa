# Como o fundo das cartas da abertura foi montado

`fundo-carta-humano.webp` sai de `coringa-humano.webp` por este script (Node, com o `sharp` do workspace). Uso:

```
node receita.cjs <pasta do sharp> humano/coringa-humano.webp humano/fundo-carta-humano.webp ../src/assets/abertura/fundo-carta.webp
```

```js
// O fundo da carta do Coringa Humano sem o Coringa: a moldura original da arte (uma faixa de 62 px nas bordas, com a coroinha e os
// ornamentos), remendada onde a fita vermelha e a haste a cruzam, por cima do miolo refeito com a treliça e o brilho medidos na arte.
const path = require('path');
const [sharpDir, src, outFull, outGame] = process.argv.slice(2);
const sharp = require(path.resolve(sharpDir));
const W = 1248, H = 1746, BAND = 62;

const patch = async (img, from, to) => ({ input: await sharp(img).extract(from).png().toBuffer(), left: to.left, top: to.top });

(async () => {
  const art = await sharp(src).removeAlpha().png().toBuffer();
  // Remendos: a fita cruza as laterais embaixo; a haste cruza a faixa de baixo entre a coroinha e o trevo.
  const fixes = [
    await patch(art, { left: 0, top: 1150, width: BAND, height: 270 }, { left: 0, top: 1420 }),
    await patch(art, { left: W - BAND, top: 1150, width: BAND, height: 270 }, { left: W - BAND, top: 1420 }),
    await patch(art, { left: 700, top: H - 72, width: 26, height: 72 }, { left: 612, top: H - 72 }),
  ];
  const fixed = await sharp(await sharp(art).composite(fixes).png().toBuffer()).removeAlpha().png().toBuffer();
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <rect x="24" y="22" width="${W - 48}" height="${H - 44}" rx="30" fill="#fff"/><rect x="49" y="52" width="${W - 98}" height="${H - 52 - 60}" fill="#000"/><rect x="500" y="0" width="248" height="92" fill="#fff"/></svg>`);
  const alpha = await sharp(mask).flatten({ background: '#000' }).extractChannel(0).raw().toBuffer();
  const frame = await sharp(fixed).joinChannel(alpha, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();

  // O miolo: o brilho quente largo e baixo, e os losangos de 150 × 200 com um vértice em (149, 100), em linhas de ouro quase apagadas.
  const lines = [];
  for (let k = -2; k < 11; k += 1) {
    // Diagonais: cada vértice de cima (149 + 150k, 100 + 200m) liga aos de baixo.
    lines.push(`M${149 + 150 * k - 75 * 20} ${100 - 100 * 20}L${149 + 150 * k + 75 * 20} ${100 + 100 * 20}`);
    lines.push(`M${149 + 150 * k + 75 * 20} ${100 - 100 * 20}L${149 + 150 * k - 75 * 20} ${100 + 100 * 20}`);
  }
  const extra = [];
  for (let k = -12; k < 24; k += 1) {
    extra.push(`M${149 + 150 * k} 100l${75 * 30} ${100 * 30}`, `M${149 + 150 * k} 100l${-75 * 30} ${100 * 30}`, `M${149 + 150 * k} 100l${75 * 30} ${-100 * 30}`, `M${149 + 150 * k} 100l${-75 * 30} ${-100 * 30}`);
  }
  const inner = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="624" cy="900" r="900" gradientTransform="translate(624 900) scale(1 0.89) translate(-624 -900)">
      <stop offset="0" stop-color="#3a2213"/><stop offset="0.62" stop-color="#1d100c"/><stop offset="0.8" stop-color="#100906"/>
      <stop offset="0.97" stop-color="#0a0504"/><stop offset="1" stop-color="#050201"/></radialGradient></defs>
    <rect width="100%" height="100%" fill="#040200"/><rect width="100%" height="100%" fill="url(#g)"/>
    <path d="${extra.join('')}" stroke="#e0b070" stroke-opacity=".11" stroke-width="4" fill="none"/></svg>`);
  const full = await sharp(inner).composite([{ input: frame }]).png().toBuffer();
  await sharp(full).webp({ quality: 90 }).toFile(outFull);
  console.log(await sharp(full).resize(520, 728).webp({ quality: 82 }).toFile(outGame));
})();
```
