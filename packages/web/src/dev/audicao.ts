// A página de audição (spec dos sons premium §5.6), só em desenvolvimento: `pnpm dev:web` e `http://localhost:5173/sons.html`. Cada pista
// toca uma vez ou dez em seguida (o teste do cansaço), com as amostras ou só com a síntese, para o autor ouvir e aprovar. Não entra no
// build: o Vite empacota só o `index.html`.
import { slotTimes } from '../model/slot-motion.ts';
import type { Cue } from '../model/sound.ts';
import { bankUrls, loadBank, type SampleBank } from '../sound/bank.ts';
import { createSynth } from '../sound/synth.ts';

/** Toda pista, com o que ela acompanha. O tipo barra uma pista nova sem linha aqui. */
const CUES: Record<Cue, string> = {
  carta: 'a sua carta voa da mão e assenta',
  'carta-curva': 'a sua especial voa em curva até a vaga e assenta',
  pouso: 'a carta do Bot ou do Equipar assenta',
  compra: 'a compra em leque (4 cartas)',
  momento: 'a carta do oponente vira no centro',
  quebra: 'a carta se parte',
  'golpe-leve': 'golpe de pouco dano',
  'golpe-medio': 'golpe médio',
  'golpe-forte': 'golpe pesado',
  fita: 'a iniciativa que fica',
  vez: 'a sua vez',
  chat: 'mensagem no chat',
  cura: 'a vida que enche',
  veneno: 'Efeito: Veneno lançado',
  'veneno-gota': 'Efeito: a gota do Veneno na barra',
  morte: 'Efeito: Morte (lançada, e a cada rodada)',
  silencio: 'Efeito: Silêncio',
  gelo: 'Efeito: o gelo que fecha',
  'gelo-quebra': 'Efeito: o gelo que quebra',
  pureza: 'Efeito: Purificação',
  embaralhar: 'o baralho reembaralhado',
  descarte: 'cartas ao cemitério',
  mausoleu: 'o Mausoléu se ativa',
  'ui-foco': 'foco numa carta ou botão',
  'ui-clique': 'clique num botão',
  urgencia: 'o relógio nos últimos 5 s',
  quadra: 'a quadra formada',
  espada: 'a iniciativa que muda de mão',
  fusao: 'a fusão dos Ases (Roubo S+)',
  vitoria: 'vitória',
  derrota: 'derrota',
  'ataque-absoluto': 'cena: Ataque Absoluto',
  'defesa-absoluta': 'cena: Defesa Absoluta',
  exodia: 'cena: Exódia',
  devastacao: 'cena: Devastação',
  'devastacao-cancelada': 'cena: Devastação cancelada',
  'reflect-armado': 'cena: o espelho que se forma',
  'reflect-cometa': 'cena: o cometa que volta',
  'reflect-segurado': 'cena: o cometa que se desfaz',
  'reflect-cancelado': 'cena: os espelhos que trincam',
  ressurreicao: 'cena: Ressurreição',
  'golpe-final': 'cena: golpe final',
  'abertura-titulo': 'a abertura do jogo',
  'peleja-pano': 'antes da partida: os dois panos',
  'peleja-choque': 'antes da partida: os Coringas batem',
  'slot-alavanca': 'Slot da Sorte: a alavanca que solta o rolo',
  'slot-giro': 'Slot da Sorte: o giro (os tiques, a tensão, o coração e a pausa)',
  'slot-trava': 'Slot da Sorte: o baque da trava',
  'slot-fanfarra': 'Slot da Sorte: a fanfarra da numérica',
  'slot-fanfarra-especial': 'Slot da Sorte: a fanfarra da especial',
  'sorteio-sobe': 'Sorteio da iniciativa: a espada sobe',
  'sorteio-giro': 'Sorteio da iniciativa: o sopro do giro',
  'sorteio-tique': 'Sorteio da iniciativa: a tacha, correndo',
  'sorteio-tique-lento': 'Sorteio da iniciativa: a tacha, na freada',
  'sorteio-seu': 'Sorteio da iniciativa: para no seu lado',
  'sorteio-dele': 'Sorteio da iniciativa: para no lado dele',
  oponente: 'a busca: oponente encontrado',
  'menu-entra': 'menu: uma entrada escolhida',
  'menu-volta': 'menu: a volta ao Início',
  'menu-escolhe': 'menu: o deck, o Coringa ou a vida escolhida',
  'menu-liga': 'menu: a chave que liga',
  'menu-desliga': 'menu: a chave que desliga',
  guizos: 'os guizos da Carta do dia ou do correio',
  busca: 'a busca: entrou na fila',
};

