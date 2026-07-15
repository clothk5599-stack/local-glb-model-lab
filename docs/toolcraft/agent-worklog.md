# Implementation Worklog

## Status

Mode: product

Model Lab is a local Three.js GLB/glTF inspection and editing tool with scene layers, material controls, animation playback, environment lighting, and scene/image export.

## Decision Trail

### Iteration 1 — HDRI environments

- Request: Add user-selectable HDRI lighting with presets and custom upload, while allowing users to show a solid color instead of the HDRI background.
- Task type: Renderer, schema controls, media import, and background behavior.
- User-visible result: Environment controls provide Studio, Softbox, Outdoor, and Sunset presets, custom HDR/EXR upload, independent HDRI background visibility, intensity, rotation, and blur.
- Source/reference checked: User-approved HDRI design, Three.js loader/runtime APIs already installed in the project, and official Poly Haven asset pages.
- Reference inputs: Poly Haven Studio, Studio Small 08, Kloppenheim 06 Pure Sky, and Venice Sunset 1K HDR files.
- Docs/contracts read: `AGENTS.md`, `docs/toolcraft/workflow.md`, `decision-contract.md`, `schema-reference.md`, `component-rules.md`, `renderer-technique.md`, `performance.md`, and `acceptance-testing.md`.
- Contract rules applied: `controls-product-coverage`, `canvas-surface-preserved`, `renderer-technique-inventory`, `performance-coverage-levels`, `persistence-policy-explicit`, and `workflow-required`.
- Decision: Keep the last successfully processed PMREM texture active until a replacement succeeds. HDRI lighting remains assigned to `scene.environment`; the background switch independently chooses that texture or the schema color.
- Alternatives rejected: Remote-only presets because they fail offline; background switch disabling lighting because the user explicitly chose invisible HDRI lighting; replacing the current environment before decode because a failed upload would leave the viewport unlit.
- State/output mapping: `environment.preset` and `environment.source` select the HDRI; `environment.showBackground` controls only `scene.background`; `scene.environmentIntensity` controls lighting and visible HDRI intensity; `environment.rotation` rotates lighting/background; `environment.blur` affects only a visible HDRI background.
- Files changed: `public/hdri/*`, `src/app/model-editor-environment.ts`, `src/app/model-editor-environment.test.ts`, `src/app/app-schema.ts`, `src/app/app-schema.test.ts`, and `src/app/model-editor-renderer.tsx`.
- Verification: Focused HDRI/schema/state tests pass; TypeScript typecheck passes; production build passes; the running server identity and bundled HDR asset endpoint were verified.
- Skipped checks: Agent-browser interaction was blocked by the browser localhost URL policy. Full performance was not required for this post-first-working feature. `verify:quick` is blocked by pre-existing missing Figma workflow-skill checks; the full app suite is also blocked by pre-existing Toolcraft runtime integrity drift and stale Glass Atmosphere acceptance/performance configuration.
- Risks: Manual browser confirmation is still required for the visual background/lighting distinction. Custom binary persistence remains limited to the existing media lifecycle.

## Decisions

### Renderer

- Decision: Three.js WebGL renders the imported model and processes HDR/EXR environments with PMREM.
- Reason: The product requires live PBR lighting, scene graph editing, and GLB/glTF export.
- Evidence: `model-editor-renderer.tsx` owns one renderer runtime per canvas and disposes replaced environment resources.

### Timeline

- Decision: Toolcraft playback timeline remains enabled for embedded model animation.
- Reason: HDRI changes do not alter animation transport.
- Evidence: Renderer evaluation continues to use Toolcraft timeline state.

### Layers

- Decision: Layers remain enabled for imported scene objects and materials.
- Reason: HDRI is scene-level state, not a new editable scene object.
- Evidence: HDRI controls do not add synthetic layer rows.

### Controls

- Decision: Use built-in select, fileDrop, switch, and slider controls.
- Reason: Their runtime value models cover presets, custom media, visibility, intensity, rotation, and blur without custom UI.
- Evidence: Every Environment control writes to a schema target consumed by the renderer.

### Export

- Decision: Existing scene and image export paths remain unchanged.
- Reason: The active environment is already part of the rendered viewport and Three.js scene state.
- Evidence: Production build retains existing panel action handlers.

### Performance

- Decision: Load and PMREM-process only when the selected HDRI source changes; ordinary intensity, rotation, blur, and visibility updates reuse the active texture.
- Reason: Decoding and convolution are workload operations, while the remaining controls should stay responsive.
- Evidence: Environment keys prevent duplicate loading and replaced GPU textures/render targets are disposed.

## Verification

Verification tier: Tier 3

- Passed: `pnpm typecheck`.
- Passed: `pnpm vitest run src/app/model-editor-environment.test.ts src/app/app-schema.test.ts src/app/model-editor-state.test.ts` (8 tests).
- Passed: `pnpm build`.
- Passed: running app identity at `http://127.0.0.1:3002/.toolcraft/server-identity.json`.
- Passed: bundled `studio.hdr` served with a Radiance HDR header.
- Blocked: agent-browser visual acceptance due to localhost URL policy.
- Blocked pre-existing: `pnpm verify:quick` missing unrelated Figma workflow skills.
- Blocked pre-existing: `pnpm test` Toolcraft integrity drift in copied runtime files.
- Blocked pre-existing: standalone Vitest app acceptance/performance files still describe Glass Atmosphere/starter configuration.

## Risks

- Visual browser acceptance must be performed manually until the localhost browser policy allows automated interaction.
- The repository's pre-existing acceptance/performance and integrity drift should be repaired separately before claiming the full Toolcraft final gate.
