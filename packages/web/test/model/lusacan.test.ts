// O Lusacan da cinemática (spec 2026-12-09 §5.2): as invariantes que a renderização quadro a quadro não pode perder. A membrana das asas
// é triangulada na projeção de frente e só fica inteira se a borda (com os rasgos) for um polígono simples; os veios e as runas têm de
// sair iguais em todo quadro de mesma pose (senão piscam) e em espelho nas duas asas.
import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildLusacan, type LusacanPose } from '../../art/juizo-final/lusacan.ts';

const POWER: LusacanPose = { emerge: 1, wings: 1, jaw: 0, headBack: 0, eyes: 1, runes: 0 };

/** As malhas de nome `name`, na ordem da árvore (a asa direita antes da esquerda). */
function meshes(root: THREE.Object3D, name: string): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (object.name === name) found.push(object as THREE.Mesh);
  });
  return found;
}

const positions = (mesh: THREE.Mesh) => Array.from(mesh.geometry.getAttribute('position').array);

describe('o Lusacan', () => {
  it('a membrana de cada asa é um polígono simples, da asa fechada à aberta', () => {
    const lusacan = buildLusacan();
    for (const wings of [0, 0.25, 0.5, 0.75, 1]) {
      lusacan.pose({ ...POWER, wings });
      const membranes = meshes(lusacan.root, 'membrana');
      expect(membranes).toHaveLength(2);
      for (const membrane of membranes) {
        // Um polígono simples de n vértices dá n − 2 triângulos; um que se cruza dá menos.
        expect(membrane.geometry.getIndex()!.count / 3, `asas em ${wings}`).toBe(membrane.geometry.getAttribute('position').count - 2);
      }
    }
  });

  it('os veios e as runas saem iguais em todo quadro de mesma pose', () => {
    const lusacan = buildLusacan();
    lusacan.pose(POWER);
    const before = ['veios', 'runa'].flatMap((name) => meshes(lusacan.root, name).map(positions));
    lusacan.pose({ ...POWER, wings: 0.4, runes: 0.7 });
    lusacan.pose(POWER);
    const after = ['veios', 'runa'].flatMap((name) => meshes(lusacan.root, name).map(positions));
    expect(before.length).toBeGreaterThan(2);
    expect(after).toEqual(before);
  });

  it('as asas são espelho uma da outra (x trocado de sinal)', () => {
    const lusacan = buildLusacan();
    lusacan.pose(POWER);
    // Os vértices como conjunto: num tubo espelhado, o anel de cada ponto sai na ordem inversa.
    const points = (values: number[], mirror: number) =>
      Array.from({ length: values.length / 3 }, (_, i) => [values[3 * i]! * mirror, values[3 * i + 1]!, values[3 * i + 2]!].map((x) => x.toFixed(4)).join(' ')).sort();
    for (const name of ['membrana', 'veios', 'runa']) {
      const found = meshes(lusacan.root, name).map(positions);
      const half = found.length / 2;
      expect(half, name).toBeGreaterThanOrEqual(1);
      for (let i = 0; i < half; i++) expect(points(found[half + i]!, -1), name).toEqual(points(found[i]!, 1));
    }
  });
});
