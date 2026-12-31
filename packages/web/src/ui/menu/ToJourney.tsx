// A tela que não tem o que mostrar leva à Jornada: lá está o nível ou, para o convidado, o convite para entrar.
import { useEffect } from 'react';
import { navigate } from '../../app/router.ts';

export function ToJourney() {
  useEffect(() => navigate('/jornada', { replace: true }), []);
  return null;
}
