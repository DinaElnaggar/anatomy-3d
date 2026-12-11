import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { LAYERS, REGIONS, displayName, type Description } from '../types';

// Sections most useful to students are opened by default.
const KEY_SECTIONS = /^(structure|origin|insertion|nerve supply|innervation|blood supply|function|actions?|course|branches|articulations?|attachments?|relations)$/i;

export function InfoPanel() {
  const selected = useStore((s) => s.selected);
  const part = useStore((s) => (s.selected ? s.index[s.selected.layer]?.parts[s.selected.pid] : undefined));
  const hideOthers = useStore((s) => s.hideOthers);
  const setHideOthers = useStore((s) => s.setHideOthers);
  const select = useStore((s) => s.select);
  const [desc, setDesc] = useState<Description | null>(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    setDesc(null);
    if (!part?.desc) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/desc/${part.desc}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => !cancelled && setDesc(d))
      .catch(() => !cancelled && setDesc(null))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [part?.desc]);

  useEffect(() => setExpanded(true), [selected?.layer, selected?.pid]);

  if (!selected || !part) return null;
  const layer = LAYERS.find((l) => l.id === selected.layer)!;
  const region = REGIONS.find((r) => r.id === part.region)?.label;

  return (
    <aside className={expanded ? 'info' : 'info collapsed'}>
      <header>
        <button className="grab" onClick={() => setExpanded(!expanded)} aria-label={expanded ? 'Collapse' : 'Expand'}>
          <span />
        </button>
        <div className="title">
          <h2>{displayName(part)}</h2>
          <div className="meta">
            <span className={`tag ${layer.id}`}>{layer.label}</span>
            <span className="tag">{part.kind}</span>
            {region && <span className="tag">{region}</span>}
          </div>
        </div>
        <button className="icon" onClick={() => select(null)} aria-label="Close">
          ✕
        </button>
      </header>
      <div className="actions">
        <button onClick={() => select(selected, true)}>🔍 Zoom to</button>
        <button className={hideOthers ? 'on' : ''} onClick={() => setHideOthers(!hideOthers)}>
          {hideOthers ? '👁 Show others' : '◎ Show only this'}
        </button>
      </div>
      <div className="body">
        {part.groups.length > 0 && <p className="path">{[...part.groups].reverse().join(' › ')}</p>}
        {part.descOf && (
          <p className="note">
            No separate article for this part. Showing the description of <b>{part.descOf}</b>.
          </p>
        )}
        {loading && <p className="muted">Loading description…</p>}
        {!loading && !desc && <p className="muted">No description available yet.</p>}
        {desc && (
          <>
            {desc.intro.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            <Sections desc={desc} />
            {desc.source && (
              <p className="source">
                Text adapted from{' '}
                <a href={desc.source} target="_blank" rel="noreferrer">
                  Wikipedia
                </a>{' '}
                via Z-Anatomy (CC BY-SA). For education only, not medical advice.
              </p>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

function Sections({ desc }: { desc: Description }) {
  // group subsections under their top-level section
  const groups: { h: string; items: { h: string | null; p: string[] }[] }[] = [];
  for (const s of desc.sections) {
    if (s.l <= 2 || !groups.length) groups.push({ h: s.h, items: [{ h: null, p: s.p }] });
    else groups[groups.length - 1].items.push({ h: s.h, p: s.p });
  }
  return (
    <>
      {groups
        .filter((g) => g.items.some((i) => i.p.length))
        .map((g, gi) => (
          <details key={gi} open={KEY_SECTIONS.test(g.h) || g.items.some((i) => i.h && KEY_SECTIONS.test(i.h))}>
            <summary>{g.h}</summary>
            {g.items.map((it, ii) => (
              <div key={ii}>
                {it.h && it.p.length > 0 && <h4>{it.h}</h4>}
                {it.p.map((p, pi) => (
                  <p key={pi}>{p}</p>
                ))}
              </div>
            ))}
          </details>
        ))}
    </>
  );
}
