/** O frontão, o medalhão e os portões da Cripta Celestial aprovada. */
export function MausoleumIcon({ className = 'size-9' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 36" className={className} fill="none">
      <path d="M3 32V20C3 12 11 7 20 5c9 2 17 7 17 15v12Z" fill="#4b4853" stroke="#171210" strokeWidth="2.2" />
      <path d="M4 15 20 3l16 12-16-7Z" fill="#a98650" stroke="#241b1c" strokeWidth="1.3" />
      <path d="M13 31V22a7 7 0 0 1 14 0v9" fill="#241a25" stroke="#dfb573" strokeWidth="2" />
      <path d="M17 18v13m6-13v13M7 20v11m26-11v11" stroke="#b18c53" strokeWidth="1.6" />
      <circle cx="20" cy="11" r="3.1" fill="#48404b" stroke="#dfb573" strokeWidth="1.3" />
      <path d="m20 8.5.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8Z" fill="#f1d49b" />
      <path d="M2 32h36v2H2Z" fill="#b18c53" stroke="#241b1c" strokeWidth="1.2" />
    </svg>
  );
}
