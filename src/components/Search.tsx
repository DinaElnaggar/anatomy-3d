import { useMemo, useRef, useState } from 'react';
import { useStore } from '../store';
import { LAYERS, displayName, type LayerId } from '../types';

interface Hit {
  layer: LayerId;
  pid: number;
  label: string;
  lower: string;
}

export function Search() {
  const index = useStore((s) => s.index);
  const select = useStore((s) => s.select);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const all = useMemo(() => {
    const list: Hit[] = [];
    for (const l of LAYERS) {
      index[l.id]?.parts.forEach((p, pid) => {
        const label = displayName(p);
        list.push({ layer: l.id, pid, label, lower: label.toLowerCase() });
      });
    }
    return list;
  }, [index]);

  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const hits = all.filter((h) => words.every((w) => h.lower.includes(w)));
    // names that start with the query first, then shorter names
    hits.sort((a, b) => {
      const as = a.lower.startsWith(words[0]) ? 0 : 1;
      const bs = b.lower.startsWith(words[0]) ? 0 : 1;
      return as - bs || a.label.length - b.label.length || a.label.localeCompare(b.label);
    });
    return hits.slice(0, 40);
  }, [q, all]);

  const choose = (h: Hit) => {
    select({ layer: h.layer, pid: h.pid }, true);
    setOpen(false);
    setQ('');
    inputRef.current?.blur();
  };

  return (
    <div className="search">
      <input
        ref={inputRef}
        type="search"
        placeholder="Search bones, muscles, nerves…"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) choose(results[0]);
          if (e.key === 'Escape') setOpen(false);
        }}
        aria-label="Search"
      />
      {open && q && (
        <ul className="results">
          {results.length === 0 && <li className="empty">No match</li>}
          {results.map((h) => (
            <li key={`${h.layer}/${h.pid}`}>
              <button onMouseDown={(e) => e.preventDefault()} onClick={() => choose(h)}>
                <span>{h.label}</span>
                <small className={`tag ${h.layer}`}>{LAYERS.find((l) => l.id === h.layer)?.label}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
