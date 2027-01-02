// A despedida do "Sair do jogo" (spec 2027-01-02-sair-do-jogo §4): o pano e a logo do Início, o que falta fazer (fechar a aba) e a volta. É o que se vê
// quando o navegador não deixa a página fechar a aba, que é quase sempre.
import { navigate } from '../../app/router.ts';
import { FAREWELL_BACK_LABEL, FAREWELL_F11_TEXT, FAREWELL_TEXT, FAREWELL_TITLE } from '../../model/copy.ts';
import { useFullscreenOn } from '../fullscreen/fullscreen-context.ts';
import { Emblem } from '../menu/Emblem.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { MenuTitle, StampButton } from '../menu/parts.tsx';
import { useMediaQuery } from '../useMediaQuery.ts';
import '../menu/farewell.css';

export function Farewell() {
  const own = useFullscreenOn();
  const full = useMediaQuery('(display-mode: fullscreen)');
  return (
    <MenuScreen home>
      <Emblem />
      <div className="despedida">
        <MenuTitle focusOnMount>{FAREWELL_TITLE}</MenuTitle>
        <p>{FAREWELL_TEXT}</p>
        {full && !own ? <p className="despedida-f11">{FAREWELL_F11_TEXT}</p> : null}
        <StampButton tone="gold" onClick={() => navigate('/', { replace: true })}>
          {FAREWELL_BACK_LABEL}
        </StampButton>
      </div>
    </MenuScreen>
  );
}
