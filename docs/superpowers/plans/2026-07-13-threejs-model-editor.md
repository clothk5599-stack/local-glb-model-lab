# Three.js Model Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local Three.js workspace for importing, editing, persisting, and exporting GLB/glTF models.

**Architecture:** Toolcraft owns the editor shell, schema-backed controls, persistence, layers, history, canvas sizing, and footer actions. A dedicated Three.js renderer owns the live scene, selection, transform gizmos, GLTF import/export, and viewport image capture, while schema values synchronize editor settings and selected-object transforms.

**Tech Stack:** React 19, TypeScript, Vite, Toolcraft runtime, Three.js, GLTFLoader, GLTFExporter, OrbitControls, TransformControls.

## Global Constraints

- Preserve the Toolcraft shell and render product-only WebGL output in `canvasContent`.
- Support GLB and GLTF import; reject other formats without replacing the active scene.
- Use `editable-output`, enabled layers, localStorage persistence, the built-in Setup panel, and sticky footer export actions.
- Export GLB, glTF, and PNG; no server or timeline is included.
- Tier 4 verification is required for the first completed product version.

---

## File Structure

- `package.json` — add the Three.js runtime dependency.
- `src/app/model-editor-state.ts` — typed default scene metadata, serializable transform/material helpers, and selection lookup.
- `src/app/model-editor-renderer.tsx` — renderer lifecycle, import/export, selection, transform control, and product WebGL canvas.
- `src/app/app-schema.ts` — product controls, persistence, layers, export actions, section inventory, and editor configuration.
- `src/routes/index.tsx` — thin Toolcraft composition using the new editor renderer.
- `src/app/app-acceptance.ts` and `src/app/app-performance.ts` — product evidence inventory and renderer pipeline/performance fixtures.
- `src/app/*.test.ts`, `e2e/*.spec.ts` — app-level and browser coverage for imports, transforms, persistence, and exports.
- `docs/toolcraft/agent-worklog.md` — product decisions and verification evidence.

### Task 1: Add the Three.js dependency and create the typed editor state

**Files:**
- Modify: `package.json`
- Create: `src/app/model-editor-state.ts`
- Test: `src/app/model-editor-state.test.ts`

**Interfaces:**
- Produces `EditorTransform`, `EditorMaterial`, `serializeEditorObject(object)`, and `applyEditorTransform(object, value)` for renderer and tests.

- [ ] Add `three` to dependencies and refresh the package lock.
- [ ] Write failing tests for numeric transform normalization and serialization of mesh material values.
- [ ] Implement pure conversion helpers and default transform values.
- [ ] Run the state test and typecheck.

### Task 2: Replace the starter schema with Model Lab controls and actions

**Files:**
- Modify: `src/app/app-schema.ts`
- Modify: `src/app/app-acceptance.ts`
- Modify: `src/app/app-performance.ts`
- Test: `src/app/app-acceptance.test.ts`

**Interfaces:**
- Consumes `EditorTransform` defaults from `model-editor-state.ts`.
- Produces `appSchema` with targets `scene.background`, `scene.grid`, `scene.environmentIntensity`, `selection.*`, `material.*`, and `export.*`.

- [ ] Define and export `starterControlSectionInventory` for Scene, Selection, Transform, Material, Background, and Image Export.
- [ ] Configure editable canvas output, browser localStorage persistence, layers, history toolbar, Toolcraft setup settings transfer, and image export settings.
- [ ] Add all visible controls with defaults and performance metadata; add footer actions for Export GLB, Export glTF, and Export PNG.
- [ ] Create product readiness, animation-intent-none, acceptance rows, renderer technique, and performance pipeline entries.
- [ ] Run acceptance tests to verify target/control coverage.

### Task 3: Implement the Three.js viewport and selection/transform flow

**Files:**
- Create: `src/app/model-editor-renderer.tsx`
- Modify: `src/routes/index.tsx`
- Test: `src/app/model-editor-renderer.test.tsx`

**Interfaces:**
- Consumes Toolcraft `state` and `dispatch`, schema targets, and state helpers.
- Produces `ModelEditorCanvas` and `handleModelEditorPanelAction(context)`.

