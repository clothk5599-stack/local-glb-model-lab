import { defineToolcraft } from "@/toolcraft/runtime";

import { HDRI_PRESETS } from "./model-editor-environment";

export const appSchema = defineToolcraft({
  canvas: {
    draggable: false,
    enabled: true,
    renderScale: true,
    size: { height: 1080, unit: "px", width: 1920 },
    sizing: { mode: "editable-output" },
    upload: false,
  },
  export: { png: { background: "include" } },
  panels: {
    controls: {
      sections: [
        { title: "Model", controls: {
          importModel: { accept: ".glb,.gltf,model/gltf-binary,model/gltf+json", assetKind: "file", defaultValue: null, description: "Import a GLB or glTF model into the current workspace.", label: "Import model", multiple: false, orderRole: "primary", performanceReason: "Importing parses an asset once and rebuilds the scene graph.", performanceRole: "workload", target: "model.source", type: "fileDrop" },
        } },
        { title: "Scene", controls: {
          grid: { defaultValue: true, label: "Grid", orderRole: "primary", performanceReason: "Toggles the viewport grid helper.", performanceRole: "responsiveness", target: "scene.grid", type: "switch" },
          shadows: { defaultValue: true, label: "Shadows", orderRole: "detail", performanceReason: "Enables renderer shadow maps for the active scene.", performanceRole: "workload", target: "scene.shadows", type: "switch" },
        } },
        { title: "Environment", controls: {
          preset: { defaultValue: "studio", label: "HDRI preset", options: HDRI_PRESETS.map((preset) => ({ label: preset.label, value: preset.id })), orderRole: "mode", performanceReason: "Loads and preprocesses the selected bundled HDR environment.", performanceRole: "workload", target: "environment.preset", type: "select" },
          customHdri: { accept: ".hdr,.exr,image/vnd.radiance", assetKind: "file", defaultValue: null, description: "Load a custom HDR or EXR environment. The custom file takes priority over the selected preset.", label: "Custom HDRI", multiple: false, orderRole: "primary", performanceReason: "Decodes and preprocesses a custom high-dynamic-range environment once per upload.", performanceRole: "workload", target: "environment.source", type: "fileDrop" },
          showBackground: { defaultValue: false, label: "Show HDRI background", orderRole: "primary", performanceReason: "Switches the visible background without changing HDRI lighting.", performanceRole: "responsiveness", target: "environment.showBackground", type: "switch" },
          intensity: { defaultValue: 1, label: "Intensity", max: 3, min: 0, orderRole: "strength", performanceReason: "Updates environment lighting and visible HDRI intensity.", performanceRole: "responsiveness", step: 0.05, target: "scene.environmentIntensity", type: "slider" },
          rotation: { defaultValue: 0, label: "Rotation", max: 180, min: -180, orderRole: "spatial", performanceReason: "Rotates environment lighting and the visible HDRI together.", performanceRole: "responsiveness", step: 1, target: "environment.rotation", type: "slider", unit: "°" },
          blur: { defaultValue: 0, label: "Background blur", max: 1, min: 0, orderRole: "detail", performanceReason: "Changes only the visible HDRI background blur.", performanceRole: "responsiveness", step: 0.01, target: "environment.blur", type: "slider" },
        } },
        { title: "Animation", controls: {
          clip: { defaultValue: "first", label: "Active clip", options: [{ label: "First embedded clip", value: "first" }], orderRole: "mode", performanceReason: "Selects which embedded animation clip is evaluated.", performanceRole: "responsiveness", target: "animation.clip", type: "select" },
          speed: { defaultValue: 1, label: "Speed", max: 2, min: 0.25, orderRole: "strength", performanceReason: "Changes the active animation playback speed.", performanceRole: "responsiveness", step: 0.05, target: "animation.speed", type: "slider", unit: "×" },
        } },
        { title: "Transform", controls: {
          transformMode: { defaultValue: "translate", label: "Tool", options: [{ label: "Move", value: "translate" }, { label: "Rotate", value: "rotate" }, { label: "Scale", value: "scale" }], orderRole: "mode", performanceReason: "Changes the active transform gizmo mode.", performanceRole: "responsiveness", target: "selection.transformMode", type: "segmented" },
          positionX: { defaultValue: 0, label: "Position X", max: 10, min: -10, orderRole: "spatial", performanceReason: "Moves the selected object along the X axis.", performanceRole: "responsiveness", step: 0.01, target: "selection.position.x", type: "slider" },
          positionY: { defaultValue: 0, label: "Position Y", max: 10, min: -10, orderRole: "spatial", performanceReason: "Moves the selected object along the Y axis.", performanceRole: "responsiveness", step: 0.01, target: "selection.position.y", type: "slider" },
          positionZ: { defaultValue: 0, label: "Position Z", max: 10, min: -10, orderRole: "spatial", performanceReason: "Moves the selected object along the Z axis.", performanceRole: "responsiveness", step: 0.01, target: "selection.position.z", type: "slider" },
          rotationY: { defaultValue: 0, label: "Rotation Y", max: 180, min: -180, orderRole: "spatial", performanceReason: "Rotates the selected object around the Y axis.", performanceRole: "responsiveness", step: 1, target: "selection.rotation.y", type: "slider", unit: "°" },
          uniformScale: { defaultValue: 1, label: "Scale", max: 5, min: 0.05, orderRole: "strength", performanceReason: "Scales the selected object uniformly.", performanceRole: "responsiveness", step: 0.01, target: "selection.scale", type: "slider" },
        } },
        { title: "Material", controls: {
          color: { defaultValue: { hex: "#d6e2f0" }, label: "Color", orderRole: "color", performanceReason: "Updates the selected standard material color.", performanceRole: "responsiveness", target: "material.color", type: "color" },
          metalness: { defaultValue: 0, label: "Metalness", max: 1, min: 0, orderRole: "strength", performanceReason: "Updates the selected material surface response.", performanceRole: "responsiveness", step: 0.01, target: "material.metalness", type: "slider" },
          roughness: { defaultValue: 0.65, label: "Roughness", max: 1, min: 0, orderRole: "strength", performanceReason: "Updates the selected material surface response.", performanceRole: "responsiveness", step: 0.01, target: "material.roughness", type: "slider" },
          emissive: { defaultValue: { hex: "#000000" }, label: "Emissive", orderRole: "color", performanceReason: "Changes the selected material self-illumination tint.", performanceRole: "responsiveness", target: "material.emissive", type: "color" },
          emissiveIntensity: { defaultValue: 0, label: "Emission", max: 5, min: 0, orderRole: "strength", performanceReason: "Changes selected material self-illumination strength.", performanceRole: "responsiveness", step: 0.01, target: "material.emissiveIntensity", type: "slider" },
          opacity: { defaultValue: 1, label: "Opacity", max: 1, min: 0.05, orderRole: "strength", performanceReason: "Changes selected material transparency.", performanceRole: "responsiveness", step: 0.01, target: "material.opacity", type: "slider" },
          clearcoat: { defaultValue: 0, label: "Clearcoat", max: 1, min: 0, orderRole: "detail", performanceReason: "Changes the physical material clearcoat reflection layer.", performanceRole: "responsiveness", step: 0.01, target: "material.clearcoat", type: "slider" },
          clearcoatRoughness: { defaultValue: 0, label: "Coat roughness", max: 1, min: 0, orderRole: "detail", performanceReason: "Changes the clearcoat highlight softness.", performanceRole: "responsiveness", step: 0.01, target: "material.clearcoatRoughness", type: "slider" },
          transmission: { defaultValue: 0, label: "Transmission", max: 1, min: 0, orderRole: "detail", performanceReason: "Changes light transmission through physical materials.", performanceRole: "responsiveness", step: 0.01, target: "material.transmission", type: "slider" },
          ior: { defaultValue: 1.5, label: "IOR", max: 2.33, min: 1, orderRole: "detail", performanceReason: "Changes physical-material refraction.", performanceRole: "responsiveness", step: 0.01, target: "material.ior", type: "slider" },
        } },
        { title: "Background", controls: {
          includeBackground: { defaultValue: true, label: "Include", orderRole: "primary", performanceReason: "Controls the exported and preview background.", performanceRole: "responsiveness", target: "export.includeBackground", type: "switch" },
          background: { defaultValue: { hex: "#101826" }, label: false, orderRole: "color", performanceReason: "Changes the viewport background.", performanceRole: "responsiveness", target: "scene.background", type: "color" },
        }, layoutGroups: [{ columns: 2, controls: ["includeBackground", "background"], layout: "inline" }] },
        { title: "Image Export", controls: {
          imageFormat: { defaultValue: "png", label: "Format", options: [{ label: "PNG", value: "png" }, { label: "JPG", value: "jpg" }], orderRole: "mode", performanceReason: "Selects the screenshot encoder.", performanceRole: "responsiveness", target: "export.image.format", type: "select" },
          imageResolution: { defaultValue: "current", label: "Resolution", options: [{ label: "Current", value: "current" }, { label: "2K", value: "2k" }, { label: "4K", value: "4k" }, { label: "8K", value: "8k" }], orderRole: "mode", performanceReason: "Sets output pixel dimensions during image export.", performanceRole: "workload", target: "export.image.resolution", type: "select" },
        }, layoutGroups: [{ columns: 2, controls: ["imageFormat", "imageResolution"], layout: "inline" }] },
        { actionGroup: "primary", title: "Export", controls: { exportActions: { actions: [{ icon: "download-simple", label: "Export GLB", value: "export-glb" }, { icon: "download-simple", label: "Export glTF", value: "export-gltf" }, { icon: "download", label: "Export image", value: "export-image" }], label: false, target: "export.actions", type: "panelActions" } } },
      ],
      title: "Model Lab",
    },
    layers: true,
    timeline: { defaultDurationSeconds: 8, enabled: true, mode: "playback" },
  },
  persistence: { include: ["canvas", "layers", "panels", "values"], key: "toolcraft:model-lab:state:v1", storage: "localStorage", version: 1 },
  settingsTransfer: { appId: "model-lab", enabled: true, fileName: "model-lab-settings.json" },
  toolbar: { history: true, radar: true, theme: true, zoom: true },
});
