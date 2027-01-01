import { NVImage, Niivue, SHOW_RENDER } from '@niivue/niivue';
import { useEffect, useRef, useState } from 'react';

export interface Series {
  file: File;
  name: string;
  modality?: string;
}

/** CT numbers mean the same on every scanner, so tissues can be picked by value. */
const CT_LOOKS = [
  { label: 'Bones', map: 'ct_bones', min: 180, max: 1000 },
  { label: 'Muscles & organs', map: 'ct_soft_tissue', min: -100, max: 350 },
  { label: 'Skin', map: 'ct_surface', min: -600, max: 300 },
];
const GREY = { label: 'Grey', map: 'gray', min: NaN, max: NaN };

interface Info {
  ct: boolean;
  /** An X-ray, or a single slice: there is no depth to show. */
  flat: boolean;
  slices: number;
  gap: number;
}

export function ScanView({ series }: { series: Series }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nvRef = useRef<Niivue | null>(null);
  const range = useRef<[number, number]>([0, 1]);
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState(false);
  const [look, setLook] = useState(GREY);
  const [slices, setSlices] = useState(false);
  const [cut, setCut] = useState(0);
  const [hide, setHide] = useState(0);
  const [recording, setRecording] = useState(false);

  // one viewer per series: the parent sets `key`, so this runs once
  useEffect(() => {
    let gone = false;
    // a fresh canvas each time: once its WebGL context is given back (below) a canvas
    // cannot be used again, and React's StrictMode runs this effect twice in development
    const canvas = document.createElement('canvas');
    boxRef.current!.prepend(canvas);
    canvasRef.current = canvas;
    const nv = new Niivue({
      backColor: [0.08, 0.09, 0.11, 1],
      clipPlaneColor: [0, 0, 0, 0],
      show3Dcrosshair: false,
      isOrientCube: true,
      // as on a doctor's screen: the patient's right is on the left
      isRadiologicalConvention: true,
      loadingText: '',
    });
    nvRef.current = nv;
    (async () => {
      await nv.attachToCanvas(canvas);
      if (gone) return;
      const vol = await NVImage.loadFromFile({ file: series.file, name: series.file.name });
      if (gone) return;
      nv.addVolume(vol);
      const dims = vol.hdr!.dims;
      const flat = dims[3] < 5;
      const ct = series.modality ? series.modality === 'CT' : vol.global_min! < -500;
      range.current = [vol.cal_min!, vol.cal_max!];
      if (flat) nv.setCrosshairWidth(0);
      nv.setSliceType(flat ? nv.sliceTypeAxial : nv.sliceTypeRender);
      nv.setRenderAzimuthElevation(160, 10);
      if (ct && !flat) setLook(CT_LOOKS[0]);
      setInfo({ ct, flat, slices: dims[3], gap: vol.hdr!.pixDims[3] });
    })().catch((e) => {
      if (gone) return; // closed while it was still starting
      console.error(e);
      setError(true);
    });
    return () => {
      gone = true;
      nv.cleanup();
      // browsers allow only a few WebGL contexts: give this one back now
      nv.gl?.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
      canvasRef.current = null;
    };
  }, [series]);

  useEffect(() => {
    const nv = nvRef.current;
    const vol = nv?.volumes[0];
    if (!info || !nv || !vol) return;
    const [min, max] = Number.isNaN(look.min) ? range.current : [look.min, look.max];
    vol.colormap = look.map;
    vol.cal_min = min + (max - min) * hide * 0.9;
    vol.cal_max = max;
    nv.updateGLVolume();
  }, [info, look, hide]);

  useEffect(() => {
    const nv = nvRef.current;
    if (!info || info.flat || !nv) return;
    nv.opts.multiplanarShowRender = SHOW_RENDER.ALWAYS;
    nv.setSliceType(slices ? nv.sliceTypeMultiplanar : nv.sliceTypeRender);
    // depth 2 is outside the scan (no cut); 0.5 to -0.5 goes front to back
    nv.setClipPlane([cut ? 0.5 - cut : 2, 180, 0]);
  }, [info, slices, cut]);

  /** Turn the model once around and save it as a video. */
  const saveVideo = async () => {
    const nv = nvRef.current!;
    const type = ['video/mp4', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(canvasRef.current!.captureStream(30), { mimeType: type, videoBitsPerSecond: 8e6 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    const stopped = new Promise((r) => (rec.onstop = r));
    setSlices(false);
    setRecording(true);
    nv.setSliceType(nv.sliceTypeRender);
    const { renderAzimuth, renderElevation } = nv.scene;
    rec.start();
    const start = performance.now();
    await new Promise<void>((done) => {
      const frame = () => {
        const t = Math.min(1, (performance.now() - start) / 8000);
        nv.setRenderAzimuthElevation(renderAzimuth + t * 360, renderElevation);
        if (t < 1 && canvasRef.current) requestAnimationFrame(frame);
        else done();
      };
      frame();
    });
    rec.stop();
    await stopped;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(chunks, { type }));
    a.download = `my-scan-3d.${type === 'video/mp4' ? 'mp4' : 'webm'}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    setRecording(false);
  };

  return (
    <div className="scan-view">
      <div className="scan-canvas" ref={boxRef}>
        {!info && <p className="scan-status">{error ? 'This scan could not be shown.' : 'Building the 3D view…'}</p>}
      </div>
      {info?.flat && (
        <p className="note">
          This is a flat image (an X-ray or a single slice). It has no depth information, so it cannot become a true 3D
          model.
        </p>
      )}
      {info && !info.flat && (
        <div className="scan-tools">
          <div className="chips">
            <button className={slices ? 'chip' : 'chip active'} disabled={recording} onClick={() => setSlices(false)}>
              3D
            </button>
            <button className={slices ? 'chip active' : 'chip'} disabled={recording} onClick={() => setSlices(true)}>
              3D + slices
            </button>
            {info.ct &&
              [...CT_LOOKS, GREY].map((l) => (
                <button
                  key={l.label}
                  className={look === l ? 'chip active' : 'chip'}
                  onClick={() => {
                    setLook(l);
                    setHide(0);
                  }}
                >
                  {l.label}
                </button>
              ))}
            {'MediaRecorder' in window && (
              <button className="chip" disabled={recording} onClick={saveVideo}>
                {recording ? 'Recording…' : '🎥 Save video'}
              </button>
            )}
          </div>
          <label className="slider">
            Cut into it
            <input type="range" min={0} max={1} step={0.01} value={cut} onChange={(e) => setCut(+e.target.value)} />
          </label>
          <label className="slider">
            Hide darker tissue
            <input type="range" min={0} max={1} step={0.01} value={hide} onChange={(e) => setHide(+e.target.value)} />
          </label>
          <p className="muted">
            Built from your {info.slices} slices, {info.gap.toFixed(1)} mm apart.
            {info.gap >= 3 && ' The slices are far apart, so the 3D shape looks stepped.'}
          </p>
        </div>
      )}
    </div>
  );
}
