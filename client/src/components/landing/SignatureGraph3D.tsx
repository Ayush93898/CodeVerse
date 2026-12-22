import React, { Component, ErrorInfo, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SignatureGraphPoster } from './SignatureGraphPoster';

class GraphErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Fallback to static SVG poster
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

interface SignatureGraph3DProps {
  /** Scroll progress ref 0..1 (zero React re-renders during scroll) */
  progressRef?: React.MutableRefObject<number>;
  className?: string;
}

const NODE_VERTEX = `
  attribute float aImpact;
  attribute float aCluster;
  varying float vImpact;
  varying float vCluster;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vImpact = aImpact;
    vCluster = aCluster;
    vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

// Clean single shader: crisp cluster tint + soft Fresnel rim + Impact pulse wave
const NODE_FRAGMENT = `
  uniform float uTime;
  uniform float uPulse;
  varying float vImpact;
  varying float vCluster;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPos);
    float ndv = max(dot(normal, viewDir), 0.0);
    float fresnel = pow(1.0 - ndv, 2.2);

    vec3 cyan   = vec3(0.32, 0.72, 1.0);    // Frontend
    vec3 blue   = vec3(0.16, 0.52, 1.0);    // Routes
    vec3 violet = vec3(0.62, 0.44, 1.0);    // Services (hub)
    vec3 green  = vec3(0.19, 0.82, 0.42);   // Models
    vec3 silver = vec3(0.70, 0.74, 0.82);   // Utils
    vec3 orange = vec3(1.0, 0.62, 0.08);    // Impact pulse

    vec3 col = vCluster < 0.1  ? cyan
             : vCluster < 0.3  ? blue
             : vCluster < 0.5  ? violet
             : vCluster < 0.7  ? green
             : silver;

    float wave = smoothstep(0.0, 0.35, uPulse - vImpact * 0.55) * uPulse;
    col = mix(col, orange, clamp(wave * vImpact, 0.0, 1.0));

    // Soft bright core + Fresnel rim highlight
    vec3 shaded = col * (0.68 + ndv * 0.45) + mix(col, vec3(1.0), 0.35) * fresnel * 0.65;
    shaded += orange * wave * vImpact * 0.35;

    gl_FragColor = vec4(shaded, 0.98);
  }
