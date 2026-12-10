import { describe, expect, it } from 'vitest';
import { createBank, loadBank } from '../../src/sound/bank.ts';

// O banco de amostras (spec dos sons premium §5.1 e §5.3): sorteia uma variação sem repetir a última, e um arquivo que não chega ou
// não decodifica só fica de fora. No Node não há `AudioBuffer`: qualquer objeto serve de buffer aqui.
const buffer = (id: string) => ({ id }) as unknown as AudioBuffer;

describe('createBank', () => {
  it('pick não repete a última amostra do banco', () => {
    const [a, b, c] = [buffer('a'), buffer('b'), buffer('c')];
    const bank = createBank({ voo: [a, b, c] }, () => 0);
    const first = bank.pick('voo');
    const second = bank.pick('voo');
    expect(first).not.toBeNull();
    expect(second).not.toBe(first);
    expect(bank.pick('voo')).not.toBe(second);
  });

  it('pick com uma amostra só devolve ela sempre', () => {
    const only = buffer('so');
    const bank = createBank({ embaralha: [only] }, () => 0.99);
    expect(bank.pick('embaralha')).toBe(only);
    expect(bank.pick('embaralha')).toBe(only);
  });

  it('pick de banco vazio devolve null', () => {
    expect(createBank({}).pick('toque')).toBeNull();
    expect(createBank({ toque: [] }).pick('toque')).toBeNull();
  });

  it('a memória da última é por banco: um banco não interfere no outro', () => {
    const [a, b] = [buffer('a'), buffer('b')];
    const [x, y] = [buffer('x'), buffer('y')];
    const bank = createBank({ voo: [a, b], pano: [x, y] }, () => 0);
    expect(bank.pick('voo')).toBe(a);
    expect(bank.pick('pano')).toBe(x);
    expect(bank.pick('voo')).toBe(b);
  });
});

describe('loadBank', () => {
  const fakeFetch = async (url: string) => ({ ok: true, arrayBuffer: async () => new TextEncoder().encode(url).buffer }) as unknown as Response;

  it('agrupa pelo nome do arquivo e deixa de fora o arquivo que não decodifica', async () => {
    const decoded = buffer('bom');
    const ctx = {
      decodeAudioData: async (data: ArrayBuffer) => {
        if (new TextDecoder().decode(data).includes('ruim')) throw new Error('EncodingError');
        return decoded;
      },
    } as unknown as BaseAudioContext;
    const bank = await loadBank(ctx, { './samples/voo-01.wav': '/a/voo-01-ruim.wav', './samples/voo-02.wav': '/a/voo-02.wav' }, fakeFetch);
    expect(bank.pick('voo')).toBe(decoded);
    expect(bank.pick('voo')).toBe(decoded);
  });

  it('o arquivo que a rede recusa também fica de fora, e nome de banco desconhecido é ignorado', async () => {
    const ctx = { decodeAudioData: async () => buffer('x') } as unknown as BaseAudioContext;
    const failing = async (url: string) => {
      if (url.includes('pano')) return { ok: false, arrayBuffer: async () => new ArrayBuffer(0) } as unknown as Response;
      return fakeFetch(url);
    };
    const bank = await loadBank(ctx, { './samples/pano-01.wav': '/pano-01.wav', './samples/estranho-01.wav': '/e.wav' }, failing);
    expect(bank.pick('pano')).toBeNull();
  });
});
