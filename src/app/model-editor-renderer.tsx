import * as React from "react";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EXRLoader } from "three/examples/jsm/loaders/EXRLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { getToolcraftImageExportSize, shouldIncludeToolcraftPreviewBackground } from "@/toolcraft/runtime";
import { type ToolcraftPanelActionContext, useToolcraft } from "@/toolcraft/runtime/react";
import type { ToolcraftLayer } from "@/toolcraft/runtime";

import { getObjectMaterial, numberValue } from "./model-editor-state";
import {
  disposeEnvironmentResources,
  getHdriSource,
  type HdriPresetId,
} from "./model-editor-environment";

type LoadedEnvironment = {
  key: string;
  pmremTarget: THREE.WebGLRenderTarget;
  sourceTexture: THREE.Texture;
};

type EnvironmentRuntime = {
  active: LoadedEnvironment | null;
  fallbackTarget: THREE.WebGLRenderTarget;
  requestedKey: string | null;
};

type EditorRuntime = {
  activeAction: THREE.AnimationAction | null;
  camera: THREE.PerspectiveCamera;
  clips: THREE.AnimationClip[];
  controls: OrbitControls;
  environment: EnvironmentRuntime;
  grid: THREE.GridHelper;
  group: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  objects: Map<string, THREE.Object3D>;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  transform: TransformControls;
};

const runtimeByCanvas = new WeakMap<HTMLCanvasElement, EditorRuntime>();

function color(value: unknown, fallback: string): string {
  return typeof value === "object" && value && "hex" in value && typeof value.hex === "string"
    ? value.hex
    : fallback;
}

function createRuntime(canvas: HTMLCanvasElement): EditorRuntime {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, canvas, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const fallbackTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = fallbackTarget.texture;
  scene.environmentIntensity = 1;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.01, 500);
  camera.position.set(4, 3, 6);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.target.set(0, 0.7, 0);
  const grid = new THREE.GridHelper(12, 24, 0x6e829f, 0x253348);
  scene.add(grid, new THREE.AxesHelper(1.4));
  const hemi = new THREE.HemisphereLight(0xdcecff, 0x263244, 2.1);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 3.2);
  key.position.set(4, 7, 4);
  key.castShadow = true;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x8db7ff, 1.4);
  fill.position.set(-4, 2, -2);
  scene.add(fill);
  const group = new THREE.Group();
  group.name = "Imported model";
  scene.add(group);
  const transform = new TransformControls(camera, canvas);
  transform.addEventListener("dragging-changed", (event) => { controls.enabled = !event.value; });
  scene.add(transform.getHelper());
  const environment = { active: null, fallbackTarget, requestedKey: null };
  const runtime = { activeAction: null, camera, clips: [], controls, environment, grid, group, mixer: null, objects: new Map<string, THREE.Object3D>(), renderer, scene, transform };
  runtimeByCanvas.set(canvas, runtime);
  return runtime;
}

function frameObject(runtime: EditorRuntime, object: THREE.Object3D): void {
  const box = new THREE.Box3().setFromObject(object);
  if (box.isEmpty()) return;
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(box.getSize(new THREE.Vector3()).length() * 0.65, 1);
  runtime.controls.target.copy(center);
  runtime.camera.position.copy(center).add(new THREE.Vector3(radius, radius * 0.7, radius * 1.35));
  runtime.camera.near = radius / 100;
  runtime.camera.far = radius * 100;
  runtime.camera.updateProjectionMatrix();
  runtime.controls.update();
}

function clearGroup(group: THREE.Group): void { while (group.children.length) group.remove(group.children[0]!); }

