// O ateliê da cinemática do Juízo Final (spec 2026-12-09 §6.3): a página que o roteiro de renderização abre no Chromium e fotografa
// quadro a quadro (`window.cinematica`). Com `?previa`, ganha uma barra de tempo e um botão de tocar, para ver a cena no navegador:
// `pnpm dev:web` e `http://localhost:5173/art/juizo-final/index.html?previa&corte=9x16`.
import '@fontsource/alfa-slab-one';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CUTS, FINAL_JUDGMENT_FPS, FINAL_JUDGMENT_FRAMES, type Cut } from '../../src/model/final-judgment.ts';
import { safeArea } from './safe-area.ts';
import { buildScene } from './scene.ts';

export interface CinematicaApi {
  frames: number;
  fps: number;
  /** Desenha o quadro `frame` (de 0 a `frames - 1`). */
  render(frame: number): void;
  /** O quadro desenhado, em PNG (`data:` URL). */
  png(): string;
}

declare global {
  interface Window {
    /** Só existe depois de a fonte carregar: antes disso, as placas dos K sairiam com a fonte reserva. */
    cinematica?: CinematicaApi;
  }
}

const params = new URLSearchParams(location.search);
const cut: Cut = params.get('corte') === '9x16' ? '9x16' : '16x9';
const { w, h } = CUTS[cut];

// A fonte das placas tem que estar carregada antes de a cena desenhar os canvas: sem isso, duas renderizações não dão os mesmos bytes.
await document.fonts.load('26px "Alfa Slab One"');
await document.fonts.ready;

const canvas = document.querySelector('canvas')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(w, h, false);
// O Neutral (Khronos PBR Neutral) mantém as cores do jogo até perto do branco e só dobra o HDR da chama e das runas; o ACES acinzentava o papel.
renderer.toneMapping = THREE.NeutralToneMapping;
// A saída do portal corta o Lusacan pelo plano do portal (`clippingPlanes` nos materiais dele).
renderer.localClippingEnabled = true;
const { scene, camera, update, post } = buildScene(cut);
// Os buffers do composer não herdam o `antialias` do renderer: o alvo próprio, com 4 amostras, alisa as bordas da cena.
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }));
composer.setPixelRatio(1);
composer.setSize(w, h);
composer.addPass(new RenderPass(scene, camera));
// O brilho só pega o que passa de 1 (as cores HDR das runas, dos olhos, do portal e da chama): o papel das placas e a lua ficam nítidos.
composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.7, 0.5, 1));
// O acabamento, ainda em linear: as linhas de velocidade do rugido (raios finos a partir da boca, sorteados a cada quadro) e o
// esmaecimento do preto na abertura e no fim (os quadros 0 e último saem pretos: o vídeo abre e fecha contra a cortina cheia).
// Sem granulação: o H.264 em CRF 26 apaga um grão leve (o MP4 nem cresce), e um grão que sobrevivesse custaria o peso.
const finish = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    uFade: { value: 0 },
    uLines: { value: 0 },
    uCenter: { value: new THREE.Vector2(0.5, 0.6) },
    uAspect: { value: w / h },
    uFrame: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uFade;
    uniform float uLines;
    uniform vec2 uCenter;
    uniform float uAspect;
    uniform float uFrame;
    varying vec2 vUv;
    float hash(float n) { return fract(sin(n) * 43758.5453); }
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      vec2 d = vUv - uCenter;
      d.x *= uAspect;
      float turn = atan(d.y, d.x) / 6.2831853 + 0.5;
      float slot = floor(turn * 120.0);
      float within = fract(turn * 120.0);
      float on = step(0.86, hash(slot * 1.7 + uFrame * 13.1));
      float line = on * step(abs(within - 0.5), 0.09) * smoothstep(0.3, 0.6, length(d));
      color.rgb = mix(color.rgb, vec3(0.86, 0.8, 1.0), line * uLines * 0.35);
      gl_FragColor = vec4(color.rgb * uFade, color.a);
    }
  `,
});
composer.addPass(finish);
composer.addPass(new OutputPass());

function render(frame: number) {
  update((frame * 1000) / FINAL_JUDGMENT_FPS);
  finish.uniforms.uFade!.value = post.fade;
  finish.uniforms.uLines!.value = post.speedLines;
  finish.uniforms.uCenter!.value.copy(post.center);
  finish.uniforms.uFrame!.value = frame;
  composer.render();
}

render(0);
window.cinematica = {
  frames: FINAL_JUDGMENT_FRAMES,
  fps: FINAL_JUDGMENT_FPS,
  render,
  png: () => canvas.toDataURL('image/png'),
};

if (params.has('previa')) {
  document.body.classList.add('previa');
  const safe = safeArea(cut);
  Object.assign(document.querySelector<HTMLElement>('#area-segura')!.style, {
    left: `${safe.left * 100}%`,
    top: `${safe.top * 100}%`,
    width: `${(safe.right - safe.left) * 100}%`,
    height: `${(safe.bottom - safe.top) * 100}%`,
  });
  const bar = document.querySelector<HTMLInputElement>('#tempo')!;
  const play = document.querySelector<HTMLButtonElement>('#tocar')!;
  const label = document.querySelector<HTMLOutputElement>('#quadro')!;
  bar.max = String(FINAL_JUDGMENT_FRAMES - 1);
  const show = (frame: number) => {
    bar.value = String(frame);
    label.value = `${frame} · ${Math.round((frame * 1000) / FINAL_JUDGMENT_FPS)} ms`;
    render(frame);
  };
  bar.addEventListener('input', () => show(Number(bar.value)));
  let timer: number | null = null;
  play.addEventListener('click', () => {
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
      return;
    }
    timer = window.setInterval(() => show((Number(bar.value) + 1) % FINAL_JUDGMENT_FRAMES), 1000 / FINAL_JUDGMENT_FPS);
  });
  show(0);
}
