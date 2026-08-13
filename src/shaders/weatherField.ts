export const weatherFieldVertexShader = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const weatherFieldFragmentShader = `
  precision highp float;

  uniform sampler2D uGrid;
  uniform float uOpacity;
  uniform float uRampId;
  uniform float uRangeMin;
  uniform float uRangeMax;
  uniform float uVisualMin;
  uniform float uVisualMax;
  uniform float uLocalContrast;
  uniform float uColorCurve;
  uniform float uNoData;
  uniform float uLayerAlpha;
  uniform float uTime;
  uniform vec2 uTextureSize;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.52;
    for (int i = 0; i < 5; i++) {
      value += amplitude * noise(p);
      p *= 2.03;
      amplitude *= 0.5;
    }
    return value;
  }

  vec3 screenBlend(vec3 base, vec3 top, float amount) {
    vec3 screened = 1.0 - (1.0 - base) * (1.0 - top);
    return mix(base, screened, amount);
  }

  vec3 blendRamp(float t, vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 c4) {
    float scaled = clamp(t, 0.0, 1.0) * 4.0;
    if (scaled < 1.0) return mix(c0, c1, scaled);
    if (scaled < 2.0) return mix(c1, c2, scaled - 1.0);
    if (scaled < 3.0) return mix(c2, c3, scaled - 2.0);
    return mix(c3, c4, scaled - 3.0);
  }

  vec3 blendRamp7(float t, vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 c4, vec3 c5, vec3 c6) {
    float scaled = clamp(t, 0.0, 1.0) * 6.0;
    if (scaled < 1.0) return mix(c0, c1, scaled);
    if (scaled < 2.0) return mix(c1, c2, scaled - 1.0);
    if (scaled < 3.0) return mix(c2, c3, scaled - 2.0);
    if (scaled < 4.0) return mix(c3, c4, scaled - 3.0);
    if (scaled < 5.0) return mix(c4, c5, scaled - 4.0);
    return mix(c5, c6, scaled - 5.0);
  }

  float visualTone(float value) {
    float absoluteT = (value - uRangeMin) / max(0.0001, uRangeMax - uRangeMin);
    float localT = (value - uVisualMin) / max(0.0001, uVisualMax - uVisualMin);
    float tone = mix(clamp(absoluteT, 0.0, 1.0), clamp(localT, 0.0, 1.0), clamp(uLocalContrast, 0.0, 1.0));
    return pow(clamp(tone, 0.0, 1.0), max(0.18, uColorCurve));
  }

  float rainBandMask(float tone, float band, float cells, float filament) {
    float broad = smoothstep(0.04, 0.34, tone * (0.72 + band * 0.46));
    float embedded = smoothstep(0.22, 0.82, tone + (cells - 0.48) * 0.24 + (filament - 0.5) * 0.18);
    float heavyCore = smoothstep(0.56, 0.90, tone) * (0.72 + 0.28 * cells);
    return clamp(max(broad * (0.62 + embedded * 0.38), heavyCore), 0.0, 1.0);
  }

  float textureNormalized(vec2 uv) {
    vec4 sampleColor = texture2D(uGrid, clamp(uv, vec2(0.0), vec2(1.0)));
    if (sampleColor.a < 0.5) return -1.0;
    return clamp(sampleColor.b, 0.0, 1.0);
  }

  float nearestAlpha(vec2 uv) {
    vec2 size = max(uTextureSize, vec2(1.0));
    vec2 nearestUv = (floor(clamp(uv, vec2(0.0), vec2(1.0)) * size) + 0.5) / size;
    return texture2D(uGrid, clamp(nearestUv, vec2(0.0), vec2(1.0))).a;
  }

  float smoothedNormalized(vec2 uv, float radius) {
    float center = textureNormalized(uv);
    if (center < 0.0) return -1.0;

    float total = center * 0.42;
    float weight = 0.42;
    vec2 offsets[4];
    offsets[0] = vec2(radius, 0.0);
    offsets[1] = vec2(-radius, 0.0);
    offsets[2] = vec2(0.0, radius);
    offsets[3] = vec2(0.0, -radius);

    for (int i = 0; i < 4; i++) {
      float sampled = textureNormalized(uv + offsets[i]);
      if (sampled >= 0.0) {
        total += sampled * 0.145;
        weight += 0.145;
      }
    }

    return total / max(0.0001, weight);
  }

  vec4 colorForValue(float tone, float absoluteT, float detail, float value) {
    if (uRampId < 0.5) {
      return vec4(blendRamp(tone,
        vec3(0.03, 0.16, 0.30),
        vec3(0.08, 0.50, 0.82),
        vec3(0.20, 0.78, 0.74),
        vec3(0.78, 0.86, 0.28),
        vec3(0.94, 0.34, 0.28)
      ), 0.72);
    }

    if (uRampId < 1.5) {
      float broad = fbm(vUv * vec2(9.5, 5.2));
      float fine = fbm(vUv * vec2(54.0, 30.0) + broad * 1.9);
      float contrastT = clamp(tone + (broad - 0.48) * 0.22 + (fine - 0.5) * 0.13 + detail * 2.15, 0.0, 1.0);
      vec3 heat = blendRamp7(contrastT,
        vec3(0.00, 0.00, 0.48),
        vec3(0.00, 0.28, 0.98),
        vec3(0.00, 0.82, 0.96),
        vec3(0.50, 0.96, 0.50),
        vec3(1.00, 0.94, 0.00),
        vec3(1.00, 0.48, 0.00),
        vec3(0.98, 0.02, 0.00)
      );
      heat = mix(heat * 0.82, screenBlend(heat, vec3(1.0, 0.62, 0.05), 0.44), smoothstep(0.56, 0.92, contrastT));
      heat *= 0.88 + fine * 0.34 + detail * 0.42;
      return vec4(heat, 0.98);
    }

    if (uRampId < 2.5) {
      float band = fbm(vUv * vec2(22.0, 11.5) + vec2(uTime * 0.018, -uTime * 0.012));
      float cells = fbm(vUv * vec2(92.0, 54.0) + band * 2.35);
      float filament = fbm(vUv * vec2(42.0, 146.0) + vec2(uTime * 0.02, 0.0));
      float storm = clamp(tone * (0.70 + band * 0.60) + (cells - 0.45) * 0.26 + (filament - 0.5) * 0.22 + detail * 1.2, 0.0, 1.0);
      float rainMask = rainBandMask(storm, band, cells, filament);
      float physicalPresence = max(smoothstep(0.0015, 0.035, absoluteT), smoothstep(0.14, 0.42, tone) * 0.50);
      float alpha = physicalPresence * rainMask * (0.24 + 0.72 * smoothstep(0.10, 0.74, storm));
      vec3 rain = blendRamp(storm,
        vec3(0.00, 0.20, 0.72),
        vec3(0.00, 0.86, 0.96),
        vec3(0.12, 0.94, 0.28),
        vec3(1.00, 0.84, 0.02),
        vec3(1.00, 0.04, 0.72)
      );
      rain = screenBlend(rain, vec3(0.70, 0.98, 1.0), smoothstep(0.12, 0.48, storm) * 0.20);
      return vec4(rain, alpha);
    }

    if (uRampId < 3.5) {
      float broad = fbm(vUv * vec2(7.6, 4.2) + vec2(uTime * 0.005, 0.0));
      float cellular = fbm(vUv * vec2(22.0, 12.5) + broad * 2.4);
      float wisps = fbm(vUv * vec2(46.0, 26.0) + vec2(0.0, uTime * 0.006));
      float cloudTone = clamp(tone * (0.62 + broad * 0.90) + (cellular - 0.5) * 0.34 + (wisps - 0.5) * 0.17 + detail * 0.85, 0.0, 1.0);
      float cloudMask = smoothstep(0.32, 0.76, cloudTone);
      float alpha = smoothstep(0.22, 0.64, tone) * cloudMask * (0.28 + 0.72 * smoothstep(0.46, 0.96, cloudTone));
      vec3 cloud = blendRamp(cloudTone,
        vec3(0.42, 0.47, 0.52),
        vec3(0.58, 0.63, 0.66),
        vec3(0.76, 0.79, 0.80),
        vec3(0.92, 0.93, 0.91),
        vec3(1.00, 0.99, 0.94)
      );
      cloud = mix(cloud * 0.74, cloud, smoothstep(0.42, 0.92, cloudTone));
      return vec4(cloud, alpha);
    }

    float pressureBands = fbm(vUv * vec2(10.0, 5.2));
    float pressureTone = clamp(tone + (pressureBands - 0.5) * 0.10 + detail * 1.05, 0.0, 1.0);
    vec3 pressure = blendRamp(pressureTone,
      vec3(0.00, 0.16, 0.92),
      vec3(0.00, 0.66, 0.92),
      vec3(0.18, 0.78, 0.26),
      vec3(1.00, 0.78, 0.10),
      vec3(0.94, 0.04, 0.02)
    );
    pressure = screenBlend(pressure, vec3(0.92, 1.0, 0.78), smoothstep(0.38, 0.62, pressureTone) * 0.18);
    return vec4(pressure, 0.88);
  }

  float decodeGridValue(vec4 sampleColor) {
    float highByte = floor(sampleColor.r * 255.0 + 0.5);
    float lowByte = floor(sampleColor.g * 255.0 + 0.5);
    float normalized = ((highByte * 256.0) + lowByte) / 65535.0;
    return mix(uRangeMin, uRangeMax, normalized);
  }

  void main() {
    vec2 sampleUv = vec2(vUv.x, 1.0 - vUv.y);
    if (uRampId > 4.5 && nearestAlpha(sampleUv) < 0.5) {
      discard;
    }

    vec4 sampleColor = texture2D(uGrid, sampleUv);

    if (sampleColor.a < 0.5) {
      discard;
    }

    float decodedValue = decodeGridValue(sampleColor);
    float normalized = clamp((decodedValue - uRangeMin) / max(0.0001, uRangeMax - uRangeMin), 0.0, 1.0);
    float smoothed = smoothedNormalized(sampleUv, 0.010);
    float detail = smoothed >= 0.0 ? abs(normalized - smoothed) : 0.0;
    if (uRampId > 1.5 && smoothed >= 0.0) {
      normalized = mix(normalized, smoothed, uRampId < 3.5 ? 0.58 : 0.72);
    }

    float value = uRampId > 1.5 ? mix(uRangeMin, uRangeMax, clamp(normalized, 0.0, 1.0)) : decodedValue;
    float absoluteT = clamp((value - uRangeMin) / max(0.0001, uRangeMax - uRangeMin), 0.0, 1.0);
    float tone = visualTone(value);
    vec4 color = colorForValue(tone, absoluteT, detail, value);
    gl_FragColor = vec4(color.rgb, color.a * uOpacity * uLayerAlpha);
  }
`

