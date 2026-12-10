/**
 * Egípcio Q, o Escudo de Hórus (faixa 3). O escudo de topo redondo encostado num sarcófago em pé, sob o feixe. No campo de lápis, o Olho
 * de Hórus em ouro e faiança, na forma do udjat: sobrancelha, olho alongado com o traço de kohl para trás, a gota reta descendo da frente
 * e a espiral saindo de baixo da pupila e se enrolando para trás (as duas marcas separadas, sem formar letra). Em volta, o falcão de asas
 * abertas, gravado, com os anéis shen nas garras.
 */
import { between, blurs, f, group, motes, rng, type CardSpec } from '../lib.ts';
import { CARNELIAN, GOLD, LAPIS, OBSIDIAN, tomb, TURQUOISE } from './tumba.ts';

const P = 'eq';
/** O escudo em coordenadas próprias: o meio da base na origem. */
const SHIELD = 'M-44 0L-47 -130Q-47 -184 0 -186Q47 -184 47 -130L44 0Z';
const PLACE = 'translate(126 334) rotate(5)';
const SARC = 'M186 128C168 128 160 142 160 160L154 196Q151 232 156 270L160 336H212L216 270Q221 232 218 196L212 160C212 142 204 128 186 128Z';

/** O udjat com a pupila na origem, olhando para a esquerda. */
function udjat(): { gold: string; white: string; pupil: string } {
  const gold =
    // A sobrancelha.
    `<path d="M-28 -14Q0 -33 44 -23L44 -15.4Q0 -23.4 -25 -7Z"/>` +
    // O contorno do olho e o kohl que segue reto para trás, de ponta quadrada.
    `<path d="M-25 1Q2 -19 29 -2.8L50 -2.8V4.6H27Q2 17 -25 1ZM-21.4 1Q2 14.4 25 0Q2 -15.6 -21.4 1Z" fill-rule="evenodd"/>` +
    // A gota reta, descendo da frente do olho.
    `<path d="M-14.6 9.4L-10.6 8.8Q-11 19 -11.4 24L-7.6 30H-18.4L-15 24Q-14.6 17 -14.6 9.4Z"/>` +
    // A espiral, saindo de baixo da pupila para trás e se enrolando.
    `<path d="M1 11.4C6 24 16 30 26 30C38 30 43 18 35 12.6C28 8.4 20.6 15 24.6 21C27.4 25 33 23.4 32 19" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>`;
  const white = `<path d="M-21.4 1Q2 14.4 25 0Q2 -15.6 -21.4 1Z"/>`;
  const pupil = `<circle cx="2" cy="0" r="7"/>`;
  return { gold, white, pupil };
}

