// As oito molduras das patentes (progressão, E2, entrega 2; spec §3.5): SVG de 120 × 120, com a foto num círculo de raio 34 no centro. Só o anel e
// os enfeites: a foto (ou o número do nível) e a placa ficam por cima. As cores são as do jogo (`styles.css`), e o contorno é sempre de tinta, para
// a moldura se ler no fundo verde e no rosa. A silhueta muda a cada patente: é ela que se reconhece no tamanho do Início.
const TINTA = '#17120f', PAPEL = '#f1f0ea', OURO = '#f5c238', VERMELHO = '#b8261c', ROSA = '#ee9db5', VERDE = '#6fa86c', AZUL = '#2f5fb0', PRATA = '#b7bfc9', MADEIRA = '#8a5a2b';
const COPAS = 'M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.6 4.5c2.1 0 3.6 1.1 5.4 3.1 1.8-2 3.3-3.1 5.4-3.1 3.6 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z';
const OUROS = 'M12 2 20 12 12 22 4 12z';
const ESPADAS = 'M12 2s-8 6.2-8 11.2C4 16 6 18 8.5 18c1.4 0 2.6-.6 3.1-1.4-.3 2-1.2 3.6-2.6 4.9h6c-1.4-1.3-2.3-2.9-2.6-4.9.5.8 1.7 1.4 3.1 1.4C18 18 20 16 20 13.2 20 8.2 12 2 12 2z';
const PAUS = 'M12 3a3.6 3.6 0 0 0-3.4 4.8A3.6 3.6 0 1 0 9.7 15c.7 0 1.4-.2 1.9-.6-.3 2.6-1.2 4.6-2.6 6.1h6c-1.4-1.5-2.3-3.5-2.6-6.1.5.4 1.2.6 1.9.6a3.6 3.6 0 1 0 1.1-7.2A3.6 3.6 0 0 0 12 3z';