`;

// Optically centered, balanced wide composition with generous side margins
const CLUSTER_CENTERS: Array<{ pos: [number, number, number]; color: string }> = [
  { pos: [-4.55, 0.05, 0.3], color: '#52B8FF' },   // Frontend
  { pos: [-2.15, 0.68, -0.45], color: '#2984FF' }, // Routes
  { pos: [0.05, -0.32, 0.55], color: '#9E70FF' },  // Services (central hub)
  { pos: [2.35, 0.58, -0.4], color: '#30D16B' },   // Models
  { pos: [4.5, -0.28, 0.25], color: '#B2BCD0' },   // Utils
];

const BACKBONE: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 2],
  [2, 4],
];

const ArchitectureInstances: React.FC<{
  isMobile: boolean;
  progressRef?: React.MutableRefObject<number>;
  paused: boolean;
}> = ({ isMobile, progressRef, paused }) => {
  const count = isMobile ? 65 : 200;
  const groupRef = useRef<THREE.Group>(null);
  const instRef = useRef<THREE.InstancedMesh>(null);
  const linesRef = useRef<THREE.LineSegments>(null);
  const backboneRef = useRef<THREE.LineSegments>(null);
  const pulseInstRef = useRef<THREE.InstancedMesh>(null);
  const ringRefs = useRef<Array<THREE.Mesh | null>>([]);
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const data = useMemo(() => {
    const seeded = (i: number, salt: number) => {
      const s = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
      return s - Math.floor(s);
    };

    const scatterPos: THREE.Vector3[] = [];
    const clusterPos: THREE.Vector3[] = [];
    const scales: number[] = [];
    const impactAttr = new Float32Array(count);
    const clusterAttr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const cIdx = i % CLUSTER_CENTERS.length;
      const center = CLUSTER_CENTERS[cIdx].pos;
      const isHub = i < CLUSTER_CENTERS.length;

      scatterPos.push(
        new THREE.Vector3(
          (seeded(i, 1) - 0.5) * 14,
          (seeded(i, 2) - 0.5) * 5.2,
          (seeded(i, 3) - 0.5) * 5.0
        )
      );

      const angle = seeded(i, 4) * Math.PI * 2;
      const phi = Math.acos(2 * seeded(i, 5) - 1);
      const radius = isHub ? 0 : 0.48 + seeded(i, 6) * 1.18;
      clusterPos.push(
        new THREE.Vector3(
          center[0] + Math.sin(phi) * Math.cos(angle) * radius,
          center[1] + Math.sin(phi) * Math.sin(angle) * radius * 0.78,
          center[2] + Math.cos(phi) * radius
        )
      );

      scales.push(isHub ? 0.30 : 0.048 + seeded(i, 7) * 0.055);
      // Clean discrete bucket (0.0, 0.2, 0.4, 0.6, 0.8) so hues never bleed
      clusterAttr[i] = cIdx * 0.2;
      impactAttr[i] = cIdx === 2 ? 1.0 : cIdx === 1 ? 0.85 : cIdx === 0 && i % 2 === 0 ? 0.65 : 0.0;
    }

    // Intra-cluster links
    const edgeVerts: number[] = [];
    for (let i = CLUSTER_CENTERS.length; i < count; i++) {
      const cIdx = i % CLUSTER_CENTERS.length;
      if (isMobile || i % 2 === 0) {
        const a = clusterPos[cIdx];
        const b = clusterPos[i];
        edgeVerts.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeVerts, 3));

    // Prominent cross-cluster backbone links
    const bbVerts: number[] = [];
    for (const [aIdx, bIdx] of BACKBONE) {
      const a = clusterPos[aIdx];
      const b = clusterPos[bIdx];
      bbVerts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
    const backboneGeo = new THREE.BufferGeometry();
    backboneGeo.setAttribute('position', new THREE.Float32BufferAttribute(bbVerts, 3));

    const sphereGeo = new THREE.SphereGeometry(1, isMobile ? 12 : 18, isMobile ? 12 : 18);
    sphereGeo.setAttribute('aImpact', new THREE.InstancedBufferAttribute(impactAttr, 1));
    sphereGeo.setAttribute('aCluster', new THREE.InstancedBufferAttribute(clusterAttr, 1));

    const pulseGeo = new THREE.SphereGeometry(0.085, 12, 12);

    return { scatterPos, clusterPos, scales, lineGeo, backboneGeo, sphereGeo, pulseGeo };
  }, [count, isMobile]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPulse: { value: 0 },
    }),
    []
  );

  useEffect(() => {
    return () => {
      data.lineGeo.dispose();
      data.backboneGeo.dispose();
      data.sphereGeo.dispose();
      data.pulseGeo.dispose();
    };
  }, [data]);

  useFrame(({ clock, pointer }) => {
    if (paused) return;
    const t = clock.getElapsedTime();

    const isStory = progressRef !== undefined;
    const p = isStory ? progressRef.current : 0.55;
    const settle = THREE.MathUtils.smoothstep(p, 0.0, 0.36);
    const edgeOpacity = THREE.MathUtils.smoothstep(p, 0.25, 0.6) * 0.26;
    const bbOpacity = THREE.MathUtils.smoothstep(p, 0.22, 0.55) * 0.52;
    const pulse = isStory ? THREE.MathUtils.smoothstep(p, 0.58, 0.92) : 0;

    if (matRef.current) {
      matRef.current.uniforms.uTime.value = t;
      matRef.current.uniforms.uPulse.value = pulse;
    }

    if (instRef.current) {
      for (let i = 0; i < count; i++) {
        dummy.position.lerpVectors(data.scatterPos[i], data.clusterPos[i], settle);
        if (!isStory) {
          dummy.position.y += Math.sin(t * 0.4 + i * 0.25) * 0.032;
        }
        dummy.scale.setScalar(data.scales[i]);
        dummy.updateMatrix();
        instRef.current.setMatrixAt(i, dummy.matrix);
      }
      instRef.current.instanceMatrix.needsUpdate = true;
    }

    if (linesRef.current) {
      const mat = linesRef.current.material as THREE.LineBasicMaterial;
      mat.opacity = !isStory ? 0.18 : edgeOpacity;
      linesRef.current.visible = mat.opacity > 0.01;
    }

    if (backboneRef.current) {
      const mat = backboneRef.current.material as THREE.LineBasicMaterial;
      mat.opacity = !isStory ? 0.42 : bbOpacity;
      mat.color.set(p > 0.62 && isStory ? '#FF9F0A' : '#4C9EFF');
      backboneRef.current.visible = mat.opacity > 0.01;
    }

    // Subtle hub halo rings fade in once clusters settle
    const ringOp = !isStory ? 0.26 : THREE.MathUtils.smoothstep(p, 0.18, 0.42) * 0.28;
    ringRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      mesh.rotation.z = t * (0.18 + idx * 0.03) * (idx % 2 === 0 ? 1 : -1);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = ringOp;
      mesh.visible = ringOp > 0.01;
    });

    if (pulseInstRef.current) {
      const showPulses = !isStory || p > 0.48;
      pulseInstRef.current.visible = showPulses;
      if (showPulses) {
        const mat = pulseInstRef.current.material as THREE.MeshBasicMaterial;
        mat.color.set(p > 0.62 && isStory ? '#FF9F0A' : '#7BC4FF');
        BACKBONE.forEach(([aIdx, bIdx], i) => {
          const frac = (t * 0.34 + i * 0.18) % 1;
          dummy.position.lerpVectors(data.clusterPos[aIdx], data.clusterPos[bIdx], frac);
          const s = Math.sin(frac * Math.PI) * (!isStory ? 0.9 : 1.15);
          dummy.scale.setScalar(Math.max(0.05, s));
          dummy.updateMatrix();
          pulseInstRef.current!.setMatrixAt(i, dummy.matrix);
        });
        pulseInstRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    if (groupRef.current) {
      const maxTilt = THREE.MathUtils.degToRad(4);
      const targetRotY = Math.sin(t * 0.12) * 0.045 + pointer.x * maxTilt;
      const targetRotX = -pointer.y * maxTilt * 0.7;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, 0.06);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, 0.06);
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.12, 0]}>
      <instancedMesh ref={instRef} args={[data.sphereGeo, undefined, count]}>
        <shaderMaterial
          ref={matRef}
          vertexShader={NODE_VERTEX}
          fragmentShader={NODE_FRAGMENT}
          uniforms={uniforms}
          transparent
        />
      </instancedMesh>

      {/* Crisp orbital rings around the 5 architecture cluster hubs */}
      {CLUSTER_CENTERS.map((c, idx) => (
        <mesh
          key={c.color}
          ref={(el) => {
            ringRefs.current[idx] = el;
          }}
          position={c.pos}
          rotation={[Math.PI / 2.25, idx * 0.25, 0]}
        >
          <ringGeometry args={[0.48, 0.515, 48]} />
          <meshBasicMaterial
            color={c.color}
            side={THREE.DoubleSide}
            transparent
            opacity={0.26}
          />
        </mesh>
      ))}

      {/* Fine intra-cluster edges */}
      <lineSegments ref={linesRef} geometry={data.lineGeo}>
        <lineBasicMaterial color="#68A4FF" transparent opacity={0.18} />
      </lineSegments>

      {/* Prominent cross-cluster dependency backbone */}
      <lineSegments ref={backboneRef} geometry={data.backboneGeo}>
        <lineBasicMaterial color="#4C9EFF" transparent opacity={0.42} />
      </lineSegments>

      {/* Travelling signal pulses along backbone */}
      <instancedMesh ref={pulseInstRef} args={[data.pulseGeo, undefined, BACKBONE.length]}>
        <meshBasicMaterial color="#7BC4FF" transparent opacity={0.95} />
      </instancedMesh>
    </group>
  );
};

export const SignatureGraph3D: React.FC<SignatureGraph3DProps> = ({
  progressRef,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const canRender =
    typeof window !== 'undefined' && typeof ResizeObserver !== 'undefined';

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const beat: 0 | 1 | 2 = !progressRef
    ? 1
    : progressRef.current < 0.35
      ? 0
      : progressRef.current < 0.68
        ? 1
        : 2;
  if (!canRender || reducedMotion) {
    return <SignatureGraphPoster beat={beat} className={className} />;
  }

  return (
    <div ref={containerRef} className={`absolute inset-0 w-full h-full ${className}`}>
      <GraphErrorBoundary fallback={<SignatureGraphPoster beat={beat} />}>
        <Canvas
          camera={{ position: [0, 0, isMobile ? 10.2 : 7.3], fov: 40 }}
          dpr={isMobile ? [1, 1.5] : [1, 2]}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          style={{ width: '100%', height: '100%', display: 'block' }}
        >
          <ArchitectureInstances
            isMobile={isMobile}
            progressRef={progressRef}
            paused={!inView || !tabVisible}
          />
        </Canvas>
      </GraphErrorBoundary>
    </div>
  );
};

export default SignatureGraph3D;
