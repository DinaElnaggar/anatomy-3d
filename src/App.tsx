import { Suspense, lazy, useEffect, useState } from 'react';
import { About } from './components/About';
import { Controls } from './components/Controls';
import { InfoPanel } from './components/InfoPanel';
import { InstallButton } from './components/InstallButton';
import { Search } from './components/Search';
import { Viewer } from './components/Viewer';
import { useStore } from './store';
import { LAYERS, displayName, type LayerIndex } from './types';

// loaded on first use: the scan readers are large
const Scans = lazy(() => import('./components/Scans'));

function HoverLabel() {
  const name = useStore((s) => {
    const h = s.hovered;
    const p = h ? s.index[h.layer]?.parts[h.pid] : undefined;
    return p ? displayName(p) : null;
  });
  const [pos, setPos] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const onMove = (e: PointerEvent) => setPos({ x: e.clientX, y: e.clientY });
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);
  if (!name) return null;
  return (
    <div className="hover-label" style={{ left: pos.x + 14, top: pos.y + 14 }}>
      {name}
    </div>
  );
}

export default function App() {
  const setIndex = useStore((s) => s.setIndex);
  const layers = useStore((s) => s.layers);
  const toggleLayer = useStore((s) => s.toggleLayer);
  const resetView = useStore((s) => s.resetView);
  const [sheet, setSheet] = useState(false);
  const [about, setAbout] = useState(false);
  // once opened it stays mounted, so the scans are kept while looking at the body
  const [scans, setScans] = useState<'never' | 'open' | 'hidden'>('never');

  useEffect(() => {
    for (const l of LAYERS) {
      fetch(`/data/${l.id}.json`)
        .then((r) => r.json())
        .then((d: LayerIndex) => setIndex(l.id, d));
    }
  }, [setIndex]);

  return (
    <div className="app">
      <Viewer />
      <header className="topbar">
        <div className="brand">
          <img src="/icons/icon.svg" alt="" width={28} height={28} />
          <span>Anatomy 3D</span>
        </div>
        <Search />
        <div className="top-actions">
          <button className="install scans-open" onClick={() => setScans('open')} aria-label="My scans">
            <span aria-hidden>🩻</span>
            <span className="install-label">My scans</span>
          </button>
          <InstallButton />
          <button className="icon" onClick={resetView} title="Reset view" aria-label="Reset view">
            ⟲
          </button>
          <button className="icon" onClick={() => setAbout(true)} title="About" aria-label="About">
            ⓘ
          </button>
        </div>
      </header>

      <nav className="layer-pills">
        {LAYERS.map((l) => (
          <button
            key={l.id}
            className={layers[l.id].visible ? 'pill on' : 'pill'}
            onClick={() => toggleLayer(l.id)}
            aria-pressed={layers[l.id].visible}
          >
            <span className="dot" style={{ background: l.color }} />
            {l.label}
          </button>
        ))}
        <button className="pill settings" onClick={() => setSheet(true)} aria-label="More options">
          ⚙
        </button>
      </nav>

      <div className="side-panel">
        <Controls />
      </div>
      {sheet && (
        <div className="sheet-backdrop" onClick={() => setSheet(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <Controls onClose={() => setSheet(false)} />
          </div>
        </div>
      )}

      <InfoPanel />
      <HoverLabel />
      {scans !== 'never' && (
        <Suspense fallback={<div className="scans">Loading…</div>}>
          <Scans hidden={scans === 'hidden'} onHide={() => setScans('hidden')} />
        </Suspense>
      )}
      {about && <About onClose={() => setAbout(false)} />}
    </div>
  );
}
