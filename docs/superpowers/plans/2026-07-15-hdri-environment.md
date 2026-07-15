# HDRI Environment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add bundled and user-uploaded HDRI environment lighting with an independent HDRI-versus-color background switch to Model Lab.

**Architecture:** A focused environment module owns preset metadata, accepted file types, and texture lifecycle helpers. The Toolcraft schema owns user settings and HDRI media import, while `ModelEditorCanvas` asynchronously loads the selected source, converts it with PMREM, preserves the last working environment on failure, and applies background visibility separately from lighting.

**Tech Stack:** React 19, TypeScript, Three.js `RGBELoader`, `EXRLoader`, `PMREMGenerator`, Toolcraft schema/runtime, Vitest, Playwright browser acceptance.

## Global Constraints

- Bundled presets and custom `.hdr`/`.exr` upload are both required.
- An active HDRI always supplies lighting and reflections.
- `Show HDRI background` changes only background visibility; off uses the solid background color.
- The generated RoomEnvironment remains the no-HDRI fallback.
- Failed loads preserve the last working environment.
- Obsolete HDRI source and PMREM textures must be disposed.
- Custom HDRI persistence beyond the existing media system is out of scope.
- Verification tier: Tier 3.
- Run: targeted Vitest, `pnpm verify:quick`, focused browser acceptance, and targeted renderer performance checks.
- Skip: full performance checkpoint because this is a post-first-working renderer feature, not a performance complaint.

---

### Task 1: Environment source model and tests

**Files:**
- Create: `src/app/model-editor-environment.ts`
- Create: `src/app/model-editor-environment.test.ts`

**Interfaces:**
- Produces: `HDRI_PRESETS`, `HdriPresetId`, `isHdriFileName(fileName)`, and `getHdriPresetUrl(id)`.
- Consumes: bundled files under `/hdri` added in Task 2.

- [ ] **Step 1: Write failing tests** proving the four preset IDs resolve to local `.hdr` URLs and only `.hdr`/`.exr` file names are accepted case-insensitively.
- [ ] **Step 2: Run `pnpm vitest run src/app/model-editor-environment.test.ts`** and verify failure because the module does not exist.
- [ ] **Step 3: Implement typed preset metadata and validation** with preset IDs `studio`, `softbox`, `outdoor`, and `sunset`.
- [ ] **Step 4: Run the targeted test** and expect all environment helper tests to pass.

### Task 2: Bundle curated HDRI assets

**Files:**
- Create: `public/hdri/studio.hdr`
- Create: `public/hdri/softbox.hdr`
- Create: `public/hdri/outdoor.hdr`
- Create: `public/hdri/sunset.hdr`
- Create: `public/hdri/README.md`

**Interfaces:**
- Produces: same-origin preset URLs consumed by `HDRI_PRESETS`.
- Consumes: 1K CC0 HDRIs from Poly Haven and records source asset names, authors, source pages, and CC0 status.

- [ ] **Step 1: Download the four 1K HDR files** into `public/hdri` using their official Poly Haven download URLs.
- [ ] **Step 2: Verify each file** has a Radiance HDR header, is non-empty, and is addressable by its planned URL.
- [ ] **Step 3: Add the asset provenance README** with direct source-page links and CC0 license notes.

### Task 3: Add schema controls and acceptance-facing metadata

**Files:**
- Modify: `src/app/app-schema.ts`
- Modify: `src/app/app-schema.test.ts`

**Interfaces:**
- Produces targets: `environment.source`, `environment.preset`, `environment.showBackground`, `scene.environmentIntensity`, `environment.rotation`, and `environment.blur`.
- Consumes: `HDRI_PRESETS` for select options.

- [ ] **Step 1: Replace stale starter schema assertions** with Model Lab assertions and add failing assertions for the Environment section, accepted custom file types, preset options, defaults, and visible control targets.
- [ ] **Step 2: Run `pnpm vitest run src/app/app-schema.test.ts`** and verify the HDRI assertions fail.
- [ ] **Step 3: Add the `Environment` section** after Scene with a preset select, single-file `fileDrop`, background switch, intensity slider, rotation slider from `-180` to `180`, and blur slider from `0` to `1`.
- [ ] **Step 4: Run the schema test** and expect it to pass.

### Task 4: Load, apply, and dispose environments

**Files:**
- Modify: `src/app/model-editor-renderer.tsx`
- Modify: `src/app/model-editor-environment.ts`
- Modify: `src/app/model-editor-environment.test.ts`

**Interfaces:**
- Consumes: schema targets and `state.mediaAssets` source target `environment.source`.
- Produces: an `EnvironmentRuntime` that owns fallback, active source texture, PMREM render target, active key, and last error-safe environment.

- [ ] **Step 1: Add failing unit tests** for source selection priority (custom upload over preset), stable cache keys, and cleanup calling `dispose()` on replaced resources.
- [ ] **Step 2: Run the targeted environment tests** and verify the new cases fail.
- [ ] **Step 3: Implement loader helpers** selecting `RGBELoader` for HDR and `EXRLoader` for EXR, with custom data URL support and preset URL support.
- [ ] **Step 4: Integrate asynchronous environment loading** into `ModelEditorCanvas`; only swap `scene.environment` after loading and PMREM generation succeed, and report errors without replacing the current texture.
- [ ] **Step 5: Apply environment settings each render state update**: intensity always affects lighting, `showBackground` chooses HDRI versus solid color, rotation uses matching scene environment/background rotation, and blur affects only the visible HDRI background.
- [ ] **Step 6: Dispose replaced textures and render targets** and dispose the active environment during canvas teardown.
- [ ] **Step 7: Run environment tests and `pnpm typecheck`** and expect both to pass.

### Task 5: Product evidence and browser verification

**Files:**
- Modify: `docs/toolcraft/agent-worklog.md`
- Modify: `e2e/app-browser-acceptance.spec.ts`

**Interfaces:**
- Consumes: real Environment controls and rendered Three.js pixels.
- Produces: browser evidence that background visibility is independent from environment lighting and that uploads/presets work.

- [ ] **Step 1: Add focused browser acceptance** that selects two presets, observes product pixels changing, toggles `Show HDRI background`, verifies lighting remains active while the solid color becomes visible, and uploads a small HDR fixture.
- [ ] **Step 2: Update the worklog** to product mode with the request, renderer decision, state/output mapping, Tier 3 verification note, asset provenance, checks run, skipped full performance reason, and remaining risks.
- [ ] **Step 3: Run targeted tests** with `pnpm vitest run src/app/model-editor-environment.test.ts src/app/app-schema.test.ts`.
- [ ] **Step 4: Run `pnpm verify:quick`** and distinguish HDRI regressions from pre-existing stale acceptance failures if any remain.
- [ ] **Step 5: Run focused browser verification** against `pnpm dev`, exercising preset, custom upload, background toggle, intensity, rotation, blur, invalid-file preservation, and console errors.
- [ ] **Step 6: Run a targeted repeated-preset performance check** to confirm environment swaps complete without runaway GPU/resource growth; do not run the full performance suite.
- [ ] **Step 7: Commit the completed feature** with schema, renderer, tests, assets, acceptance evidence, and worklog changes.
