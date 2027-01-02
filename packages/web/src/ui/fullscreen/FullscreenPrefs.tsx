// A tela cheia no menu da partida e em Opções: a de agora, e o que fazer ao começar uma partida.
import { useId } from 'react';
import { FULLSCREEN_ALWAYS, FULLSCREEN_ASK, FULLSCREEN_NEVER, FULLSCREEN_NOW_LABEL, FULLSCREEN_START_LABEL } from '../../model/copy.ts';
import type { FullscreenChoice } from '../../model/storage.ts';
import { Switch } from '../parts.tsx';
import { fullscreenSupported, toggleFullscreen, useFullscreenChoice, useFullscreenOn } from './fullscreen-context.ts';

const OPTIONS: [FullscreenChoice, string][] = [
  ['ask', FULLSCREEN_ASK],
  ['always', FULLSCREEN_ALWAYS],
  ['never', FULLSCREEN_NEVER],
];
const OPTION =
  'carimbo carimbo-papel flex min-h-11 flex-1 cursor-pointer items-center justify-center px-2 py-1.5 text-center font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ouro';

export function FullscreenPrefs({ skin }: { skin?: 'menu' }) {
  const on = useFullscreenOn();
  const { choice, choose } = useFullscreenChoice();
  const name = useId();
  const menu = skin === 'menu';
  if (!fullscreenSupported()) return null;
  return (
    <>
      <Switch label={FULLSCREEN_NOW_LABEL} checked={on} onChange={toggleFullscreen} />
      <fieldset className="border-0 p-0">
        <legend className={menu ? 'menu-legenda' : 'mb-2 font-bold'}>{FULLSCREEN_START_LABEL}</legend>
        <div className={menu ? 'menu-opcoes' : 'flex gap-2'}>
          {OPTIONS.map(([value, label]) => (
            <label key={value} data-marcada={choice === value ? '' : undefined} className={menu ? 'menu-opcao' : OPTION}>
              <input type="radio" name={name} value={value} checked={choice === value} onChange={() => choose(value)} className="sr-only" />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
