/**
 * Egípcio Coringa, o Ídolo de Anúbis (faixa 3, escaravelho no topo da moldura). Um busto de basalto e ouro sobre o pedestal: a cabeça de
 * chacal de perfil, olhando para a esquerda, sobre ombros de frente, como na arte egípcia. Orelhas altas e pontudas, com o ouro por
 * dentro; focinho longo e fino; o olho de ouro aceso. A peruca listrada cai sobre o ombro, o colar largo cobre o peito, e nele pende o
 * escaravelho alado, o mesmo da moldura. Aos lados, dois vasos canópicos de alabastro, de tampa de chacal e de falcão. O volume vem do
 * relevo do deck Egípcio (`egito/comum.ts`), para o Coringa e as nove cartas serem da mesma mão. Sem marcas nos cantos: o Coringa não tem
 * valor nem naipe, só o escaravelho no topo.
 */
import { between, blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { el, film, linear, move, place, radial, relief, spine, type Matrix } from '../egito/comum.ts';
import { GLYPHS, tomb } from './tumba.ts';

const P = 'ew';

const HEAD =
  'M84.4 163.4C84 159 88.4 156.6 94 156.4C104 153 114 147.4 123 140.4C131 133 140 124.6 151 119.6C166 113 186 113 196 129C205 146 208 178 203 210H157C153 199 147 191 137 186.4C125 182.6 110 180.6 99 177.6C93 176.4 89.4 174 88.6 170.8C86 169.6 84.6 167 84.4 163.4Z';
const EAR = 'M166 130C162 104 165 74 180 45C193 62 201 94 199 136C188 128 176 126 166 130Z';
const EAR_IN = 'M173 122C170 101 172.6 80 181 60C189.6 77 193.4 100 192 126C186 121.6 179 120.4 173 122Z';
const EAR_FAR = 'M150 124C147 98 151 76 162 54C171 70 176 94 174 118C166 116 157 119 150 124Z';
const EAR_FAR_IN = 'M156 118C154.6 98 157.6 82 162.6 68C168 82 170 98 169 113C164 112.6 160 114.6 156 118Z';
/** A peruca: nasce atrás da orelha, faz a nuca e desce na frente do ombro. */
const WIG = 'M171 137C180 125 199 126 207 143C216 164 221 196 226 236L227 248H170C176 214 177 184 170 158C168 150 168 143 171 137Z';
const BUST = 'M150 200C146 210 130 213 114 221C96 230 88 250 88 274C88 286 88 294 89 301H234C235 294 235 286 235 274C235 250 227 231 210 222C200 216 194 210 190 200Z';
/** O sulco entre o braço e o peito. */
const CREASE = 'M112 301C117 282 116 262 107 246M211 301C206 282 207 263 216 247';

function draw() {
  const t = tomb(P, { seed: 15, calm: 0, pedestal: { cx: 160, top: 300, half: 72, height: 48 }, beam: { top: [140, 166], bottom: [104, 214], floor: 300 }, beamStrength: 0.3 });
  const r = rng(1501);
  const grain = film(`${P}-grao`, 31, 0.12);
  const lit = (id: string, o: Partial<Parameters<typeof relief>[1]>): string =>
    relief(`${P}-${id}`, { soft: 1.6, height: 5, from: 236, elevation: 38, light: '#e8f0ff', diffuse: 1.7, ambient: 0.22, spec: 1, shine: 18, specColor: '#c8d8ff', ...o });

  const defs = `
${blurs(P)}
${t.defs}${grain.defs}
${radial(`${P}-aureola`, [138, 146], 150, [[0, '#a8c4ff', 0.62], [0.35, '#5a82e8', 0.34], [0.7, '#2a48b0', 0.12], [1, '#1b2a6b', 0]])}
${linear(`${P}-basalto`, [90, 110], [210, 230], [[0, '#414b55'], [0.45, '#1d2329'], [1, '#0c0f13']])}
${linear(`${P}-ouro-c`, [0, 40], [0, 350], [[0, '#ffe7a4'], [0.5, '#dda43c'], [1, '#8a5a18']])}
${linear(`${P}-peito`, [104, 210], [220, 262], [[0, '#d89c3c'], [0.5, '#b07826'], [1, '#6a4212']])}
${linear(`${P}-granito`, [78, 0], [244, 0], [[0, '#6a5e84'], [0.32, '#80749a'], [0.7, '#3c3456'], [1, '#1c1730']])}
${linear(`${P}-alabastro`, [-16, 0], [16, 0], [[0, '#c8b48c'], [0.4, '#f4e8cc'], [0.75, '#c0a880'], [1, '#6a583e']])}
${radial(`${P}-olho`, [142, 142.6], 9, [[0, '#fffbe0'], [0.45, '#ffd04a'], [1, '#c87a10']])}
${lit('largo', { soft: 8, height: 22, spec: 0.5, shine: 9 })}
${lit('corpo', { soft: 4.4, height: 12, spec: 0.8, shine: 13 })}
${lit('fina', { soft: 1.3, height: 3.4, spec: 0.7, shine: 14 })}
${lit('aurea', { soft: 1.4, height: 4.6, light: '#fff4dc', diffuse: 1.5, spec: 1.1, specColor: '#ffeebc' })}
${relief(`${P}-rocha`, { soft: 1.6, height: 5, from: 236, elevation: 44, light: '#f0e8ff', diffuse: 1.4, ambient: 0.12, spec: 0.2, shine: 8, grain: { freq: '.5 .6', amount: 0.24, seed: 12 } })}
${relief(`${P}-contra`, { soft: 2.6, height: 8, from: 186, elevation: 14, light: '#000000', diffuse: 0, ambient: 0, spec: 1.3, shine: 16, specColor: '#ffe6b0' })}
${relief(`${P}-costas`, { soft: 2.4, height: 8, from: 346, elevation: 12, light: '#000000', diffuse: 0, ambient: 0, spec: 1.1, shine: 16, specColor: '#5a8cff' })}
<clipPath id="${P}-peruca"><path d="${WIG}"/></clipPath><clipPath id="${P}-cabeca"><path d="${HEAD}"/></clipPath>`;

  const gold = (d: string): string => el(d, `fill="url(#${P}-ouro-c)" filter="url(#${P}-aurea)"`);
  const stone = (d: string, filter: string): string => el(d, `fill="url(#${P}-basalto)" filter="url(#${P}-${filter})"`);

  // ---- os vasos canópicos: o de tampa de chacal à esquerda, o de falcão à direita, os dois virados para o ídolo
  const jar = (x: number, y: number, s: number, lid: 'chacal' | 'falcao'): string => {
    const k: Matrix = place(x, y, 0, s);
    const g = (d: string): string => move(d, k);
    const signs = [0, 1, 2].map((i) => `<path d="${GLYPHS[(i * 3 + 1 + (lid === 'falcao' ? 1 : 0)) % GLYPHS.length]}" transform="translate(${f(x - 3.6 * s)} ${f(y + (-35.6 + i * 10.6) * s)}) scale(${f(0.72 * s)})"/>`).join('');
    const head =
      lid === 'chacal'
        ? el(g('M-11 -45C-13 -55 -10 -63 -3 -65L-6 -79C-1 -76 1.6 -71 2.6 -66.4L4 -77C8 -73 9.4 -67 9 -62C14 -59.6 19 -57 22.4 -53.6C23 -51.4 21 -50 18.4 -50.2C14 -50.4 11 -49.6 11 -45Z'), `fill="#2a3138" filter="url(#${P}-corpo)"`) +
          el(g('M5 -58.6C7.4 -60 10 -59.4 11.4 -57.2C9 -56.2 6.6 -56.6 5 -58.6Z'), 'fill="#ffc840"') +
          el(g('M20.4 -54.4C22.4 -54.4 23.4 -52.6 22.2 -51.4C20.6 -51 19.4 -52.6 20.4 -54.4Z'), 'fill="#050607"')
        : el(g('M12 -45C15 -56 10 -66 -1 -66C-8 -66 -13 -62 -13.4 -56C-13.4 -51 -12 -47 -11 -45Z'), `fill="#a8742a" filter="url(#${P}-corpo)"`) +
          el(g('M-11.6 -59C-6 -60 -1 -57 0 -51C0 -48.6 -1 -46.4 -2 -45H-11C-12.6 -49 -13 -54 -11.6 -59Z'), `fill="#f0dcb4" filter="url(#${P}-fina)"`) +
          el(g('M-6.4 -56.6C-7.4 -52.4 -7 -48.6 -5 -45.6C-2.8 -48 -2 -52 -2.6 -55.6Z'), `fill="#4a2a10" filter="url(#${P}-fina)"`) +
          el(g('M-11.6 -60C-15.6 -60 -18.2 -57 -17.6 -52.6C-16 -54.6 -14 -55.2 -11.4 -54.8C-10.8 -56.6 -10.8 -58.4 -11.6 -60Z'), `fill="#2a1c12" filter="url(#${P}-fina)"`) +
          `<circle cx="${f(x - 6 * s)}" cy="${f(y - 57.6 * s)}" r="${f(2 * s)}" fill="#120a04"/><circle cx="${f(x - 6 * s)}" cy="${f(y - 57.6 * s)}" r="${f(1.3 * s)}" fill="#ffc040"/><circle cx="${f(x - 6.3 * s)}" cy="${f(y - 57.8 * s)}" r="${f(0.6 * s)}" fill="#120a04"/>` +
          el(g('M-11.4 -60.6C-8 -62.4 -4 -61.6 -1.4 -58.4L-3 -57C-5.4 -59 -8 -59.8 -11 -59Z'), `fill="#6a3e14" filter="url(#${P}-fina)"`);
    return (
      `<ellipse cx="${x + 5}" cy="${y + 1}" rx="${19 * s}" ry="${4 * s}" fill="#020308" fill-opacity=".75" filter="url(#${P}-b1)"/>` +
      `<g transform="translate(${x} ${y})">${el(move('M-12 0C-16 -14 -17 -30 -12 -41H12C17 -30 16 -14 12 0Z', place(0, 0, 0, s)), `fill="url(#${P}-alabastro)" filter="url(#${P}-corpo)"`)}</g>` +
      el(g('M-5.4 -38H5.4V-4H-5.4Z'), `fill="#e2b04a" fill-opacity=".45" filter="url(#${P}-fina)"`) +
      `<g fill="none" stroke="#5a3408" stroke-width="1.2" stroke-opacity=".9" stroke-linecap="round" stroke-linejoin="round">${signs}</g>` +
      gold(g('M-13.4 -46C-8 -43.6 8 -43.6 13.4 -46L12.6 -40C7 -38 -7 -38 -12.6 -40Z')) +
      gold(g('M-13 -3.4C-7 -1.6 7 -1.6 13 -3.4L12.4 1.4C7 3 -7 3 -12.4 1.4Z')) +
      head
    );
  };

  // ---- o pedestal, por cima do da tumba: a cornija, o toro de ouro, o corpo com o cartucho e os sinais em ouro, o degrau
  let flutes = '';
  for (let i = 0; i < 24; i++) flutes += `M${f(86.4 + i * 6.42)} 301.6L${f(89.6 + i * 6.12)} 310.4`;
  const sign = (i: number, x: number, y: number, s: number): string => `<path d="${GLYPHS[i]}" transform="translate(${x} ${y}) scale(${s})"/>`;
  const signs = sign(9, 101, 320.6, 1.6) + sign(0, 122, 320.6, 1.6) + sign(5, 182, 320.6, 1.6) + sign(7, 203, 320.6, 1.6);
  const plinth =
    `<ellipse cx="164" cy="351" rx="98" ry="8" fill="#020308" fill-opacity=".8" filter="url(#${P}-b2)"/>` +
    el('M74 351L78 340H242L246 351Z', `fill="url(#${P}-granito)" filter="url(#${P}-rocha)"`) +
    el('M88 316H232V341H88Z', `fill="url(#${P}-granito)" filter="url(#${P}-rocha)"`) +
    el('M80 299.6H240L233 313H87Z', `fill="url(#${P}-granito)" filter="url(#${P}-rocha)"`) +
    el(flutes, 'fill="none" stroke="#1d3f9a" stroke-width="3"') +
    gold('M79 298.4H241L240 302H80Z') +
    gold('M86 312H234V317H86Z') +
    `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#0c0818" stroke-width="1.1" stroke-opacity=".85">${signs}</g><g stroke="#ffd98a" stroke-width=".45" stroke-opacity=".9" transform="translate(.5 .6)">${signs}</g></g>` +
    `<g filter="url(#${P}-aurea)">${el('M147 322H173C178 322 180 325 180 329C180 333 178 336 173 336H147C142 336 140 333 140 329C140 325 142 322 147 322Z', `fill="none" stroke="url(#${P}-ouro-c)" stroke-width="2"`)}</g>` +
    // No cartucho, só o disco e as duas asas: nada escrito.
    gold('M160 325.4C162.2 325.4 163.8 327 163.8 329C163.8 331 162.2 332.6 160 332.6C157.8 332.6 156.2 331 156.2 329C156.2 327 157.8 325.4 160 325.4Z') +
    el('M154.6 327C151 326 147 326 144.4 327.6C147 330 151 331 154.6 331ZM165.4 327C169 326 173 326 175.6 327.6C173 330 169 331 165.4 331Z', 'fill="#e2b04a"');

  const jars = jar(42, 340, 1.12, 'chacal') + jar(270, 340, 1.12, 'falcao');
  const fundo =
    group(`${P}-fundo-longe`, t.longe + `<rect width="300" height="420" fill="url(#${P}-aureola)" style="mix-blend-mode:screen"/>`) + group(`${P}-fundo-meio`, t.meio + plinth + jars);

  // ---- o busto: os ombros de basalto, o colar em fileiras com as gotas e o escaravelho alado
  const arc = (R: number): string => `M${f(161 - R)} 214A${R} ${f(R * 0.8)} 0 0 0 ${f(161 + R)} 214`;
  const ring = (R: number, w: number, c: string, dash: string): string => `<path d="${arc(R)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="${dash}"/>`;
  let drops = '';
  for (let i = 0; i < 23; i++) {
    const a = Math.PI * (0.05 + (i / 22) * 0.9);
    drops += move('M-2.2 0C-3.4 3.4 -2 7.2 0 8.6C2 7.2 3.4 3.4 2.2 0Z', place(161 + Math.cos(a) * 58.4, 214 + Math.sin(a) * 46.6, (a * 180) / Math.PI - 90));
  }
  const collar =
    gold(drops) +
    `<g filter="url(#${P}-aurea)">${el(`${arc(59)}L190 206C180 216 142 216 132 206Z`, `fill="url(#${P}-peito)"`)}` +
    ring(53.6, 5.6, '#2bb3a6', '3.4 1.1') + ring(46.4, 4.8, '#c23c2c', '3 1.1') + ring(39.8, 4.8, '#2448a8', '3 1.1') + ring(33.4, 4.2, '#2bb3a6', '2.6 1') + ring(27.6, 3.8, '#c23c2c', '2.4 1') + '</g>';
  // O escaravelho do peito: o corpo de lápis, as asas de ouro e turquesa, o disco de cornalina.
  let wings = '';
  let bars = '';
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const m = place(161 + s * 5, 282 + i * 1.6, 0, 1, s < 0);
      wings += move(`M0 -4C12 ${-9 + i * 3.4} 26 ${-9 + i * 4.4} ${36 - i * 5} ${-3 + i * 3.6}C26 ${-2 + i * 4} 12 ${-1 + i * 3} 0 2Z`, m);
      bars += move(`M7 ${-4.6 + i * 2.6}C16 ${-6.4 + i * 3.4} 24 ${-5.6 + i * 3.8} ${31 - i * 5} ${-3 + i * 3.6}`, m);
    }
  }
  const pectoral =
    el(wings, `fill="#d89c38" filter="url(#${P}-aurea)"`) +
    el(bars, 'fill="none" stroke="#2bb3a6" stroke-width="1.6"') +
    el('M161 272C166 272 169 276 169 281C170.6 287 168 294 161 296C154 294 151.4 287 153 281C153 276 156 272 161 272Z', `fill="#2a52b8" filter="url(#${P}-aurea)"`) +
    el('M153.4 281.6Q161 285 168.6 281.6M161 284V295.6', 'fill="none" stroke="#0a1a4a" stroke-width="1.1"');

  // ---- a cabeça: o perfil em planos de basalto, com os traços incrustados em ouro
  let stripes = '';
  for (let i = 0; i < 22; i++) stripes += `M160 ${f(136 + i * 6)}C178 ${f(129 + i * 5.7)} 204 ${f(131 + i * 5.6)} 236 ${f(143 + i * 5.5)}`;
  const wig =
    el(WIG, `fill="#1c2f78" filter="url(#${P}-largo)"`) +
    `<g clip-path="url(#${P}-peruca)"><g filter="url(#${P}-aurea)">${el(stripes, `fill="none" stroke="url(#${P}-ouro-c)" stroke-width="3.1"`)}</g></g>` +
    gold('M171 137C168 143 168 150 170 158C177 184 176 214 170 248H175.4C181 214 182 184 175 157C173.4 150 173.4 144 176 138.6Z') +
    gold('M170 243.6H227V251H169Z');
  const ear = (d: string, inner: string, far: boolean): string => {
    const ribs = spine(far ? [[162, 112], [163, 72]] : [[182, 120], [181, 66]], 6).map((k) => `M${f(k.p[0] - 5)} ${f(k.p[1] + 4)}Q${f(k.p[0])} ${f(k.p[1])} ${f(k.p[0] + 5)} ${f(k.p[1] + 4)}`).join('');
    return (
      stone(d, 'corpo') +
      el(inner, 'fill="#07090c"') +
      `<g${far ? ' opacity=".6"' : ''}>${el(inner, `fill="#a86c1c" filter="url(#${P}-aurea)"`)}${el(ribs, 'fill="none" stroke="#6a3e0c" stroke-width="1" stroke-opacity=".45"')}</g>`
    );
  };
  const head =
    stone(HEAD, 'largo') +
    `<g clip-path="url(#${P}-cabeca)">` +
    // Os planos: a cana do focinho, a bochecha, o músculo da mandíbula, o lábio.
    stone('M92 158C104 155 116 149 126 141.6C133 143 133 150 126 155C115 162 102 166 90 166.4C88 163 89 159.6 92 158Z', 'fina') +
    `<g opacity=".55">${stone('M136 158C146 148 162 147 171 155C178 164 176 180 164 192C156 192 150 187 143 183C138 176 134 166 136 158Z', 'corpo')}</g>` +
    stone('M90 172.4C104 175 118 177.4 130 176.4C136 178 138 182 134 185C122 182 108 180 98 177.4C94 176.4 91 174.8 90 172.4Z', 'fina') +
    '</g>' +
    // O nariz, a boca e a dobra que sobe para a bochecha.
    el('M84.4 163.4C84 159 88.4 156.4 93.4 156.6C97 159 96 165 91.6 167.6C88 168.6 84.8 167 84.4 163.4Z', `fill="#0a0c10" filter="url(#${P}-corpo)"`) +
    el('M87 162.4C88.4 160.8 90.6 161.2 91 163C89.8 164.6 87.6 164.4 87 162.4Z', 'fill="#000"') +
    el('M89.4 170.4C104 174.6 120 176.4 131 173.4C134.4 172 136.4 169.4 136.6 166.6', 'fill="none" stroke="#050608" stroke-width="1.7" stroke-linecap="round"') +
    el('M90 172C104 176 120 178 131.6 175', 'fill="none" stroke="#8a9cb0" stroke-width=".7" stroke-opacity=".6" stroke-linecap="round"');
  const EYE = 'M129.6 147C134 139 145 136.4 154 141.4C149 148.6 138 150.6 129.6 147Z';
  const detalhe =
    el('M127 148C132 137.4 146 133.4 157 141C151 151 137 153 127 148Z', 'fill="#040506"') +
    el(EYE, `fill="url(#${P}-olho)"`) +
    `<circle cx="142.6" cy="143" r="2.9" fill="#1a0c02"/><circle cx="141.6" cy="142" r=".9" fill="#fff"/>` +
    // O contorno do olho à egípcia, em ouro: a arcada, a linha que o alonga e a lágrima.
    `<g filter="url(#${P}-aurea)">${el('M127 141.6C134 131.4 148 128.4 160 134M126 148.6C132 153.6 147 153.4 156.4 143.4C160 141.6 164 140.6 168 140.4M136 152.6C137.4 158.6 137 163.6 134.4 168.4', `fill="none" stroke="url(#${P}-ouro-c)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"`)}</g>` +
    // A coleira de ouro na nuca do focinho: três fios que descem a cana.
    `<g filter="url(#${P}-aurea)">${el('M106 154.6C112 152 118 148.4 123 144.4', `fill="none" stroke="url(#${P}-ouro-c)" stroke-width="1.5" stroke-linecap="round" stroke-dasharray=".1 3.6"`)}</g>`;

  const corpo = stone(BUST, 'largo') + el(CREASE, `fill="none" stroke="#020304" stroke-width="3" stroke-opacity=".7" stroke-linecap="round" filter="url(#${P}-b1)"`) + ear(EAR_FAR, EAR_FAR_IN, true) + head + wig + ear(EAR, EAR_IN, false) + collar + pectoral;
  const luz =
    // A luz da parede recorta o perfil por trás; do outro lado, o azul da sala.
    `<g style="mix-blend-mode:screen">${[HEAD, EAR, EAR_FAR].map((d) => el(d, `fill="#000" filter="url(#${P}-contra)"`)).join('')}${el(BUST, `fill="#000" filter="url(#${P}-contra)" opacity=".7"`)}${[EAR, WIG, BUST].map((d) => el(d, `fill="#000" filter="url(#${P}-costas)"`)).join('')}</g>` +
    // O olho aceso.
    `<ellipse cx="142" cy="143" rx="16" ry="9" fill="#ffc840" fill-opacity=".5" filter="url(#${P}-b3)"/>`;
  const artefato =
    group(`${P}-artefato-sombra`, `<ellipse cx="164" cy="300.6" rx="72" ry="5" fill="#020308" fill-opacity=".7" filter="url(#${P}-b1)"/>`) +
    group(`${P}-artefato-corpo`, corpo) +
    group(`${P}-artefato-detalhe`, detalhe) +
    group(`${P}-artefato-luz`, luz);

  let dust = '';
  for (let i = 0; i < 34; i++) {
    const y = between(r, 40, 300);
    const x = 150 - (y / 300) * 52 + between(r, -22, 22);
    dust += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, 1))}"/>`;
  }
  const embers: Pt = [160, 180];
  const efeitos = `<g fill="#fff0c8" fill-opacity=".45">${dust}</g><g fill="#ffd890" fill-opacity=".6">${motes(1502, 26, embers[0], embers[1], 120, 110, 0.3, 1)}</g><g fill="#ffc860" filter="url(#${P}-b1)">${motes(1503, 10, 150, 200, 110, 90, 0.7, 1.6)}</g>${grain.body}`;

  return { defs, fundo, figura: artefato, primeiroPlano: '', efeitos };
}

export const anubis: CardSpec = {
  deck: 'egipcio',
  file: 'coringa-anubis',
  key: 'WILD',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  crest: 'escaravelho',
  about: 'O ídolo de Anúbis: busto de basalto e ouro com cabeça de chacal de perfil e olho de ouro aceso, com o escaravelho alado no peito, sobre o pedestal, entre dois vasos canópicos.',
  draw,
};
