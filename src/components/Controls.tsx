import { useStore } from '../store';
import { LAYERS, REGIONS } from '../types';

export function Controls({ onClose }: { onClose?: () => void }) {
  const layers = useStore((s) => s.layers);
  const toggleLayer = useStore((s) => s.toggleLayer);
  const setOpacity = useStore((s) => s.setOpacity);
  const region = useStore((s) => s.region);
  const setRegion = useStore((s) => s.setRegion);
  const showOptional = useStore((s) => s.showOptional);
  const setShowOptional = useStore((s) => s.setShowOptional);

  return (
    <div className="controls">
      {onClose && (
        <button className="sheet-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
      )}
      <h3>Layers</h3>
      {LAYERS.map((l) => (
        <div key={l.id} className="layer-row">
          <label className="switch">
            <input type="checkbox" checked={layers[l.id].visible} onChange={() => toggleLayer(l.id)} />
            <span className="dot" style={{ background: l.color }} />
            {l.label}
          </label>
          <div className="slider">
            <span title="See-through">◐</span>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={layers[l.id].opacity}
              disabled={!layers[l.id].visible}
              onChange={(e) => setOpacity(l.id, Number(e.target.value))}
              aria-label={`${l.label} opacity`}
            />
            <span className="pct">{Math.round(layers[l.id].opacity * 100)}%</span>
          </div>
        </div>
      ))}
      <label className="check">
        <input type="checkbox" checked={showOptional} onChange={(e) => setShowOptional(e.target.checked)} />
        Show coverings (fasciae, bursae, joint capsules, pleura)
      </label>

      <h3>Region</h3>
      <div className="chips">
        {REGIONS.map((r) => (
          <button key={r.id} className={region === r.id ? 'chip active' : 'chip'} onClick={() => setRegion(r.id)}>
            {r.label}
          </button>
        ))}
      </div>
    </div>
  );
}
