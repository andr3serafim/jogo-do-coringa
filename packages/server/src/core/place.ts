import type { Place } from '@coringa/protocol';

/**
 * A localidade aproximada que o oponente vê na busca (spec 2026-12-22-busca-casual §4.1): país e estado, do `request.cf` da Cloudflare. A cidade
 * nunca é lida. O Worker a passa ao objeto da fila neste cabeçalho, que substitui qualquer um mandado pelo cliente.
 */
export const PLACE_HEADER = 'x-coringa-place';

const REGION_LENGTH = 64;

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? [...value.trim()].slice(0, REGION_LENGTH).join('') : undefined;

/** Sem país de verdade não há localidade: `XX` é o desconhecido e `T1` é a rede Tor. */
export function placeFrom(cf: { country?: unknown; region?: unknown; regionCode?: unknown } | undefined): Place | undefined {
  const country = cf?.country;
  if (typeof country !== 'string' || !/^[A-Z]{2}$/.test(country) || country === 'XX') return undefined;
  const region = text(cf?.region);
  const regionCode = text(cf?.regionCode);
  return { country, ...(region ? { region } : {}), ...(regionCode ? { regionCode } : {}) };
}

/** Cabeçalho só leva ASCII: o JSON vai codificado. */
export function encodePlace(place: Place): string {
  return encodeURIComponent(JSON.stringify(place));
}

export function decodePlace(header: string | null): Place | undefined {
  if (header === null) return undefined;
  try {
    const value: unknown = JSON.parse(decodeURIComponent(header));
    return typeof value === 'object' && value !== null ? placeFrom(value) : undefined;
  } catch {
    return undefined;
  }
}
