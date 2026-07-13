import * as React from "react";

import {
  getToolcraftImageExportSize,
  shouldIncludeToolcraftPreviewBackground,
} from "@/toolcraft/runtime";
import type { ToolcraftState } from "@/toolcraft/runtime";
import {
  useToolcraft,
  type ToolcraftPanelActionContext,
} from "@/toolcraft/runtime/react";

type GradientStop = {
  color: string;
  opacity?: number;
  position: number | string;
};

type GradientValue = {
  angle?: number;
  gradientType?: string;
  stops?: readonly GradientStop[];
};

type ColorOpacityValue = {
  hex?: string;
  opacity?: number;
};

type GlassShaderRuntime = {
  buffer: WebGLBuffer;
  locations: {
    aura: WebGLUniformLocation | null;
    background: WebGLUniformLocation | null;
    bend: WebGLUniformLocation | null;
    brilliance: WebGLUniformLocation | null;
    cloudCount: WebGLUniformLocation | null;
    flow: WebGLUniformLocation | null;
    gradientAngle: WebGLUniformLocation | null;
    includeBackground: WebGLUniformLocation | null;
    resolution: WebGLUniformLocation | null;
    ribCount: WebGLUniformLocation | null;
    softness: WebGLUniformLocation | null;
    spacing: WebGLUniformLocation | null;
    stopColors: WebGLUniformLocation | null;
    stopPositions: WebGLUniformLocation | null;
    thickness: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
  };
  program: WebGLProgram;
};

const fallbackGradient: GradientValue = {
  angle: 128,
  gradientType: "linear",
  stops: [
    { color: "#DDF0EC", opacity: 100, position: "0%" },
    { color: "#159BC0", opacity: 100, position: "32%" },
    { color: "#0B5797", opacity: 100, position: "62%" },
    { color: "#00113A", opacity: 100, position: "100%" },
  ],
};

const shaderRuntimeByCanvas = new WeakMap<HTMLCanvasElement, GlassShaderRuntime>();

