import { useEffect, useState } from 'react';
import { GROUPS } from '../groups';
import { useStore } from '../store';
import { LAYERS, REGIONS, displayName, type Description } from '../types';

// Sections most useful to students are opened by default.
const KEY_SECTIONS = /^(structure|origin|insertion|nerve supply|innervation|blood supply|function|actions?|course|branches|articulations?|attachments?|relations)$/i;

export function InfoPanel() {
  const selected = useStore((s) => s.selected);
  const group = useStore((s) => s.group);
  const index = useStore((s) => s.index);
  const part = selected ? index[selected.layer]?.parts[selected.pid] : undefined;
  const hideOthers = useStore((s) => s.hideOthers);
  const setHideOthers = useStore((s) => s.setHideOthers);
  const select = useStore((s) => s.select);
  const selectGroup = useStore((s) => s.selectGroup);
  const [desc, setDesc] = useState<Description | null>(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const descSlug = part ? part.desc : group?.def.desc;

  useEffect(() => {
    setDesc(null);
    if (!descSlug) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/desc/${descSlug}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => !cancelled && setDesc(d))
      .catch(() => !cancelled && setDesc(null))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [descSlug]);

  useEffect(() => setExpanded(true), [selected?.layer, selected?.pid, group?.def.id]);

  if (!part && !group) return null;
  const layerId = part ? selected!.layer : group!.def.layer;
  const layer = LAYERS.find((l) => l.id === layerId)!;
  const region = part ? REGIONS.find((r) => r.id === part.region)?.label : undefined;
  // members of the group, one entry per name (both sides share the entry)
  const members = group
    ? group.def.members.map((name) => ({
        name,
        ref: group.refs.find((r) => index[r.layer]?.parts[r.pid]?.name === name),
      }))
    : [];
  // groups this part belongs to
  const partGroups = part ? GROUPS.filter((g) => g.layer === layerId && g.members.includes(part.name)) : [];

  return (
    <aside className={expanded ? 'info' : 'info collapsed'}>
      <header>
        <button className="grab" onClick={() => setExpanded(!expanded)} aria-label={expanded ? 'Collapse' : 'Expand'}>
          <span />
        </button>
        <div className="title">
          <h2>{part ? displayName(part) : group!.def.name}</h2>
          <div className="meta">
            <span className={`tag ${layer.id}`}>{layer.label}</span>
            {part ? <span className="tag">{part.kind}</span> : <span className="tag group">Muscle group</span>}
            {region && <span className="tag">{region}</span>}
          </div>
        </div>
        <button className="icon" onClick={() => select(null)} aria-label="Close">
          ✕
        </button>
      </header>
      <div className="actions">
        <button onClick={() => (part ? select(selected, true) : selectGroup(group!.def))}>🔍 Zoom to</button>
        <button className={hideOthers ? 'on' : ''} onClick={() => setHideOthers(!hideOthers)}>
          {hideOthers ? '👁 Show others' : part ? '◎ Show only this' : '◎ Show only these'}
        </button>
      </div>
      <div className="body">
        {part && part.groups.length > 0 && <p className="path">{[...part.groups].reverse().join(' › ')}</p>}
        {partGroups.length > 0 && (
          <p className="member-of">
            Part of:{' '}
            {partGroups.map((g) => (
              <button key={g.id} className="chip" onClick={() => selectGroup(g)}>
                {g.name}
              </button>
            ))}
          </p>
        )}
        {group && (
          <>
            {group.def.summary.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            <h4>Muscles in this group</h4>
            <ul className="members">
              {members.map((m) => (
                <li key={m.name}>
                  <button disabled={!m.ref} onClick={() => m.ref && select(m.ref, true)}>
                    {m.name}
                  </button>
                </li>
              ))}
            </ul>
            <p className="source">Group summary written for this app; not yet reviewed by a medical professional.</p>
          </>
        )}
        {part?.descOf && (
          <p className="note">
            No separate article for this part. Showing the description of <b>{part.descOf}</b>.
          </p>
        )}
        {loading && <p className="muted">Loading description…</p>}
        {part && !loading && !desc && <p className="muted">No description available yet.</p>}
        {desc && (
          <>
            {group && <h4 className="article-title">Full article</h4>}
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
