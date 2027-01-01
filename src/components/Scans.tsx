import { useMemo, useState, type ChangeEvent } from 'react';
import { findMentions, type Mention } from '../report';
import { readFiles, type Loaded } from '../scanFiles';
import { useStore } from '../store';
import { ScanView } from './ScanView';

const EMPTY: Loaded = { series: [], pictures: [], reports: [], problems: [] };

/** The user's own scans and report. Loaded only when opened; nothing is uploaded or stored. */
export default function Scans({ hidden, onHide }: { hidden: boolean; onHide: () => void }) {
  const index = useStore((s) => s.index);
  const select = useStore((s) => s.select);
  const selectGroup = useStore((s) => s.selectGroup);
  const [data, setData] = useState<Loaded>(EMPTY);
  const [report, setReport] = useState('');
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState(0);
  const mentions = useMemo(() => findMentions(report, index), [report, index]);

  const load = async (list: FileList | null) => {
    if (!list?.length || busy) return;
    const files = [...list];
    setBusy(true);
    const next = await readFiles(files);
    setBusy(false);
    setData((d) => ({
      series: [...next.series, ...d.series],
      pictures: [...next.pictures, ...d.pictures],
      reports: [],
      problems: next.problems,
    }));
    if (next.series.length) setCurrent(0);
    if (next.reports.length) setReport((r) => [r, ...next.reports].filter(Boolean).join('\n\n'));
  };

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    load(e.target.files);
    e.target.value = ''; // so the same file can be chosen again
  };

  const clear = () => {
    data.pictures.forEach((p) => URL.revokeObjectURL(p.url));
    setData(EMPTY);
    setReport('');
  };

  const show = (name: string, list: Mention[]) => {
    const refs = list.flatMap((m) => m.refs);
    if (refs.length === 1) select(refs[0]);
    else {
      const members = [...new Set(refs.map((r) => index[r.layer]!.parts[r.pid].name))];
      const summary = ['Named in your report. This does not mean that something is wrong with them: read the report.'];
      selectGroup({ id: 'report', name, aliases: [], layer: refs[0].layer, members, summary }, refs);
    }
    onHide();
  };

  const series = data.series[current];
  return (
    <section
      className="scans"
      hidden={hidden}
      aria-label="My scans"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        load(e.dataTransfer.files);
      }}
    >
      <header>
        <h2>My scans</h2>
        {(series || data.pictures.length > 0 || report) && <button onClick={clear}>Clear</button>}
        <button className="icon" onClick={onHide} aria-label="Close">
          ✕
        </button>
      </header>

      <div className="scans-body">
        <div className="scans-main">
          <div className="pickers">
            <label className="pick">
              {busy ? 'Reading…' : '＋ Add files'}
              <input type="file" multiple disabled={busy} onChange={pick} />
            </label>
            <label className="pick alt">
              Add a folder or CD
              <input
                type="file"
                multiple
                disabled={busy}
                ref={(el) => el?.setAttribute('webkitdirectory', '')}
                onChange={pick}
              />
            </label>
          </div>
          <p className="muted">🔒 Your files stay on this device. Nothing is uploaded or saved.</p>
          {data.problems.map((p) => (
            <p key={p} className="note" role="alert">
              {p}
            </p>
          ))}
          {!series && data.pictures.length === 0 && (
            <ul className="scan-help">
              <li>
                <b>CT or MRI:</b> add all the original files (DICOM: a folder, a CD or a .zip). They become a 3D model of
                your own body. Ask the scan centre for the “DICOM files” if you only have prints.
              </li>
              <li>
                <b>X-ray, or a photo of a scan:</b> shown as a picture. One flat image has no depth, so it cannot become a
                true 3D model.
              </li>
              <li>
                <b>Report:</b> add the PDF or paste the text. The bones, joints, muscles, nerves and organs it names are
                shown on the 3D body.
              </li>
            </ul>
          )}
          {data.series.length > 1 && (
            <div className="chips">
              {data.series.map((s, i) => (
                <button key={i} className={i === current ? 'chip active' : 'chip'} onClick={() => setCurrent(i)}>
                  {i + 1}. {s.name}
                </button>
              ))}
            </div>
          )}
          {series && <ScanView key={`${series.file.name}/${series.file.size}/${current}`} series={series} />}
          {data.pictures.map((p) => (
            <figure key={p.url}>
              <img src={p.url} alt={p.name} />
              <figcaption className="muted">{p.name}: a flat picture, shown as it is.</figcaption>
            </figure>
          ))}
        </div>

        <div className="scans-report">
          <h3>My report</h3>
          <textarea
            value={report}
            onChange={(e) => setReport(e.target.value)}
            placeholder="Paste the text of your report here (in English), or add the PDF."
            aria-label="Report text"
          />
          {report && mentions.length === 0 && (
            <p className="muted">Nothing from the 3D body was found in this text.</p>
          )}
          {mentions.length > 0 && (
            <>
              <button className="install" onClick={() => show('In my report', mentions)}>
                Show all {mentions.length} on the 3D body
              </button>
              <ul className="mentions">
                {mentions.map((m) => (
                  <li key={m.label}>
                    <button onClick={() => show(m.label, [m])}>
                      <b>{m.label}</b>
                      <span className="muted">“{m.sentence}”</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="muted">
            The app finds names in the report, on a standard body. It does not read your scans, find disease or replace
            your doctor. The 3D body is a standard adult male: it has no uterus, ovaries or breasts, and no blood vessels
            or lymph nodes yet.
          </p>
        </div>
      </div>
    </section>
  );
}
