/** Os marcos da Cripta Celestial seguem o protótipo aprovado. */
export const MAUSOLEUM_AT = {
  rise: 700,
  orbit: 1_750,
  converge: 2_100,
  fused: 2_045,
  flash: 2_145,
  beam: 2_290,
  impact: 2_440,
  reveal: 3_220,
} as const;

export type MausoleumPose = 'waiting' | 'charging' | 'emerging' | 'revealing';

export const GRAVE_ACE_RETURN_MS = 120;
