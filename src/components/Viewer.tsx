import { CameraControls, useProgress } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { highlighted, useStore } from '../store';
import { LAYERS, type LayerId } from '../types';
import { LayerModel, NO_PICK_LAYER } from './LayerModel';

const HOME_TARGET = new THREE.Vector3(0, 0.86, 0);
const HOME_POSITION = new THREE.Vector3(0, 0.95, 3.1);
// whole body (metres, Y up), used to frame the start view on any screen shape
const BODY_BOX = new THREE.Box3(new THREE.Vector3(-0.34, 0, -0.14), new THREE.Vector3(0.34, 1.72, 0.14));

function goHome(c: CameraControls | null, smooth: boolean) {
  if (!c) return;
  c.setLookAt(...HOME_POSITION.toArray(), ...HOME_TARGET.toArray(), false);
  c.fitToBox(BODY_BOX, smooth, { paddingTop: 0.12, paddingBottom: 0.2, paddingLeft: 0.05, paddingRight: 0.05 });
}

type ObjectsByLayer = Partial<Record<LayerId, Map<number, THREE.Object3D[]>>>;

function CameraRig({ objects }: { objects: React.RefObject<ObjectsByLayer> }) {
  const ref = useRef<CameraControls>(null);
  const camera = useThree((s) => s.camera);
  const focusTick = useStore((s) => s.focusTick);

  // On phones the info panel is a bottom sheet. Shift the rendered image up
  // by half the sheet height so the model stays centred in the visible part,
  // easing the change as the sheet is swiped up or down.
  const offset = useRef(0);
  const applied = useRef('');
  useFrame((state) => {
    const target = useStore.getState().sheetHeight / 2;
    const diff = target - offset.current;
    offset.current = Math.abs(diff) < 0.5 ? target : offset.current + diff * 0.2;
    const { width, height } = state.size;
    const key = `${offset.current.toFixed(1)}|${width}|${height}`;
    if (key === applied.current) return;
    applied.current = key;
    const cam = state.camera as THREE.PerspectiveCamera;
    if (offset.current < 0.5) cam.clearViewOffset();
    else cam.setViewOffset(width, height, 0, offset.current, width, height);
    cam.updateProjectionMatrix();
  });
  const resetTick = useStore((s) => s.resetTick);

  useEffect(() => {
    camera.layers.enable(NO_PICK_LAYER);
  }, [camera]);

  useEffect(() => goHome(ref.current, false), []);

  useEffect(() => {
    if (resetTick) goHome(ref.current, true);
  }, [resetTick]);

  useEffect(() => {
    if (!focusTick) return;
    let tries = 0;
    // the layer may still be loading: retry until its meshes exist
    const attempt = () => {
      const refs = highlighted(useStore.getState());
      if (!refs.length) return;
      const lists = refs.map((r) => objects.current?.[r.layer]?.get(r.pid));
      if (lists.some((l) => !l)) {
        if (tries++ < 100) setTimeout(attempt, 150);
        return;
      }
      const box = new THREE.Box3();
      for (const list of lists) for (const o of list!) box.expandByObject(o);
      const boxSize = box.getSize(new THREE.Vector3()).length();
      // on phones only the part above the info sheet is visible: add padding
      // so the selection fits in that smaller area
      const h = window.innerHeight;
      const sheetH = window.innerWidth <= 800 ? useStore.getState().sheetHeight || h * 0.58 : 0;
      const visible = Math.max(0.25, (h - sheetH) / h);
      const pad = Math.max(0.03, boxSize * (0.25 + (1 / visible - 1) * 0.35));
      ref.current?.fitToBox(box, true, { paddingTop: pad, paddingBottom: pad, paddingLeft: pad, paddingRight: pad });
    };
    attempt();
  }, [focusTick, objects]);

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={0.05}
      maxDistance={6}
      dollySpeed={0.6}
      smoothTime={0.35}
    />
  );
}

function Loader() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div className="loader">
      <div className="loader-bar">
        <div style={{ width: `${progress}%` }} />
      </div>
      <span>Loading 3D model… {Math.round(progress)}%</span>
    </div>
  );
}

export function Viewer() {
  const loaded = useStore((s) => s.loaded);

  const objects = useRef<ObjectsByLayer>({});
  const onObjects = useCallback((layer: LayerId, byPid: Map<number, THREE.Object3D[]>) => {
    objects.current[layer] = byPid;
  }, []);

  const down = useRef<{ x: number; y: number } | null>(null);

  return (
    <>
      <Canvas
        className="viewer"
        dpr={[1, 2]}
        camera={{ fov: 40, near: 0.01, far: 50, position: HOME_POSITION.toArray() }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY })}
        onPointerMissed={(e) => {
          const d = down.current;
          if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) useStore.getState().select(null);
        }}
      >
        <color attach="background" args={['#14171c']} />
        <hemisphereLight args={['#ffffff', '#3a3f4a', 1.1]} />
        <directionalLight position={[2, 3, 2.5]} intensity={1.6} />
        <directionalLight position={[-2.5, 1.5, -2]} intensity={0.7} />
        <directionalLight position={[0, -2, 1.5]} intensity={0.25} />
        {LAYERS.filter((l) => loaded.includes(l.id)).map((l) => (
          <Suspense key={l.id} fallback={null}>
            <LayerModel layer={l.id} onObjects={onObjects} />
          </Suspense>
        ))}
        <CameraRig objects={objects} />
      </Canvas>
      <Loader />
    </>
  );
}
