import React, { Component, ErrorInfo, ReactNode, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line, Stars } from '@react-three/drei';
import * as THREE from 'three';

class HeroWebGLErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Graceful fallback if WebGL context is unavailable
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

interface HeroClusterSpec {
  color: string;
  position: [number, number, number];
  satellites: Array<[number, number, number]>;
}

const CLUSTERS: HeroClusterSpec[] = [
  {
    color: '#54D9FF', // Electric Cyan — Frontend Layer
    position: [-3.6, 1.3, 0.85],
    satellites: [
      [-4.65, 2.0, 1.4],
      [-4.7, 0.55, 0.35],
      [-2.95, 2.25, 0.25],
      [-2.65, 0.6, 1.75],
    ],
  },
  {
    color: '#8B72FF', // Ultraviolet — Core Services
    position: [3.65, 1.05, -0.7],
    satellites: [
      [4.6, 1.8, -0.15],
      [4.5, 0.2, -1.3],
      [3.0, 2.05, -1.4],
      [2.85, 0.3, 0.05],
    ],
  },
  {
    color: '#C8FF61', // Acid Green — Data & Models
    position: [2.55, -1.75, 1.15],
    satellites: [
      [3.5, -2.3, 1.75],
      [1.8, -2.55, 0.6],
      [3.3, -1.1, 0.4],
    ],
  },
  {
    color: '#FF794F', // Signal Orange — API Routes & Impact
    position: [-2.85, -1.6, -0.95],
    satellites: [
      [-3.85, -2.2, -1.5],
      [-2.05, -2.45, -0.4],
      [-3.6, -0.85, -0.2],
    ],
  },
];

