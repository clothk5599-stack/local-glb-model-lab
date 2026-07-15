export type HdriPresetId = "studio" | "softbox" | "outdoor" | "sunset";

export type HdriPreset = {
  id: HdriPresetId;
  label: string;
  url: string;
};

export type HdriMediaAsset = {
  dataUrl: string;
  fileName: string;
  id: string;
};

export type HdriSource = {
  extension: "exr" | "hdr";
  key: string;
  url: string;
};

export type DisposableEnvironmentResources = {
  pmremTarget?: { dispose(): void } | null;
  sourceTexture?: { dispose(): void } | null;
};

export const HDRI_PRESETS: readonly HdriPreset[] = [
  { id: "studio", label: "Studio", url: "/hdri/studio.hdr" },
  { id: "softbox", label: "Softbox", url: "/hdri/softbox.hdr" },
  { id: "outdoor", label: "Outdoor", url: "/hdri/outdoor.hdr" },
  { id: "sunset", label: "Sunset", url: "/hdri/sunset.hdr" },
];

export function getHdriPresetUrl(id: HdriPresetId): string {
  return HDRI_PRESETS.find((preset) => preset.id === id)?.url ?? HDRI_PRESETS[0]!.url;
}

export function isHdriFileName(fileName: string): boolean {
  return /\.(?:hdr|exr)$/i.test(fileName);
}

export function getHdriSource(
  preset: HdriPresetId,
  customAsset?: HdriMediaAsset,
): HdriSource {
  if (customAsset && isHdriFileName(customAsset.fileName)) {
    return {
      extension: customAsset.fileName.toLowerCase().endsWith(".exr") ? "exr" : "hdr",
      key: `custom:${customAsset.id}`,
      url: customAsset.dataUrl,
    };
  }

  return {
    extension: "hdr",
    key: `preset:${preset}`,
    url: getHdriPresetUrl(preset),
  };
}

export function disposeEnvironmentResources(resources: DisposableEnvironmentResources): void {
  resources.sourceTexture?.dispose();
  resources.pmremTarget?.dispose();
}
