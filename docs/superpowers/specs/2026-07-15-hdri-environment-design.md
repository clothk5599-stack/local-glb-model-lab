# HDRI Environment Design

## Purpose

Extend Model Lab with image-based environment lighting so users can evaluate model materials under curated or custom HDRI illumination. The environment remains useful for lighting and reflections independently of the visible canvas background.

## User Experience

Add an `Environment` controls section with:

- an HDRI preset picker;
- a custom `.hdr` or `.exr` upload control;
- a `Show HDRI background` switch;
- environment intensity;
- background rotation; and
- background blur.

The initial preset set is Studio, Softbox, Outdoor, and Sunset. Presets are bundled locally so they remain available without a network connection. The selected preset or the most recently loaded custom file becomes the active HDRI.

An active HDRI always supplies lighting and reflections. When `Show HDRI background` is enabled, the HDRI is also visible behind the model. When it is disabled, the existing solid background color is visible while HDRI lighting and reflections remain active.

If no HDRI has been selected or loaded, the editor retains its current generated studio environment. This preserves the existing first-run appearance and avoids an empty or unlit viewport.

## Rendering and Data Flow

The renderer loads `.hdr` files with `RGBELoader` and `.exr` files with `EXRLoader`. It processes loaded textures through the existing WebGL renderer's `PMREMGenerator` and assigns the resulting texture to `scene.environment`.

The renderer assigns the active HDRI to `scene.background` only while `Show HDRI background` is enabled. Otherwise, it continues to use the existing background inclusion and color settings. Environment intensity changes `scene.environmentIntensity`. Background intensity follows the same value when the HDRI is visible. Rotation and blur affect the displayed environment without changing the model or imported scene graph.

Only one processed environment is active at a time. Replacing it disposes obsolete source and PMREM textures so repeated preset changes and uploads do not leak GPU resources.

## State and Persistence

Schema-backed values store the selected preset, background visibility, intensity, rotation, and blur. These lightweight settings follow the app's existing local-storage persistence policy.

Custom HDRI binary data is treated as imported media. The editor may keep it for the active browser session, but persistence must not imply that a large custom HDRI will survive reload unless the existing media system explicitly supports that behavior. After reload without the custom asset, the editor falls back to the generated studio environment and reports that the custom HDRI needs to be loaded again.

## Error Handling

The upload control accepts `.hdr` and `.exr` files. Unsupported extensions, decode failures, or GPU-processing failures produce a visible error naming the file. A failed load never replaces or disposes the last working environment. Switching presets or restoring the fallback clears the error after the new environment succeeds.

## Scope Boundaries

This feature does not add remote HDRI browsing, HDRI editing, exposure bracketing, environment capture, or server-side asset storage. Preset thumbnails may be static bundled previews; they do not require rendering a separate live Three.js scene.

## Verification

This is a Tier 3 renderer, canvas, media, and schema change. Verification must cover:

- preset selection changing environment illumination;
- valid `.hdr` and `.exr` uploads;
- invalid uploads preserving the last working environment;
- the background switch changing only visibility, not lighting/reflections;
- solid-color background behavior while HDRI lighting stays active;
- intensity, rotation, and blur controls;
- fallback behavior when no HDRI is available;
- GPU texture disposal during repeated environment replacement; and
- relevant browser acceptance and targeted renderer performance checks.

## Decisions

- Use bundled presets plus custom upload rather than a remote library, providing quick results, offline reliability, and flexibility.
- Keep HDRI lighting active when its background is hidden, matching the approved comparison workflow.
- Preserve the generated studio environment as the no-HDRI fallback.
- Keep large custom HDRI persistence out of scope unless the existing media system already guarantees it.