function createModelLayers(root: THREE.Object3D, runtime: EditorRuntime): ToolcraftLayer[] {
  runtime.objects.clear();
  const layers: ToolcraftLayer[] = [];
  const visit = (object: THREE.Object3D, parentGroupId?: string): void => {
    const material = getObjectMaterial(object);
    const hasChildren = object.children.length > 0 || material !== null;
    const id = object.uuid;
    runtime.objects.set(id, object);
    layers.push({
      displayName: object.name || (object instanceof THREE.Mesh ? "Mesh" : object.type),
      id,
      kind: hasChildren ? "group" : "layer",
      name: object.name || object.type,
      parentGroupId,
      visible: object.visible,
    });
    if (material) {
      const materialId = `${id}:material`;
      runtime.objects.set(materialId, object);
      layers.push({
        displayName: `Material: ${material.name || material.type}`,
        id: materialId,
        kind: "layer",
        name: material.name || material.type,
        parentGroupId: id,
        visible: object.visible,
      });
    }
    object.children.forEach((child) => visit(child, hasChildren ? id : parentGroupId));
  };
  root.children.forEach((child) => visit(child));
  return layers;
}

function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes.buffer;
}

function loadEnvironmentTexture(
  source: ReturnType<typeof getHdriSource>,
): Promise<THREE.DataTexture> {
  const loader = source.extension === "exr" ? new EXRLoader() : new RGBELoader();

  return new Promise((resolve, reject) => {
    loader.load(source.url, resolve, undefined, reject);
  });
}

function download(blob: Blob, name: string): void {
  const href = URL.createObjectURL(blob); const anchor = document.createElement("a");
  anchor.href = href; anchor.download = name; anchor.click(); URL.revokeObjectURL(href);
}

function exportScene(scene: THREE.Scene, binary: boolean): Promise<Blob> {
  return new Promise((resolve, reject) => new GLTFExporter().parse(scene, (result) => {
    resolve(new Blob([binary ? result as ArrayBuffer : JSON.stringify(result)], { type: binary ? "model/gltf-binary" : "model/gltf+json" }));
  }, (error) => reject(error), { binary, onlyVisible: true }));
}

