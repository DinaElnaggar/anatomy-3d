import { unzipSync } from 'fflate';
import type { Series } from './components/ScanView';

export interface Loaded {
  series: Series[];
  pictures: { name: string; url: string }[];
  reports: string[];
  problems: string[];
}

const ext = (f: File) => f.name.toLowerCase().match(/\.(nii\.gz|[a-z0-9]+)$/)?.[1] ?? '';

/** Scans often come as one zip file: open it in place. */
async function unzip(files: File[]): Promise<File[]> {
  const out: File[] = [];
  for (const f of files) {
    if (ext(f) !== 'zip') {
      out.push(f);
      continue;
    }
    for (const [path, data] of Object.entries(unzipSync(new Uint8Array(await f.arrayBuffer())))) {
      // the same file name is often used again in each folder, so keep the path
      if (data.length) out.push(new File([data as Uint8Array<ArrayBuffer>], path.replaceAll('/', '_')));
    }
  }
  return out;
}

async function pdfText(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await task.promise;
    let text = '';
    for (let n = 1; n <= pdf.numPages; n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent();
      for (const i of items) if ('str' in i) text += i.str + (i.hasEOL ? '\n' : '');
      text += '\n';
    }
    return text.trim();
  } finally {
    await task.destroy();
  }
}

async function dicomSeries(files: File[]): Promise<Series[]> {
  const { convert } = await import('@niivue/dcm2niix');
  const { series } = await convert(files);
  return series.map((s) => ({
    file: s.image,
    name: String(s.json?.SeriesDescription ?? s.json?.ProtocolName ?? s.json?.Modality ?? 'Scan'),
    modality: s.json?.Modality as string | undefined,
  }));
}

/** Sort whatever the user picked into scans, pictures and reports. Everything stays on the device. */
export async function readFiles(picked: File[]): Promise<Loaded> {
  const res: Loaded = { series: [], pictures: [], reports: [], problems: [] };
  const attempt = async (name: string, fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      console.error(e);
      res.problems.push(`Could not read ${name}.`);
    }
  };

  let files: File[] = [];
  await attempt('the zip file', async () => void (files = await unzip(picked)));

  const dicom: File[] = [];
  for (const f of files) {
    const e = ext(f);
    if (/^(nii|nii\.gz|nrrd|mha)$/.test(e)) res.series.push({ file: f, name: f.name });
    else if (/^(jpe?g|png|webp|gif|bmp)$/.test(e)) res.pictures.push({ name: f.name, url: URL.createObjectURL(f) });
    else if (e === 'txt') res.reports.push(await f.text());
    else if (e === 'pdf')
      await attempt(f.name, async () => {
        const text = await pdfText(f);
        if (text) res.reports.push(text);
        else res.problems.push(`${f.name} is a scanned picture with no text in it. Paste the report text instead.`);
      });
    // DICOM files often have no extension, so try everything that is not a known other type
    else if (!/^(exe|dll|inf|html?|js|css|xml|ini|docx?|heic|mp4|mov)$/.test(e)) dicom.push(f);
    else if (/^(docx?|heic)$/.test(e)) res.problems.push(`${f.name}: this file type is not supported.`);
  }
  if (dicom.length)
    await attempt('the scan files', async () => {
      const series = await dicomSeries(dicom);
      if (!series.length) res.problems.push('No CT, MRI or X-ray images were found in the other files.');
      // biggest first: usually the most detailed series
      res.series.push(...series.sort((a, b) => b.file.size - a.file.size));
    });
  return res;
}
