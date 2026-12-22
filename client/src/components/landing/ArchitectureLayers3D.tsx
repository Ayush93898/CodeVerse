import React, { Component, ErrorInfo, ReactNode, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';

class WebGLErrorBoundary extends Component<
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

interface LayerDef {
  y: number;
  color: string;
  nodes: Array<[number, number]>;
}

const LAYERS: LayerDef[] = [
  { y: 1.9, color: '#58DFFF', nodes: [[-1.3, 0.35], [0.1, -0.4], [1.25, 0.25]] }, // Frontend
  { y: 0.65, color: '#FF7958', nodes: [[-0.9, -0.25], [0.85, 0.2]] }, // Routes
  { y: -0.6, color: '#9372FF', nodes: [[-0.45, 0.15], [0.95, -0.35], [-1.35, -0.4]] }, // Services
  { y: -1.85, color: '#C9F66C', nodes: [[-0.6, -0.2], [0.7, 0.25]] }, // Models
];

const LayeredArchitectureScene: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const groupRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.InstancedMesh>(null);

  const { crossEdges, planeRects } = useMemo(() => {
    const edges: Array<{ from: [number, number, number]; to: [number, number, number]; color: string }> = [
      { from: [-1.3, 1.9, 0.35], to: [-0.9, 0.65, -0.25], color: '#58DFFF' },
      { from: [0.1, 1.9, -0.4], to: [-0.9, 0.65, -0.25], color: '#58DFFF' },
      { from: [1.25, 1.9, 0.25], to: [0.85, 0.65, 0.2], color: '#58DFFF' },
      { from: [-0.9, 0.65, -0.25], to: [-0.45, -0.6, 0.15], color: '#FF7958' },
      { from: [0.85, 0.65, 0.2], to: [0.95, -0.6, -0.35], color: '#FF7958' },
      { from: [-0.45, -0.6, 0.15], to: [-0.6, -1.85, -0.2], color: '#9372FF' },
      { from: [0.95, -0.6, -0.35], to: [0.7, -1.85, 0.25], color: '#9372FF' },
      { from: [-1.35, -0.6, -0.4], to: [-0.6, -1.85, -0.2], color: '#4169FF' },
    ];
    const rects: Array<[number, number, number]> = [
      [-2.1, 0, -1.1],
      [2.1, 0, -1.1],
      [2.1, 0, 1.1],
      [-2.1, 0, 1.1],
      [-2.1, 0, -1.1],
    ];
    return { crossEdges: edges, planeRects: rects };
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const edgeVectors = useMemo(
    () =>
      crossEdges.map((e, i) => ({
        a: new THREE.Vector3(...e.from),
        b: new THREE.Vector3(...e.to),
        offset: (i * 0.14) % 1,
      })),
    [crossEdges]
  );

  useFrame(({ clock, pointer }) => {
    if (reducedMotion) return;
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      const targetY = -0.35 + Math.sin(t * 0.22) * 0.12 + pointer.x * 0.22;
      const targetX = 0.28 - pointer.y * 0.12;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetY, 0.05);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetX, 0.05);
    }
    if (pulseRef.current) {
      edgeVectors.forEach((ev, idx) => {
        const p = (t * 0.25 + ev.offset) % 1;
        dummy.position.lerpVectors(ev.a, ev.b, p);
        const s = Math.sin(p * Math.PI);
        dummy.scale.setScalar(Math.max(0.08, s));
        dummy.updateMatrix();
        pulseRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      pulseRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <ambientLight intensity={0.65} />
      <directionalLight position={[5, 8, 6]} intensity={1.1} color="#F5F6F8" />
      <pointLight position={[-4, 2, 4]} intensity={1.2} color="#58DFFF" distance={15} />
      <pointLight position={[4, -2, -2]} intensity={1.1} color="#9372FF" distance={14} />

      <group ref={groupRef} rotation={[0.28, -0.35, 0]}>
        {LAYERS.map((layer) => (
          <group key={layer.y} position={[0, layer.y, 0]}>
            {/* Translucent architectural plane */}
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[4.2, 2.2]} />
              <meshStandardMaterial
                color={layer.color}
                transparent
                opacity={0.07}
                roughness={0.4}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Crisp hairline perimeter */}
            <Line points={planeRects} color={layer.color} lineWidth={1.1} transparent opacity={0.42} />

            {/* Layer module nodes */}
            {layer.nodes.map(([x, z], idx) => (
              <mesh key={idx} position={[x, 0.05, z]}>
                <sphereGeometry args={[0.13, 18, 18]} />
                <meshStandardMaterial
                  color={layer.color}
                  emissive={layer.color}
                  emissiveIntensity={0.45}
                  roughness={0.25}
                  metalness={0.4}
                />
              </mesh>
            ))}
          </group>
        ))}

        {/* Cross-layer dependency beams */}
        {crossEdges.map((edge, idx) => (
          <Line
            key={idx}
            points={[edge.from, edge.to]}
            color={edge.color}
            lineWidth={1.1}
            transparent
            opacity={0.45}
          />
        ))}

        {/* Subtle traveling dependency pulses */}
        <instancedMesh ref={pulseRef} args={[undefined, undefined, edgeVectors.length]}>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshBasicMaterial color="#F5F6F8" transparent opacity={0.9} />
        </instancedMesh>
      </group>
    </>
  );
};

export const ArchitectureLayersFallback: React.FC = () => (
  <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6">
    {[
      { label: 'Frontend', color: '#58DFFF' },
      { label: 'Routes & API', color: '#FF7958' },
      { label: 'Services', color: '#9372FF' },
      { label: 'Models & Data', color: '#C9F66C' },
    ].map((l) => (
      <div
        key={l.label}
        className="w-full max-w-xs px-4 py-3 rounded-xl border border-white/10 bg-white/[0.04] flex items-center justify-between"
      >
        <span className="text-[13px] font-medium text-on-surface">{l.label}</span>
        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: l.color }} />
      </div>
    ))}
  </div>
);

export const ArchitectureLayers3D: React.FC = () => {
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const canRender3D =
    typeof window !== 'undefined' && typeof ResizeObserver !== 'undefined';

  if (!canRender3D) return <ArchitectureLayersFallback />;

  return (
    <WebGLErrorBoundary fallback={<ArchitectureLayersFallback />}>
      <div className="w-full h-full" aria-label="Interactive 3D architectural layer visualization">
        <Canvas
          camera={{ position: [0, 0.8, 7.2], fov: 42 }}
          dpr={[1, 1.5]}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        >
          <LayeredArchitectureScene reducedMotion={Boolean(reducedMotion)} />
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
};

export default ArchitectureLayers3D;
