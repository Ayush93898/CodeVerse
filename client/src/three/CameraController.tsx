import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { Vec3 } from './layoutEngine';

interface CameraControllerProps {
  targetPosition: Vec3 | null;
  focusTrigger: number;
  resetTrigger: number;
  zoomDelta: number;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(0, 16, 36);
const DEFAULT_TARGET = new THREE.Vector3(0, 0, 0);

export function computeFramedCameraPosition(
  targetPos: Vec3,
  currentCameraPos: Vec3,
  fovDeg = 50,
  aspect = 1.6,
  focusRadius = 5.5
): Vec3 {
  const target = new THREE.Vector3(...targetPos);
  const current = new THREE.Vector3(...currentCameraPos);

  const halfVFov = ((fovDeg * Math.PI) / 180) / 2;
  const effectiveHalfFov =
    aspect < 1 ? Math.atan(Math.tan(halfVFov) * Math.max(aspect, 0.45)) : halfVFov;
  const distance = Math.max(
    11,
    Math.min(28, (focusRadius / Math.tan(effectiveHalfFov)) * 1.15)
  );

  // Preserve current viewing direction if meaningful; otherwise step radially outward with slight elevation
  const dir = current.clone().sub(target);
  if (dir.lengthSq() < 0.01) {
    dir.copy(target);
    if (dir.lengthSq() < 0.01) {
      dir.set(0, 0.45, 1);
    } else {
      dir.y += 0.35 * dir.length();
    }
  }
  dir.normalize();

  // Ensure a pleasant slight downward viewing angle rather than purely flat/bottom-up
  if (dir.y < 0.15) {
    dir.y = 0.28;
    dir.normalize();
  }

  const nextPos = target.clone().addScaledVector(dir, distance);
  return [nextPos.x, nextPos.y, nextPos.z];
}

export const CameraController: React.FC<CameraControllerProps> = ({
  targetPosition,
  focusTrigger,
  resetTrigger,
  zoomDelta,
}) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, size } = useThree();
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);
  const desiredCameraPosRef = useRef<THREE.Vector3 | null>(null);
  const prevZoomRef = useRef(zoomDelta);

  useEffect(() => {
    if (focusTrigger > 0 && targetPosition) {
      const fov = camera instanceof THREE.PerspectiveCamera ? camera.fov : 50;
      const aspect = size.height > 0 ? size.width / size.height : 1.6;
      const framed = computeFramedCameraPosition(
        targetPosition,
        [camera.position.x, camera.position.y, camera.position.z],
        fov,
        aspect
      );
      desiredTargetRef.current = new THREE.Vector3(...targetPosition);
      desiredCameraPosRef.current = new THREE.Vector3(...framed);
    }
  }, [focusTrigger, targetPosition, camera, size.width, size.height]);

  useEffect(() => {
    if (resetTrigger > 0) {
      desiredTargetRef.current = DEFAULT_TARGET.clone();
      desiredCameraPosRef.current = DEFAULT_CAMERA_POS.clone();
    }
  }, [resetTrigger]);

  useEffect(() => {
    if (zoomDelta !== prevZoomRef.current) {
      const diff = zoomDelta - prevZoomRef.current;
      prevZoomRef.current = zoomDelta;
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      camera.position.addScaledVector(dir, diff * 4.5);
    }
  }, [zoomDelta, camera]);

  useFrame(() => {
    if (!controlsRef.current) return;
    if (desiredTargetRef.current && desiredCameraPosRef.current) {
      // Equal lerp factors keep the focused node centered throughout the transition
      controlsRef.current.target.lerp(desiredTargetRef.current, 0.1);
      camera.position.lerp(desiredCameraPosRef.current, 0.1);

      if (
        controlsRef.current.target.distanceTo(desiredTargetRef.current) < 0.12 &&
        camera.position.distanceTo(desiredCameraPosRef.current) < 0.2
      ) {
        desiredTargetRef.current = null;
        desiredCameraPosRef.current = null;
      }
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={5}
      maxDistance={90}
      onStart={() => {
        desiredTargetRef.current = null;
        desiredCameraPosRef.current = null;
      }}
    />
  );
};
