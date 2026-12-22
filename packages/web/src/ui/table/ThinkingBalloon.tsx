// O balão "está pensando" no campo do oponente (pedido do autor, 2026-12-21): a nuvem de pensamento com os três pontos que pulsam um depois
// do outro (os do "Enviando", parados com movimento reduzido) e o texto à vista, no lugar onde o campo dele já dizia "montando…" e "pronto".

export function ThinkingBalloon({ text }: { text: string }) {
  return (
    <p data-pensando className="balao-pensando flex items-center gap-2 text-xs font-bold">
      <span aria-hidden="true" className="relative flex flex-none items-center">
        {/* O rabo da nuvem: duas bolinhas que sobem até o balão. */}
        <span className="balao-pensando-rabo size-1.5" />
        <span className="balao-pensando-rabo ml-0.5 size-2" />
        <span className="ml-0.5 flex items-center gap-1 rounded-full border-2 border-tinta bg-papel px-2 py-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="ponto-enviando size-1.5 rounded-full bg-tinta" style={{ animationDelay: `${i * 160}ms` }} />
          ))}
        </span>
      </span>
      <span className="min-w-0 truncate">{text}</span>
    </p>
  );
}
