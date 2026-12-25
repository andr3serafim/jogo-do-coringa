/**
 * A cabeça de falcão de perfil, virada para a direita, com as marcas do udjat (que são as da ave). O 9 (Hórus, a ave) e o 10 (Rá, o deus)
 * a dividem, cada um com a sua plumagem, o seu lado e a sua luz. Espera os `defs` da carta com o prefixo dela: os filtros `-volume`, `-fina`
 * e `-aurea` e os degradês `-ouro`, `-cabeca`, `-bico` e `-olho`.
 */
import { between, rng, type Pt } from '../lib.ts';
import { at, el, f2, move, type Matrix } from './comum.ts';

export interface Plumage {
  /** As penas da nuca (o risco claro), a face, a mancha que desce do olho e a arcada. */
  nape: string;
  face: string;
  malar: string;
  brow: string;
  /** O halo do olho. */
  glow: string;
}

/** A cabeça em coordenadas próprias (o bico em x ≈ 193, o alto em y ≈ 138), levada pela matriz `m`. */
export function falconHead(P: string, m: Matrix, seed: number, c: Plumage): string {
  const r = rng(seed);
  const h = (d: string): string => move(d, m);
  // O bico de falcão é curto e estreito: grande, a cabeça vira de papagaio.
  const BEAK: Matrix = [0.86, 0, 0, 0.8, 23.9, 32.4];
  const b = (d: string): string => h(move(d, BEAK));
  const HEAD = 'M120 210C116 194 114 177 120 164C126 150 140 142 154 141.6C165 141.4 173 146 177 154L173 175C171 184 174 194 182 208C166 216 136 218 120 210Z';
  let nape = '';
  for (let i = 0; i < 130; i++) {
    const [x, y] = [between(r, 119, 168), between(r, 140, 204)];
    if (x > 146 && y > 150) continue;
    if (Math.hypot((x - 150) / 32, (y - 172) / 35) > 1 && y < 172) continue;
    const a = y < 160 ? Math.PI * (0.86 + (x - 120) * 0.001) : Math.PI * 0.62;
    nape += `M${f2(x)} ${f2(y)}L${f2(x + Math.cos(a) * 4)} ${f2(y + Math.sin(a) * 4)}`;
  }
  const eye: Pt = at(m, [157.6, 160.6]);
  const s = Math.hypot(m[0], m[1]);
  const flip = m[0] < 0 ? -1 : 1;
  const [x, y] = eye;
  const spokes = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    return `M${f2(x + Math.cos(a) * 3.1 * s)} ${f2(y + Math.sin(a) * 3.1 * s)}L${f2(x + Math.cos(a) * 5.1 * s)} ${f2(y + Math.sin(a) * 5.1 * s)}`;
  }).join('');
  return (
    el(h(HEAD), `fill="url(#${P}-cabeca)" filter="url(#${P}-volume)"`) +
    el(h(nape), `fill="none" stroke="${c.nape}" stroke-width=".75" stroke-opacity=".5" stroke-linecap="round"`) +
    // A face clara e a mancha escura que desce do olho.
    el(h('M170 156C160 148 146 150 140 160C134 172 138 190 148 204C160 210 172 208 180 204C173 194 170 184 172 175Z'), `fill="${c.face}" filter="url(#${P}-volume)"`) +
    el(h('M152 166C149 176 150 188 156 197C162 194 166 184 165.6 170Z'), `fill="${c.malar}" filter="url(#${P}-fina)"`) +
    // O udjat em ouro: a sobrancelha, a linha que alonga o olho, a lágrima e a espiral.
    `<g filter="url(#${P}-aurea)">${el(h('M170 151C160 144.6 146 146 136 155M150 161C142 164 134 164.6 126 162M163 169C163.6 175 163 181 161 187M151 168C146 176 136 182 135 190C135 196 143 197 144 191C144.6 187 139.6 186 139.4 190'), `fill="none" stroke="url(#${P}-ouro)" stroke-width="2" stroke-linecap="round"`)}</g>` +
    // O bico: o de baixo, o gancho, a cera de ouro com a narina e o brilho.
    el(b('M169 174C173 175.4 178 175 183 175.4C181.6 179.6 176.4 181.6 171 180.6C169.4 178.6 168.6 176 169 174Z'), `fill="url(#${P}-bico)" filter="url(#${P}-aurea)"`) +
    el(b('M172 152C182 150.6 190 156 193 164.6C195 171.4 194 178 191 184C189.4 178 186.4 174.6 181.6 173.8C177 173.4 173 175 168.6 173.6C166.6 166 168 158 172 152Z'), `fill="url(#${P}-bico)" filter="url(#${P}-aurea)"`) +
    el(b('M172 151.4C177 150.6 181.4 151.8 184.6 154.4C181 158 179.4 164 180.4 173.6C176 173.4 172.6 174.6 168.4 173.6C166.4 166 168 157.6 172 151.4Z'), `fill="url(#${P}-ouro)" filter="url(#${P}-aurea)"`) +
    el(b('M175.6 159.4L178 162.6'), 'stroke="#3a1e08" stroke-width="2" stroke-linecap="round"') +
    el(b('M184 158C188 161 190 166 190.4 172'), 'fill="none" stroke="#f4f4ff" stroke-width="1.3" stroke-opacity=".7" stroke-linecap="round"') +
    // O olho em brasa, sob a arcada reta e pesada.
    `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(17 * s)}" fill="${c.glow}" fill-opacity=".5" filter="url(#${P}-b3)"/><circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(6.8 * s)}" fill="#0a0a14"/><circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(5.4 * s)}" fill="url(#${P}-olho)"/>` +
    el(spokes, 'stroke="#c85a08" stroke-width=".6" stroke-opacity=".8"') +
    `<circle cx="${f2(x + 0.6 * flip)}" cy="${f2(y)}" r="${f2(2.7 * s)}" fill="#05060e"/><circle cx="${f2(x + 1.9 * flip)}" cy="${f2(y - 1.6)}" r="${f2(0.8 * s)}" fill="#fff"/>` +
    el(h('M139.6 151.6C149 148.6 163 150.6 174.6 158.6L171.6 163C163 157.8 151.4 155.8 142 157.6Z'), `fill="${c.brow}" filter="url(#${P}-aurea)"`)
  );
}
