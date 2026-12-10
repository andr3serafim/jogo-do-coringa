// O sombreado de anime da cinemática (spec 2026-12-09 §5.2): material toon em 3 tons, sem gradiente, com a luz de recorte lavanda da
// lua em degrau seco, e o contorno de tinta pelo casco invertido (a malha de trás, um pouco maior, em preto).
import * as THREE from 'three';

let gradient: THREE.DataTexture | null = null;

/** Os 3 tons do toon (sombra, meio-tom, luz), com filtro de vizinho: os degraus ficam secos. Um só para a cena toda. */
export function toonGradient(): THREE.DataTexture {
  if (gradient) return gradient;
  gradient = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

/**
 * A luz de recorte: nas bordas da silhueta (onde a superfície vira de lado para a câmera) e de cima, como a lua por trás, um filete
 * lavanda de tom chapado. Fica abaixo de 1 (o limiar do bloom): recorta, não brilha.
 */
const RIM = new THREE.Color('#cdb8ff').multiplyScalar(0.8);
const rimGlsl = (from: number) => /* glsl */ `
  float rimFacing = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
  float rimLit = step(${from.toFixed(2)}, rimFacing) * step(-0.35, normal.y);
  outgoingLight += vec3(${RIM.r.toFixed(4)}, ${RIM.g.toFixed(4)}, ${RIM.b.toFixed(4)}) * rimLit;
  #include <opaque_fragment>
`;

/** `rimFrom` (0 a 1) é onde o recorte começa: quanto maior, mais fino o filete (a cara do Lusacan usa um mais fino, para ficar escura). */
export function toonMaterial(color: THREE.ColorRepresentation, emissive: THREE.ColorRepresentation = 0x000000, rimFrom = 0.55): THREE.MeshToonMaterial {
  const material = new THREE.MeshToonMaterial({ color, emissive, gradientMap: toonGradient() });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', rimGlsl(rimFrom));
  };
  material.customProgramCacheKey = () => `toon-recorte-${rimFrom}`;
  return material;
}

/** A tinta do contorno. Quem recorta a malha (a saída do portal) passa o próprio material, com os mesmos planos de corte. */
export const INK = new THREE.MeshBasicMaterial({ color: 0x07050c, side: THREE.BackSide });

/**
 * O contorno de tinta: uma cópia da malha com as faces de trás, inflada ao longo das normais por `width` (em unidades da cena).
 * Inflar pela normal, e não escalar, mantém a espessura igual nas partes finas (chifres, garras). O grupo herda a posição, a
 * rotação e a escala da malha, que passa a ficar na origem dele, junto com o casco.
 */
export function withOutline(mesh: THREE.Mesh, width: number, ink: THREE.Material = INK): THREE.Group {
  const group = new THREE.Group();
  group.position.copy(mesh.position);
  group.quaternion.copy(mesh.quaternion);
  group.scale.copy(mesh.scale);
  mesh.position.set(0, 0, 0);
  mesh.quaternion.identity();
  mesh.scale.set(1, 1, 1);
  const shell = mesh.geometry.clone();
  const position = shell.getAttribute('position');
  const normal = shell.getAttribute('normal');
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(
      i,
      position.getX(i) + normal.getX(i) * width,
      position.getY(i) + normal.getY(i) * width,
      position.getZ(i) + normal.getZ(i) * width,
    );
  }
  position.needsUpdate = true;
  group.add(mesh, new THREE.Mesh(shell, ink));
  return group;
}
