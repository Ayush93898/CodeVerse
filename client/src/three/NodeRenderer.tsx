import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { GraphNode } from '@codeverse/shared';
import { getClassificationColor } from '../utils/graphColors';
import { Vec3 } from './layoutEngine';

interface NodeRendererProps {
  nodes: GraphNode[];
  positions: Map<string, Vec3>;
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  neighborIds: Set<string>;
  flowNodeIds: Set<string>;
  isolatedNodeIds?: Set<string>;
  impactHopMap?: Map<string, number>;
  showLabels: boolean;
  onSelect: (nodeId: string) => void;
  onHover: (nodeId: string | null) => void;
}

interface SingleNodeProps {
  node: GraphNode;
  position: Vec3;
  isSelected: boolean;
  isHovered: boolean;
  isDimmed: boolean;
  isIsolated: boolean;
  impactHop?: number;
  showLabel: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}

export function computeClampedLabelScale(distance: number): number {
  const safeDist = Math.max(distance, 6);
  return THREE.MathUtils.clamp(22 / safeDist, 0.72, 1.12);
}

const SingleNodeMesh: React.FC<SingleNodeProps> = ({
  node,
  position,
  isSelected,
  isHovered,
  isDimmed,
  isIsolated,
  impactHop,
  showLabel,
  onSelect,
  onHover,
}) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const nodeVec = useMemo(() => new THREE.Vector3(...position), [position]);
  const baseColor = useMemo(() => getClassificationColor(node.classification), [node.classification]);
  const color =
    impactHop === 0
      ? '#2997FF'
      : impactHop === 1
        ? '#FF9F0A'
        : impactHop === 2
          ? '#FF9F0A'
          : impactHop !== undefined
            ? '#A77BFF'
            : baseColor;

  const opacity =
    impactHop === undefined
      ? isDimmed
        ? 0.22
        : 0.96
      : impactHop <= 1
        ? 0.98
        : impactHop === 2
          ? 0.82
          : 0.65;

  const baseRadius =
    node.kind === 'root' ? 1.35 : node.kind === 'directory' ? 0.65 : 0.42 + Math.min(0.28, node.exportsCount * 0.04);

  useFrame(({ clock, camera }) => {
    if (!meshRef.current) return;
    const targetScale = isSelected ? 1.35 : isHovered ? 1.25 : 1.0;
    meshRef.current.scale.lerp(
      new THREE.Vector3(targetScale, targetScale, targetScale),
      0.16
    );
    if (haloRef.current && (isSelected || node.kind === 'root')) {
      haloRef.current.rotation.z = clock.getElapsedTime() * 0.6;
    }
    if (labelRef.current) {
      const dist = camera.position.distanceTo(nodeVec);
      const scale = computeClampedLabelScale(dist);
      labelRef.current.style.transform = `scale(${scale.toFixed(3)})`;
      if (dist > 54 && !isSelected && !isHovered) {
        labelRef.current.style.opacity = '0';
      } else {
        labelRef.current.style.opacity = '';
      }
    }
  });

  return (
    <group position={position}>
      <mesh
        ref={meshRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(node.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(node.id);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          onHover(null);
          document.body.style.cursor = 'auto';
        }}
      >
        {node.kind === 'root' ? (
          <icosahedronGeometry args={[baseRadius, 1]} />
        ) : node.kind === 'directory' ? (
          <octahedronGeometry args={[baseRadius, 0]} />
        ) : (
          <sphereGeometry args={[baseRadius, 20, 20]} />
        )}
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={
            isSelected
              ? 0.9
              : isHovered
                ? 0.7
                : node.kind === 'root'
                  ? 0.55
                  : isIsolated
                    ? 0.14
                    : 0.28
          }
          roughness={isIsolated ? 0.55 : 0.3}
          metalness={isIsolated ? 0.1 : 0.25}
          transparent
          opacity={opacity}
        />
      </mesh>

      {(isSelected || isHovered || isIsolated || node.kind === 'root' || impactHop === 0 || impactHop === 1) && (
        <mesh ref={haloRef} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[baseRadius * 1.45, baseRadius * (isIsolated && !isSelected ? 1.56 : 1.65), 32]} />
          <meshBasicMaterial
            color={isSelected ? '#EAF3FF' : isIsolated ? '#64728A' : color}
            side={THREE.DoubleSide}
            transparent
            opacity={isSelected ? 0.85 : isIsolated ? 0.32 : 0.45}
          />
        </mesh>
      )}

      {showLabel && (
        <Html
          position={[0, -(baseRadius + 0.55), 0]}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div
            ref={labelRef}
            className={`px-1.5 py-0.5 rounded font-mono text-[10px] whitespace-nowrap select-none transition-opacity origin-top ${isSelected
              ? 'bg-surface-container/95 text-on-surface border border-primary/60'
              : isDimmed
                ? 'text-on-surface-secondary/35'
                : isIsolated
                  ? 'bg-surface-secondary/80 text-muted-text border border-dashed border-outline'
                  : 'bg-surface-secondary/75 text-on-surface-secondary border border-outline/60'
              }`}
          >
            {node.label}
            {isIsolated && (isSelected || isHovered) ? ' (isolated)' : ''}
          </div>
        </Html>
      )}
    </group>
  );
};

export const NodeRenderer: React.FC<NodeRendererProps> = ({
  nodes,
  positions,
  selectedNodeId,
  hoveredNodeId,
  neighborIds,
  flowNodeIds,
  isolatedNodeIds,
  impactHopMap,
  showLabels,
  onSelect,
  onHover,
}) => {
  const isImpactActive = Boolean(impactHopMap && impactHopMap.size > 0);
  const hasActiveFocus = Boolean(selectedNodeId) || flowNodeIds.size > 0 || isImpactActive;
  const isCompactViewport = typeof window !== 'undefined' && window.innerWidth < 768;
  // LOD: only show labels for all nodes if count <= 35 on tablet/desktop; on mobile show only root/selected/hovered
  const showAllLabels = showLabels && !isCompactViewport && nodes.length <= 35 && !isImpactActive;

  return (
    <group>
      {nodes.map((node) => {
        const pos = positions.get(node.id);
        if (!pos) return null;

        const impactHop = impactHopMap?.get(node.id);
        const isSelected = node.id === selectedNodeId || flowNodeIds.has(node.id) || impactHop === 0;
        const isHovered = node.id === hoveredNodeId;
        const isNeighbor = neighborIds.has(node.id);
        const isDimmed = isImpactActive
          ? impactHop === undefined && !isHovered
          : hasActiveFocus && !isSelected && !isHovered && !isNeighbor && node.kind !== 'root';

        const shouldShowLabel =
          showLabels &&
          (isCompactViewport
            ? node.kind === 'root' || isSelected || isHovered
            : showAllLabels ||
            node.kind === 'root' ||
            isSelected ||
            isHovered ||
            isNeighbor ||
            (impactHop !== undefined && impactHop <= 2));

        return (
          <SingleNodeMesh
            key={node.id}
            node={node}
            position={pos}
            isSelected={isSelected}
            isHovered={isHovered}
            isDimmed={isDimmed}
            isIsolated={Boolean(isolatedNodeIds?.has(node.id))}
            impactHop={impactHop}
            showLabel={shouldShowLabel}
            onSelect={onSelect}
            onHover={onHover}
          />
        );
      })}
    </group>
  );
};
