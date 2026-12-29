// A carta do painel (painel, §3.4 e §3.5): escrever, confirmar, mandar uma vez só, e desfazer.
import { act, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Draft, Player } from '../../src/model/admin.ts';
import { BLOCKED, NAMELESS, pageOf, player, ZE } from '../admin-fixtures.ts';
import { letter } from '../mail-fixtures.ts';
import { flush } from './account-harness.tsx';
import { button, openPanel, pending, refusal, row, sheet, watchLineFocus } from './admin-harness.tsx';
import { seriousViolations } from './support.tsx';

beforeEach(() => void window.history.replaceState(null, '', '/painel'));

type Panel = Awaited<ReturnType<typeof openPanel>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SILENT = 'Sem resposta. Tentar de novo não manda duas vezes.';
const SENT = 'Carta a caminho do correio de Zé Trinca.';

const message = () => screen.getByRole('textbox', { name: 'Mensagem' });
const coins = () => screen.getByRole('textbox', { name: 'Guizos de presente' });
const egg = () => screen.getByRole('switch', { name: 'Ovo surpresa' });
const form = () => screen.queryByRole('textbox', { name: 'Mensagem' });
const sentLetters = () => within(screen.getByRole('region', { name: 'Cartas enviadas' })).getAllByRole('listitem');
/** As cartas que foram ao banco, na ordem. */
const drafts = ({ auth }: Panel): Draft[] => auth.adminSend.mock.calls.map(([, draft]) => draft);
/** A conta como o banco a devolve depois desta carta. */
const withLetter = (draft: Draft, base: Player = ZE): Player => ({ ...base, letters: [letter({ id: draft.id, body: draft.body, coins: draft.coins, items: draft.items, read: false }), ...base.letters] });

async function write(options: Parameters<typeof openPanel>[0] = {}, name = /^Zé Trinca/, prepare?: (auth: Panel['auth']) => void): Promise<Panel> {
  const panel = await openPanel({ players: pageOf(), ...options }, (auth) => {
    auth.adminSend.mockImplementation((_player, draft) => Promise.resolve(withLetter(draft)));
    prepare?.(auth);
  });
  await panel.user.click(row(name));
  await panel.user.click(button('Escrever carta'));
  return panel;
}
const ask = ({ user }: Panel) => user.click(button('Mandar carta'));
async function send(panel: Panel) {
  await ask(panel);
  await panel.user.click(button('Sim, mandar'));
  await act(flush);
}