const vertexSource = `
  attribute vec2 a_position;
  varying vec2 v_uv;

  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const fragmentSource = `
  precision highp float;

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform vec3 u_stopColors[4];
  uniform float u_stopPositions[4];
  uniform float u_gradientAngle;
  uniform vec3 u_aura;
  uniform vec3 u_background;
  uniform float u_includeBackground;
  uniform float u_ribCount;
  uniform float u_cloudCount;
  uniform float u_spacing;
  uniform float u_softness;
  uniform float u_bend;
  uniform float u_brilliance;
  uniform float u_thickness;
  uniform float u_flow;
  varying vec2 v_uv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    mat2 rotate = mat2(0.8, -0.6, 0.6, 0.8);

    for (int i = 0; i < 5; i++) {
      value += amplitude * noise(p);
      p = rotate * p * 2.03 + 12.7;
      amplitude *= 0.5;
    }

    return value;
  }

  vec2 flowWarp(vec2 uv) {
    float t = u_time * 0.18;
    vec2 q = vec2(
      fbm(uv * 1.45 + vec2(t, -t * 0.62)),
      fbm(uv * 1.45 + vec2(4.2 - t * 0.35, 1.8 + t))
    );
    vec2 r = vec2(
      fbm(uv * 2.45 + q * 1.75 + vec2(-t * 0.9, t * 0.45)),
      fbm(uv * 2.45 + q * 1.55 + vec2(t * 0.36, -t * 0.82))
    );
    return (r - 0.5) * 0.09 + (q - 0.5) * 0.045;
  }

  vec3 gradientStops(float position) {
    vec3 color = u_stopColors[0];
    color = mix(color, u_stopColors[1], smoothstep(u_stopPositions[0], u_stopPositions[1], position));
    color = mix(color, u_stopColors[2], smoothstep(u_stopPositions[1], u_stopPositions[2], position));
    color = mix(color, u_stopColors[3], smoothstep(u_stopPositions[2], u_stopPositions[3], position));
    return color;
  }

  vec2 movingPoint(vec2 anchor, vec2 amp, vec2 speed, float phase) {
    float t = u_time * 0.36;
    return anchor
      + amp * vec2(sin(t * speed.x + phase), cos(t * speed.y + phase))
      + 0.024 * vec2(sin(t * 1.4 + phase * 0.7), cos(t * 1.18 + phase));
  }

  float cloudBlob(vec2 uv, vec2 point, vec2 radius) {
    vec2 d = (uv - point) / radius;
    return exp(-dot(d, d) * 1.7);
  }

  vec3 atmosphere(vec2 uv) {
    vec2 aspectUv = vec2(uv.x, uv.y * u_resolution.y / max(1.0, u_resolution.x));
    vec2 warped = uv + flowWarp(vec2(uv.x * 0.85, uv.y * 1.35));
    vec2 dir = vec2(cos(u_gradientAngle), sin(u_gradientAngle));
    float gradPosition = dot(warped - 0.5, dir) * 0.72 + 0.5;
    vec3 base = gradientStops(clamp(gradPosition, 0.0, 1.0));
    vec3 color = base * (0.82 + 0.18 * u_includeBackground);
    float total = 1.0;

    vec2 p1 = movingPoint(vec2(0.20, 0.16), vec2(0.13, 0.08), vec2(0.62, 0.38), 0.4);
    vec2 p2 = movingPoint(vec2(0.72, 0.24), vec2(0.16, 0.11), vec2(0.42, 0.58), 1.9);
    vec2 p3 = movingPoint(vec2(0.36, 0.42), vec2(0.18, 0.13), vec2(0.52, 0.44), 3.1);
    vec2 p4 = movingPoint(vec2(0.78, 0.56), vec2(0.10, 0.18), vec2(0.48, 0.66), 4.6);
    vec2 p5 = movingPoint(vec2(0.22, 0.72), vec2(0.14, 0.16), vec2(0.58, 0.5), 5.8);
    vec2 p6 = movingPoint(vec2(0.54, 0.84), vec2(0.20, 0.08), vec2(0.44, 0.62), 7.1);
    vec2 p7 = movingPoint(vec2(0.86, 0.80), vec2(0.08, 0.12), vec2(0.72, 0.48), 8.4);
    vec2 p8 = movingPoint(vec2(0.48, 0.12), vec2(0.12, 0.08), vec2(0.68, 0.42), 9.2);

    float softness = mix(0.14, 0.26, clamp(u_softness / 48.0, 0.0, 1.0));
    float cloudScale = clamp(u_cloudCount / 8.0, 0.25, 2.0);
    float w1 = cloudBlob(aspectUv, p1 * vec2(1.0, u_resolution.y / max(1.0, u_resolution.x)), vec2(softness, softness * 1.6)) * cloudScale;
    float w2 = cloudBlob(aspectUv, p2 * vec2(1.0, u_resolution.y / max(1.0, u_resolution.x)), vec2(softness * 1.2, softness * 1.45)) * cloudScale;
    float w3 = cloudBlob(aspectUv, p3 * vec2(1.0, u_resolution.y / max(1.0, u_resolution.x)), vec2(softness * 1.15, softness * 1.75)) * cloudScale;
    float w4 = cloudBlob(aspectUv, p4 * vec2(1.0, u_resolution.y / max(1.0, u_resolution.x)), vec2(softness * 0.9, softness * 1.5)) * cloudScale;
    float w5 = cloudBlob(aspectUv, p5 * vec2(1.0, u_resolution.y / max(1.0, u_resolution.x)), vec2(softness * 1.25, softness * 1.7)) * cloudScale;
    float w6 = cloudBlob(aspectUv, p6 * vec2(1.0, u_resolution.y / max(1.0, u_resolution.x)), vec2(softness * 1.4, softness * 1.4)) * cloudScale;
    float w7 = cloudBlob(aspectUv, p7 * vec2(1.0, u_resolution.y / max(1.0, u_resolution.x)), vec2(softness, softness * 1.9)) * cloudScale;
    float w8 = cloudBlob(aspectUv, p8 * vec2(1.0, u_resolution.y / max(1.0, u_resolution.x)), vec2(softness * 0.85, softness * 1.3)) * cloudScale;

    color += u_aura * (w1 * 0.24 + w3 * 0.18 + w6 * 0.16);
    color += vec3(0.62, 0.94, 1.0) * (w2 * 0.18 + w4 * 0.14 + w8 * 0.15);
    color += vec3(0.08, 0.25, 0.48) * (w5 * 0.22 + w7 * 0.16);
    total += w1 * 0.38 + w2 * 0.28 + w3 * 0.28 + w4 * 0.24 + w5 * 0.22 + w6 * 0.24 + w7 * 0.2 + w8 * 0.2;
    color /= total;

    float paleCloud =
      w1 * 0.36 +
      w2 * 0.28 +
      w3 * 0.32 +
      w4 * 0.2 +
      w6 * 0.24 +
      w8 * 0.18;
    float deepCloud = w5 * 0.26 + w7 * 0.24;
    color = mix(color, vec3(0.68, 0.9, 0.88), clamp(paleCloud, 0.0, 0.62));
    color = mix(color, vec3(0.02, 0.16, 0.36), clamp(deepCloud, 0.0, 0.38));

    float thread = fbm(vec2(uv.x * 2.4, uv.y * 3.8) + vec2(u_time * 0.07, -u_time * 0.04));
    color = mix(color, color + u_aura * 0.18, smoothstep(0.54, 0.92, thread));
    color = mix(color, u_background, (1.0 - u_includeBackground) * 0.22);
    return color;
  }

  vec3 prismAtmosphere(vec2 uv, vec2 normal, vec2 tangent, float edge, float bulge) {
    float strength = u_bend / 72.0;
    float compression = edge * (0.022 + strength * 0.19);
    float sphere = bulge * (0.014 + strength * 0.085);
    float slide = sin((uv.y + uv.x * 0.22) * 42.0 + u_time * 0.72) * edge * (0.012 + strength * 0.046);
    vec2 lensUv = uv - normal * compression + normal * sphere + tangent * slide;
    vec2 split = (normal * 2.65 + tangent * 0.95) * edge * (0.01 + strength * 0.038);
    vec3 color;
    color.r = atmosphere(lensUv + split).r;
    color.g = atmosphere(lensUv).g;
    color.b = atmosphere(lensUv - split).b;
    return color;
  }

  float gridProfile(
    vec2 uv,
    out float edge,
    out float center,
    out float cellId,
    out vec2 normal,
    out vec2 tangent
  ) {
    vec2 count = vec2(max(3.0, u_ribCount), max(2.0, u_cloudCount));
    vec2 flow = vec2(
      sin(uv.y * 5.2 + u_time * 0.24),
      cos(uv.x * 4.4 - u_time * 0.18)
    ) * u_flow * 0.002;
    vec2 coord = uv * count + flow;
    vec2 cell = floor(coord);
    vec2 local = fract(coord) - 0.5;
    cellId = cell.x + cell.y * 37.0;

    float gap = clamp(u_spacing * 0.006, 0.0, 0.18);
    vec2 halfSize = vec2(0.5 - gap, 0.5 - gap * 1.15);
    vec2 distToEdge = halfSize - abs(local);
    float nearestEdge = min(distToEdge.x, distToEdge.y);
    edge = 1.0 - smoothstep(0.01, 0.105 + u_thickness * 0.055, nearestEdge);

    vec2 normalizedLocal = local / max(halfSize, vec2(0.001));
    float radial = length(normalizedLocal);
    center = 1.0 - smoothstep(0.18, 0.92, radial);

    if (distToEdge.x < distToEdge.y) {
      normal = vec2(sign(local.x), 0.0);
    } else {
      normal = vec2(0.0, sign(local.y));
    }

    normal = normalize(normal + vec2(
      sin(uv.y * 18.0 + cellId) * 0.08,
      cos(uv.x * 14.0 + cellId) * 0.08
    ));
    tangent = vec2(-normal.y, normal.x);
    return clamp(center + edge, 0.0, 1.0);
  }

  void main() {
    vec2 uv = v_uv;
    float edge;
    float center;
    float cell;
    vec2 normal;
    vec2 tangent;
    gridProfile(uv, edge, center, cell, normal, tangent);
    float micro = fbm(vec2(uv.x * 24.0, uv.y * 18.0) + vec2(cell * 0.17, u_time * 0.08));
    float paneLens = clamp(center * (0.72 + u_thickness * 0.18) + edge * (0.86 + u_thickness * 0.55), 0.0, 1.0);

    vec3 base = atmosphere(uv);
    vec3 refracted = prismAtmosphere(uv, normal, tangent, edge, center);
    vec3 color = mix(base, refracted, paneLens * 0.9);

    float darkLine = edge * (0.08 + u_thickness * 0.13);
    float brightLine = pow(center, 2.5) * (0.035 + u_brilliance * 0.09);
    float fineLine = smoothstep(0.62, 0.94, micro) * edge * (0.025 + u_brilliance * 0.04);
    color -= vec3(0.0, 0.055, 0.14) * darkLine;
    color += vec3(0.72, 0.98, 1.0) * (brightLine + fineLine);
    color += vec3(0.85, 1.0, 1.0) * edge * (0.045 + u_brilliance * 0.07);
    color += vec3(0.16, -0.015, -0.08) * edge * max(0.0, normal.x);
    color += vec3(-0.05, 0.05, 0.16) * edge * max(0.0, -normal.x);
    color += vec3(0.12, 0.02, -0.06) * edge * max(0.0, normal.y);
    color += vec3(-0.04, 0.05, 0.14) * edge * max(0.0, -normal.y);

    float topLight = smoothstep(1.0, 0.12, uv.y) * 0.1;
    float bottomShade = smoothstep(0.48, 1.0, uv.y) * 0.58;
    color += vec3(0.12, 0.2, 0.22) * topLight;
    color -= vec3(0.0, 0.05, 0.16) * bottomShade;

    vec2 centered = uv - 0.5;
    float vignette = smoothstep(0.38, 0.78, length(centered * vec2(0.85, 0.62)));
    color = mix(color, color * vec3(0.55, 0.68, 0.82), vignette * 0.48);
    color = pow(max(color, 0.0), vec3(0.92));
    gl_FragColor = vec4(color, 1.0);
  }
