import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// O projeto de testes no workerd chama o Worker direto pelo `SELF`, sem a camada de assets, então o fallback de SPA
// só aparece no `wrangler dev` (`online.spec.ts`, "casca estática"). Aqui ficam travados os valores de configuração de que ele depende.
const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('configuração dos assets (spec §11)', () => {
  const wrangler = JSON.parse(read('../../wrangler.jsonc').replace(/^\s*\/\/.*$/gm, '')) as Record<string, unknown>;

  // Durante um deploy, a página nova pode pedir um arquivo a um ponto que ainda está na versão velha. Se quem responde é a camada de assets, ela
  // devolve o `index.html` com a validade de um ano do `/assets/*`, e o navegador fica com a tela em branco (28/12/2026). Por isso o que não tem
  // arquivo tem de chegar ao Worker (`worker/router.ts`): sem `run_worker_first`, que em lista prende o fallback na camada de assets, e com a
  // flag que faz valer o mesmo para a navegação.
  it('o que existe em ../web/dist sai direto; o que não existe chega ao Worker, que tem o binding para o fallback de SPA', () => {
    expect(wrangler.assets).toEqual({
      directory: '../web/dist',
      binding: 'ASSETS',
      not_found_handling: 'single-page-application',
    });
    expect(wrangler.compatibility_flags).toEqual(['assets_navigation_has_no_effect']);
  });

  it('o servidor confere os logins do mesmo projeto de contas que a web usa, com a chave pública dele', () => {
    const vars = wrangler.vars as Record<string, string>;
    expect(read('../../../web/src/app/supabase.ts')).toContain(`SUPABASE_URL = '${vars.SUPABASE_URL}'`);
    expect(JSON.parse(vars.LOGIN_KEYS!)).toEqual([{ kid: expect.any(String), x: expect.any(String), y: expect.any(String) }]);
  });

  it('o Worker atende o domínio do jogo (decisoes.md 2026-11-16 (3)); o www redireciona por regra da zona, fora daqui', () => {
    expect(wrangler.routes).toEqual([{ pattern: 'jogodocoringa.com.br', custom_domain: true }]);
  });

  // O `blob:` em `media-src` é o vídeo do Juízo Final (spec 2026-12-09 §6.2): a web o baixa inteiro e toca a URL do blob, que só um script
  // da própria origem cria. Sem ele, o navegador recusa o vídeo ("Media load rejected by URL safety check") e a cena cai no quadro parado.
  // Fora da própria origem, só o serviço de contas do jogo (`connect-src`) e as fotos do Google (`img-src`); script de fora, nunca.
  it('o _headers da web fecha a CSP à própria origem, às contas e às fotos do Google, e dá cache longo só ao /assets/*', () => {
    const headers = read('../../../web/public/_headers');
    expect(headers).toContain(
      "Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data: https://lh3.googleusercontent.com; media-src 'self' blob:; connect-src 'self' https://ixzazahwpjkhyhbemieo.supabase.co; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    );
    expect(read('../../../web/src/app/supabase.ts')).toContain("SUPABASE_URL = 'https://ixzazahwpjkhyhbemieo.supabase.co'");
    expect(headers).toContain('Referrer-Policy: same-origin');
    expect(headers).toContain('X-Content-Type-Options: nosniff');
    expect(headers).toMatch(/\/assets\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/);
  });

  // A prévia do convite: o aplicativo de mensagens lê só o HTML. As exigências são as da documentação do WhatsApp: a imagem com endereço
  // inteiro, abaixo de 600 KB, com 300 px ou mais de largura; a descrição, até 80 caracteres.
  it('a página traz a prévia do link, com a imagem que está no public/', () => {
    const page = read('../../../web/index.html');
    const og = Object.fromEntries([...page.matchAll(/<meta property="og:([\w:]+)" content="([^"]*)"/g)].map(([, name, content]) => [name, content]));
    expect(og).toMatchObject({ type: 'website', title: 'Jogo do Coringa', url: 'https://jogodocoringa.com.br/', image: 'https://jogodocoringa.com.br/convite.jpg' });
    expect(og.description!.length).toBeLessThanOrEqual(80);
    expect(page.indexOf('og:image')).toBeLessThan(page.indexOf('</head>'));
    const image = readFileSync(new URL('../../../web/public/convite.jpg', import.meta.url));
    expect(image.length).toBeLessThan(600 * 1024);
    // O primeiro quadro do JPEG diz a altura e a largura.
    const frame = image.findIndex((byte, i) => byte === 0xff && (image[i + 1] === 0xc0 || image[i + 1] === 0xc2));
    expect([image.readUInt16BE(frame + 7), image.readUInt16BE(frame + 5)]).toEqual([Number(og['image:width']), Number(og['image:height'])]);
  });
});
