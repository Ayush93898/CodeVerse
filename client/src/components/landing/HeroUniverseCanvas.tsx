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
    // Graceful fallback if WebGL context is unavailable (e.g. headless test runner)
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
    color: '#4CD7F6', // Frontend / Cyan
    position: [-3.4, 1.15, 0.9],
    satellites: [
      [-4.35, 1.85, 1.35],
      [-4.45, 0.45, 0.4],
      [-2.8, 2.05, 0.3],
      [-2.5, 0.5, 1.7],
    ],
  },
  {
    color: '#3B82F6', // Backend / Blue
    position: [3.45, 0.95, -0.75],
    satellites: [
      [4.4, 1.65, -0.25],
      [4.35, 0.15, -1.25],
      [2.85, 1.9, -1.35],
      [2.7, 0.25, -0.05],
    ],
  },
  {
    color: '#36D399', // Models / Green
    position: [2.45, -1.65, 1.15],
    satellites: [
      [3.35, -2.15, 1.7],
      [1.75, -2.4, 0.65],
      [3.2, -1.05, 0.45],
    ],
  },
  {
    color: '#FBBF24', // Routes / Amber
    position: [-2.65, -1.55, -0.95],
    satellites: [
      [-3.55, -2.1, -1.45],
      [-1.95, -2.35, -0.45],
      [-3.4, -0.85, -0.25],
    ],
  },
];

const HeroSceneContent: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const rootGroupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const pulsesRef = useRef<THREE.InstancedMesh>(null);

  const { edges, pulsePaths } = useMemo(() => {
    const allEdges: Array<{ from: [number, number, number]; to: [number, number, number]; color: string; primary: boolean }> = [];
    const paths: Array<{ from: THREE.Vector3; to: THREE.Vector3; offset: number }> = [];

    CLUSTERS.forEach((cluster, idx) => {
      allEdges.push({
        from: [0, 0, 0],
        to: cluster.position,
        color: '#8B5CF6',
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
            offset: (idx * 0.17 + sIdx * 0.31) % 1,
          });
        }
      });
    });

    // Cross-layer dependency beams
    allEdges.push({
      from: CLUSTERS[0].position,
      to: CLUSTERS[3].position,
      color: '#4CD7F6',
      primary: false,
    });
    allEdges.push({
      from: CLUSTERS[1].position,
      to: CLUSTERS[2].position,
      color: '#3B82F6',
      primary: false,
    });

    return { edges: allEdges, pulsePaths: paths };
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock, pointer }) => {
    if (reducedMotion) return;
    const t = clock.getElapsedTime();

    if (rootGroupRef.current) {
      const targetRotY = t * 0.08 + pointer.x * 0.22;
      const targetRotX = Math.sin(t * 0.18) * 0.06 - pointer.y * 0.14;
      rootGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        rootGroupRef.current.rotation.y,
        targetRotY,
        0.05
      );
      rootGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        rootGroupRef.current.rotation.x,
        targetRotX,
        0.05
      );
      rootGroupRef.current.position.y = Math.sin(t * 0.45) * 0.12;
    }

    if (coreRef.current) {
      coreRef.current.rotation.y = t * 0.25;
      coreRef.current.rotation.x = t * 0.12;
    }

    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.22;
    }

    if (pulsesRef.current) {
      pulsePaths.forEach((p, idx) => {
        const progress = (t * 0.28 + p.offset) % 1;
        dummy.position.lerpVectors(p.from, p.to, progress);
        const s = Math.sin(progress * Math.PI) * 1.15;
        dummy.scale.setScalar(Math.max(0.15, s));
        dummy.updateMatrix();
        pulsesRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      pulsesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <ambientLight intensity={0.45} />
      <pointLight position={[0, 0, 2]} intensity={2.2} color="#8B5CF6" distance={14} />
      <pointLight position={[-4, 3, 4]} intensity={1.4} color="#4CD7F6" distance={16} />
      <pointLight position={[4, -3, -2]} intensity={0.9} color="#3B82F6" distance={14} />

      <Stars radius={45} depth={35} count={800} factor={2.2} saturation={0.15} fade speed={0.4} />

      <group ref={rootGroupRef}>
        {/* Central Repository Core */}
        <mesh ref={coreRef}>
          <icosahedronGeometry args={[0.72, 1]} />
          <meshStandardMaterial
            color="#8B5CF6"
            emissive="#6D3BD7"
            emissiveIntensity={0.85}
            roughness={0.22}
            metalness={0.65}
          />
        </mesh>

        {/* Core Orbital Halo */}
        <mesh ref={ringRef} rotation={[Math.PI / 2.4, 0.35, 0]}>
          <torusGeometry args={[1.28, 0.018, 12, 64]} />
          <meshBasicMaterial color="#4CD7F6" transparent opacity={0.42} />
        </mesh>

        {/* Architectural Cluster Hubs & Satellite Nodes */}
        {CLUSTERS.map((cluster, idx) => (
          <group key={idx}>
            <mesh position={cluster.position}>
              <sphereGeometry args={[0.26, 20, 20]} />
              <meshStandardMaterial
                color={cluster.color}
                emissive={cluster.color}
                emissiveIntensity={0.55}
                roughness={0.28}
                metalness={0.4}
              />
            </mesh>
            {cluster.satellites.map((sat, sIdx) => (
              <mesh key={sIdx} position={sat}>
                <sphereGeometry args={[0.11, 14, 14]} />
                <meshStandardMaterial
                  color={cluster.color}
                  emissive={cluster.color}
                  emissiveIntensity={0.35}
                  roughness={0.35}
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
            lineWidth={edge.primary ? 1.3 : 0.8}
            transparent
            opacity={edge.primary ? 0.38 : 0.24}
          />
        ))}

        {/* Traveling Edge Pulses */}
        <instancedMesh ref={pulsesRef} args={[undefined, undefined, pulsePaths.length]}>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshBasicMaterial color="#4CD7F6" transparent opacity={0.9} />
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
      className="absolute inset-0 w-full h-full bg-mesh-hero opacity-85 pointer-events-none"
      aria-hidden="true"
    />
  );

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
      {canRender3D ? (
        <HeroWebGLErrorBoundary fallback={fallback}>
          <Canvas
            camera={{ position: [0, 0.4, 9.2], fov: 46 }}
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
