import React, { Component, ErrorInfo, ReactNode, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';

class CoreErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Fail silently — CSS shader background remains visible
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

const FRESNEL_VERTEX = `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRESNEL_FRAGMENT = `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.6);
    float wave = 0.5 + 0.5 * sin(uTime * 0.8 + normal.y * 3.0);
    vec3 col = mix(uColorA, uColorB, wave);
    gl_FragColor = vec4(col, fresnel * 0.55);
  }
`;

const CoreScene: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color('#55DEFF') },
      uColorB: { value: new THREE.Color('#926BFF') },
    }),
    []
  );

  const nodes = useMemo(
    () => [
      { pos: [2.45, 0.9, 0.4] as [number, number, number], color: '#55DEFF', r: 0.09 },
      { pos: [-2.35, 1.15, -0.3] as [number, number, number], color: '#926BFF', r: 0.085 },
      { pos: [1.95, -1.35, 0.6] as [number, number, number], color: '#C9F66C', r: 0.075 },
      { pos: [-1.85, -1.25, 0.5] as [number, number, number], color: '#FF7958', r: 0.08 },
      { pos: [0.25, 2.35, -0.4] as [number, number, number], color: '#4169FF', r: 0.085 },
    ],
    []
  );

  useFrame(({ clock, pointer }) => {
    const t = clock.getElapsedTime();
    if (matRef.current && !reducedMotion) {
      matRef.current.uniforms.uTime.value = t;
    }
    if (groupRef.current && !reducedMotion) {
      const targetY = t * 0.08 + pointer.x * 0.25;
      const targetX = Math.sin(t * 0.2) * 0.08 - pointer.y * 0.16;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetY, 0.04);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetX, 0.04);
    }
    if (ringRef.current && !reducedMotion) {
      ringRef.current.rotation.z = -t * 0.14;
    }
  });

  return (
    <>
      <ambientLight intensity={0.45} />
      <pointLight position={[3, 2, 4]} intensity={1.8} color="#55DEFF" />
      <pointLight position={[-3, -2, 2]} intensity={1.4} color="#926BFF" />

      <group ref={groupRef} scale={1.18}>
        {/* Custom Fresnel Rim Glass Sphere */}
        <mesh>
          <icosahedronGeometry args={[1.55, 3]} />
          <shaderMaterial
            ref={matRef}
            vertexShader={FRESNEL_VERTEX}
            fragmentShader={FRESNEL_FRAGMENT}
            uniforms={uniforms}
            transparent
            depthWrite={false}
          />
        </mesh>

        {/* Fine Architectural Wireframe Lattice */}
        <mesh>
          <icosahedronGeometry args={[1.62, 1]} />
          <meshBasicMaterial color="#E8F3FF" wireframe transparent opacity={0.07} />
        </mesh>

        {/* Tilted Orbital Halo */}
        <mesh ref={ringRef} rotation={[Math.PI / 2.6, 0.4, 0]}>
          <torusGeometry args={[2.55, 0.008, 8, 96]} />
          <meshBasicMaterial color="#55DEFF" transparent opacity={0.28} />
        </mesh>

        {/* Connected Architectural Nodes */}
        {nodes.map((n, i) => (
          <group key={i}>
            <mesh position={n.pos}>
              <sphereGeometry args={[n.r, 14, 14]} />
              <meshStandardMaterial
                color={n.color}
                emissive={n.color}
                emissiveIntensity={0.75}
                roughness={0.25}
              />
            </mesh>
            <Line
              points={[[0, 0, 0], n.pos]}
              color={n.color}
              lineWidth={0.8}
              transparent
              opacity={0.2}
            />
          </group>
        ))}
      </group>
    </>
  );
};

export const HeroCore3D: React.FC = () => {
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const canRender =
    typeof window !== 'undefined' && typeof ResizeObserver !== 'undefined';

  if (!canRender) return null;

  return (
    <div
      className="hidden sm:block absolute inset-0 pointer-events-none opacity-65"
      aria-hidden="true"
    >
      <CoreErrorBoundary>
        <Canvas
          camera={{ position: [0, 0, 6.8], fov: 44 }}
          dpr={[1, 1.35]}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        >
          <CoreScene reducedMotion={Boolean(reducedMotion)} />
        </Canvas>
      </CoreErrorBoundary>
    </div>
  );
};

export default HeroCore3D;
