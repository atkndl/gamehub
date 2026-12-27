import * as THREE from 'three';

/**
 * Custom Procedural GLSL Water Shader for Survival 3D Rivers, Ponds, Ocean & Trevi Fountain
 * Features:
 * - Two-layer animated Simplex + Voronoi cellular wave refraction driven by uTime
 * - Analytic wave normals for crisp, bloom-safe sunlight specular glints
 * - View-angle Fresnel + shallow-to-deep turquoise -> deep navy color transition
 * - Animated white shoreline foam along river banks, pond rims, bridge edges & submerged bridge piers!
 */

const WATER_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec3 uShallowColor;
  uniform vec3 uDeepColor;
  uniform vec3 uSkyColor;
  uniform vec3 uFoamColor;
  uniform vec3 uSunDir;
  uniform vec2 uFlowDir;
  uniform float uScale;
  uniform float uMode;        // 0.0 = river (rect), 1.0 = pond (circle), 2.0 = ocean, 3.0 = fountain
  uniform float uShoreWidth;  // shoreline transition width in UV or world ratio
  uniform int uPierCount;
  uniform vec3 uPiers[12];    // (worldX, worldZ, pierRadius)
  uniform int uBridgeCount;
  uniform vec4 uBridges[4];   // (centerX, centerZ, halfW, halfH)

  varying vec2 vUv;
  varying vec3 vWorldPos;

  // ---- Fast 2D Hash & Simplex-style Smooth Noise ----
  vec2 hash22(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453123);
  }

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // ---- True 2D Voronoi Cellular Distance (caustic & wave interference ridges!) ----
  float voronoi(vec2 x, float t) {
    vec2 n = floor(x);
    vec2 f = fract(x);
    float md = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        o = 0.5 + 0.42 * sin(t + 6.2831 * o);
        vec2 r = g + o - f;
        float d = dot(r, r);
        md = min(md, d);
      }
    }
    return sqrt(md);
  }

  // Combined 2-layer flowing wave height field (Simplex/Value FBM + Voronoi ripples)
  float waterHeight(vec2 wp, float t) {
    vec2 p1 = wp * uScale + uFlowDir * (t * 0.55);
    vec2 p2 = wp * (uScale * 1.65) + vec2(-uFlowDir.y * 0.45, uFlowDir.x * 0.45 + 0.35) * (t * 0.42);
    float n1 = valueNoise(p1 * 1.4) * 0.55 + valueNoise(p1 * 2.9 + vec2(4.2, -2.7)) * 0.45;
    float v1 = voronoi(p2 * 1.15, t * 1.15);
    return n1 * 0.58 + (1.0 - clamp(v1, 0.0, 1.0)) * 0.42;
  }

  void main() {
    vec2 wp = vWorldPos.xz;
    float t = uTime;

    // 1. Two-layer flowing wave height & analytic surface normal
    float eps = 3.2;
    float hC = waterHeight(wp, t);
    float hX = waterHeight(wp + vec2(eps, 0.0), t);
    float hZ = waterHeight(wp + vec2(0.0, eps), t);

    // Second Voronoi caustic layer for sparkling underwater refraction lines
    vec2 caustUv1 = wp * (uScale * 1.45) + uFlowDir * (t * 0.65);
    vec2 caustUv2 = wp * (uScale * 2.1) - uFlowDir * (t * 0.45) + vec2(3.7, 1.9);
    float vCell1 = voronoi(caustUv1, t * 1.25);
    float vCell2 = voronoi(caustUv2, t * 0.95);
    float caustic = pow(clamp(1.0 - min(vCell1, vCell2), 0.0, 1.0), 2.6);

    vec3 N = normalize(vec3((hC - hX) * 0.65, 1.0, (hC - hZ) * 0.65));
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    // 2. Shoreline Edge Distance (0 at bank/edge -> 1 in deep water)
    float edgeFactor = 1.0;
    if (uMode < 0.5) {
      // River strait: banks on left/right (vUv.x == 0 and vUv.x == 1)
      float bankDist = min(vUv.x, 1.0 - vUv.x);
      edgeFactor = smoothstep(0.0, uShoreWidth, bankDist);
    } else if (uMode < 1.5) {
      // Circular pond: shore at outer radius
      float r = length(vUv * 2.0 - 1.0);
      edgeFactor = smoothstep(0.0, uShoreWidth, 1.0 - r);
    } else if (uMode < 2.5) {
      // Outer island ocean: gently deeper away from island shore
      edgeFactor = 0.72 + 0.28 * valueNoise(wp * 0.002 + t * 0.08);
    } else {
      // Fountain pool: shallow sparkling turquoise basin
      float rx = min(vUv.x, 1.0 - vUv.x);
      float ry = min(vUv.y, 1.0 - vUv.y);
      edgeFactor = smoothstep(0.0, 0.28, min(rx, ry)) * 0.65;
    }

    // 3. Shallow-to-Deep Color + Fresnel Sky Reflection
    float depthMix = clamp(edgeFactor + (hC - 0.5) * 0.14, 0.0, 1.0);
    vec3 waterCol = mix(uShallowColor, uDeepColor, pow(depthMix, 0.82));

    // Subtle glowing turquoise underwater caustics (stronger in shallows!)
    waterCol += uShallowColor * caustic * mix(0.32, 0.12, depthMix);

    // Fresnel grazing reflection (realistic horizon sheen at oblique diorama angles)
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    waterCol = mix(waterCol, uSkyColor, clamp(fresnel * 0.44, 0.0, 0.48));

    // Subtle soft diffuse wave shading
    float ndl = max(dot(N, L), 0.0);
    waterCol *= (0.86 + 0.22 * ndl);

    // 4. Crisp Sunlight Specular Glints (tiny sparkling wave crests, bloom-safe!)
    vec3 H = normalize(L + V);
    float specBroad = pow(max(dot(N, H), 0.0), 36.0) * 0.16;
    float specGlint = pow(max(dot(N, H), 0.0), 150.0) * 0.52;
    float glintSparkle = specGlint * smoothstep(0.42, 0.72, hC + caustic * 0.35);
    waterCol += vec3(1.0, 0.97, 0.90) * (specBroad + glintSparkle);

    // 5. Animated White Shoreline Foam (River banks, Pond rims, Bridge undersides & Pier collars!)
    float foamNoise = valueNoise(wp * (uScale * 2.8) + uFlowDir * (t * 0.9));
    float waveLap = sin(edgeFactor * 26.0 - t * 3.4 + foamNoise * 5.0);

    // Primary shoreline foam crest + lacy inner surf line
    float shoreMask = (uMode < 2.5 && uMode >= 1.5) ? 0.0 : (
      smoothstep(0.30, 0.02, edgeFactor + (foamNoise - 0.5) * 0.10) * 0.78 +
      smoothstep(0.45, 0.12, edgeFactor) * smoothstep(0.58, 0.92, waveLap) * 0.36
    );

    // Subtle bridge-deck shadow + crossing edge foam where bridges span the river
    float bridgeFoam = 0.0;
    float bridgeShadow = 1.0;
    for (int i = 0; i < 4; i++) {
      if (i >= uBridgeCount) break;
      vec4 br = uBridges[i]; // cx, cz, halfW, halfH
      vec2 d = abs(wp - br.xy) - br.zw;
      float boxDist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
      // Soft realistic shadow cast onto river under bridge deck
      bridgeShadow *= mix(0.68, 1.0, smoothstep(-10.0, 14.0, boxDist));
      // Gentle foaming current along bridge edge/abutment
      float edgeRing = smoothstep(14.0, 2.0, abs(boxDist)) * smoothstep(0.32, 0.72, foamNoise);
      bridgeFoam = max(bridgeFoam, edgeRing * 0.38);
    }

    // Animated swirling white foam rings around submerged bridge piers!
    float pierFoam = 0.0;
    for (int i = 0; i < 12; i++) {
      if (i >= uPierCount) break;
      vec3 pr = uPiers[i]; // x, z, radius
      // Slight downstream elongation of wake behind pier
      vec2 diff = wp - pr.xy;
      float dist = length(diff);
      float ringDist = dist - pr.z;
      float rippleRing = sin(ringDist * 0.55 - t * 3.6 + foamNoise * 3.5);
      float collar = smoothstep(13.0, 0.5, ringDist) * smoothstep(-3.0, 1.0, ringDist);
      float outerRipple = smoothstep(22.0, 6.0, ringDist) * smoothstep(0.0, 4.0, ringDist) * smoothstep(0.45, 0.92, rippleRing) * 0.55;
      pierFoam = max(pierFoam, clamp(collar * (0.72 + foamNoise * 0.35) + outerRipple, 0.0, 0.88));
    }

    waterCol *= bridgeShadow;

    float totalFoam = clamp(max(shoreMask, max(bridgeFoam, pierFoam)), 0.0, 0.86);
    // Keep foam cleanly below bloom threshold (0.92) so edges stay crisp white without blooming!
    waterCol = mix(waterCol, uFoamColor * 0.84, totalFoam);

    // Final bloom-safe luminance clamp (< 0.89) so water NEVER blows out into white bloom!
    waterCol = min(waterCol, vec3(0.88));

    gl_FragColor = vec4(waterCol, 1.0);
  }