- [ ] Initialize WebGLRenderer, PerspectiveCamera, OrbitControls, TransformControls, grid, axes, lights, raycaster, and resize lifecycle once per mounted canvas.
- [ ] Create an empty neutral scene until a real file is imported; do not display fake model content.
- [ ] Synchronize scene/background/grid/environment controls and selected-object transform/material settings bidirectionally.
- [ ] Use pointer picking and layer selection to attach the transform gizmo; bind W/E/R mode shortcuts without taking over runtime undo/redo shortcuts.
- [ ] Add primitive/light creation, duplicate/delete, selection cleanup, and automatic camera framing.
- [ ] Run the focused renderer tests and browser interaction check.

### Task 4: Add safe GLTF import, local workspace metadata persistence, and export

**Files:**
- Modify: `src/app/model-editor-renderer.tsx`
- Modify: `src/app/model-editor-state.ts`
- Test: `src/app/model-editor-state.test.ts`
- Test: `e2e/app-browser-acceptance.spec.ts`

**Interfaces:**
- Consumes a `File` and returns an isolated `THREE.Group` on successful parse.
- Produces browser-local editor metadata, GLB/glTF Blob downloads, and PNG viewport downloads.

- [ ] Load `.glb` via `ArrayBuffer` and `.gltf` via text/URL dependency parsing; reject unsupported extensions before replacing the active asset.
- [ ] Keep the active scene untouched on parser failures and surface the filename/error in a non-canvas status region.
- [ ] Persist non-binary workspace metadata and restore editor-level settings after reload.
- [ ] Export active scene through `GLTFExporter` as binary GLB or JSON glTF, and render PNG at the selected Toolcraft output dimensions.
- [ ] Return export promises and report progress through the Toolcraft panel-action context.

### Task 5: Add acceptance, browser checks, worklog, and final verification

**Files:**
- Modify: `src/app/app-acceptance.test.ts`
- Modify: `src/app/app-performance.test.ts`
- Modify: `e2e/app-controls.spec.ts`
- Modify: `e2e/app-browser-acceptance.spec.ts`
- Modify: `e2e/app-performance.spec.ts`
- Modify: `docs/toolcraft/agent-worklog.md`

**Interfaces:**
- Consumes the real editor UI and `appPerformance` fixture values.
- Produces observable coverage for import, selection, transforms, controls, persistence, output dimensions, and export bytes.

- [ ] Add real UI browser tests for upload, invalid upload retention, viewport selection, transform gizmo state, grid/background controls, local persistence reload, and every footer export action.
- [ ] Add renderer workload scenarios for import, control change, viewport zoom, layers interaction, and export; use the declared performance fixture values.
- [ ] Update the worklog with Tier 4 decisions, reference checked, rejected alternatives, verification commands, and risks.
- [ ] Run `pnpm verify:final`, browser performance verification, then start the local server and confirm the Toolcraft identity endpoint.

### Task 6: Add embedded GLB animation playback and timeline controls

**Files:**
- Modify: `src/app/app-schema.ts`
- Modify: `src/app/model-editor-renderer.tsx`
- Modify: `src/app/app-acceptance.ts`
- Modify: `src/app/app-performance.ts`
- Test: `src/app/model-editor-state.test.ts`

**Interfaces:**
- Consumes imported `THREE.AnimationClip[]` and Toolcraft playback state.
- Produces a selected active clip, an `AnimationMixer`, native-duration reset behavior, speed-controlled playback, and output rendered at the timeline scrub position.

- [ ] Enable the Toolcraft playback timeline with an editable duration and loop control.
- [ ] Add `animation.clip` and `animation.speed` controls, with clip options refreshed after a model import.
- [ ] Create one mixer/action for the selected clip and synchronize it to the Toolcraft timeline; preserve the original clips for GLB/glTF export.
- [ ] Map timeline scrub, playback, looping, and changed duration onto mixer time, retiming rather than mutating clip keyframes.
- [ ] Add browser coverage for active clip selection, playback, pause, scrubbing, duration changes, loop, and no-clip empty state.
