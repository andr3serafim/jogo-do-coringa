// O balão "está pensando" no campo do oponente (pedido do autor, 2026-12-21): a nuvem de pensamento com os três pontos que pulsam um depois
// do outro (os do "Enviando", parados com movimento reduzido) e o texto à vista, no lugar onde o campo dele já dizia "montando…" e "pronto".
// Com o campo em colunas (PC, contêiner de 56rem ou mais), a coluna da mão cortava o texto: ele sai dela, maior, para o vão livre em cima das
// fileiras do oponente (pedido do autor, 2026-12-22). O lugar é do CSS (`.balao-pensando`).

export function ThinkingBalloon({ text }: { text: string }) {
  return (
    <p data-pensando className="balao-pensando flex items-center gap-2 text-xs font-bold @min-[56rem]:gap-3 @min-[56rem]:text-lg">
      <span aria-hidden="true" className="relative flex flex-none items-center">
        {/* O rabo da nuvem: duas bolinhas que sobem até o balão. */}
        <span className="balao-pensando-rabo size-1.5 @min-[56rem]:size-2" />
        <span className="balao-pensando-rabo ml-0.5 size-2 @min-[56rem]:size-3" />
        <span className="ml-0.5 flex items-center gap-1 rounded-full border-2 border-tinta bg-papel px-2 py-1 @min-[56rem]:gap-1.5 @min-[56rem]:px-3 @min-[56rem]:py-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="ponto-enviando size-1.5 rounded-full bg-tinta @min-[56rem]:size-2.5" style={{ animationDelay: `${i * 160}ms` }} />
          ))}
        </span>
      </span>
      <span className="min-w-0 truncate">{text}</span>
    </p>
  );
}
