/**
 * Humano 3, o Arqueiro (faixa 1: soldado comum). De frente, mirando em quem olha: o arco longo atravessa a carta quase em pé, a mão do
 * arco à frente do peito e a da corda puxada até o queixo; a ponta da flecha aponta para fora da carta. Capuz e capa verde-musgo, gibão de
 * couro, braçadeira e a aljava com as penas por cima do ombro. Atrás, a mata ao amanhecer: troncos altos, a névoa baixa e os raios de sol
 * entrando de cima, que recortam o capuz. Folhas secas caindo e pólen no ar. Família de cor: musgo e âmbar.
 */
import { between, blurs, f, group, leaf, motes, piecesFill, rimMaskPieces, rng, type CardSpec } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { bokeh, calmShade, glints, grain, silhouette, smokeFilter, strands } from './comum.ts';

const P = 'h03';

const CLOAK = 'M122 196Q84 204 64 236Q48 282 44 430H256Q252 282 236 236Q216 204 178 196Z';
const TUNIC = 'M108 214Q150 204 192 214L198 300Q150 312 102 300Z';
const HOOD = 'M118 152Q114 106 150 98Q186 106 182 152Q190 184 184 212Q150 222 116 212Q110 184 118 152Z';
const FACE = 'M134 148Q134 128 150 126Q166 128 166 148Q167 168 159 180Q150 187 141 180Q133 168 134 148Z';
const ARM_L = 'M94 214Q110 204 128 208L142 228Q124 240 104 238Q90 228 94 214Z';
const UPPER_R = 'M176 206Q200 190 222 192L222 210Q202 214 186 226Z';
const FOREARM_R = 'M222 192Q200 178 174 174L170 190Q196 194 218 210Z';
const HAND_BOW = 'M128 214Q130 206 140 206Q148 210 147 222Q145 232 136 232Q127 228 128 214Z';
const HAND_DRAW = 'M162 172Q166 166 176 168Q182 174 180 184Q176 192 166 190Q160 184 162 172Z';

const PIECES = [CLOAK, TUNIC, HOOD, ARM_L, UPPER_R, FOREARM_R, HAND_BOW, HAND_DRAW];

/** O arco: as pontas e a mão. */
const TIP_TOP = [124, 128] as const;
const TIP_BOT = [156, 398] as const;
const GRIP = [137, 220] as const;
const NOCK = [170, 180] as const;

