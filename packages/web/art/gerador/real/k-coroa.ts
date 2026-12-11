/**
 * Corte Real K, a Coroa do Rei (faixa 3). Uma coroa aberta de ouro maciço, vista de frente e um pouco de cima, sobre a almofada de veludo
 * na coluna de mármore, sob o feixe. O aro polido tem dois frisos em relevo e uma fileira de brilhantes; dele sobem as pontas em curva
 * côncava, cada uma terminada numa esfera de ouro. As pontas altas levam um medalhão em losango de quatro lóbulos cravejado de brilhantes
 * (o do meio com um rubi); as baixas, só a esfera. Pelas aberturas se vê o ouro de dentro do aro, mais escuro. Atrás, o salão de damasco.
 */
import { blurs, f, group, motes, star8, type CardSpec } from '../lib.ts';
import { glints, grain } from '../humano/comum.ts';
import { hall, RUBY } from './salao.ts';

const P = 'rk';

/** A elipse do alto do aro (centro e raios) e a altura do aro. */
const CX = 150;
const CY = 228;
const RX = 78;
const RY = 18;
const BAND_H = 30;
const VALLEY = 14;

type Peak = { th: number; big: boolean; h: number };

/** As dez pontas em volta do aro: altas e baixas alternadas, a alta do meio de frente. As de trás são um pouco mais baixas. */
const PEAKS: readonly Peak[] = Array.from({ length: 10 }, (_, k) => {
  const th = (k * 36 * Math.PI) / 180;
  const big = k % 2 === 0;
  const back = Math.cos(th) < 0;
  return { th, big, h: big ? (back ? 70 : 86) : back ? 50 : 54 };
});

const px = (th: number): number => CX + RX * Math.sin(th);
const baseY = (th: number): number => CY + RY * Math.cos(th);
const tip = (p: Peak): readonly [number, number] => [px(p.th), baseY(p.th) - p.h];
const valley = (th: number): readonly [number, number] => [px(th), baseY(th) - VALLEY];

/** O ângulo do meio entre `a` e `b`, pelo lado curto (324° e 0° dão 342°, não 162°). */
function midAngle(a: number, b: number): number {
  if (b - a > Math.PI) a += 2 * Math.PI;
  if (a - b > Math.PI) b += 2 * Math.PI;
  return (a + b) / 2;
}

/** O contorno de cima de um trecho do aro: do vale em `th0`, pelas pontas dadas, até o vale em `th1`, em curvas côncavas. */
function crest(th0: number, peaks: readonly Peak[], th1: number): string {
  const [vx, vy] = valley(th0);
  let d = `M${f(vx)} ${f(vy)}`;
  let prev: readonly [number, number] = [vx, vy];
  peaks.forEach((p, i) => {
    const [tx, ty] = tip(p);
    const nextTh = i + 1 < peaks.length ? midAngle(p.th, peaks[i + 1]!.th) : th1;
    const [nx, ny] = valley(nextTh);
    const [ax, ay] = prev;
    d += `C${f(ax + (tx - ax) * 0.4)} ${f(ay)} ${f(tx - (tx - ax) * 0.22)} ${f(ty + (ay - ty) * 0.32)} ${f(tx)} ${f(ty)}`;
    d += `C${f(tx + (nx - tx) * 0.22)} ${f(ty + (ny - ty) * 0.32)} ${f(tx + (nx - tx) * 0.6)} ${f(ny)} ${f(nx)} ${f(ny)}`;
    prev = [nx, ny];
  });
  return d;
}

/** Um brilhante em engaste: `x, y`, raio `r`, achatado na horizontal por `sx` (o escorço do aro). */
function brilliant(x: number, y: number, r: number, sx: number, p: string, stone = 'brilhante'): string {
  return (
    `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f((r + 0.9) * sx)}" ry="${f(r + 0.9)}" fill="#6a4408"/>` +
    `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * sx)}" ry="${f(r)}" fill="url(#${p}-${stone})"/>` +
    `<path d="M${f(x - r * sx * 0.6)} ${f(y)}L${f(x)} ${f(y - r * 0.6)}L${f(x + r * sx * 0.6)} ${f(y)}L${f(x)} ${f(y + r * 0.6)}Z" fill="none" stroke="#fff" stroke-width=".25" stroke-opacity=".7"/>`
  );
}