const f = (n) => Number(n.toFixed(2));
/** O ponto a `r` do centro, com 0° em cima, no sentido do relógio. */
const at = (deg, r) => [f(60 + r * Math.sin((deg * Math.PI) / 180)), f(60 - r * Math.cos((deg * Math.PI) / 180))];
const p = (deg, r) => at(deg, r).join(' ');
const each = (n, draw) => Array.from({ length: n }, (_, i) => draw((i * 360) / n, i)).join('');
const ring = (r, width, color) => `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const disc = (r, color) => `<circle cx="60" cy="60" r="${r}" fill="${color}" stroke="${TINTA}" stroke-width="3"/>`;
const dot = (deg, r, size, color, line = 2) => { const [x, y] = at(deg, r); return `<circle cx="${x}" cy="${y}" r="${size}" fill="${color}" stroke="${TINTA}" stroke-width="${line}"/>`; };
const shape = (d, fill, line = 2.5) => `<path d="${d}" fill="${fill}" stroke="${TINTA}" stroke-width="${line}" stroke-linejoin="round"/>`;
const arc = (from, to, inner, outer, fill, line = 0) => `<path d="M${p(from, inner)}A${inner} ${inner} 0 0 1 ${p(to, inner)}L${p(to, outer)}A${outer} ${outer} 0 0 0 ${p(from, outer)}z" fill="${fill}"${line ? ` stroke="${TINTA}" stroke-width="${line}"` : ''}/>`;
/** Um naipe de 24 × 24 com o centro num ponto. */
const suit = (d, deg, r, scale, fill) => { const [x, y] = at(deg, r); return `<path d="${d}" transform="translate(${f(x - 12 * scale)} ${f(y - 12 * scale)}) scale(${scale})" fill="${fill}"/>`; };
/** A borda de dentro, que assenta na foto. */
const INNER = ring(34, 3, TINTA);

const DRAW = {
  // Um aro de madeira com a costura: o que todo mundo tem.
  aprendiz: () => disc(43, MADEIRA) + `<circle cx="60" cy="60" r="38.7" fill="none" stroke="${PAPEL}" stroke-width="1.8" stroke-dasharray="4.4 3.7"/>` + INNER,
  // As bandeirinhas da festa em volta de um aro rosa.
  brincante: () =>
    each(12, (a, i) => shape(`M${p(a - 13, 42)}L${p(a + 13, 42)}L${p(a, 57)}z`, [OURO, VERMELHO, VERDE][i % 3])) + disc(43, ROSA) + INNER,
  // A lona listrada do circo, com a borda de babado e a estrela no alto.
  saltimbanco: () =>
    each(16, (a) => dot(a + 11.25, 46, 7.6, PAPEL, 2.5)) + disc(47, PAPEL) + each(16, (a, i) => (i % 2 ? '' : arc(a, a + 22.5, 34, 45.5, VERMELHO))) + INNER +
    shape(Array.from({ length: 10 }, (_, i) => { const [x, y] = [Math.sin((i * Math.PI) / 5), -Math.cos((i * Math.PI) / 5)]; const r = i % 2 ? 5.4 : 12; return `${i ? 'L' : 'M'}${f(60 + r * x)} ${f(12 + r * y)}`; }).join('') + 'z', OURO),
  // O brasão: um losango azul com a borda de prata e um ouro em cada ponta.
  valete: () =>
    shape(`M60 -1L121 60L60 121L-1 60z`, PRATA, 3) + `<path d="M60 7L113 60L60 113L7 60z" fill="${AZUL}" stroke="${TINTA}" stroke-width="2"/>` +
    each(4, (a) => suit(OUROS, a, 47.6, 0.62, OURO)) + disc(39.5, PRATA) + INNER,
  // A rosa: pétalas em duas voltas, pérolas e o coração no alto.
  dama: () =>
    each(10, (a) => dot(a + 18, 45, 13, VERMELHO, 2.5)) + each(10, (a) => dot(a, 42, 11.5, ROSA, 2.5)) + disc(42, VERMELHO) + each(20, (a) => dot(a + 9, 38.2, 2.1, PAPEL, 0.8)) + INNER +
    `<path d="${COPAS}" transform="translate(45.6 -3) scale(1.2)" fill="${VERMELHO}" stroke="${TINTA}" stroke-width="2.1" stroke-linejoin="round"/>`,
  // A coroa sobre um aro de ouro com pedras.
  rei: () =>
    disc(46, OURO) + ring(40, 1.6, MADEIRA) + each(8, (a, i) => (i === 0 ? '' : i % 2 ? dot(a, 40.4, 3.4, AZUL, 1.8) : dot(a, 40.4, 4.4, VERMELHO, 2))) + INNER +
    shape('M31 28L25 -3L43 10L60 -10L77 10L95 -3L89 28Q60 16 31 28z', OURO, 3) + `<path d="M32.5 21.5Q60 10 87.5 21.5" fill="none" stroke="${VERMELHO}" stroke-width="4"/>` +
    [[25, -3], [60, -10], [95, -3]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.6" fill="${PAPEL}" stroke="${TINTA}" stroke-width="2.4"/>`).join(''),
  // O sol de pontas com os quatro naipes.
  as: () =>
    shape(Array.from({ length: 48 }, (_, i) => `${i ? 'L' : 'M'}${p(i * 7.5, i % 2 ? 48 : i % 12 === 0 ? 64 : i % 4 === 0 ? 60 : 56)}`).join('') + 'z', OURO) + disc(48.5, TINTA) + ring(47, 1.6, OURO) +
    suit(ESPADAS, 0, 41.2, 0.56, PAPEL) + suit(COPAS, 90, 41, 0.52, '#ff6b5a') + suit(PAUS, 180, 41, 0.52, PAPEL) + suit(OUROS, 270, 41, 0.56, '#ff6b5a') + each(4, (a) => dot(a + 45, 41, 2.4, OURO, 0)) + INNER,
  // O chapéu do Coringa do jogo, o aro de losangos e a gola com guizos.
  coringa: () =>
    [140, 160, 180, 200, 220].map((a, i) => shape(`M${p(a - 11, 42)}L${p(a + 11, 42)}L${p(a, 60)}z`, i % 2 ? OURO : VERMELHO)).join('') + [140, 160, 180, 200, 220].map((a) => dot(a, 60, 4.2, OURO)).join('') +
    disc(46, ROSA) + each(12, (a, i) => `<path d="M${p(a, 35)}L${p(a + 15, 40.2)}L${p(a, 45)}L${p(a - 15, 40.2)}z" fill="${i % 2 ? VERMELHO : TINTA}"/>`) + INNER +
    `<g transform="translate(60 6) scale(1.42) translate(-32 -18)"><path d="M14 31C10 23 6 17 4 10c8 2 14 6 18 12 2-8 6-14 10-18 4 4 8 10 10 18 4-6 10-10 18-12-2 7-6 13-10 21Q32 23 14 31z" fill="${TINTA}" stroke="${OURO}" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 16c4 2 7 5 9 9M32 10v13M54 16c-4 2-7 5-9 9" fill="none" stroke="${PAPEL}" stroke-width="1.8" stroke-linecap="round"/>${[[4, 10], [32, 4], [60, 10]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.7" fill="${OURO}" stroke="${TINTA}" stroke-width="1.8"/>`).join('')}</g>`,
};

/** As patentes, da primeira à última (spec §3.5): o nível em que começam. */
export const PATENTES = [
  { id: 'aprendiz', nome: 'Aprendiz', de: 1 },
  { id: 'brincante', nome: 'Brincante', de: 5 },
  { id: 'saltimbanco', nome: 'Saltimbanco', de: 10 },
  { id: 'valete', nome: 'Valete', de: 15 },
  { id: 'dama', nome: 'Dama', de: 20 },
  { id: 'rei', nome: 'Rei', de: 30 },
  { id: 'as', nome: 'Ás', de: 40 },
  { id: 'coringa', nome: 'Coringa', de: 50 },
];

export const moldura = (id) => `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">${DRAW[id]()}</svg>`;
