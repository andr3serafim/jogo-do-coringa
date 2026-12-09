/**
 * Celestial 7, o Leão Alado (faixa 3: recorte de ouro). De corpo inteiro, sentado de perfil no alto de um rochedo, virado para a
 * esquerda, a cabeça erguida e a asa aberta para o alto, diante de uma lua cheia enorme. O pelo é ouro e âmbar, a juba desce em mechas
 * até o peito e escurece para o ametista nas pontas; a lua acende o contorno por trás. Família de cor: ametista e ouro.
 */
import { between, blurs, f, group, leaf, motes, rimMaskPieces, rng, smooth, star8, tube, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from './ceu.ts';

const P = 'c07';
const MOON: Pt = [182, 200];
const MOON_R = 94;
/** A figura inteira cresce 15% e desce até o chão novo (y 336). */
const FIG = 'translate(165 336) scale(1.15) translate(-165 -307)';
/** A cabeça cresce mais 15% em volta do focinho. */
const HEAD_T = 'translate(104 166) scale(1.15) translate(-104 -166)';
const GOLD = '#ffd88a';
const GROUND = 307;

const BODY =
  'M92 214C86 228 84 244 92 256C96 262 97 270 97 280L97 296C96 300 90 300 84 302C80 303 80 307 84 307L116 307C119 306 118 300 116 296' +
  'L116 270C128 266 150 268 166 272C176 276 180 290 178 298C172 299 164 300 158 302C154 304 155 307 160 307L238 307' +
  'C248 306 252 292 250 276C248 258 240 246 228 238C210 222 184 204 156 194C140 188 120 190 108 196C100 202 94 208 92 214Z';
const HEAD =
  'M128 142C118 138 106 138 98 140C92 141 88 144 84 146C78 148 72 150 67 154C63 157 62 162 64 166C64 170 66 174 70 176' +
  'C71 180 72 184 76 186C84 190 100 192 112 190C122 188 128 180 130 168C131 158 130 150 128 142Z';
const FAR_LEG = tube(
  [
    [130, 262],
    [131, 284],
    [129, 302],
  ],
  7.5,
  6.5,
);
const FAR_PAW = 'M122 300C118 301 116 306 120 307L140 307C142 304 140 300 136 299Z';
const TAIL = tube(
  [
    [244, 300],
    [262, 304],
    [278, 300],
    [286, 288],
    [286, 276],
  ],
  3.4,
  2,
);
const TUFT = leaf([286, 280], [284, 258], 6, 0.2);

function draw() {
  const r = rng(727);

  // ---- a juba: mechas curvas de um centro atrás da cabeça; para trás e para baixo cobrem o pescoço e o peito
  const MC: Pt = [118, 170];
  const lock = (deg: number, base: number, len: number, w: number, curl: number): string => {
    const a = (deg * Math.PI) / 180;
    const at = (t: number, bend: number): Pt => {
      const aa = a + ((curl * t) * Math.PI) / 180;
      const rr = base + (len - base) * t;
      return [MC[0] + Math.cos(aa) * rr - Math.sin(aa) * bend, MC[1] + Math.sin(aa) * rr + Math.cos(aa) * bend];
    };
    return tube([at(0, 0), at(0.35, 2.5), at(0.7, -2), at(1, 1)], w, 0.3);
  };
  const maneRing = (n: number, base: number, scale: number, w: number): string => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const deg = -118 + (i / (n - 1)) * 236 + between(r, -4, 4);
      const a = (deg * Math.PI) / 180;
      const down = Math.max(0, Math.sin(a));
      const back = Math.max(0, Math.cos(a));
      const up = Math.max(0, -Math.sin(a));
      const len = (44 + back * 18 + down * 34 - up * 8) * scale * between(r, 0.88, 1.12);
      d += lock(deg, base, len, w * between(r, 0.8, 1.2), 22 + up * 10);
    }
    return d;
  };
  const maneBack = maneRing(56, 10, 1.1, 5.4);
  const maneFront = maneRing(44, 8, 0.82, 4.6);
  // O babado: mechas curtas que nascem logo atrás do olho e emolduram a cara (no espaço da cabeça, antes da escala dela).
  const RC: Pt = [126, 160];
  let ruff = '';
  for (let i = 0; i < 20; i++) {
    const deg = -112 + (i / 19) * 230 + between(r, -4, 4);
    const a = (deg * Math.PI) / 180;
    const len = between(r, 24, 34) + Math.max(0, Math.sin(a)) * 10;
    const curl = (24 * Math.PI) / 180;
    const at = (t: number, bend: number): Pt => {
      const aa = a + curl * t;
      const rr = 13 + (len - 13) * t;
      return [RC[0] + Math.cos(aa) * rr - Math.sin(aa) * bend, RC[1] + Math.sin(aa) * rr + Math.cos(aa) * bend];
    };
    ruff += tube([at(0, 0), at(0.4, 2), at(0.75, -1.5), at(1, 0.5)], between(r, 4.2, 5.6), 0.3);
  }
  const maneMass = 'M112 128C136 118 162 132 170 158C178 186 172 220 150 246C130 262 104 256 96 232C90 210 96 186 104 164C104 148 104 136 112 128Z';

  // ---- a asa erguida: o braço sobe do ombro ao punho; primárias em leque para o alto, secundárias para trás
  const SH: Pt = [158, 200];
  const wing = (): { feathers: string; coverts: string; arm: string } => {
    let feathers = '';
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const base: Pt = [168 - t * 2, 128 - t * 26];
      const a = ((-58 - t * 46) * Math.PI) / 180;
      const len = 46 + t * 24;
      feathers += leaf(base, [base[0] + Math.cos(a) * len, base[1] + Math.sin(a) * len], 6.6, 0.25);
    }
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const base: Pt = [SH[0] + (167 - SH[0]) * t, SH[1] + (132 - SH[1]) * t];
      const a = ((-30 - t * 26) * Math.PI) / 180;
      const len = 48 + t * 6;
      feathers += leaf(base, [base[0] + Math.cos(a) * len, base[1] + Math.sin(a) * len], 7, 0.25);
    }
    let coverts = '';
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 8; i++) {
        const t = i / 7;
        const base: Pt = [SH[0] + (168 - SH[0]) * t - row * 1.5, SH[1] + (122 - SH[1]) * t + row * 2];
        const a = ((-30 - t * 40 - row * 4) * Math.PI) / 180;
        const len = 26 - row * 6;
        coverts += leaf(base, [base[0] + Math.cos(a) * len, base[1] + Math.sin(a) * len], 6 - row * 1.3, 0.2);
      }
    }
    const arm = smooth([
      [SH[0], SH[1] + 4],
      [161, 168],
      [165, 140],
      [168, 120],
    ]);
    return { feathers, coverts, arm };
  };
  const W = wing();

  const pieces = [BODY, W.feathers, TAIL];
  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06021a"/><stop offset=".45" stop-color="#1e0838"/><stop offset=".72" stop-color="#341258"/><stop offset="1" stop-color="#0a0320"/></linearGradient>
