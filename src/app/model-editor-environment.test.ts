import { describe, expect, it } from "vitest";

import {
  disposeEnvironmentResources,
  getHdriSource,
  getHdriPresetUrl,
  HDRI_PRESETS,
  isHdriFileName,
} from "./model-editor-environment";

describe("model editor HDRI environments", () => {
  it("publishes four local HDR presets", () => {
    expect(HDRI_PRESETS.map((preset) => preset.id)).toEqual([
      "studio",
      "softbox",
      "outdoor",
      "sunset",
    ]);

    for (const preset of HDRI_PRESETS) {
      expect(getHdriPresetUrl(preset.id)).toBe(`/hdri/${preset.id}.hdr`);
    }
  });

  it("accepts HDR and EXR file names case-insensitively", () => {
    expect(isHdriFileName("studio.hdr")).toBe(true);
    expect(isHdriFileName("lighting.EXR")).toBe(true);
    expect(isHdriFileName("preview.jpg")).toBe(false);
    expect(isHdriFileName("environment.hdr.png")).toBe(false);
  });

  it("prioritizes a valid custom environment over the selected preset", () => {
    expect(getHdriSource("sunset", {
      dataUrl: "data:application/octet-stream;base64,ZXhy",
      fileName: "custom.EXR",
      id: "asset-7",
    })).toEqual({
      extension: "exr",
      key: "custom:asset-7",
      url: "data:application/octet-stream;base64,ZXhy",
    });

    expect(getHdriSource("outdoor")).toEqual({
      extension: "hdr",
      key: "preset:outdoor",
      url: "/hdri/outdoor.hdr",
    });
  });

  it("disposes replaced source and PMREM resources", () => {
    let sourceDisposals = 0;
    let pmremDisposals = 0;

    disposeEnvironmentResources({
      pmremTarget: { dispose: () => { pmremDisposals += 1; } },
      sourceTexture: { dispose: () => { sourceDisposals += 1; } },
    });

    expect(sourceDisposals).toBe(1);
    expect(pmremDisposals).toBe(1);
  });
});
