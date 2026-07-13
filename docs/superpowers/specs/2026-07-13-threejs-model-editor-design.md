# Three.js Model Editor Design

## Purpose

Build a local, browser-based Three.js model test environment inspired by the Three.js Editor. It lets a user import a GLB or GLTF asset, inspect its scene graph, transform individual objects, tune supported materials and scene settings, retain the workspace locally, and export the edited scene.

## Scope

The first product version supports GLB and GLTF import only. It will not include FBX/OBJ conversion, collaborative workspaces, a server, animation editing, texture authoring, or an asset library.

## Interface

The app uses the existing Toolcraft shell. The product canvas is limited to the Three.js viewport. Toolcraft provides the surrounding application UI, controls, setup/export paths, history, and persistence.

- A dark editor layout exposes a scene outliner, WebGL viewport, and property inspector through the application panels.
- Imports are available through file selection and drop interaction.
- Viewport orbit controls, a floor grid, axes, and neutral studio lighting make imported models legible.
- Selection works from the outliner and the viewport.
- Toolbar modes provide select, translate, rotate, and scale; `W`, `E`, and `R` map to transform modes.
- Imported content is framed automatically. Invalid or unsupported files display an error without replacing the current scene.

## Editing

The selected object exposes a name, visible state, position, rotation, and scale. Meshes with standard materials also expose color, metalness, and roughness.

The editor provides primitive and light creation plus duplicate and delete commands. Scene-level controls include background color, environment intensity, grid visibility, and shadow behavior. Undo and redo are handled by the Toolcraft command/state history.

## Persistence and Export

The active workspace persists in browser local storage and restores after reload. Export produces GLB or glTF from the active Three.js scene. Image export captures the rendered viewport and respects Toolcraft background/export resolution settings.

## Embedded Animation Timeline

When an imported GLB/glTF includes animation clips, the editor exposes one active clip at a time. A Clip selector lists the imported clip names; a model without clips shows an explicit empty animation state.

The Toolcraft playback timeline provides a visual ruler, current-time scrubber, play/pause, loop, restart, and editable duration. Three.js `AnimationMixer` owns animation evaluation. Scrubbing evaluates the active clip exactly at the selected time, and playback advances the mixer through the Toolcraft timeline state. Duration defaults to the selected clip's native duration; changing the editor duration retimes playback to fill the user-selected range without changing clip keyframes. Reset returns to the selected clip's native duration.

Playback speed supports 0.25x through 2x. GLB/glTF export retains original imported animation clips. Image export captures the active timeline frame.

## Architecture

The app is split into a schema-backed Toolcraft shell and focused model-editor modules:

- `app-schema.ts` declares editor state, controls, export configuration, persistence, layers, and acceptance mappings.
- `model-editor-renderer.tsx` owns the Three.js renderer lifecycle, importing, scene selection, transform controls, local persistence payloads, and export.
- `model-editor-state.ts` holds serialization-safe scene editor metadata and conversion helpers.
- Route composition remains thin and passes the renderer to `ToolcraftApp`.

Three.js is a production dependency. The renderer uses `GLTFLoader`, `GLTFExporter`, `OrbitControls`, and `TransformControls` from the Three.js examples package.

## Error Handling

An import validates extension and parses in an isolated loader result before swapping the current import. Errors remain visible, name the failed file, and preserve the prior scene. Export errors are displayed similarly and do not clear state.

## Verification

This is a first product version and therefore requires Toolcraft Tier 4 verification: app checks, build, browser acceptance, and a browser performance checkpoint. Acceptance coverage verifies import/clear, selection, transforms, controls, canvas sizing, toolbar actions, persistence, and exported output dimensions.

## Explicit Decisions

- GLTF-first avoids inconsistent first-version material behavior from broad format support.
- The product uses a WebGL renderer because transforms, scene graph interactions, and GLTF export require live Three.js objects.
- Layers are enabled because the scene graph is a product entity; timeline is not enabled because animation editing/export is out of scope.
- Local storage holds metadata and application settings; imported binary assets are not guaranteed to survive a refresh unless explicitly saved as a scene export.
