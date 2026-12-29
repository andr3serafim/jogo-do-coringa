// Os desenhos das medalhas (`art/gerador/conquistas.ts`): só os endereços; cada imagem só é pedida quando aparece. O fundo (`bronze`, ou
// `bronze-lisa`, sem figura, para onde ela é miúda) e a figura, que tem o nome da conquista no banco, têm o mesmo quadro: uma sobre a outra.
//
// `no-inline`: sete figuras têm menos de 4 KB, e sem ele o Vite as poria no JavaScript, em base64.
const URLS = import.meta.glob<string>('../../assets/conquistas/*.webp', { query: '?url&no-inline', import: 'default', eager: true });

export const artUrl = (name: string): string | undefined => URLS[`../../assets/conquistas/${name}.webp`];
