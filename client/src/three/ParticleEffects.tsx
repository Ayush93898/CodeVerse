import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GraphEdge } from '@codeverse/shared';
import { Vec3 } from './layoutEngine';

interface ParticleEffectsProps {
  edges: GraphEdge[];
  positions: Map<string, Vec3>;
  selectedNodeId: string | null;
  flowEdgePairs: Set<string>;
}

export const ParticleEffects: React.FC<ParticleEffectsProps> = ({
  edges,
  positions,
  selectedNodeId,
  flowEdgePairs,
}) => {
  const activeEdges = useMemo(() => {
    return edges
      .filter((e) => {
        const isFlow = flowEdgePairs.has(`${e.source}->${e.target}`);
        const isRelated =
          Boolean(selectedNodeId) &&
          e.type !== 'CONTAINS' &&
          (e.source === selectedNodeId || e.target === selectedNodeId);
        return (isFlow || isRelated) && positions.has(e.source) && positions.has(e.target);
      })
      .slice(0, 24);
  }, [edges, positions, selectedNodeId, flowEdgePairs]);

  const meshesRef = useRef<Array<THREE.Mesh | null>>([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    activeEdges.forEach((edge, idx) => {
      const mesh = meshesRef.current[idx];
      if (!mesh) return;
      const p1 = positions.get(edge.source);
      const p2 = positions.get(edge.target);
      if (!p1 || !p2) return;

      const progress = (t * 0.55 + idx * 0.17) % 1;
      mesh.position.set(
        p1[0] + (p2[0] - p1[0]) * progress,
        p1[1] + (p2[1] - p1[1]) * progress,
        p1[2] + (p2[2] - p1[2]) * progress
      );
    });
  });

  if (activeEdges.length === 0) return null;

  return (
    <group>
      {activeEdges.map((edge, idx) => (
        <mesh
          key={`particle-${edge.id}`}
          ref={(el) => {
            meshesRef.current[idx] = el;
          }}
        >
          <sphereGeometry args={[0.16, 10, 10]} />
          <meshBasicMaterial color="#2997FF" />
        </mesh>
      ))}
    </group>
  );
};
