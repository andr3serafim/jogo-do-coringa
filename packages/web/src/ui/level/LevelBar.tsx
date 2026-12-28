// A barra do nível: quanto dele já foi e, com `from`, o pedaço que acabou de entrar (depois do ouro, nunca por cima: é
// a ponta dele que cresce) ou de sair. Só desenho: o texto ao lado diz os números.
import './level.css';

export interface LevelBarProps {
  have: number;
  need: number;
  /** Onde a barra estava, na conta deste nível. Fora dela (veio de outro nível), conta da ponta. */
  from?: number;
}

export function LevelBar({ have, need, from }: LevelBarProps) {
  const percent = (value: number) => Math.round((Math.min(Math.max(value, 0), need) / need) * 1_000) / 10;
  const now = percent(have);
  const before = from === undefined ? now : percent(from);
  return (
    <span className="nivel-barra" aria-hidden="true">
      <i style={{ width: `${Math.min(now, before)}%` }} />
      {before === now ? null : (
        <b
          data-perda={before > now ? '' : undefined}
          style={{ left: `${Math.min(now, before)}%`, width: `${Math.round(Math.abs(now - before) * 10) / 10}%` }}
        />
      )}
    </span>
  );
}