/** O medalhão em losango de quatro lóbulos, cravejado, centrado em `x, y`, meia-largura `w` e meia-altura `hh`. */
function medallion(x: number, y: number, w: number, hh: number, sx: number, p: string, ruby: boolean): string {
  const lobe = Math.min(w, hh) * 0.34;
  const body =
    `<path d="M${f(x)} ${f(y - hh)}L${f(x + w)} ${f(y)}L${f(x)} ${f(y + hh)}L${f(x - w)} ${f(y)}Z"/>` +
    `<circle cx="${f(x)}" cy="${f(y - hh)}" r="${f(lobe)}"/><circle cx="${f(x)}" cy="${f(y + hh)}" r="${f(lobe)}"/>` +
    `<ellipse cx="${f(x + w)}" cy="${f(y)}" rx="${f(lobe * sx)}" ry="${f(lobe)}"/><ellipse cx="${f(x - w)}" cy="${f(y)}" rx="${f(lobe * sx)}" ry="${f(lobe)}"/>`;
  let pave = '';
  for (let a = -2; a <= 2; a++) {
    for (let b = -2; b <= 2; b++) {
      if (Math.abs(a) + Math.abs(b) > 2 || (a === 0 && b === 0)) continue;
      pave += brilliant(x + a * w * 0.3, y + b * hh * 0.3, Math.min(w, hh) * 0.11, sx, p);
    }
  }
  for (const [dx, dy] of [
    [0, -hh],
    [0, hh],
    [w, 0],
    [-w, 0],
  ] as const) {
    pave += brilliant(x + dx, y + dy, lobe * 0.5, sx, p);
  }
  return (
    `<g fill="#2a1804" transform="translate(.8 1.2)" opacity=".6">${body}</g>` +
    `<g fill="url(#${p}-ouro)" stroke="#3a2204" stroke-width=".7">${body}</g>` +
    `<path d="M${f(x)} ${f(y - hh * 0.72)}L${f(x + w * 0.72)} ${f(y)}L${f(x)} ${f(y + hh * 0.72)}L${f(x - w * 0.72)} ${f(y)}Z" fill="#7a5010" fill-opacity=".55"/>` +
    pave +
    brilliant(x, y, Math.min(w, hh) * 0.22, sx, p, ruby ? 'rubi' : 'brilhante')
  );
}

