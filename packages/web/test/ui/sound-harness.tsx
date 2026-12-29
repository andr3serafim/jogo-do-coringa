// O `SoundContext` de mentira das telas fora da mesa: anota as pistas, na ordem.
import type { ReactNode } from 'react';
import type { Cue } from '../../src/model/sound.ts';
import { SoundContext, type SoundApi } from '../../src/ui/sound-context.ts';

export function cueLog() {
  const played: Cue[] = [];
  const api: SoundApi = { play: (cue) => void played.push(cue), setEnabled() {}, cut() {}, music() {}, setMusicEnabled() {}, setMusicVolume() {} };
  const Sound = ({ children }: { children: ReactNode }) => <SoundContext value={api}>{children}</SoundContext>;
  return { played, Sound };
}