describe('escrever', () => {
  it('a mensagem é obrigatória, e o contador anda com ela', async () => {
    const panel = await write();
    expect(screen.getByRole('heading', { name: 'Carta para Zé Trinca' })).toBeVisible();
    expect(message()).toHaveFocus();
    expect(message()).toHaveAccessibleDescription('0 de 300. Quem recebe não pode responder.');
    await panel.user.type(message(), '  ');
    await ask(panel);
    expect(screen.getByRole('alert')).toHaveTextContent('Escreva a mensagem: o presente vai junto dela.');
    expect(message()).toBeInvalid();
    await panel.user.type(message(), 'Oi');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(message()).toHaveAccessibleDescription('4 de 300. Quem recebe não pode responder.');
    expect(message()).toHaveAttribute('maxlength', '300');
    expect(await seriousViolations(panel.container)).toEqual([]);
  });

  it('até 1.000 guizos', async () => {
    const panel = await write();
    await panel.user.type(message(), 'Oi');
    await panel.user.type(coins(), '1001');
    await ask(panel);
    expect(screen.getByRole('alert')).toHaveTextContent('Até 1.000 guizos por carta.');
    expect(screen.queryByRole('button', { name: 'Sim, mandar' })).toBeNull();
    await panel.user.clear(coins());
    await panel.user.type(coins(), '1000');
    await ask(panel);
    expect(sheet()).toHaveTextContent('Vai com 1.000 guizos.');
  });

  it('os atalhos preenchem o campo, e se marcam por ele', async () => {
    const { user } = await write();
    const quick = (name: string) => within(screen.getByRole('group', { name: 'Guizos prontos' })).getByRole('button', { name });
    expect(quick('Nada')).toHaveAttribute('aria-pressed', 'true');
    await user.click(quick('100'));
    expect(coins()).toHaveValue('100');
    await user.type(coins(), 'x{Backspace}');
    expect(coins()).toHaveValue('10');
    expect(quick('100')).toHaveAttribute('aria-pressed', 'false');
    await user.type(coins(), '0a');
    expect(quick('100')).toHaveAttribute('aria-pressed', 'true');
    await user.click(quick('Nada'));
    expect(coins()).toHaveValue('');
  });

  it('com os guizos desligados, só a mensagem', async () => {
    const panel = await write({ players: pageOf([{ ...ZE, coins: null }]) });
    expect(screen.queryByRole('textbox', { name: 'Guizos de presente' })).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Guizos prontos' })).toBeNull();
    await panel.user.type(message(), 'Oi');
    await send(panel);
    expect(drafts(panel)).toEqual([{ id: expect.stringMatching(UUID) as string, body: 'Oi', coins: 0, items: {} }]);
  });

  it('sem item que se possa mandar, a lista de itens some', async () => {
    await write({ players: pageOf(undefined, { letterItems: ['moldura-almanaque', 'novidade'] }) });
    expect(coins()).toBeVisible();
    expect(screen.queryByText('Itens de presente')).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('Cancelar fecha, e o foco volta ao botão', async () => {
    const { user, auth } = await write();
    await user.click(button('Cancelar'));
    expect(form()).toBeNull();
    expect(button('Escrever carta')).toHaveFocus();
    expect(auth.adminSend).not.toHaveBeenCalled();
  });
});

describe('mandar', () => {
  it('pergunta antes, e Voltar deixa tudo como estava', async () => {
    const panel = await write();
    await panel.user.type(message(), 'Parabéns!');
    await panel.user.type(coins(), '100');
    await panel.user.click(egg());
    await ask(panel);
    expect(screen.getByText(/Mandar esta carta a Zé Trinca\?/).closest('p')).toHaveTextContent('Mandar esta carta a Zé Trinca? Vai com 100 guizos e um ovo.');
    expect(screen.getByText(/Mandar esta carta a Zé Trinca\?/).closest('p')).toHaveFocus();
    expect([message(), coins(), egg()].map((each) => (each as HTMLInputElement).disabled)).toEqual([true, true, true]);
    await panel.user.click(button('Voltar'));
    expect(message()).toHaveValue('Parabéns!');
    expect(message()).toHaveFocus();
    expect(coins()).toHaveValue('100');
    expect(egg()).toBeChecked();
    expect(panel.auth.adminSend).not.toHaveBeenCalled();
  });

  it('sem presente, a pergunta diz isso; sem apelido, é "esta conta"', async () => {
    const panel = await write({}, /^Sem apelido/);
    expect(screen.getByRole('heading', { name: 'Carta para esta conta' })).toBeVisible();
    await panel.user.type(message(), 'Oi');
    await ask(panel);
    expect(sheet()).toHaveTextContent('Mandar esta carta a esta conta? Ela vai sem presente.');
  });

  it('Sim, mandar: um pedido só, a espera, e a carta em "Cartas enviadas"', async () => {
    const answer = pending();
    const panel = await write({}, undefined, (auth) => auth.adminSend.mockReturnValueOnce(answer.promise));
    await panel.user.type(message(), '  Parabéns!\n');
    await panel.user.type(coins(), '100');
    await panel.user.click(egg());
    await send(panel);
    expect(screen.getByText('Mandando…')).toHaveFocus();
    expect(message()).toBeDisabled();
    expect(row(/^Zé Trinca/)).toBeDisabled();
    const [draft] = drafts(panel);
    expect(panel.auth.adminSend.mock.calls).toEqual([['p1', { id: expect.stringMatching(UUID) as string, body: 'Parabéns!', coins: 100, items: { ovo: 1 } }]]);
    await answer.resolve(withLetter(draft!));
    expect(form()).toBeNull();
    expect(screen.getByText(SENT)).toHaveFocus();
    expect(sentLetters()).toHaveLength(2);
    expect(sentLetters()[0]).toHaveTextContent(/^100 guizos e um ovo.* · não lidaParabéns!Desfazer$/);
    expect(await seriousViolations(panel.container)).toEqual([]);
  });

  it('o id é o mesmo ao voltar sem mudar nada, e outro se a carta muda', async () => {
    const panel = await write({}, undefined, (auth) => auth.adminSend.mockRejectedValue(refusal('')));
    const { user } = panel;
    await user.type(message(), 'Oi');
    const attempt = async () => {
      await send(panel);
      await user.click(button('Voltar'));
      await act(flush);
    };
    await attempt();
    await ask(panel);
    await user.click(button('Voltar'));
    await attempt();
    await user.type(coins(), '20');
    await attempt();
    await user.click(egg());
    await attempt();
    await user.type(message(), '!');
    await attempt();
    const ids = drafts(panel).map(({ id }) => id);
    expect(ids[1]).toBe(ids[0]);
    expect(new Set(ids).size).toBe(4);
  });

  it('desistir de uma mudança e voltar à mesma carta mantém o id: a primeira pode ter chegado', async () => {
    const panel = await write({}, undefined, (auth) => auth.adminSend.mockRejectedValue(refusal('')));
    const { user } = panel;
    await user.type(message(), 'Oi');
    await send(panel);
    await user.click(button('Voltar'));
    await act(flush);
    await user.type(message(), '!');
    await ask(panel);
    await user.click(button('Voltar'));
    await user.type(message(), '{Backspace}');
    await send(panel);
    const [first, second] = drafts(panel);
    expect(second).toEqual(first);
  });

  it('a recusa de uma carta não troca o id de outra, que ficou sem resposta', async () => {
    const panel = await write({}, undefined, (auth) => auth.adminSend.mockRejectedValueOnce(refusal('')).mockRejectedValueOnce(refusal('23505')));
    const { user } = panel;
    await user.type(message(), 'Oi');
    await send(panel);
    await user.click(button('Voltar'));
    await act(flush);
    await user.type(message(), '!');
    await send(panel);
    await user.type(message(), '{Backspace}');
    await send(panel);
    const [first, , third] = drafts(panel);
    expect(third).toEqual(first);
  });

  it('a carta seguinte tem outro id, mesmo com o texto igual', async () => {
    const panel = await write();
    for (let i = 0; i < 2; i += 1) {
      if (i > 0) await panel.user.click(button('Escrever carta'));
      expect(message()).toHaveValue('');
      await panel.user.type(message(), 'Oi');
      await send(panel);
    }
    const [first, second] = drafts(panel);
    expect(first!.id).not.toBe(second!.id);
  });
});

describe('sem resposta', () => {
  async function silent(options: Parameters<typeof openPanel>[0] = {}): Promise<Panel> {
    const panel = await write(options, undefined, (auth) => auth.adminSend.mockRejectedValueOnce(refusal('')));
    await panel.user.type(message(), 'Parabéns!');
    await panel.user.type(coins(), '100');
    await send(panel);
    return panel;
  }

  it('o formulário fica como estava, e tentar de novo manda a mesma carta', async () => {
    const panel = await silent();
    expect(screen.getByText(SILENT)).toHaveFocus();
    expect(message()).toHaveValue('Parabéns!');
    expect(message()).toBeDisabled();
    await panel.user.click(button('Tentar de novo'));
    await act(flush);
    const [first, second] = drafts(panel);
    expect(second).toEqual(first);
    expect(screen.getByText(SENT)).toHaveFocus();
    expect(form()).toBeNull();
  });

  it('Voltar, e a carta já tinha chegado: fecha e diz que ela foi', async () => {
    const panel = await silent();
    panel.auth.adminPlayers.mockResolvedValueOnce(pageOf([withLetter(drafts(panel)[0]!)]));
    await panel.user.click(button('Voltar'));
    await act(flush);
    expect(form()).toBeNull();
    expect(screen.getByText(SENT)).toHaveFocus();
    expect(sentLetters()).toHaveLength(2);
    expect(panel.auth.adminSend).toHaveBeenCalledTimes(1);
  });

  it.each<[string, (auth: Panel['auth']) => unknown]>([
    ['a conta veio sem ela', (auth) => auth.adminPlayers.mockResolvedValueOnce(pageOf())],
    ['a conta mudou de página', (auth) => auth.adminPlayers.mockResolvedValueOnce(pageOf([NAMELESS]))],
    ['a lista não respondeu', (auth) => auth.adminPlayers.mockRejectedValueOnce(refusal(''))],
  ])('Voltar, e %s: abre para mudar, com o que estava escrito', async (_name, prepare) => {
    const panel = await silent();
    prepare(panel.auth);
    await panel.user.click(button('Voltar'));
    await act(flush);
    expect(panel.auth.adminPlayers).toHaveBeenCalledTimes(2);
    expect(message()).toBeEnabled();
    expect(message()).toHaveValue('Parabéns!');
    expect(message()).toHaveFocus();
    expect(coins()).toHaveValue('100');
    expect(sheet()).not.toHaveTextContent(/Sem resposta|não foi/);
  });

  it('enquanto a lista não vem, os dois botões esperam', async () => {
    const panel = await silent();
    const list = pending();
    panel.auth.adminPlayers.mockReturnValueOnce(list.promise);
    await panel.user.click(button('Voltar'));
    expect([button('Voltar'), button('Tentar de novo')].map((each) => (each as HTMLButtonElement).disabled)).toEqual([true, true]);
    expect(screen.getByText(SILENT)).toHaveFocus();
    await list.resolve(pageOf());
    expect(message()).toHaveFocus();
  });
});

describe('a carta recusada', () => {
  async function refused(code: string, now: Player): Promise<Panel> {
    const panel = await write({}, undefined, (auth) => auth.adminSend.mockRejectedValueOnce(refusal(code)));
    panel.auth.adminPlayers.mockResolvedValue(pageOf([now]));
    await panel.user.type(message(), 'Parabéns!');
    await panel.user.type(coins(), '100');
    await send(panel);
    return panel;
  }

  it('a conta foi bloqueada em outra aba: diz isso, e a ficha se acerta', async () => {
    await refused('NMAIL', { ...ZE, blocked: BLOCKED.blocked });
    expect(screen.getByText('A carta não foi: esta conta está bloqueada.')).toHaveFocus();
    expect(form()).toBeNull();
    expect(row(/^Zé TrincaBloqueada/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Escrever carta' })).toBeNull();
    expect(sentLetters()).toHaveLength(1);
  });

  it('os guizos foram desligados: a mensagem fica, o presente some, e ela pode ir assim', async () => {
    const panel = await refused('55000', { ...ZE, coins: null });
    expect(screen.getByText('A carta não foi: os guizos estão desligados. Ela só pode ir sem presente.')).toHaveFocus();
    expect(message()).toBeEnabled();
    expect(message()).toHaveValue('Parabéns!');
    expect(screen.queryByRole('textbox', { name: 'Guizos de presente' })).toBeNull();
    await send(panel);
    const [first, second] = drafts(panel);
    expect(second).toMatchObject({ body: 'Parabéns!', coins: 0, items: {} });
    expect(second!.id).not.toBe(first!.id);
  });

  it('também se a lista não chega: o presente não volta', async () => {
    const panel = await write({}, undefined, (auth) => auth.adminSend.mockRejectedValueOnce(refusal('55000')));
    panel.auth.adminPlayers.mockRejectedValue(refusal(''));
    await panel.user.type(message(), 'Oi');
    await panel.user.type(coins(), '100');
    await send(panel);
    await ask(panel);
    expect(sheet()).toHaveTextContent('Ela vai sem presente.');
  });

  it('outra recusa: o texto geral, tudo no lugar, e um id novo na próxima', async () => {
    const panel = await refused('23505', ZE);
    expect(screen.getByText('O banco recusou o pedido. Nada mudou.')).toHaveFocus();
    expect(coins()).toHaveValue('100');
    await send(panel);
    const [first, second] = drafts(panel);
    expect(second!.id).not.toBe(first!.id);
    expect(screen.getByText(SENT)).toBeVisible();
  });
});

describe('as cartas enviadas', () => {
  const NEW = letter({ id: 'n', coins: 50, read: false });
  const READ = letter({ id: 'r' });
  const WAITS = letter({ id: 'w', items: { ovo: 1 } });
  const PAID = letter({ id: 'p', coins: 1, taken: true });
  const ODD = letter({ id: 'o', items: { novidade: 1 } });

  it('cada uma com o presente, a data e o estado', async () => {
    const { user } = await openPanel({ players: pageOf([{ ...ZE, letters: [NEW, READ, WAITS, PAID, ODD] }]) });
    await user.click(row(/^Zé Trinca/));
    const lines = sentLetters().map((each) => each.textContent);
    expect(lines[0]).toMatch(/^50 guizos.+ · não lida/);
    expect(lines[1]).toMatch(/^Sem presente.+ · lida[^,]/);
    expect(lines[2]).toMatch(/^um ovo.+ · lida, presente à espera/);
    expect(lines[3]).toMatch(/^1 guizo.+ · presente recebido/);
    expect(lines[4]).toMatch(/^Um presente.+ · lida, presente à espera/);
  });

  it('sem nenhuma, a lista não aparece', async () => {
    const { user } = await openPanel({ players: pageOf() });
    await user.click(row(/^Sem apelido/));
    expect(screen.queryByRole('region', { name: 'Cartas enviadas' })).toBeNull();
  });

  it('na conta bloqueada, as de antes ficam, e não se escreve outra', async () => {
    const { user, auth } = await openPanel({ players: pageOf([{ ...BLOCKED, letters: [PAID] }]), changed: { ...BLOCKED, coins: 11 } });
    await user.click(row(/^Rei do Blefe/));
    expect(screen.queryByRole('button', { name: 'Escrever carta' })).toBeNull();
    await user.click(button('Desfazer'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Desfazer' }));
    await act(flush);
    expect(auth.adminUndo).toHaveBeenCalledExactlyOnceWith('p');
    expect(screen.getByText('Carta desfeita.')).toBeVisible();
  });
});

describe('desfazer', () => {
  const PAID = letter({ id: 'p', coins: 20, taken: true });
  const PLAIN = letter({ id: 's' });
  async function askToUndo(which = 0): Promise<Panel> {
    const panel = await openPanel({ players: pageOf([{ ...ZE, letters: [PAID, PLAIN] }]), changed: player({ coins: 190, letters: [PLAIN] }) });
    await panel.user.click(row(/^Zé Trinca/));
    await panel.user.click(screen.getAllByRole('button', { name: 'Desfazer' })[which]!);
    return panel;
  }
  const yes = async ({ user }: Panel) => {
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Desfazer' }));
    await act(flush);
  };

  it.each<[string, number, string]>([
    ['com presente', 0, 'Ela some do correio. Se o presente já foi pego, volta o que a pessoa ainda não gastou.'],
    ['sem presente', 1, 'Ela some do correio.'],
  ])('a carta %s: a janela diz o que acontece, e Cancelar não faz nada', async (_name, which, text) => {
    const panel = await askToUndo(which);
    expect(screen.getByRole('dialog', { name: 'Desfazer esta carta?' })).toHaveAccessibleDescription(text);
    await panel.user.click(button('Cancelar'));
    expect(panel.auth.adminUndo).not.toHaveBeenCalled();
    expect(sentLetters()).toHaveLength(2);
  });

  it('feito: o saldo e as cartas são os que o banco devolveu', async () => {
    const panel = await askToUndo();
    await yes(panel);
    expect(panel.auth.adminUndo).toHaveBeenCalledExactlyOnceWith('p');
    expect(screen.getByText('Carta desfeita.')).toHaveFocus();
    expect(row(/^Zé Trinca/)).toHaveTextContent(/190 guizos$/);
    expect(sentLetters()).toHaveLength(1);
  });

  it('o recado só recebe o foco com a janela já fechada', async () => {
    const answer = pending();
    const panel = await askToUndo();
    panel.auth.adminUndo.mockReturnValueOnce(answer.promise);
    const focused = watchLineFocus();
    await yes(panel);
    expect(screen.getByText('Desfazendo…')).toHaveFocus();
    expect(focused).toEqual([null]);
  });

  it('sem resposta, tentar de novo manda o mesmo id', async () => {
    const panel = await askToUndo();
    panel.auth.adminUndo.mockRejectedValueOnce(refusal(''));
    await yes(panel);
    expect(screen.getByText('Sem resposta. Tentar de novo não faz duas vezes.')).toHaveFocus();
    await panel.user.click(button('Tentar de novo'));
    await act(flush);
    expect(panel.auth.adminUndo.mock.calls).toEqual([['p'], ['p']]);
    expect(screen.getByText('Carta desfeita.')).toHaveFocus();
  });
});
