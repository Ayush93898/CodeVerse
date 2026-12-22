import React, { Component, ErrorInfo, ReactNode, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

class ShaderErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Graceful fallback when WebGL is unavailable
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec2 uPointer;
  varying vec2 vUv;

  // Lightweight smooth procedural noise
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
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.02 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    vec2 pointerShift = (uPointer - 0.5) * 0.22;
    float t = uTime * 0.16;

    float n1 = fbm(uv * 2.6 + vec2(t, -t * 0.7) + pointerShift);
    float n2 = fbm(uv * 3.4 - vec2(t * 0.6, t * 0.9) - pointerShift * 0.8 + n1 * 0.6);

    vec3 obsidian = vec3(0.031, 0.043, 0.071);   // #080B12
    vec3 midnight = vec3(0.063, 0.094, 0.165);   // #10182A
    vec3 cobalt   = vec3(0.255, 0.412, 1.000);   // #4169FF
    vec3 cyan     = vec3(0.333, 0.871, 1.000);   // #55DEFF
    vec3 violet   = vec3(0.573, 0.420, 1.000);   // #926BFF

    vec3 col = mix(obsidian, midnight, smoothstep(0.15, 0.85, n1));

    float glowA = smoothstep(0.36, 0.88, n2) * (1.0 - distance(uv, vec2(0.24, 0.72) + pointerShift * 0.4));
    float glowB = smoothstep(0.32, 0.84, n1) * (1.0 - distance(uv, vec2(0.78, 0.64) - pointerShift * 0.3));
    float glowC = smoothstep(0.40, 0.92, n1 * 0.6 + n2 * 0.5) * (1.0 - distance(uv, vec2(0.52, 0.32)));

    col += cobalt * clamp(glowA, 0.0, 1.0) * 0.42;
    col += cyan   * clamp(glowB, 0.0, 1.0) * 0.24;
    col += violet * clamp(glowC, 0.0, 1.0) * 0.30;

    // Gentle scrim + vignette so headline & subtitle stay razor-sharp over every shader frame
    float vig = smoothstep(1.18, 0.22, distance(uv, vec2(0.5, 0.45)));
    float centerScrim = 1.0 - smoothstep(0.0, 0.48, distance(uv, vec2(0.5, 0.52))) * 0.28;
    col *= mix(0.58, 1.0, vig) * centerScrim;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const ShaderQuad: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
    }),
    []
  );

  useFrame(({ clock, pointer }) => {
    if (!materialRef.current) return;
    if (!reducedMotion) {
      materialRef.current.uniforms.uTime.value = clock.getElapsedTime();
    }
    materialRef.current.uniforms.uPointer.value.lerp(
      new THREE.Vector2(pointer.x * 0.5 + 0.5, pointer.y * 0.5 + 0.5),
      0.04
    );
  });

  return (
    <mesh>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={materialRef}
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
};

export const ShaderBackground: React.FC = () => {
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const canRender =
    typeof window !== 'undefined' && typeof ResizeObserver !== 'undefined';

  const fallback = (
    <div
      className="absolute inset-0 bg-obsidian bg-mesh-cobalt cv-animated-mesh pointer-events-none"
      aria-hidden="true"
    />
  );

  if (!canRender) return fallback;

  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
      <ShaderErrorBoundary fallback={fallback}>
        <Canvas
          dpr={[1, 1.25]}
          gl={{ antialias: false, powerPreference: 'high-performance', alpha: false }}
        >
          <ShaderQuad reducedMotion={Boolean(reducedMotion)} />
        </Canvas>
      </ShaderErrorBoundary>
    </div>
  );
};

export default ShaderBackground;
