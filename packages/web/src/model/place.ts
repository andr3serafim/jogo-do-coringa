// A localidade do jogador (spec 2026-12-22-busca-casual §2.3): o nome do país em português, o do estado e a bandeira. Sem dado, `null`, e a
// linha não aparece.
import type { Place } from '@coringa/protocol';

const CODE = /^[A-Z]{2}$/;

let names: Intl.DisplayNames | null = null;

export function countryName(code: string): string | null {
  // `ZZ` é o "país desconhecido" do padrão.
  if (!CODE.test(code) || code === 'ZZ') return null;
  try {
    names ??= new Intl.DisplayNames('pt-BR', { type: 'region', fallback: 'none' });
    return names.of(code) ?? null;
  } catch {
    return null;
  }
}

/** Os 27 do Brasil: a Cloudflare manda o nome sem acento, e o do Distrito Federal em inglês. */
const STATES: Readonly<Record<string, string>> = {
  AC: 'Acre',
  AL: 'Alagoas',
  AM: 'Amazonas',
  AP: 'Amapá',
  BA: 'Bahia',
  CE: 'Ceará',
  DF: 'Distrito Federal',
  ES: 'Espírito Santo',
  GO: 'Goiás',
  MA: 'Maranhão',
  MG: 'Minas Gerais',
  MS: 'Mato Grosso do Sul',
  MT: 'Mato Grosso',
  PA: 'Pará',
  PB: 'Paraíba',
  PE: 'Pernambuco',
  PI: 'Piauí',
  PR: 'Paraná',
  RJ: 'Rio de Janeiro',
  RN: 'Rio Grande do Norte',
  RO: 'Rondônia',
  RR: 'Roraima',
  RS: 'Rio Grande do Sul',
  SC: 'Santa Catarina',
  SE: 'Sergipe',
  SP: 'São Paulo',
  TO: 'Tocantins',
};

export function regionName({ country, region, regionCode }: Place): string | null {
  const state = country === 'BR' && regionCode !== undefined && Object.hasOwn(STATES, regionCode) ? STATES[regionCode] : undefined;
  return state ?? region ?? null;
}

/** O arquivo da bandeira, servido pelo próprio site (`public/bandeiras/`). Um país sem arquivo não carrega, e a tela tira a imagem. */
export function flagUrl(code: string): string | null {
  return CODE.test(code) ? `/bandeiras/${code.toLowerCase()}.svg` : null;
}
