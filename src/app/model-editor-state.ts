import * as THREE from "three";

export type EditorTransform = {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
};

export const defaultEditorTransform: EditorTransform = {
  position: [0, 0, 0],
  rotation: [0, 0, 0],
  scale: [1, 1, 1],
};

export function numberValue(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function vectorValue(value: unknown, fallback: readonly number[]): [number, number, number] {
  if (!Array.isArray(value) || value.length !== 3) {
    return [fallback[0] ?? 0, fallback[1] ?? 0, fallback[2] ?? 0];
  }

  return [
    numberValue(value[0], fallback[0] ?? 0),
    numberValue(value[1], fallback[1] ?? 0),
    numberValue(value[2], fallback[2] ?? 0),
  ];
}

export function readEditorTransform(values: Record<string, unknown>): EditorTransform {
  return {
    position: vectorValue(values["selection.position"], defaultEditorTransform.position),
    rotation: vectorValue(values["selection.rotation"], defaultEditorTransform.rotation),
    scale: vectorValue(values["selection.scale"], defaultEditorTransform.scale),
  };
}

export function applyEditorTransform(object: THREE.Object3D, transform: EditorTransform): void {
  object.position.fromArray(transform.position);
  object.rotation.fromArray(transform.rotation);
  object.scale.fromArray(transform.scale);
  object.updateMatrixWorld();
}

export function getEditorTransform(object: THREE.Object3D): EditorTransform {
  return {
    position: [object.position.x, object.position.y, object.position.z],
    rotation: [object.rotation.x, object.rotation.y, object.rotation.z],
    scale: [object.scale.x, object.scale.y, object.scale.z],
  };
}

export function getObjectMaterial(object: THREE.Object3D): THREE.MeshStandardMaterial | null {
  if (!(object instanceof THREE.Mesh)) {
    return null;
  }

  const candidate = Array.isArray(object.material) ? object.material[0] : object.material;

  return candidate instanceof THREE.MeshStandardMaterial ? candidate : null;
}