/** O intervalo do "10×", em ms: o ritmo de uma sequência de jogadas rápidas. */
const REPEAT_MS = 350;

interface Engine {
  withSamples: ReturnType<typeof createSynth>;
  synthOnly: ReturnType<typeof createSynth>;
}

let engine: Engine | null = null;
let samples = true;
let status: HTMLElement;

/** O contexto nasce no primeiro clique (o navegador só deixa o áudio tocar depois de um gesto). */
function ensureEngine(): Engine {
  if (engine !== null) return engine;
  const ctx = new AudioContext();
  const made: Engine = { withSamples: createSynth(ctx), synthOnly: createSynth(ctx) };
  engine = made;
  const urls = bankUrls();
  status.textContent = `carregando ${Object.keys(urls).length} amostras...`;
  loadBank(ctx, urls).then(
    (bank: SampleBank) => {
      made.withSamples.setBank(bank);
      status.textContent = `${Object.keys(urls).length} amostras prontas`;
    },
    () => {
      status.textContent = 'as amostras não carregaram: só síntese';
    },
  );
  return made;
}

function play(cue: Cue, times: number): void {
  const { withSamples, synthOnly } = ensureEngine();
  const synth = samples ? withSamples : synthOnly;
  for (let i = 0; i < times; i++) window.setTimeout(() => synth.play(cue), i * REPEAT_MS);
}

/** O Slot da Sorte inteiro, como a cena o toca: a alavanca e o giro no clique, e a trava e a fanfarra no instante da trava. */
function playSlot(special: boolean): void {
  const { withSamples, synthOnly } = ensureEngine();
  const synth = samples ? withSamples : synthOnly;
  synth.play('slot-alavanca');
  synth.play('slot-giro');
  window.setTimeout(() => {
    synth.play('slot-trava');
    synth.play(special ? 'slot-fanfarra-especial' : 'slot-fanfarra');
  }, slotTimes(special).lockAt);
}

function button(text: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  element.addEventListener('click', onClick);
  return element;
}

function render(root: HTMLElement): void {
  document.body.style.cssText = 'margin:0;background:#17120F;color:#F3E9D2;font:15px/1.4 system-ui,sans-serif';
  root.style.cssText = 'max-width:760px;margin:0 auto;padding:24px';
  const title = document.createElement('h1');
  title.textContent = 'Audição dos sons';
  const toggle = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = samples;
  box.addEventListener('change', () => {
    samples = box.checked;
  });
  toggle.append(box, ' com amostras (desmarcado: só a síntese)');
  status = document.createElement('p');
  status.textContent = 'o áudio liga no primeiro clique';
  const table = document.createElement('table');
  table.style.cssText = 'width:100%;border-collapse:collapse;margin-top:16px';
  for (const [cue, about] of Object.entries(CUES) as [Cue, string][]) {
    const row = table.insertRow();
    row.style.borderTop = '1px solid #3a2f27';
    const name = row.insertCell();
    const code = document.createElement('code');
    code.textContent = cue;
    name.append(code);
    row.insertCell().textContent = about;
    const actions = row.insertCell();
    actions.style.whiteSpace = 'nowrap';
    actions.append(button('tocar', () => play(cue, 1)), ' ', button('10×', () => play(cue, 10)));
  }
  const slot = document.createElement('p');
  slot.append('Slot da Sorte inteiro: ', button('numérica', () => playSlot(false)), ' ', button('especial', () => playSlot(true)));
  root.append(title, toggle, status, slot, table);
}

render(document.getElementById('audicao')!);