function draw() {
  const r = rng(303);

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${rimMaskPieces(`${P}-recorte`, PIECES, 1.6, 3)}
${silhouette(`${P}-silhueta`, PIECES)}
${grain(`${P}-pano-tex`, 0.08, 0.7, 31, 1.3)}
${grain(`${P}-couro-tex`, 0.9, 0.6, 32, 1.2)}
${grain(`${P}-casca-tex`, 0.4, 0.03, 33, 1.4)}
${smokeFilter(`${P}-nevoa`, 34, [0.75, 0.7, 0.55], 0.008, 0.03)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2a1a"/><stop offset=".4" stop-color="#4a5a32"/><stop offset=".62" stop-color="#a8904a"/><stop offset=".75" stop-color="#5a5a32"/><stop offset="1" stop-color="#0c140a"/></linearGradient>
<radialGradient id="${P}-sol" gradientUnits="userSpaceOnUse" cx="170" cy="150" r="200"><stop offset="0" stop-color="#ffe8a8" stop-opacity=".85"/><stop offset=".3" stop-color="#e8b85a" stop-opacity=".4"/><stop offset="1" stop-color="#e8b85a" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-raio" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c0" stop-opacity=".5"/><stop offset="1" stop-color="#fff0c0" stop-opacity="0"/></linearGradient>
<linearGradient id="${P}-tronco" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a0c08"/><stop offset=".6" stop-color="#22241a"/><stop offset=".85" stop-color="#5a5034"/><stop offset="1" stop-color="#141208"/></linearGradient>
<linearGradient id="${P}-capa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a6a34"/><stop offset=".45" stop-color="#26381c"/><stop offset="1" stop-color="#0a120a"/></linearGradient>
<linearGradient id="${P}-capuz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a7a3e"/><stop offset=".5" stop-color="#2a3e1e"/><stop offset="1" stop-color="#121c0e"/></linearGradient>
<linearGradient id="${P}-couro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a06a3a"/><stop offset=".5" stop-color="#5a3418"/><stop offset="1" stop-color="#22120a"/></linearGradient>
<linearGradient id="${P}-pele" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8b088"/><stop offset=".5" stop-color="#a0684a"/><stop offset="1" stop-color="#4a2a1a"/></linearGradient>
<linearGradient id="${P}-teixo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a2210"/><stop offset=".45" stop-color="#d8a060"/><stop offset=".6" stop-color="#8a5a2a"/><stop offset="1" stop-color="#2a1808"/></linearGradient>
<linearGradient id="${P}-sombra-capuz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050804" stop-opacity=".95"/><stop offset=".55" stop-color="#050804" stop-opacity=".7"/><stop offset="1" stop-color="#050804" stop-opacity="0"/></linearGradient>
<linearGradient id="${P}-nevoa-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${P}-nevoa-m" maskUnits="userSpaceOnUse" x="0" y="250" width="300" height="140"><rect y="250" width="300" height="140" fill="url(#${P}-nevoa-g)"/></mask>
<clipPath id="${P}-rosto-clip"><path d="${FACE}"/></clipPath>
<clipPath id="${P}-capa-clip"><path d="${CLOAK}"/></clipPath>`;

  // ---- fundo: a mata ao amanhecer
  let trunks = '';
  for (const [x, w, lean] of [
    [12, 22, 2],
    [58, 12, -1],
    [92, 8, 1],
    [210, 10, -2],
    [246, 18, 1],
    [288, 26, -2],
  ] as const) {
    trunks += `<path d="M${x - w / 2} 430L${x - w / 2 + lean} -10H${x + w / 2 + lean}L${x + w / 2} 430Z" fill="url(#${P}-tronco)"/>`;
  }
  let farTrunks = '';
  for (let i = 0; i < 14; i++) {
    const x = between(r, 0, 300);
    const w = between(r, 3, 7);
    farTrunks += `M${f(x)} 330V-10h${f(w)}V330Z`;
  }
  let rays = '';
  for (const [x0, w] of [
    [120, 26],
    [170, 18],
    [210, 30],
    [250, 14],
  ] as const) {
    rays += `<path d="M${x0} -10h${w}L${f(x0 - 70 + w * 2)} 380H${f(x0 - 110)}Z" fill="url(#${P}-raio)" opacity=".5" filter="url(#${P}-b6)"/>`;
  }
  let ferns = '';
  for (let i = 0; i < 26; i++) {
    const x = between(r, -10, 310);
    const y = between(r, 380, 430);
    ferns += leaf([x, y], [x + between(r, -24, 24), y - between(r, 20, 40)], between(r, 4, 7), between(r, -0.4, 0.4));
  }
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-sol)"/>` +
    `<path d="${farTrunks}" fill="#2a3220" opacity=".55"/>` +
    rays +
    `<g filter="url(#${P}-b3)">${bokeh(3031, 22, 40, 60, 290, 300, ['#ffe8a0', '#c8d870'], 2, 8, 0.28)}</g>`;
  const fundoMeio =
    trunks +
    `<path d="M0 250H300V390H0Z" fill="#fff" filter="url(#${P}-nevoa)" mask="url(#${P}-nevoa-m)" opacity=".5"/>` +
    `<rect width="300" height="420" fill="#060a05" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o arqueiro
  const sombra = `<g filter="url(#${P}-b6)" transform="translate(5 5)" fill="#000" fill-opacity=".55">${piecesFill(PIECES, '#000')}</g>`;
  const capa =
    `<path d="${CLOAK}" fill="url(#${P}-capa)"/>` +
    `<path d="${CLOAK}" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".3"/>` +
    `<g clip-path="url(#${P}-capa-clip)"><path d="M80 240C70 300 66 370 68 430M100 230C96 300 94 370 96 430M220 240C230 300 234 370 232 430M200 230C204 300 206 370 204 430" fill="none" stroke="#000" stroke-width="4" stroke-opacity=".4" filter="url(#${P}-b1)"/>` +
    `<path d="M74 236C66 300 62 370 62 430" fill="none" stroke="#c8d890" stroke-width="2" stroke-opacity=".25" filter="url(#${P}-b1)"/>` +
    // As dobras largas da capa: faixas de luz e de sombra desfocadas, e a barra bordada de folhas.
    `<path d="M88 250C82 320 80 380 82 430M112 300C110 350 110 400 112 430M188 300C190 350 190 400 188 430" fill="none" stroke="#a8c070" stroke-width="8" stroke-opacity=".14" filter="url(#${P}-b3)"/>` +
    `<path d="M226 250C232 320 236 380 236 430M96 300C94 350 94 400 96 430M206 300C208 350 210 400 210 430" fill="none" stroke="#000" stroke-width="10" stroke-opacity=".35" filter="url(#${P}-b3)"/>` +
    `</g>` +
    `<path d="M128 200Q150 212 172 200" fill="none" stroke="#c89a3a" stroke-width="1.4"/><circle cx="150" cy="208" r="3.4" fill="#c89a3a" stroke="#3a2408" stroke-width=".6"/><path d="M148 206l2 -1.4l2 1.4l-2 3.4Z" fill="#4a7a2a"/>`;
  // A aljava atrás do ombro direito, com as penas.
  let feathers = '';
  for (const [x, y, a] of [
    [192, 164, -8],
    [200, 160, 2],
    [208, 166, 12],
    [186, 170, -16],
  ] as const) {
    feathers += `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 22V0" stroke="#5a3a1a" stroke-width="1.2"/><path d="M0 2Q-4 8 -3 16L0 14L3 16Q4 8 0 2Z" fill="#e8e0d0"/><path d="M0 2V14" stroke="#8a2a1a" stroke-width=".7"/></g>`;
  }
  const aljava = feathers + `<path d="M182 182L214 172L222 196L190 208Z" fill="url(#${P}-couro)" stroke="#1a0c06" stroke-width=".7"/>` + `<path d="M184 186L216 176" stroke="#c89a5a" stroke-width=".8"/>`;
  const gibao =
    `<path d="${TUNIC}" fill="url(#${P}-couro)"/>` +
    `<path d="${TUNIC}" fill="#fff" filter="url(#${P}-couro-tex)" opacity=".4"/>` +
    `<path d="M150 212V306M112 246H188M110 276H192" fill="none" stroke="#1a0c06" stroke-width="1.2"/>` +
    `<path d="M150 212V306M112 246H188M110 276H192" fill="none" stroke="#e0a870" stroke-width=".45" stroke-dasharray="1.4 1.4" transform="translate(1.4 1.4)"/>` +
    // A correia da aljava cruzando o peito.
    `<path d="M112 290L196 196" stroke="#2a1408" stroke-width="6"/><path d="M112 290L196 196" stroke="#a0703a" stroke-width=".8" transform="translate(-2 -1)"/>`;
  const bracos =
    `<path d="${ARM_L}" fill="url(#${P}-capa)"/>` +
    // A braçadeira de couro no braço do arco.
    `<path d="M112 212L130 210L138 226L118 232Z" fill="url(#${P}-couro)" stroke="#1a0c06" stroke-width=".6"/>` +
    `<path d="M116 216L132 214M118 222L135 220M120 228L137 226" stroke="#e0a870" stroke-width=".5"/>` +
    `<path d="${UPPER_R}" fill="url(#${P}-capa)"/><path d="${FOREARM_R}" fill="url(#${P}-capa)"/>` +
    `<path d="M190 184L214 196" stroke="#000" stroke-width="1.4" stroke-opacity=".5"/>`;
  // O arco: o teixo curvo, o punho de couro, a corda puxada até o queixo e a flecha que aponta para fora da carta.
  const bowD = `M${TIP_TOP[0]} ${TIP_TOP[1]}Q${GRIP[0] - 24} ${(TIP_TOP[1] + GRIP[1]) / 2} ${GRIP[0]} ${GRIP[1]}Q${GRIP[0] - 18} ${(GRIP[1] + TIP_BOT[1]) / 2} ${TIP_BOT[0]} ${TIP_BOT[1]}`;
  const arco =
    `<path d="${bowD}" fill="none" stroke="#1a0c04" stroke-width="6.4" stroke-linecap="round"/>` +
    `<path d="${bowD}" fill="none" stroke="url(#${P}-teixo)" stroke-width="4.6" stroke-linecap="round"/>` +
    `<path d="${bowD}" fill="none" stroke="#ffe0a8" stroke-width=".8" stroke-opacity=".7" transform="translate(-1.4 0)"/>` +
    `<path d="M${TIP_TOP[0]} ${TIP_TOP[1]}L${NOCK[0]} ${NOCK[1]}L${TIP_BOT[0]} ${TIP_BOT[1]}" fill="none" stroke="#efe6d0" stroke-width=".8"/>`;
  const flecha =
    `<path d="M${NOCK[0]} ${NOCK[1]}L${GRIP[0] + 2} ${GRIP[1] - 4}" stroke="#6a4420" stroke-width="2"/>` +
    // A ponta, em escorço, maior por estar mais perto.
    `<path d="M${GRIP[0] - 6} ${GRIP[1] - 2}L${GRIP[0] + 4} ${GRIP[1] - 10}L${GRIP[0] + 8} ${GRIP[1] - 2}L${GRIP[0] + 1} ${GRIP[1] + 6}Z" fill="#c8ccd4" stroke="#2a2a30" stroke-width=".6"/>` +
    `<path d="M${GRIP[0] + 4} ${GRIP[1] - 10}L${GRIP[0] + 1} ${GRIP[1] + 6}" stroke="#fff" stroke-width=".6"/>` +
    `<path d="M${NOCK[0] - 2} ${NOCK[1] + 3}l-6 -6l3 7ZM${NOCK[0] - 2} ${NOCK[1] + 3}l6 4l-7 -1Z" fill="#e8e0d0"/>`;
  const maos =
    `<path d="${HAND_BOW}" fill="url(#${P}-pele)"/>` +
    // A mão do arco fechada no punho de couro: os dedos em faixas, o polegar por cima; a da corda com três dedos dobrados na corda.
    `<path d="M130 212.6H146M129.4 218.4H146.6M130 224.2H146M131.6 229.6H144" stroke="#4a2a1a" stroke-width=".9"/>` +
    `<path d="M131 210.4H145M130.4 216.2H146M131 222H145.6" stroke="#ffd0a8" stroke-width=".7" stroke-opacity=".5"/>` +
    `<path d="M144 208Q138 204 132 208Q132 212 140 212Z" fill="url(#${P}-pele)" stroke="#4a2a1a" stroke-width=".5"/>` +
    `<path d="${HAND_DRAW}" fill="url(#${P}-pele)"/>` +
    `<path d="M163 175Q168 172 172 176M162.6 180.6Q168 178 173 182M163.6 186Q168 184 172 187" fill="none" stroke="#4a2a1a" stroke-width=".9"/>` +
    `<path d="M176 170Q182 176 178 184" fill="none" stroke="#ffd0a8" stroke-width=".7" stroke-opacity=".6"/>`;
  // A cabeça: o capuz, o rosto quase todo na sombra (só o queixo e a boca acesos), um olho que brilha mirando.
  const cabeca =
    `<path d="${HOOD}" fill="url(#${P}-capuz)"/>` +
    `<path d="${HOOD}" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".3"/>` +
    `<path d="${FACE}" fill="url(#${P}-pele)"/>` +
    `<g clip-path="url(#${P}-rosto-clip)">` +
    `<rect x="130" y="124" width="40" height="44" fill="url(#${P}-sombra-capuz)"/>` +
    `<path d="M138 146Q143 143 147 146" fill="none" stroke="#000" stroke-width="1.4"/>` +
    `<ellipse cx="143" cy="148" rx="1.6" ry="1" fill="#f0e0b0"/><circle cx="143" cy="148" r="3" fill="#ffe8a0" fill-opacity=".35" filter="url(#${P}-b1)"/>` +
    `<path d="M144 172Q150 174 156 171" fill="none" stroke="#4a2018" stroke-width="1"/>` +
    `<path d="${strands(3032, 8, [140, 176], [160, 176], 0, 8, 1.4)}" fill="none" stroke="#3a2010" stroke-width=".5" stroke-opacity=".7"/>` +
    `</g>` +
    `<path d="M120 150Q122 112 150 104Q178 112 180 150" fill="none" stroke="#0a1008" stroke-width="2.4" stroke-opacity=".7"/>` +
    `<path d="M126 196Q150 210 174 196" fill="none" stroke="#0a1008" stroke-width="2" stroke-opacity=".6"/>`;

  const corpo = capa + aljava + gibao + bracos + cabeca + arco + maos + flecha;
  const luz =
    `<g mask="url(#${P}-recorte)">${piecesFill(PIECES, '#ffe2a0')}</g>` +
    `<path d="M120 152Q116 110 150 100Q184 110 180 152" fill="none" stroke="#fff0c0" stroke-width="1.4" stroke-opacity=".8" filter="url(#${P}-b05)"/>` +
    `<path d="M${TIP_TOP[0] + 1} ${TIP_TOP[1] + 4}Q${GRIP[0] - 20} ${(TIP_TOP[1] + GRIP[1]) / 2} ${GRIP[0] - 1} ${GRIP[1] - 8}" fill="none" stroke="#fff4c8" stroke-width=".9" stroke-opacity=".9"/>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: as samambaias embaixo e folhas secas caindo
  let falling = '';
  for (let i = 0; i < 16; i++) {
    const x = between(r, 10, 290);
    const y = between(r, 130, 380);
    const a = between(r, 0, 360);
    const c = ['#d89a3a', '#b8602a', '#e8c060', '#8a5a2a'][i % 4]!;
    falling += `<path d="${leaf([x, y], [x + Math.cos(a) * 7, y + Math.sin(a) * 7], 2.4, 0.2)}" fill="${c}"/>`;
  }
  const primeiroPlano =
    `<path d="${ferns}" fill="#16220e"/>` +
    `<path d="${ferns}" fill="none" stroke="#6a8a3a" stroke-width=".5" stroke-opacity=".5"/>` +
    calmShade(`${P}-calmo`, '#060a05', 0.55);

  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    falling +
    `<g fill="#fff0b0">${motes(3033, 60, 170, 220, 120, 160, 0.3, 0.9)}</g>` +
    `<path d="${glints(3034, 6, 170, 180, 80, 100, 1.6, 3)}" fill="#fff6d0"/>` +
    `</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const arqueiro: CardSpec = {
  deck: 'humano',
  file: '03-arqueiro',
  key: '03',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Um arqueiro de capuz e capa verde, mirando de frente com o arco longo puxado até o queixo, na mata ao amanhecer.',
  draw,
};