`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function numberValue(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function colorValue(value: unknown, fallback: string): string {
  if (isRecord(value) && typeof value.hex === "string") {
    return value.hex;
  }

  return fallback;
}

function colorOpacityValue(value: unknown, fallback: ColorOpacityValue): ColorOpacityValue {
  if (!isRecord(value)) {
    return fallback;
  }

  return {
    hex: typeof value.hex === "string" ? value.hex : fallback.hex,
    opacity: numberValue(value.opacity, fallback.opacity ?? 100),
  };
}

function gradientValue(value: unknown): GradientValue {
  if (!isRecord(value)) {
    return fallbackGradient;
  }

  return {
    angle: numberValue(value.angle, fallbackGradient.angle ?? 128),
    gradientType:
      typeof value.gradientType === "string"
        ? value.gradientType
        : fallbackGradient.gradientType,
    stops: Array.isArray(value.stops)
      ? (value.stops as readonly GradientStop[])
      : fallbackGradient.stops,
  };
}

function parseStopPosition(position: number | string): number {
  if (typeof position === "number") {
    return Math.min(1, Math.max(0, position / 100));
  }

  const parsed = Number.parseFloat(position);

  return Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed / 100)) : 0;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const normalized =
    clean.length === 3
      ? clean
          .split("")
          .map((value) => `${value}${value}`)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);

  return [
    Number.parseInt(normalized.slice(0, 2), 16) / 255,
    Number.parseInt(normalized.slice(2, 4), 16) / 255,
    Number.parseInt(normalized.slice(4, 6), 16) / 255,
  ];
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader {
  const shader = gl.createShader(type);

  if (!shader) {
    throw new Error("Could not create WebGL shader.");
  }

  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) ?? "Unknown shader compile error.";
    gl.deleteShader(shader);
    throw new Error(message);
  }

  return shader;
}

function createRuntime(canvas: HTMLCanvasElement): GlassShaderRuntime | null {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: true,
    preserveDrawingBuffer: true,
    premultipliedAlpha: false,
  });

  if (!gl) {
    return null;
  }

  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();

  if (!program) {
    return null;
  }

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? "Unknown WebGL link error.");
  }

  const buffer = gl.createBuffer();

  if (!buffer) {
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );

  const position = gl.getAttribLocation(program, "a_position");
  gl.useProgram(program);
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  return {
    buffer,
    locations: {
      aura: gl.getUniformLocation(program, "u_aura"),
      background: gl.getUniformLocation(program, "u_background"),
      bend: gl.getUniformLocation(program, "u_bend"),
      brilliance: gl.getUniformLocation(program, "u_brilliance"),
      cloudCount: gl.getUniformLocation(program, "u_cloudCount"),
      flow: gl.getUniformLocation(program, "u_flow"),
      gradientAngle: gl.getUniformLocation(program, "u_gradientAngle"),
      includeBackground: gl.getUniformLocation(program, "u_includeBackground"),
      resolution: gl.getUniformLocation(program, "u_resolution"),
      ribCount: gl.getUniformLocation(program, "u_ribCount"),
      softness: gl.getUniformLocation(program, "u_softness"),
      spacing: gl.getUniformLocation(program, "u_spacing"),
      stopColors: gl.getUniformLocation(program, "u_stopColors"),
      stopPositions: gl.getUniformLocation(program, "u_stopPositions"),
      thickness: gl.getUniformLocation(program, "u_thickness"),
      time: gl.getUniformLocation(program, "u_time"),
    },
    program,
  };
}

function getRuntime(canvas: HTMLCanvasElement): GlassShaderRuntime | null {
  const existingRuntime = shaderRuntimeByCanvas.get(canvas);

  if (existingRuntime) {
    return existingRuntime;
  }

  const runtime = createRuntime(canvas);

  if (runtime) {
    shaderRuntimeByCanvas.set(canvas, runtime);
  }

  return runtime;
}

function getGradientUniforms(state: ToolcraftState): {
  colors: Float32Array;
  positions: Float32Array;
  angle: number;
} {
  const gradient = gradientValue(state.values["atmosphere.gradient"]);
  const stops = [...(gradient.stops?.length ? gradient.stops : fallbackGradient.stops ?? [])]
    .slice(0, 4)
    .sort((a, b) => parseStopPosition(a.position) - parseStopPosition(b.position));
  const filledStops = [...stops];

  while (filledStops.length < 4) {
    filledStops.push(filledStops[filledStops.length - 1] ?? fallbackGradient.stops![0]);
  }

  const colors = new Float32Array(12);
  const positions = new Float32Array(4);

  filledStops.forEach((stop, index) => {
    const rgb = hexToRgb(stop.color);
    const opacity = Math.min(1, Math.max(0, (stop.opacity ?? 100) / 100));
    colors[index * 3] = rgb[0] * opacity;
    colors[index * 3 + 1] = rgb[1] * opacity;
    colors[index * 3 + 2] = rgb[2] * opacity;
    positions[index] = parseStopPosition(stop.position);
  });

  return {
    angle: ((gradient.angle ?? 128) * Math.PI) / 180,
    colors,
    positions,
  };
}

function renderGlassAtmosphereWebgl({
  canvas,
  includeBackground,
  state,
  timeSeconds,
}: {
  canvas: HTMLCanvasElement;
  includeBackground: boolean;
  state: ToolcraftState;
  timeSeconds: number;
}): void {
  const gl = canvas.getContext("webgl");
  const runtime = getRuntime(canvas);

  if (!gl || !runtime) {
    return;
  }

  const values = state.values;
  const gradient = getGradientUniforms(state);
  const aura = colorOpacityValue(values["atmosphere.aura"], {
    hex: "#D9FFF2",
    opacity: 72,
  });
  const auraRgb = hexToRgb(aura.hex ?? "#D9FFF2").map(
    (value) => value * Math.min(1, Math.max(0, (aura.opacity ?? 100) / 100)),
  );
  const background = hexToRgb(colorValue(values["scene.background"], "#001237"));

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.useProgram(runtime.program);
  gl.bindBuffer(gl.ARRAY_BUFFER, runtime.buffer);
  gl.uniform2f(runtime.locations.resolution, canvas.width, canvas.height);
  gl.uniform1f(
    runtime.locations.time,
    timeSeconds * (0.65 + numberValue(values["atmosphere.motionSpeed"], 0.18) * 2.4),
  );
  gl.uniform3fv(runtime.locations.stopColors, gradient.colors);
  gl.uniform1fv(runtime.locations.stopPositions, gradient.positions);
  gl.uniform1f(runtime.locations.gradientAngle, gradient.angle);
  gl.uniform3f(runtime.locations.aura, auraRgb[0], auraRgb[1], auraRgb[2]);
  gl.uniform3f(runtime.locations.background, background[0], background[1], background[2]);
  gl.uniform1f(runtime.locations.includeBackground, includeBackground ? 1 : 0);
  gl.uniform1f(runtime.locations.ribCount, numberValue(values["glass.columns"], 52));
  gl.uniform1f(runtime.locations.cloudCount, numberValue(values["glass.rows"], 8));
  gl.uniform1f(runtime.locations.spacing, numberValue(values["glass.gap"], 4));
  gl.uniform1f(runtime.locations.softness, numberValue(values["glass.roundness"], 34));
  gl.uniform1f(runtime.locations.bend, numberValue(values["refraction.bend"], 34));
  gl.uniform1f(runtime.locations.brilliance, numberValue(values["refraction.brilliance"], 1.08));
  gl.uniform1f(runtime.locations.thickness, numberValue(values["refraction.thickness"], 0.74));
  gl.uniform1f(runtime.locations.flow, numberValue(values["refraction.tilt"], 0));
  gl.drawArrays(gl.TRIANGLES, 0, 6);
}

export function GlassAtmosphereCanvas(): React.JSX.Element {
  const { state } = useToolcraft();
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const frameRef = React.useRef<number | null>(null);
  const startRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return undefined;
    }

    const scale = numberValue(state.values["canvas.renderScale"], 1.25);
    canvas.width = Math.ceil(state.canvas.size.width * scale);
    canvas.height = Math.ceil(state.canvas.size.height * scale);
    canvas.style.width = `${state.canvas.size.width}px`;
    canvas.style.height = `${state.canvas.size.height}px`;

    const draw = (now: number): void => {
      startRef.current ??= now;
      const elapsedSeconds = (now - startRef.current) / 1000;
      const timelineTime =
        state.timeline.currentTimeSeconds +
        (state.timeline.isPlaying ? elapsedSeconds : 0);
      const loopTime =
        state.timeline.durationSeconds > 0
          ? timelineTime % state.timeline.durationSeconds
          : timelineTime;

      renderGlassAtmosphereWebgl({
        canvas,
        includeBackground: shouldIncludeToolcraftPreviewBackground({ state }),
        state,
        timeSeconds: loopTime,
      });

      frameRef.current = window.requestAnimationFrame(draw);
    };

    frameRef.current = window.requestAnimationFrame(draw);

    return () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
      }
      startRef.current = null;
    };
  }, [state]);

  return (
    <canvas
      aria-label="Gradient glass atmosphere preview"
      className="block size-full"
      data-glass-atmosphere-canvas=""
      data-toolcraft-generated-output=""
      ref={canvasRef}
    />
  );
}

function downloadCanvas(canvas: HTMLCanvasElement, fileName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Could not create PNG export."));
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      URL.revokeObjectURL(url);
      resolve();
    }, "image/png");
  });
}

export function handleGlassAtmospherePanelAction({
  action,
  reportProgress,
  state,
}: ToolcraftPanelActionContext): Promise<void> | void {
  if (action.value !== "export-png") {
    return undefined;
  }

  reportProgress(0.2);

  const exportSize = getToolcraftImageExportSize({
    resolution: String(state.values["export.image.resolution"] ?? "4k"),
    state,
  });
  const canvas = document.createElement("canvas");
  canvas.width = exportSize.width;
  canvas.height = exportSize.height;
  renderGlassAtmosphereWebgl({
    canvas,
    includeBackground: shouldIncludeToolcraftPreviewBackground({ state }),
    state,
    timeSeconds: state.timeline.currentTimeSeconds,
  });

  reportProgress(0.75);

  return downloadCanvas(canvas, "glass-atmosphere.png").then(() => {
    reportProgress(1);
  });
}