export function ModelEditorCanvas(): React.JSX.Element {
  const { dispatch, state } = useToolcraft();
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const selectedRef = React.useRef<THREE.Object3D | null>(null);
  const importedIdRef = React.useRef<string | null>(null);
  const [status, setStatus] = React.useState("Ready for a GLB or glTF model.");

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    return () => {
      const runtime = runtimeByCanvas.get(canvas);
      if (!runtime) return;
      disposeEnvironmentResources(runtime.environment.active ?? {});
      runtime.environment.fallbackTarget.dispose();
      runtime.controls.dispose();
      runtime.transform.dispose();
      runtime.renderer.dispose();
      runtimeByCanvas.delete(canvas);
    };
  }, []);

  React.useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return undefined;
    const runtime = runtimeByCanvas.get(canvas) ?? createRuntime(canvas);
    const scale = numberValue(state.values["canvas.renderScale"], 1);
    const viewport = canvas.parentElement;
    const width = Math.max(1, Math.round((viewport?.clientWidth ?? state.canvas.size.width) * scale));
    const height = Math.max(1, Math.round((viewport?.clientHeight ?? state.canvas.size.height) * scale));
    runtime.renderer.setSize(width, height, false); canvas.style.width = "100%"; canvas.style.height = "100%";
    runtime.camera.aspect = width / height; runtime.camera.updateProjectionMatrix();
    runtime.grid.visible = state.values["scene.grid"] !== false;
    runtime.renderer.shadowMap.enabled = state.values["scene.shadows"] !== false;
    const includeBackground = shouldIncludeToolcraftPreviewBackground({ state });
    const showHdriBackground = state.values["environment.showBackground"] === true;
    const environmentTexture = runtime.environment.active?.pmremTarget.texture ?? runtime.environment.fallbackTarget.texture;
    const environmentIntensity = numberValue(state.values["scene.environmentIntensity"], 1);
    const environmentRotation = THREE.MathUtils.degToRad(numberValue(state.values["environment.rotation"], 0));
    runtime.scene.environment = environmentTexture;
    runtime.scene.environmentIntensity = environmentIntensity;
    runtime.scene.environmentRotation.y = environmentRotation;
    runtime.scene.background = includeBackground
      ? showHdriBackground
        ? environmentTexture
        : new THREE.Color(color(state.values["scene.background"], "#101826"))
      : null;
    runtime.scene.backgroundIntensity = environmentIntensity;
    runtime.scene.backgroundRotation.y = environmentRotation;
    runtime.scene.backgroundBlurriness = showHdriBackground
      ? numberValue(state.values["environment.blur"], 0)
      : 0;
    state.layers.forEach((layer) => { const object = runtime.objects.get(layer.id); if (object) object.visible = layer.visible; });
    const selected = selectedRef.current;
    if (selected) {
      selected.position.set(numberValue(state.values["selection.position.x"], 0), numberValue(state.values["selection.position.y"], 0), numberValue(state.values["selection.position.z"], 0));
      selected.rotation.y = THREE.MathUtils.degToRad(numberValue(state.values["selection.rotation.y"], 0));
      selected.scale.setScalar(numberValue(state.values["selection.scale"], 1));
      runtime.transform.setMode(String(state.values["selection.transformMode"] ?? "translate") as "translate" | "rotate" | "scale");
      const material = getObjectMaterial(selected);
      if (material) {
        material.color.set(color(state.values["material.color"], "#d6e2f0"));
        material.metalness = numberValue(state.values["material.metalness"], 0);
        material.roughness = numberValue(state.values["material.roughness"], 0.65);
        material.emissive.set(color(state.values["material.emissive"], "#000000"));
        material.emissiveIntensity = numberValue(state.values["material.emissiveIntensity"], 0);
        material.opacity = numberValue(state.values["material.opacity"], 1);
        material.transparent = material.opacity < 0.999;
        if (material instanceof THREE.MeshPhysicalMaterial) {
          material.clearcoat = numberValue(state.values["material.clearcoat"], 0);
          material.clearcoatRoughness = numberValue(state.values["material.clearcoatRoughness"], 0);
          material.transmission = numberValue(state.values["material.transmission"], 0);
          material.ior = numberValue(state.values["material.ior"], 1.5);
        }
        material.needsUpdate = true;
      }
    }
    if (runtime.mixer && runtime.activeAction && runtime.clips[0]) {
      const nativeDuration = runtime.clips[0].duration;
      const timelineDuration = Math.max(state.timeline.durationSeconds, 0.001);
      const normalizedTime = state.timeline.isLooping
        ? (state.timeline.currentTimeSeconds % timelineDuration) / timelineDuration
        : Math.min(1, state.timeline.currentTimeSeconds / timelineDuration);
      runtime.activeAction.timeScale = numberValue(state.values["animation.speed"], 1);
      runtime.activeAction.setLoop(state.timeline.isLooping ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      runtime.mixer.setTime(normalizedTime * nativeDuration);
    }
    let frame = 0; const render = () => { runtime.controls.update(); runtime.renderer.render(runtime.scene, runtime.camera); frame = requestAnimationFrame(render); }; render();
    return () => cancelAnimationFrame(frame);
  }, [state]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const runtime = runtimeByCanvas.get(canvas) ?? createRuntime(canvas);
    const customAsset = state.mediaAssets.find((item) => item.sourceTarget === "environment.source");
    const preset = String(state.values["environment.preset"] ?? "studio") as HdriPresetId;
    const source = getHdriSource(preset, customAsset);

    if (runtime.environment.active?.key === source.key || runtime.environment.requestedKey === source.key) {
      return undefined;
    }

    runtime.environment.requestedKey = source.key;
    let cancelled = false;

    loadEnvironmentTexture(source).then((sourceTexture) => {
      if (cancelled || runtime.environment.requestedKey !== source.key) {
        sourceTexture.dispose();
        return;
      }

      const pmrem = new THREE.PMREMGenerator(runtime.renderer);
      let pmremTarget: THREE.WebGLRenderTarget;
      try {
        pmremTarget = pmrem.fromEquirectangular(sourceTexture);
      } catch (error) {
        sourceTexture.dispose();
        runtime.environment.requestedKey = null;
        setStatus(`Could not process HDRI: ${error instanceof Error ? error.message : "Unknown error"}`);
        return;
      } finally {
        pmrem.dispose();
      }

      disposeEnvironmentResources(runtime.environment.active ?? {});
      runtime.environment.active = { key: source.key, pmremTarget, sourceTexture };
      runtime.environment.requestedKey = null;
      runtime.scene.environment = pmremTarget.texture;
      setStatus(customAsset ? `Environment loaded: ${customAsset.fileName}` : `Environment preset: ${preset}`);
    }).catch((error: unknown) => {
      if (cancelled || runtime.environment.requestedKey !== source.key) return;
      runtime.environment.requestedKey = null;
      setStatus(`Could not load HDRI: ${error instanceof Error ? error.message : "Unknown error"}`);
    });

    return () => {
      cancelled = true;
    };
  }, [state.mediaAssets, state.values["environment.preset"]]);

  React.useEffect(() => {
    const canvas = canvasRef.current; const asset = state.mediaAssets.find((item) => item.sourceTarget === "model.source");
    if (!canvas || !asset || importedIdRef.current === asset.id) return;
    const extension = asset.fileName.toLowerCase().split(".").pop();
    if (extension !== "glb" && extension !== "gltf") { setStatus(`“${asset.fileName}” is not a GLB or glTF file.`); return; }
    const runtime = runtimeByCanvas.get(canvas) ?? createRuntime(canvas); const loader = new GLTFLoader();
    loader.parse(dataUrlToArrayBuffer(asset.dataUrl), "", (gltf) => { clearGroup(runtime.group); runtime.group.add(gltf.scene); runtime.mixer = new THREE.AnimationMixer(gltf.scene); runtime.clips = gltf.animations; runtime.activeAction = gltf.animations[0] ? runtime.mixer.clipAction(gltf.animations[0]).play() : null; importedIdRef.current = asset.id; const layers = createModelLayers(gltf.scene, runtime); state.layers.forEach((layer) => dispatch({ layerId: layer.id, type: "layers.delete" })); layers.forEach((layer) => dispatch({ layer, type: "layers.add" })); frameObject(runtime, gltf.scene); if (gltf.animations[0]) { dispatch({ type: "timeline.setDuration", durationSeconds: gltf.animations[0].duration }); dispatch({ currentTimeSeconds: 0, type: "timeline.setCurrentTime" }); dispatch({ isPlaying: false, type: "timeline.setPlaying" }); setStatus(`Loaded ${asset.fileName} — ${layers.length} scene objects and ${gltf.animations.length} embedded clip${gltf.animations.length === 1 ? "" : "s"}.`); } else { setStatus(`Loaded ${asset.fileName} — ${layers.length} scene objects and no embedded animation clips.`); } }, (error) => setStatus(`Could not load ${asset.fileName}: ${error.message}`));
  }, [dispatch, state.mediaAssets]);

  React.useEffect(() => {
    const canvas = canvasRef.current; const runtime = canvas ? runtimeByCanvas.get(canvas) : undefined;
    const selected = runtime && state.selectedLayerId ? runtime.objects.get(state.selectedLayerId) : undefined;
    if (!runtime || !selected) return;
    selectedRef.current = selected; runtime.transform.attach(selected);
    dispatch({ type: "controls.setValue", target: "selection.position.x", value: selected.position.x });
    dispatch({ type: "controls.setValue", target: "selection.position.y", value: selected.position.y });
    dispatch({ type: "controls.setValue", target: "selection.position.z", value: selected.position.z });
    const material = getObjectMaterial(selected);
    if (material) {
      dispatch({ type: "controls.setValue", target: "material.color", value: { hex: `#${material.color.getHexString()}` } });
      dispatch({ type: "controls.setValue", target: "material.metalness", value: material.metalness });
      dispatch({ type: "controls.setValue", target: "material.roughness", value: material.roughness });
      dispatch({ type: "controls.setValue", target: "material.emissive", value: { hex: `#${material.emissive.getHexString()}` } });
      dispatch({ type: "controls.setValue", target: "material.emissiveIntensity", value: material.emissiveIntensity });
      dispatch({ type: "controls.setValue", target: "material.opacity", value: material.opacity });
      if (material instanceof THREE.MeshPhysicalMaterial) {
        dispatch({ type: "controls.setValue", target: "material.clearcoat", value: material.clearcoat });
        dispatch({ type: "controls.setValue", target: "material.clearcoatRoughness", value: material.clearcoatRoughness });
        dispatch({ type: "controls.setValue", target: "material.transmission", value: material.transmission });
        dispatch({ type: "controls.setValue", target: "material.ior", value: material.ior });
      }
    }
    setStatus(`Selected ${selected.name || selected.type}`);
  }, [dispatch, state.selectedLayerId]);

  React.useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return undefined;
    const select = (event: PointerEvent) => { const runtime = runtimeByCanvas.get(canvas); if (!runtime) return; const rect = canvas.getBoundingClientRect(); const pointer = new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1); const raycaster = new THREE.Raycaster(); raycaster.setFromCamera(pointer, runtime.camera); const hit = raycaster.intersectObjects(runtime.group.children, true)[0]?.object; if (!hit) { selectedRef.current = null; runtime.transform.detach(); setStatus("Nothing selected."); return; } dispatch({ layerId: hit.uuid, type: "layers.select" }); };
    const keys = (event: KeyboardEvent) => { if ((event.target as HTMLElement)?.tagName === "INPUT") return; const mode = ({ w: "translate", e: "rotate", r: "scale" } as const)[event.key.toLowerCase() as "w" | "e" | "r"]; if (mode) dispatch({ type: "controls.setValue", target: "selection.transformMode", value: mode }); };
    canvas.addEventListener("pointerdown", select); window.addEventListener("keydown", keys); return () => { canvas.removeEventListener("pointerdown", select); window.removeEventListener("keydown", keys); };
  }, [dispatch]);

  return <div className="relative size-full" data-toolcraft-generated-output=""><canvas aria-label="Three.js model viewport" className="block size-full" data-model-editor-canvas="" onPointerDown={(event) => event.stopPropagation()} ref={canvasRef} /><span className="pointer-events-none absolute bottom-3 left-3 rounded bg-black/55 px-2 py-1 text-xs text-white" data-toolcraft-product-output="">{status}</span></div>;
}

