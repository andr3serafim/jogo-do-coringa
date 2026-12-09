// O sombreado de anime da cinemática (spec 2026-12-09 §5.2): material toon em 3 tons, sem gradiente, e contorno de tinta pelo
// casco invertido (a malha de trás, um pouco maior, em preto).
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

export function toonMaterial(color: THREE.ColorRepresentation, emissive: THREE.ColorRepresentation = 0x000000): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({ color, emissive, gradientMap: toonGradient() });
}

const ink = new THREE.MeshBasicMaterial({ color: 0x07050c, side: THREE.BackSide });

/**
 * O contorno de tinta: uma cópia da malha com as faces de trás, inflada ao longo das normais por `width` (em unidades da cena).
 * Inflar pela normal, e não escalar, mantém a espessura igual nas partes finas (chifres, garras). O grupo herda a posição, a
 * rotação e a escala da malha, que passa a ficar na origem dele, junto com o casco.
 */
export function withOutline(mesh: THREE.Mesh, width: number): THREE.Group {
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
