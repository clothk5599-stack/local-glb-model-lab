import { describe, expect, it } from "vitest";
import * as THREE from "three";

import { applyEditorTransform, getEditorTransform, readEditorTransform } from "./model-editor-state";

describe("model editor state", () => {
  it("normalizes incomplete transform values", () => {
    expect(readEditorTransform({ "selection.position": [4, "bad", 2] })).toEqual({
      position: [4, 0, 2],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
    });
  });

  it("applies and reads object transforms", () => {
    const mesh = new THREE.Mesh();
    applyEditorTransform(mesh, {
      position: [1, 2, 3],
      rotation: [0.1, 0.2, 0.3],
      scale: [2, 3, 4],
    });

    expect(getEditorTransform(mesh)).toEqual({
      position: [1, 2, 3],
      rotation: [0.1, 0.2, 0.3],
      scale: [2, 3, 4],
    });
  });
});