function draw() {
  const h = hall(P, { seed: 31, cushion: { cx: 150, top: 268, half: 76 } });

  const front = PEAKS.filter((p) => Math.cos(p.th) >= 0).sort((a, b) => Math.sin(a.th) - Math.sin(b.th));
  const back = PEAKS.filter((p) => Math.cos(p.th) < 0).sort((a, b) => Math.sin(b.th) - Math.sin(a.th));
  const L = CX - RX;
  const R = CX + RX;

  // A parede da frente: o contorno das pontas e, embaixo, o arco da frente do alto do aro.
  const frontWall = `${crest(-Math.PI / 2, front, Math.PI / 2)}L${R} ${CY}A${RX} ${RY} 0 0 1 ${L} ${CY}Z`;
  // A parede de trás (o lado de dentro dela), descendo até ficar escondida atrás do aro.
  const backWall = `${crest(Math.PI / 2, back, (3 * Math.PI) / 2)}L${L} ${CY + 24}H${R}Z`;
  const band = `M${L} ${CY}A${RX} ${RY} 0 0 0 ${R} ${CY}V${CY + BAND_H}A${RX} ${RY} 0 0 1 ${L} ${CY + BAND_H}Z`;
  const arc = (dy: number): string => `M${L} ${CY + dy}A${RX} ${RY} 0 0 0 ${R} ${CY + dy}`;

  const defs = `
${blurs(P)}
${h.defs}
${grain(`${P}-ouro-tex`, 1.4, 1.4, 311, 1.1, [0.4, 0.25, 0.02])}
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8d0"/><stop offset=".25" stop-color="#ffd870"/><stop offset=".6" stop-color="#c08a20"/><stop offset="1" stop-color="#4a2c06"/></linearGradient>
<linearGradient id="${P}-polido" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a2c06"/><stop offset=".12" stop-color="#c08a20"/><stop offset=".3" stop-color="#ffe9a0"/><stop offset=".42" stop-color="#f0c050"/><stop offset=".6" stop-color="#d8a030"/><stop offset=".72" stop-color="#fff0b0"/><stop offset=".86" stop-color="#a06c14"/><stop offset="1" stop-color="#2a1804"/></linearGradient>
<linearGradient id="${P}-polido-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
<linearGradient id="${P}-interior" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a10"/><stop offset=".35" stop-color="#d8a034"/><stop offset=".55" stop-color="#7a4c0c"/><stop offset="1" stop-color="#3a2204"/></linearGradient>
<linearGradient id="${P}-interior-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient>
<radialGradient id="${P}-esfera" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".2" stop-color="#fff0b0"/><stop offset=".55" stop-color="#e0a83a"/><stop offset="1" stop-color="#4a2c06"/></radialGradient>
<radialGradient id="${P}-brilhante" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#e8f0ff"/><stop offset=".75" stop-color="#9aa8c0"/><stop offset="1" stop-color="#3a4050"/></radialGradient>
<radialGradient id="${P}-rubi" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffd0d8"/><stop offset=".25" stop-color="#ff3a5a"/><stop offset=".7" stop-color="${RUBY}"/><stop offset="1" stop-color="#3a0008"/></radialGradient>
<radialGradient id="${P}-halo" gradientUnits="userSpaceOnUse" cx="150" cy="200" r="120"><stop offset="0" stop-color="#ffd870" stop-opacity=".38"/><stop offset="1" stop-color="#ffd870" stop-opacity="0"/></radialGradient>
<clipPath id="${P}-frente-clip"><path d="${frontWall}"/><path d="${band}"/></clipPath>`;

  const fundo = group(`${P}-fundo-longe`, h.longe) + group(`${P}-fundo-meio`, h.meio + h.almofada);

  // ---- a coroa
  const ball = (p: Peak, shade: boolean): string => {
    const [tx, ty] = tip(p);
    const r = p.big ? 5.6 : 4.4;
    return (
      `<ellipse cx="${f(tx)}" cy="${f(ty + 1)}" rx="${f(r * 0.55)}" ry="1.6" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".4"/>` +
      `<circle cx="${f(tx)}" cy="${f(ty - r + 0.6)}" r="${f(r)}" fill="url(#${P}-esfera)" stroke="#3a2204" stroke-width=".5"/>` +
      (shade ? `<circle cx="${f(tx)}" cy="${f(ty - r + 0.6)}" r="${f(r)}" fill="#000" fill-opacity=".35"/>` : '')
    );
  };
  const dentro =
    `<ellipse cx="${CX}" cy="${CY}" rx="${RX}" ry="${RY}" fill="#2a1804"/>` +
    `<path d="${backWall}" fill="url(#${P}-interior)" stroke="#2a1804" stroke-width=".8"/>` +
    `<path d="${backWall}" fill="url(#${P}-interior-v)"/>` +
    `<path d="${crest(Math.PI / 2, back, (3 * Math.PI) / 2)}" fill="none" stroke="#ffe08a" stroke-width=".8" stroke-opacity=".6"/>` +
    back.map((p) => ball(p, true)).join('');

  // As faixas de reflexo do ouro polido: claras e escuras, verticais, cortadas pela frente da coroa.
  const reflexos =
    `<g clip-path="url(#${P}-frente-clip)">` +
    `<rect width="300" height="420" fill="url(#${P}-polido-v)"/>` +
    `<rect width="300" height="420" fill="#fff" filter="url(#${P}-ouro-tex)" opacity=".3"/>` +
    `<path d="M118 120V280M178 120V280" stroke="#fff" stroke-width="5" stroke-opacity=".55" filter="url(#${P}-b2)"/>` +
    `<path d="M104 120V280M196 120V280" stroke="#3a2204" stroke-width="6" stroke-opacity=".4" filter="url(#${P}-b3)"/>` +
    `<path d="M139 120V280" stroke="#fff6c8" stroke-width="2" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    `</g>`;
  const frente =
    `<path d="${frontWall}" fill="url(#${P}-polido)" stroke="#2a1804" stroke-width=".9"/>` +
    `<path d="${band}" fill="url(#${P}-polido)" stroke="#2a1804" stroke-width=".9"/>` +
    reflexos +
    // O friso fino que acompanha o contorno de cima, e os dois frisos em relevo do aro.
    `<path d="${crest(-Math.PI / 2, front, Math.PI / 2)}" fill="none" stroke="#fff4c0" stroke-width="1.1" stroke-opacity=".85" transform="translate(0 1.6)"/>` +
    `<path d="${arc(0)}" fill="none" stroke="#2a1804" stroke-width="3"/><path d="${arc(0)}" fill="none" stroke="#ffe08a" stroke-width="1.8"/><path d="${arc(-0.8)}" fill="none" stroke="#fff" stroke-width=".6" stroke-opacity=".8"/>` +
    `<path d="${arc(BAND_H - 3)}" fill="none" stroke="#2a1804" stroke-width="3.4"/><path d="${arc(BAND_H - 3)}" fill="none" stroke="#f0c050" stroke-width="2"/><path d="${arc(BAND_H - 3.8)}" fill="none" stroke="#fff" stroke-width=".6" stroke-opacity=".7"/>` +
    `<path d="${arc(5)}${arc(BAND_H - 8)}" fill="none" stroke="#5a3a0a" stroke-width=".7" stroke-opacity=".8"/>`;

  // A fileira de brilhantes no meio do aro, achatados pelo escorço.
  let fileira = '';
  for (let deg = -84; deg <= 84; deg += 9.33) {
    const th = (deg * Math.PI) / 180;
    const sx = Math.max(0.3, Math.cos(th));
    fileira += brilliant(px(th), baseY(th) + BAND_H / 2 - 1.5, 2.6, sx, P);
  }

  // Os medalhões das pontas altas da frente, e as esferas das pontas da frente.
  let medalhoes = '';
  for (const p of front) {
    if (!p.big) continue;
    const sx = 0.45 + 0.55 * Math.cos(p.th);
    const [tx] = tip(p);
    medalhoes += medallion(tx, baseY(p.th) - p.h * 0.4, 14 * sx, 19, sx, P, Math.abs(p.th) < 0.01);
  }
  const esferas = front.map((p) => ball(p, false)).join('');

  const corpo = dentro + frente + fileira + medalhoes + esferas;
  const brilhos = [
    [150, 200, 7],
    [133, 228, 5],
    [80, 190, 4.4],
    [218, 252, 4],
    [148, 141, 6],
    [178, 238, 4.4],
  ]
    .map(([x, y, s]) => star8(x!, y!, s!, s! * 0.14, 4))
    .join('');
  const luz =
    `<path d="${crest(-Math.PI / 2, front, Math.PI / 2)}" fill="none" stroke="#fff8d8" stroke-width="1.6" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    `<path d="${brilhos}" fill="#fff"/>`;
  const artefato =
    group(
      `${P}-artefato-sombra`,
      `<rect width="300" height="420" fill="url(#${P}-halo)"/><ellipse cx="150" cy="278" rx="80" ry="6" fill="#000" fill-opacity=".55" filter="url(#${P}-b2)"/>`,
    ) +
    group(`${P}-artefato-corpo`, corpo) +
    group(`${P}-artefato-luz`, luz);

  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    `<g fill="#fff0c8">${motes(3101, 44, 168, 200, 70, 130, 0.3, 0.9)}</g>` +
    `<path d="${glints(3102, 10, 150, 210, 80, 70, 1.6, 3.4)}" fill="#fff6d8"/>` +
    `</g>`;

  return { defs, fundo, figura: artefato, primeiroPlano: '', efeitos };
}

export const coroa: CardSpec = {
  deck: 'real',
  file: 'k-coroa',
  key: 'K',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A coroa aberta do rei, de ouro maciço polido, com pontas de esfera, medalhões cravejados de brilhantes e um rubi, numa almofada sob o feixe.',
  draw,
};