export function handleModelEditorPanelAction({ action, reportProgress, state }: ToolcraftPanelActionContext): Promise<void> | void {
  const canvas = document.querySelector<HTMLCanvasElement>("[data-model-editor-canvas]"); const runtime = canvas ? runtimeByCanvas.get(canvas) : undefined; if (!canvas || !runtime) return undefined;
  reportProgress(0.2);
  if (action.value === "export-glb" || action.value === "export-gltf") return exportScene(runtime.scene, action.value === "export-glb").then((blob) => { download(blob, `model-lab.${action.value === "export-glb" ? "glb" : "gltf"}`); reportProgress(1); });
  if (action.value === "export-image") { const size = getToolcraftImageExportSize({ resolution: String(state.values["export.image.resolution"] ?? "current"), state }); const copy = document.createElement("canvas"); copy.width = size.width; copy.height = size.height; const context = copy.getContext("2d"); context?.drawImage(canvas, 0, 0, copy.width, copy.height); return new Promise<void>((resolve, reject) => copy.toBlob((blob) => { if (!blob) { reject(new Error("Could not export image.")); return; } download(blob, `model-lab.${state.values["export.image.format"] === "jpg" ? "jpg" : "png"}`); reportProgress(1); resolve(); }, state.values["export.image.format"] === "jpg" ? "image/jpeg" : "image/png")); }
  return undefined;
}
