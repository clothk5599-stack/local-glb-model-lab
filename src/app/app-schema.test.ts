import { describe, expect, it } from "vitest";

import { appSchema } from "./app-schema";

describe("Model Lab app schema", () => {
  it("publishes editable WebGL output with model layers and playback", () => {
    expect(appSchema.canvas).toMatchObject({
      draggable: false,
      enabled: true,
      renderScale: { enabled: true },
      sizing: { mode: "editable-output" },
      upload: false,
    });
    expect(appSchema.panels.layers).toBe(true);
    expect(appSchema.panels.timeline).toMatchObject({ enabled: true, mode: "playback" });
  });

  it("exposes bundled and uploaded HDRI environment controls", () => {
    const sections = appSchema.panels.controls?.sections ?? [];
    const controls = sections.flatMap((section) => Object.values(section.controls));
    const byTarget = (target: string) => controls.find((control) => control.target === target);

    expect(byTarget("environment.preset")).toMatchObject({
      defaultValue: "studio",
      options: [
        { label: "Studio", value: "studio" },
        { label: "Softbox", value: "softbox" },
        { label: "Outdoor", value: "outdoor" },
        { label: "Sunset", value: "sunset" },
      ],
      target: "environment.preset",
      type: "select",
    });
    expect(byTarget("environment.source")).toMatchObject({
      accept: ".hdr,.exr,image/vnd.radiance",
      assetKind: "file",
      multiple: false,
      target: "environment.source",
      type: "fileDrop",
    });
    expect(byTarget("environment.showBackground")).toMatchObject({
      defaultValue: false,
      target: "environment.showBackground",
      type: "switch",
    });
    expect(byTarget("scene.environmentIntensity")).toMatchObject({
      defaultValue: 1,
      target: "scene.environmentIntensity",
      type: "slider",
    });
    expect(byTarget("environment.rotation")).toMatchObject({
      defaultValue: 0,
      max: 180,
      min: -180,
      target: "environment.rotation",
    });
    expect(byTarget("environment.blur")).toMatchObject({
      defaultValue: 0,
      max: 1,
      min: 0,
      target: "environment.blur",
    });
  });
});