function draw() {
  const t = tomb(P, { seed: 13, pedestal: { cx: 150, top: 334, half: 86, height: 32 }, floor: 344, beam: { top: [160, 184], bottom: [86, 196], floor: 334 } });
  const r = rng(1301);
  const eye = udjat();

  const defs = `
${blurs(P)}
${t.defs}
<linearGradient id="${P}-campo" gradientUnits="userSpaceOnUse" x1="-47" y1="-186" x2="47" y2="0"><stop offset="0" stop-color="#3a52b8"/><stop offset=".5" stop-color="${LAPIS}"/><stop offset="1" stop-color="#0a1238"/></linearGradient>
<linearGradient id="${P}-asa" gradientUnits="userSpaceOnUse" x1="0" y1="-150" x2="0" y2="-40"><stop offset="0" stop-color="#b8863a"/><stop offset="1" stop-color="#4a2e0c"/></linearGradient>
<linearGradient id="${P}-sarc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0e1640"/><stop offset=".4" stop-color="#22306e"/><stop offset="1" stop-color="#070a1e"/></linearGradient>
<radialGradient id="${P}-rosto" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#f6d690"/><stop offset=".7" stop-color="#b8862a"/><stop offset="1" stop-color="#5a3c10"/></radialGradient>
<pattern id="${P}-listras" patternUnits="userSpaceOnUse" width="300" height="6"><rect width="300" height="3.4" fill="#a87a2a"/><rect y="3.4" width="300" height="2.6" fill="${LAPIS}"/></pattern>
<clipPath id="${P}-campo-c"><path d="${SHIELD}"/></clipPath>`;

  // ---- o sarcófago em pé, atrás (a parte de baixo cai na zona do naipe e escurece)
  const sarcophagus =
    `<path d="${SARC}" fill="url(#${P}-sarc)"/>` +
    `<path d="M186 130C170 130 162 142 162 158L158 196H214L210 158C210 142 202 130 186 130Z" fill="url(#${P}-listras)" opacity=".85"/>` +
    `<path d="M186 142C176 142 172 152 172 162C172 176 178 186 186 188C194 186 200 176 200 162C200 152 196 142 186 142Z" fill="url(#${P}-rosto)"/>` +
    `<path d="M177 158Q180.6 156 184 157.6M188 157.6Q191.4 156 195 158" fill="none" stroke="${LAPIS}" stroke-width="1.4"/>` +
    `<path d="M177.6 162Q180.6 159.6 183.6 162Q180.6 164 177.6 162ZM188.4 162Q191.4 159.6 194.4 162Q191.4 164 188.4 162Z" fill="#f4efe6"/><circle cx="180.6" cy="162" r="1.1" fill="${OBSIDIAN}"/><circle cx="191.4" cy="162" r="1.1" fill="${OBSIDIAN}"/>` +
    `<path d="M177 162H176M195 162H196.6" stroke="${LAPIS}" stroke-width="1"/>` +
    `<path d="M183 175Q186 176.6 189 175" fill="none" stroke="#6a4414" stroke-width=".9"/>` +
    `<path d="M160 196Q186 224 214 196" fill="none" stroke="${GOLD}" stroke-width="5" stroke-opacity=".7"/>` +
    `<path d="M162 204Q186 230 212 204" fill="none" stroke="${TURQUOISE}" stroke-width="2.4" stroke-opacity=".6"/>` +
    `<rect x="180" y="222" width="12" height="110" fill="${GOLD}" fill-opacity=".45"/>` +
    `<path d="M183 230H189M183 244H189M183 258H189M183 272H189M183 286H189M183 300H189" stroke="#0e1640" stroke-width="1.4" stroke-opacity=".7"/>` +
    `<path d="M160 160C160 142 168 129 186 129" fill="none" stroke="#fff0c8" stroke-width="1" stroke-opacity=".5"/>`;
  const fundo = group(`${P}-fundo-longe`, t.longe) + group(`${P}-fundo-meio`, t.calmed(t.meio + sarcophagus));

  // ---- o escudo
  const feathers = (side: number): string => {
    let d = '';
    for (let i = 0; i < 6; i++) {
      const y = -128 + i * 14;
      d += `M${f(side * 8)} ${f(y + 4)}Q${f(side * 24)} ${f(y - 4)} ${f(side * 39)} ${f(y + 6)}`;
    }
    return d;
  };
  const wingL = 'M-6 -140Q-34 -152 -41 -124L-41 -46Q-32 -66 -28 -96Q-22 -122 -6 -128Z';
  const wingR = 'M6 -140Q34 -152 41 -124L41 -46Q32 -66 28 -96Q22 -122 6 -128Z';
  const falcon =
    `<path d="${wingL}${wingR}" fill="url(#${P}-asa)" fill-opacity=".9"/>` +
    `<path d="${feathers(-1)}${feathers(1)}" fill="none" stroke="#5a3a10" stroke-width=".8" stroke-opacity=".8"/>` +
    // A cabeça do falcão de perfil, olhando para a esquerda, com a marca sob o olho.
    `<path d="M-9 -138Q-15 -96 -10 -44H10Q15 -96 9 -138Z" fill="url(#${P}-asa)"/>` +
    `<path d="M-7 -124Q0 -118 7 -124M-8 -112Q0 -106 8 -112M-8 -100Q0 -94 8 -100M-8 -88Q0 -82 8 -88" fill="none" stroke="#5a3a10" stroke-width=".7" stroke-opacity=".7"/>` +
    `<path d="M10 -136Q13 -158 2 -167Q-8 -171 -14 -163L-17 -160Q-12 -152 -10 -136Z" fill="url(#${P}-asa)"/>` +
    `<path d="M-14 -163Q-20 -163 -22 -157Q-22 -152 -18 -151L-17.4 -155Q-16 -158 -13 -158Z" fill="#3a2a10"/>` +
    `<circle cx="-6" cy="-158" r="2.2" fill="${OBSIDIAN}"/><circle cx="-6.6" cy="-158.6" r=".6" fill="#fff"/>` +
    `<path d="M-6 -155.6Q-7 -149 -10 -145M-3.6 -158H6" fill="none" stroke="${OBSIDIAN}" stroke-width="1.2" stroke-linecap="round"/>` +
    // A cauda em leque e os anéis shen nas garras.
    `<path d="M-9 -46L-13 -20Q0 -16 13 -20L9 -46Z" fill="url(#${P}-asa)"/><path d="M-4.4 -44L-6 -19M0 -44V-18M4.4 -44L6 -19" stroke="#5a3a10" stroke-width=".7"/>` +
    `<circle cx="-18" cy="-36" r="4.4" fill="none" stroke="${GOLD}" stroke-width="1.6"/><path d="M-23 -31H-13" stroke="${GOLD}" stroke-width="1.6"/>` +
    `<circle cx="18" cy="-36" r="4.4" fill="none" stroke="${GOLD}" stroke-width="1.6"/><path d="M13 -31H23" stroke="${GOLD}" stroke-width="1.6"/>`;
  const rimDash = '3 2.4';
  const shield =
    `<path d="${SHIELD}" fill="url(#${P}-campo)"/>` +
    `<g clip-path="url(#${P}-campo-c)" opacity=".62">${falcon}</g>` +
    `<path d="${SHIELD}" fill="none" stroke="url(#${P}-ouro)" stroke-width="6"/>` +
    `<path d="${SHIELD}" fill="none" stroke="${CARNELIAN}" stroke-width="1.6" stroke-dasharray="${rimDash}" transform="scale(.985 .995)"/>` +
    `<path d="M-45 -6H45" stroke="${GOLD}" stroke-width="2"/>`;
  const eyeArt =
    `<g transform="translate(0 -92) scale(1.12)">` +
    `<g fill="#f6f0e2">${eye.white}</g>` +
    `<g fill="${OBSIDIAN}">${eye.pupil}</g><circle cx="0" cy="-2.6" r="1.6" fill="#fff"/>` +
    `<g fill="#f6cf6a" color="#f6cf6a" stroke="#0a1030" stroke-width="1.1" paint-order="stroke">${eye.gold}</g>` +
    `</g>`;
  const luz =
    `<path d="M-46 -128Q-46 -182 0 -185" fill="none" stroke="#fff4d0" stroke-width="2" stroke-opacity=".7" filter="url(#${P}-b1)"/>` +
    `<g transform="translate(0 -92) scale(1.12)"><path d="M-25 1Q2 -19 29 -1.4" fill="none" stroke="#fffbe8" stroke-width="1.2" stroke-opacity=".8"/></g>` +
    `<ellipse cx="-6" cy="-100" rx="30" ry="40" fill="#fff0c0" fill-opacity=".12" filter="url(#${P}-b6)"/>` +
    `<path d="M-30 -186L-29 -182L-25 -181L-29 -180L-30 -176L-31 -180L-35 -181L-31 -182Z" fill="#fff" transform="translate(-6 22)"/>`;
  const artefato =
    group(`${P}-artefato-sombra`, `<ellipse cx="132" cy="335" rx="56" ry="5" fill="#020308" fill-opacity=".65" filter="url(#${P}-b2)"/>`) +
    group(`${P}-artefato-corpo`, `<g transform="${PLACE}">${shield}</g>`) +
    group(`${P}-artefato-detalhe`, `<g transform="${PLACE}">${eyeArt}</g>`) +
    group(`${P}-artefato-luz`, `<g transform="${PLACE}">${luz}</g>`);

  let dust = '';
  for (let i = 0; i < 40; i++) {
    const y = between(r, 30, 320);
    const x = 172 - (y / 320) * 46 + between(r, -14, 14);
    dust += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, 0.9))}"/>`;
  }
  const efeitos = `<g mask="url(#${P}-calmo)"><g fill="#fff0c8" fill-opacity=".8">${dust}</g><g fill="#fff0c8">${motes(1302, 14, 130, 240, 70, 80, 0.3, 0.8)}</g></g>`;

  return { defs, fundo, figura: artefato, primeiroPlano: '', efeitos };
}

export const escudo: CardSpec = {
  deck: 'egipcio',
  file: 'q-escudo',
  key: 'Q',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'O escudo de Hórus encostado num sarcófago em pé: o Olho de Hórus em ouro no campo de lápis, com o falcão de asas abertas gravado em volta.',
  draw,
};
