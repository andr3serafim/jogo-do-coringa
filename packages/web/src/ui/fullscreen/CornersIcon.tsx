/** Os quatro cantos: para fora, liga a tela cheia; para dentro, sai dela. */
export function CornersIcon({ inward = false, className = 'size-7' }: { inward?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={className} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square">
      <path
        d={
          inward
            ? 'M3.2 8.2H8.2V3.2M15.8 3.2V8.2H20.8M20.8 15.8H15.8V20.8M8.2 20.8V15.8H3.2'
            : 'M3.2 8.2V3.2H8.2M15.8 3.2H20.8V8.2M20.8 15.8V20.8H15.8M8.2 20.8H3.2V15.8'
        }
      />
    </svg>
  );
}