const HeroSceneContent: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const rootGroupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const shellRef = useRef<THREE.Mesh>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const ringCRef = useRef<THREE.Mesh>(null);
  const pulsesRef = useRef<THREE.InstancedMesh>(null);

  const { edges, pulsePaths } = useMemo(() => {
    const allEdges: Array<{
      from: [number, number, number];
      to: [number, number, number];
      color: string;
      primary: boolean;
    }> = [];
    const paths: Array<{ from: THREE.Vector3; to: THREE.Vector3; offset: number }> = [];

    CLUSTERS.forEach((cluster, idx) => {
      allEdges.push({
        from: [0, 0, 0],
        to: cluster.position,
        color: cluster.color,
        primary: true,
      });
      paths.push({
        from: new THREE.Vector3(0, 0, 0),
        to: new THREE.Vector3(...cluster.position),
        offset: idx * 0.25,
      });

      cluster.satellites.forEach((sat, sIdx) => {
        allEdges.push({
          from: cluster.position,
          to: sat,
          color: cluster.color,
          primary: false,
        });
        if (sIdx % 2 === 0) {
          paths.push({
            from: new THREE.Vector3(...cluster.position),
            to: new THREE.Vector3(...sat),
            offset: (idx * 0.19 + sIdx * 0.31) % 1,
          });
        }
      });
    });

    // Cross-layer architectural beams
    allEdges.push({
      from: CLUSTERS[0].position,
      to: CLUSTERS[3].position,
      color: '#54D9FF',
      primary: false,
    });
    allEdges.push({
      from: CLUSTERS[1].position,
      to: CLUSTERS[2].position,
      color: '#8B72FF',
      primary: false,
    });
    allEdges.push({
      from: CLUSTERS[0].position,
      to: CLUSTERS[1].position,
      color: '#EAF3FF',
      primary: false,
    });

    return { edges: allEdges, pulsePaths: paths };
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock, pointer }) => {
    if (reducedMotion) return;
    const t = clock.getElapsedTime();

    if (rootGroupRef.current) {
      const targetRotY = t * 0.065 + pointer.x * 0.24;
      const targetRotX = Math.sin(t * 0.16) * 0.055 - pointer.y * 0.15;
      rootGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        rootGroupRef.current.rotation.y,
        targetRotY,
        0.045
      );
      rootGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        rootGroupRef.current.rotation.x,
        targetRotX,
        0.045
      );
      rootGroupRef.current.position.y = Math.sin(t * 0.42) * 0.11;
    }

    if (coreRef.current) {
      coreRef.current.rotation.y = t * 0.22;
      coreRef.current.rotation.x = t * 0.11;
    }

    if (shellRef.current) {
      shellRef.current.rotation.y = -t * 0.14;
      shellRef.current.rotation.z = t * 0.09;
    }

    if (ringARef.current) ringARef.current.rotation.z = t * 0.19;
    if (ringBRef.current) ringBRef.current.rotation.z = -t * 0.15;
    if (ringCRef.current) ringCRef.current.rotation.y = t * 0.12;

    if (pulsesRef.current) {
      pulsePaths.forEach((p, idx) => {
        const progress = (t * 0.26 + p.offset) % 1;
        dummy.position.lerpVectors(p.from, p.to, progress);
        const s = Math.sin(progress * Math.PI) * 1.15;
        dummy.scale.setScalar(Math.max(0.14, s));
        dummy.updateMatrix();
        pulsesRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      pulsesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <ambientLight intensity={0.42} />
      <pointLight position={[0, 0, 2.5]} intensity={2.6} color="#8B72FF" distance={15} />
      <pointLight position={[-4.5, 3, 4]} intensity={1.8} color="#54D9FF" distance={16} />
      <pointLight position={[4.2, -3, -2]} intensity={1.1} color="#FF794F" distance={14} />

      <Stars radius={48} depth={38} count={760} factor={2.1} saturation={0.1} fade speed={0.35} />

      <group ref={rootGroupRef}>
        {/* Inner Faceted Code Core */}
        <mesh ref={coreRef}>
          <icosahedronGeometry args={[0.68, 0]} />
          <meshStandardMaterial
            color="#8B72FF"
            emissive="#6A4BFF"
            emissiveIntensity={0.95}
            roughness={0.18}
            metalness={0.78}
          />
        </mesh>

        {/* Outer Holographic Wireframe Shell */}
        <mesh ref={shellRef}>
          <icosahedronGeometry args={[1.08, 1]} />
          <meshBasicMaterial color="#54D9FF" wireframe transparent opacity={0.18} />
        </mesh>

        {/* Precision Orbital Rings */}
        <mesh ref={ringARef} rotation={[Math.PI / 2.35, 0.35, 0]}>
          <torusGeometry args={[1.55, 0.014, 12, 72]} />
          <meshBasicMaterial color="#54D9FF" transparent opacity={0.45} />
        </mesh>
        <mesh ref={ringBRef} rotation={[Math.PI / 3.1, -0.55, 0.25]}>
          <torusGeometry args={[2.05, 0.01, 10, 72]} />
          <meshBasicMaterial color="#8B72FF" transparent opacity={0.28} />
        </mesh>
        <mesh ref={ringCRef} rotation={[0.45, 0.2, Math.PI / 4]}>
          <torusGeometry args={[2.55, 0.008, 10, 80]} />
          <meshBasicMaterial color="#FF794F" transparent opacity={0.18} />
        </mesh>

        {/* Semantic Architectural Cluster Hubs & Satellite Nodes */}
        {CLUSTERS.map((cluster, idx) => (
          <group key={idx}>
            <mesh position={cluster.position}>
              <octahedronGeometry args={[0.28, 0]} />
              <meshStandardMaterial
                color={cluster.color}
                emissive={cluster.color}
                emissiveIntensity={0.58}
                roughness={0.24}
                metalness={0.55}
              />
            </mesh>
            {cluster.satellites.map((sat, sIdx) => (
              <mesh key={sIdx} position={sat}>
                <sphereGeometry args={[0.105, 14, 14]} />
                <meshStandardMaterial
                  color={cluster.color}
                  emissive={cluster.color}
                  emissiveIntensity={0.4}
                  roughness={0.32}
                />
              </mesh>
            ))}
          </group>
        ))}

        {/* Dependency Beams */}
        {edges.map((edge, idx) => (
          <Line
            key={idx}
            points={[edge.from, edge.to]}
            color={edge.color}
            lineWidth={edge.primary ? 1.35 : 0.75}
            transparent
            opacity={edge.primary ? 0.36 : 0.2}
          />
        ))}

        {/* Traveling Data Pulses */}
        <instancedMesh ref={pulsesRef} args={[undefined, undefined, pulsePaths.length]}>
          <sphereGeometry args={[0.046, 10, 10]} />
          <meshBasicMaterial color="#EAF3FF" transparent opacity={0.92} />
        </instancedMesh>
      </group>
    </>
  );
};

export const HeroUniverseCanvas: React.FC = () => {
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const canRender3D =
    typeof window !== 'undefined' && typeof ResizeObserver !== 'undefined';

  const fallback = (
    <div
      className="absolute inset-0 w-full h-full bg-mesh-hero opacity-90 pointer-events-none"
      aria-hidden="true"
    />
  );

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
      {canRender3D ? (
        <HeroWebGLErrorBoundary fallback={fallback}>
          <Canvas
            camera={{ position: [0, 0.35, 9.4], fov: 45 }}
            dpr={[1, 1.5]}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          >
            <HeroSceneContent reducedMotion={Boolean(reducedMotion)} />
          </Canvas>
        </HeroWebGLErrorBoundary>
      ) : (
        fallback
      )}
    </div>
  );
};
