import { useMemo, useRef, useState } from 'react';
import { GROUPS, type MuscleGroup } from '../groups';
import { useStore } from '../store';
import { LAYERS, displayName, type LayerId } from '../types';

interface Hit {
  layer: LayerId;
  pid: number;
  label: string;
  lower: string;
  group?: MuscleGroup;
}

const GROUP_HITS: Hit[] = GROUPS.map((g) => ({
  layer: g.layer,
  pid: -1,
  label: g.name,
  lower: [g.name, ...g.aliases].join(' | ').toLowerCase(),
  group: g,
}));

export function Search() {
  const index = useStore((s) => s.index);
  const select = useStore((s) => s.select);
  const selectGroup = useStore((s) => s.selectGroup);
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
    const groups = GROUP_HITS.filter((h) => words.every((w) => h.lower.includes(w)));
    const hits = all.filter((h) => words.every((w) => h.lower.includes(w)));
    // names that start with the query first, then shorter names
    hits.sort((a, b) => {
      const as = a.lower.startsWith(words[0]) ? 0 : 1;
      const bs = b.lower.startsWith(words[0]) ? 0 : 1;
      return as - bs || a.label.length - b.label.length || a.label.localeCompare(b.label);
    });
    return [...groups, ...hits].slice(0, 40);
  }, [q, all]);

  const choose = (h: Hit) => {
    if (h.group) selectGroup(h.group);
    else select({ layer: h.layer, pid: h.pid }, true);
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
            <li key={h.group ? `group/${h.group.id}` : `${h.layer}/${h.pid}`}>
              <button onMouseDown={(e) => e.preventDefault()} onClick={() => choose(h)}>
                <span>{h.label}</span>
                {h.group ? (
                  <small className="tag group">Muscle group</small>
                ) : (
                  <small className={`tag ${h.layer}`}>{LAYERS.find((l) => l.id === h.layer)?.label}</small>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