<radialGradient id="${P}-brilho" gradientUnits="userSpaceOnUse" cx="${MOON[0]}" cy="${MOON[1]}" r="230"><stop offset=".3" stop-color="#ffe2a8" stop-opacity=".55"/><stop offset=".5" stop-color="#b87ae8" stop-opacity=".3"/><stop offset=".8" stop-color="#6a2aa0" stop-opacity=".12"/><stop offset="1" stop-color="#6a2aa0" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-lua" gradientUnits="userSpaceOnUse" cx="${MOON[0] - 22}" cy="${MOON[1] - 26}" r="${MOON_R * 1.3}"><stop offset="0" stop-color="#fffcee"/><stop offset=".6" stop-color="#fff0cc"/><stop offset="1" stop-color="#f0cc9a"/></radialGradient>
<filter id="${P}-crateras" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="4" seed="77"/><feColorMatrix type="matrix" values="0 0 0 0 .8  0 0 0 0 .62  0 0 0 0 .66  0 0 0 2.2 -1.1"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<linearGradient id="${P}-pelo" gradientUnits="userSpaceOnUse" x1="0" y1="180" x2="0" y2="310"><stop offset="0" stop-color="#f2c47a"/><stop offset=".45" stop-color="#d8954a"/><stop offset=".8" stop-color="#9a5a34"/><stop offset="1" stop-color="#5a2e30"/></linearGradient>
<linearGradient id="${P}-cara" gradientUnits="userSpaceOnUse" x1="70" y1="140" x2="128" y2="192"><stop offset="0" stop-color="#f6d290"/><stop offset=".6" stop-color="#e0a458"/><stop offset="1" stop-color="#b8743e"/></linearGradient>
<radialGradient id="${P}-juba" gradientUnits="userSpaceOnUse" cx="118" cy="170" r="100"><stop offset=".15" stop-color="#ffe2a0"/><stop offset=".4" stop-color="#e8983e"/><stop offset=".68" stop-color="#a04a30"/><stop offset="1" stop-color="#3a1450"/></radialGradient>
<radialGradient id="${P}-pena" gradientUnits="userSpaceOnUse" cx="${MOON[0]}" cy="${MOON[1] - 20}" r="140"><stop offset=".2" stop-color="#fffaf0"/><stop offset=".5" stop-color="#ffe6b8"/><stop offset=".8" stop-color="#c890e8"/><stop offset="1" stop-color="#6a30a8"/></radialGradient>
<linearGradient id="${P}-rocha" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1040"/><stop offset=".25" stop-color="#140624"/><stop offset="1" stop-color="#05020c"/></linearGradient>
${rimMaskPieces(`${P}-recorte`, pieces, -2, 2.4)}
<mask id="${P}-sem-juba" maskUnits="userSpaceOnUse" x="-40" y="-40" width="380" height="500"><rect x="-40" y="-40" width="380" height="500" fill="#fff"/><path d="${maneMass}${maneBack}${maneFront}" fill="#000"/></mask>
<linearGradient id="${P}-babado" gradientUnits="userSpaceOnUse" x1="110" y1="130" x2="150" y2="200"><stop offset="0" stop-color="#f0b060"/><stop offset=".6" stop-color="#c87a3a"/><stop offset="1" stop-color="#8a4428"/></linearGradient>
<clipPath id="${P}-corpo-c"><path d="${BODY}"/></clipPath>
<clipPath id="${P}-cabeca-c"><path d="${HEAD}"/></clipPath>
<clipPath id="${P}-lua-c"><circle cx="${MOON[0]}" cy="${MOON[1]}" r="${MOON_R}"/></clipPath>`;

  // ---- fundo: céu ametista, estrelas, a lua grande, fiapos de nuvem
  let stars = '';
  for (let i = 0; i < 80; i++) {
    const x = between(r, 4, 296);
    const y = between(r, 4, 300);
    if (Math.hypot(x - MOON[0], y - MOON[1]) < MOON_R + 26) continue;
    stars += r() < 0.06 ? `<path d="${star8(x, y, 3, 0.7, 4)}"/>` : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, 1))}" fill-opacity="${f(between(r, 0.3, 0.9))}"/>`;
  }
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<g mask="url(#${P}-calmo)"><g fill="#fff4dc">${stars}</g></g>` +
    `<rect width="300" height="420" fill="url(#${P}-brilho)"/>` +
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="${MOON_R}" fill="url(#${P}-lua)"/>` +
    `<g clip-path="url(#${P}-lua-c)"><rect x="${MOON[0] - MOON_R}" y="${MOON[1] - MOON_R}" width="${MOON_R * 2}" height="${MOON_R * 2}" fill="#fff" filter="url(#${P}-crateras)" opacity=".45"/></g>`;
  const fundoMeio =
    `<rect width="300" height="420" fill="#06021a" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o leão
  const sombra =
    `<g filter="url(#${P}-b3)"><ellipse cx="170" cy="${GROUND + 1}" rx="96" ry="5" fill="#000" fill-opacity=".6"/></g>` +
    `<g filter="url(#${P}-b6)"><path d="${BODY}" fill="#000" fill-opacity=".3" transform="translate(-5 3)"/></g>`;
  const corpo =
    `<path d="${W.feathers}" fill="#4a2878" stroke="#ffd88a" stroke-opacity=".25" stroke-width=".4" transform="rotate(-14 ${SH[0]} ${SH[1]}) translate(-8 0)"/>` +
    `<path d="${FAR_LEG}${FAR_PAW}" fill="#8a4a30"/>` +
    `<path d="${TAIL}" fill="url(#${P}-pelo)"/><path d="${TUFT}" fill="#5a2440"/>` +
    `<path d="${BODY}" fill="url(#${P}-pelo)"/>` +
    `<path d="${W.feathers}" fill="url(#${P}-pena)" stroke="#5a2a8a" stroke-opacity=".5" stroke-width=".45"/>` +
    `<path d="${W.coverts}" fill="url(#${P}-pena)" stroke="#5a2a8a" stroke-opacity=".45" stroke-width=".4"/>` +
    `<path d="${W.arm}" fill="none" stroke="#f6e2c0" stroke-width="6" stroke-linecap="round"/>` +
    `<path d="${maneMass}" fill="#a85a30"/>` +
    `<path d="${maneBack}" fill="url(#${P}-juba)" stroke="#3a1430" stroke-opacity=".45" stroke-width=".45"/>` +
    `<path d="${maneFront}" fill="url(#${P}-juba)" stroke="#5a2430" stroke-opacity=".4" stroke-width=".4"/>` +
    `<g transform="${HEAD_T}"><path d="${HEAD}" fill="url(#${P}-cara)"/>` +
    `<path d="${ruff}" fill="url(#${P}-babado)" stroke="#5a2430" stroke-opacity=".3" stroke-width=".35"/>` +
    `<path d="M116 138C114 128 120 122 128 124C130 132 126 140 120 144Z" fill="#c07a3e"/>` +
    `<path d="M119 136C119 130 122 127 126 128C126 133 124 137 121 139Z" fill="#5a2a2a"/></g>`;
  // Detalhe: sombras do corpo, a coxa, o cotovelo, os dedos, o rosto.
  const toes = (x: number, n: number): string => {
    let d = '';
    for (let i = 1; i < n; i++) d += `M${f(x + i * 6.4)} ${GROUND}v-4`;
    return d;
  };
  const detalhe =
    `<g clip-path="url(#${P}-corpo-c)">` +
    `<path d="M80 300C130 290 190 292 260 300V320H80Z" fill="#3a1650" fill-opacity=".45" filter="url(#${P}-b3)"/>` +
    `<path d="M228 238C198 240 176 264 178 298" fill="none" stroke="#5a2a30" stroke-width="5" stroke-opacity=".35" filter="url(#${P}-b2)"/>` +
    `<ellipse cx="214" cy="262" rx="24" ry="18" fill="#ffe0a0" fill-opacity=".22" filter="url(#${P}-b3)"/>` +
    `<path d="M150 196C176 204 204 220 226 238" fill="none" stroke="#ffe8b0" stroke-width="5" stroke-opacity=".35" filter="url(#${P}-b2)"/>` +
    `</g>` +
    `<path d="M228 238C198 240 176 264 178 298M116 270C112 262 112 254 116 248" fill="none" stroke="#6a3424" stroke-opacity=".55" stroke-width=".9"/>` +
    `<path d="${toes(84, 5)}${toes(160, 4)}" stroke="#5a2a24" stroke-opacity=".7" stroke-width=".8"/>` +
    `<g transform="${HEAD_T}">` +
    `<g clip-path="url(#${P}-cabeca-c)">` +
    // A luz no chanfro, o focinho claro e quadrado, a sombra da maçã e da queixada.
    `<path d="M100 140Q84 144 68 154" fill="none" stroke="#fff0c8" stroke-width="4" stroke-opacity=".45" filter="url(#${P}-b1)"/>` +
    `<path d="M63 160C68 158 78 160 84 168C86 176 84 184 76 186C70 184 66 178 64 170Z" fill="#f4dcb0" fill-opacity=".55" filter="url(#${P}-b1)"/>` +
    `<path d="M92 156C100 162 108 170 112 182L128 182L128 150Z" fill="#a85a2a" fill-opacity=".35" filter="url(#${P}-b3)"/>` +
    `<path d="M78 188C92 192 108 190 122 182" fill="none" stroke="#6a2e1a" stroke-width="3" stroke-opacity=".35" filter="url(#${P}-b1)"/></g>` +
    // O nariz largo, a boca reta que desce para trás, os pontos dos bigodes.
    `<path d="M62 156C64 151 71 151 74 155C73 160 68 163 63 162Z" fill="#3a1418"/>` +
    `<path d="M66 156Q69 154 72 155" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".6"/>` +
    `<path d="M68 162L69 170" fill="none" stroke="#3a1418" stroke-width=".8"/>` +
    `<path d="M66 173Q76 176 87 178" fill="none" stroke="#3a1418" stroke-width="1.1" stroke-linecap="round"/>` +
    `<g fill="#7a4a2a"><circle cx="72" cy="166" r=".6"/><circle cx="76" cy="168" r=".6"/><circle cx="74" cy="163" r=".6"/><circle cx="78" cy="165" r=".6"/></g>` +
    // A sobrancelha pesada em cunha sobre o olho pequeno e fundo.
    `<path d="M89 149C95 144 103 142 111 143C105 146 99 149 93 151Z" fill="#7a3e1c" fill-opacity=".5" filter="url(#${P}-b05)"/>` +
    `<path d="M95 152Q99.5 149.6 104 151.6Q99.5 154.4 95 152Z" fill="#e8a030"/>` +
    `<ellipse cx="99.6" cy="152" rx="1.2" ry="1.7" fill="#1a0a08"/><circle cx="99" cy="151.2" r=".5" fill="#fff" fill-opacity=".8"/>` +
    `<path d="M93 155Q86 160 82 168" fill="none" stroke="#6a2e1c" stroke-width=".9" stroke-opacity=".6"/>` +
    `<path d="M92 142Q102 137 116 140" fill="none" stroke="#fff0c8" stroke-width="1.2" stroke-opacity=".5" stroke-linecap="round"/>` +
    `</g>`;
  const luz =
    `<g mask="url(#${P}-sem-juba)"><g mask="url(#${P}-recorte)">${pieces.map((d) => `<path d="${d}" fill="${GOLD}"/>`).join('')}</g></g>` +
    `<g mask="url(#${P}-sem-juba)"><path d="${W.feathers}" fill="none" stroke="#fff6d8" stroke-opacity=".3" stroke-width="1.4" filter="url(#${P}-b1)"/></g>`;
  const figura =
    group(`${P}-criatura-sombra`, `<g transform="${FIG}">${sombra}</g>`) +
    group(`${P}-criatura-corpo`, `<g transform="${FIG}">${corpo}</g>`) +
    group(`${P}-criatura-detalhe`, `<g transform="${FIG}">${detalhe}</g>`) +
    group(`${P}-criatura-luz`, `<g transform="${FIG}">${luz}</g>`);

  // ---- primeiro plano: o rochedo
  const top: Pt[] = [
    [-10, 348],
    [16, 340],
    [50, 336],
    [150, 337],
    [250, 336],
    [284, 341],
    [310, 350],
  ];
  const rock = smooth(top) + 'L310 430L-10 430Z';
  let cracks = '';
  for (let i = 0; i < 5; i++) {
    const x = between(r, 10, 290);
    cracks += `M${f(x)} ${f(between(r, 344, 366))}l${f(between(r, -8, 8))} ${f(between(r, 14, 30))}l${f(between(r, -6, 6))} ${f(between(r, 10, 24))}`;
  }
  let strata = '';
  for (let i = 0; i < 3; i++) {
    const y = 356 + i * 12 + between(r, -3, 3);
    const x0 = between(r, -10, 120);
    strata += `M${f(x0)} ${f(y)}Q${f(x0 + 60)} ${f(y - 3)} ${f(x0 + between(r, 100, 200))} ${f(y + 2)}`;
  }
  const primeiroPlano =
    `<path d="${rock}" fill="url(#${P}-rocha)"/>` +
    `<path d="${strata}" fill="none" stroke="#6a3a8a" stroke-opacity=".22" stroke-width=".8"/>` +
    `<path d="M-10 338Q150 330 310 342" fill="none" stroke="${GOLD}" stroke-opacity=".25" stroke-width="6" filter="url(#${P}-b3)"/>` +
    `<path d="${smooth(top)}" fill="none" stroke="${GOLD}" stroke-opacity=".45" stroke-width="1"/>` +
    `<path d="${cracks}" fill="none" stroke="#3a1a5a" stroke-opacity=".2" stroke-width=".6"/>`;

  // ---- efeitos: poeira de ouro em volta da lua
  const efeitos = `<g mask="url(#${P}-calmo)"><g fill="#ffe6a0" filter="url(#${P}-b05)">${motes(7071, 44, MOON[0], MOON[1], 130, 120, 0.4, 1.3)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const leaoAlado: CardSpec = {
  deck: 'celestial',
  file: '07-leao-alado',
  key: '07',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'O leão alado de corpo inteiro, sentado de perfil num rochedo, com a asa erguida e a juba de ouro, diante de uma lua cheia enorme.',
  draw,
};