export const waveFieldFragmentShader = weatherFieldFragmentShader.replace(
  `    float pressureBands = fbm(vUv * vec2(10.0, 5.2));
    float pressureTone = clamp(tone + (pressureBands - 0.5) * 0.10 + detail * 1.05, 0.0, 1.0);`,
  `    if (uRampId > 4.5) {
      float swell = fbm(vUv * vec2(14.0, 8.0) + vec2(uTime * 0.018, uTime * 0.010));
      float chop = fbm(vUv * vec2(58.0, 32.0) + swell * 2.3 + vec2(-uTime * 0.020, uTime * 0.012));
      float crest = smoothstep(0.50, 0.88, tone + (chop - 0.44) * 0.34 + detail * 1.55);
      float lowFade = smoothstep(0.002, 0.045, absoluteT);
      float waveTone = clamp(tone + (swell - 0.46) * 0.22 + (chop - 0.48) * 0.20 + crest * 0.24, 0.0, 1.0);
      vec3 waves = blendRamp(waveTone,
        vec3(0.00, 0.34, 0.48),
        vec3(0.00, 0.68, 0.88),
        vec3(0.10, 0.28, 0.92),
        vec3(0.62, 0.12, 0.88),
        vec3(0.98, 0.98, 0.92)
      );
      waves = screenBlend(waves, vec3(0.92, 1.0, 1.0), crest * 0.66);
      return vec4(waves, lowFade * (0.58 + 0.40 * smoothstep(0.04, 0.78, waveTone)));
    }

    float pressureBands = fbm(vUv * vec2(10.0, 5.2));
    float pressureTone = clamp(tone + (pressureBands - 0.5) * 0.10 + detail * 1.05, 0.0, 1.0);`,
)