`;

export function createWaterShaderMaterial({
  mode = 'river',
  shallowHex = 0x22b8cf,
  deepHex = 0x0b2d4f,
  skyHex = 0x6ea8c9,
  foamHex = 0xe6f4fa,
  flowDir = [0, 1],
  scale = 0.022,
  shoreWidth = 0.24,
  bridges = [],
  piers = []
} = {}) {
  const modeNum = mode === 'pond' ? 1.0 : mode === 'ocean' ? 2.0 : mode === 'fountain' ? 3.0 : 0.0;

  const pierUniforms = [];
  for (let i = 0; i < 12; i++) {
    const p = piers[i];
    pierUniforms.push(p ? new THREE.Vector3(p.x, p.z, p.r || 10) : new THREE.Vector3(-99999, -99999, 1));
  }

  const bridgeUniforms = [];
  for (let i = 0; i < 4; i++) {
    const b = bridges[i];
    bridgeUniforms.push(
      b
        ? new THREE.Vector4(b.x + b.w / 2, b.y + b.h / 2, b.w * 0.5, b.h * 0.5)
        : new THREE.Vector4(-99999, -99999, 1, 1)
    );
  }

  const mat = new THREE.ShaderMaterial({
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color(shallowHex) },
      uDeepColor: { value: new THREE.Color(deepHex) },
      uSkyColor: { value: new THREE.Color(skyHex) },
      uFoamColor: { value: new THREE.Color(foamHex) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.35).normalize() },
      uFlowDir: { value: new THREE.Vector2(flowDir[0], flowDir[1]) },
      uScale: { value: scale },
      uMode: { value: modeNum },
      uShoreWidth: { value: shoreWidth },
      uPierCount: { value: Math.min(12, piers.length) },
      uPiers: { value: pierUniforms },
      uBridgeCount: { value: Math.min(4, bridges.length) },
      uBridges: { value: bridgeUniforms }
    }
  });
  return mat;
}
