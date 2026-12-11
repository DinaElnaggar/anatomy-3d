import { useGLTF } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { highlighted, sameRef, useStore } from '../store';
import { OPTIONAL_KINDS, type LayerId } from '../types';

// Fast raycasting (tap / hover) on large meshes.
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

/** Three.js layer used for meshes that can be seen but not tapped. */
export const NO_PICK_LAYER = 1;

type Mode = 'normal' | 'hover' | 'selected' | 'faded';
const FADED_OPACITY = 0.12;

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function material(color: THREE.Color, mode: Mode, opacity: number) {
  const o = mode === 'faded' ? Math.min(opacity, FADED_OPACITY) : mode === 'selected' ? 1 : opacity;
  const key = `${color.getHexString()}|${mode}|${o.toFixed(2)}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: color.clone(),
      roughness: 0.6,
      metalness: 0,
      transparent: o < 1,
      opacity: o,
      depthWrite: o >= 1,
      side: THREE.DoubleSide,
    });
    if (mode === 'selected') m.emissive.set('#2a7fff').multiplyScalar(0.45);
    if (mode === 'hover') m.emissive.set('#ffffff').multiplyScalar(0.18);
    matCache.set(key, m);
  }
  return m;
}

interface MeshInfo {
  mesh: THREE.Mesh;
  pid: number;
  color: THREE.Color;
  kind: string;
}

export function modelUrl(layer: LayerId) {
  return `/models/${layer}.glb`;
}

export function LayerModel({ layer, onObjects }: { layer: LayerId; onObjects: (layer: LayerId, byPid: Map<number, THREE.Object3D[]>) => void }) {
  const { scene } = useGLTF(modelUrl(layer), false, true);

  const meshes = useMemo(() => {
    const list: MeshInfo[] = [];
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      let p: THREE.Object3D | null = mesh;
      while (p && p.userData.pid === undefined) p = p.parent;
      if (!p) return;
      const src = mesh.material as THREE.MeshStandardMaterial;
      mesh.geometry.computeBoundsTree();
      list.push({ mesh, pid: p.userData.pid as number, color: src.color.clone(), kind: src.name });
    });
    return list;
  }, [scene]);

  useEffect(() => {
    const byPid = new Map<number, THREE.Object3D[]>();
    for (const m of meshes) {
      const arr = byPid.get(m.pid) ?? [];
      arr.push(m.mesh);
      byPid.set(m.pid, arr);
    }
    onObjects(layer, byPid);
  }, [meshes, layer, onObjects]);

  const layerState = useStore((s) => s.layers[layer]);
  const index = useStore((s) => s.index[layer]);
  const region = useStore((s) => s.region);
  const showOptional = useStore((s) => s.showOptional);
  const selected = useStore((s) => s.selected);
  const group = useStore((s) => s.group);
  const hovered = useStore((s) => s.hovered);
  const hideOthers = useStore((s) => s.hideOthers);

  useEffect(() => {
    const active = highlighted({ selected, group });
    const activePids = new Set(active.filter((r) => r.layer === layer).map((r) => r.pid));
    const anyActive = active.length > 0;
    const activeLayer = active[0]?.layer;
    for (const { mesh, pid, color, kind } of meshes) {
      const part = index?.parts[pid];
      const ref = { layer, pid };
      const isSelected = activePids.has(pid);
      let visible = layerState.visible;
      if (region !== 'all' && part && part.region !== region) visible = false;
      if (!showOptional && OPTIONAL_KINDS.includes(kind)) visible = false;
      if (anyActive && hideOthers && !isSelected) visible = false;
      if (isSelected) visible = true;

      let mode: Mode = 'normal';
      if (isSelected) mode = 'selected';
      else if (anyActive) mode = 'faded';
      else if (sameRef(hovered, ref)) mode = 'hover';

      mesh.visible = visible;
      mesh.material = material(color, mode, layerState.opacity);
      // See-through layers and parts faded behind another layer's selection
      // are not tappable, so taps reach what is underneath.
      const pickable =
        visible && (isSelected || (layerState.opacity >= 0.5 && (mode !== 'faded' || activeLayer === layer)));
      mesh.layers.set(pickable ? 0 : NO_PICK_LAYER);
      mesh.renderOrder = mode === 'selected' ? 2 : mesh.material.transparent ? 1 : 0;
    }
  }, [meshes, index, layer, layerState, region, showOptional, selected, group, hovered, hideOthers]);

  const pidOf = (o: THREE.Object3D) => {
    let p: THREE.Object3D | null = o;
    while (p && p.userData.pid === undefined) p = p.parent;
    return p ? (p.userData.pid as number) : null;
  };

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return; // it was a drag (rotate / pan), not a tap
    e.stopPropagation();
    const pid = pidOf(e.object);
    if (pid !== null) useStore.getState().select({ layer, pid }, false);
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (e.pointerType !== 'mouse') return;
    e.stopPropagation();
    const pid = pidOf(e.object);
    const cur = useStore.getState().hovered;
    if (pid !== null && !sameRef(cur, { layer, pid })) useStore.getState().setHovered({ layer, pid });
  };
  const onOut = () => {
    if (useStore.getState().hovered?.layer === layer) useStore.getState().setHovered(null);
  };

  return <primitive object={scene} onClick={onClick} onPointerMove={onMove} onPointerOut={onOut} />;
}
