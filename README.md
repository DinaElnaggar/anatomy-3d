# Anatomy 3D

An interactive 3D atlas of the human body, built for the web and installable on
phones as an app (PWA).

- **Five layers:** skeleton, joints (discs, menisci, ligaments), muscles, nervous
  system and organs. Turn each on or off and make it see-through. The body is a
  standard adult male.
- **Rotate, zoom, pan:** drag, pinch or scroll, two-finger drag or right-drag.
- **Tap any structure** to highlight it and read about it: structure, nerve
  supply, blood supply, function and clinical notes. "Show only this" hides
  everything else.
- **Search** across about 2,000 named structures, plus **muscle groups** such
  as hip flexors, quadriceps, hamstrings and rotator cuff. Choosing a group
  highlights all its muscles together (see `src/groups.ts` to add more).
- **My scans:** open your own CT or MRI (DICOM folder, CD or .zip, or NIfTI) as
  a 3D view you can turn, cut into and save as a video. X-rays and photos are
  shown flat, because one image has no depth. Add or paste a report and the
  bones, joints, muscles, nerves and organs it names light up on the body. Files are read on
  the device and never uploaded.
- **Region filter:** head & neck, trunk, upper limb, lower limb.
- **Works offline** after the first visit, and installs to the home screen.

## Run it locally

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173).

```bash
npm run build     # production build in dist/
npm run preview   # serve the production build
npm test          # check how reports are read
```

## Deploy on Vercel

1. Sign in at [vercel.com](https://vercel.com) with your GitHub account.
2. **Add New… → Project**, then pick this repository and click **Import**.
3. Leave the defaults (Framework: Vite, Build: `npm run build`, Output: `dist`)
   and click **Deploy**.

Every push to `main` deploys again automatically.

## Install on a phone

Open the deployed site and tap **Install app** in the header. If your browser
has no install prompt (for example Safari on iPhone), the button shows these
steps instead:

- **Android (Chrome):** menu ⋮, then **Install app** or **Add to Home screen**.
- **iPhone (Safari):** Share, then **Add to Home Screen**.

## Project layout

```
public/models/*.glb   compressed 3D models (one per layer)
public/data/*.json    list of parts per layer (name, side, kind, region)
public/desc/*.json    one description per structure
scripts/              build scripts that make the three folders above
src/                  React + Three.js app
```

## Rebuilding the models and descriptions

The files in `public/models`, `public/data` and `public/desc` are already built
and committed. To rebuild them from the original Z-Anatomy files:

```bash
git clone --depth 1 https://github.com/LluisV/Z-Anatomy ../z-anatomy
node scripts/build-models.mjs ../z-anatomy/Resources/Models/FBX
node scripts/build-descriptions.mjs ../z-anatomy/Resources/Descriptions/OriginalDescriptions
```

`build-models.mjs` converts the FBX files to glTF, keeps only real anatomical
parts (drops labels and helper meshes), bakes left/right mirroring into the
geometry, simplifies the meshes, colours them by tissue type, assigns body
regions and compresses the result with meshopt. `build-descriptions.mjs`
matches each part to its description and splits it into sections.

## Credits and licences

- **3D models:** [Z-Anatomy](https://www.z-anatomy.com), the open source atlas
  of anatomy (CC BY-SA 4.0), from the
  [Z-Anatomy PC project](https://github.com/LluisV/Z-Anatomy) by Lluís Vinent
  Juanico.
- Based on **BodyParts3D**, © The Database Center for Life Science
  (CC BY-SA 2.1 Japan).
- Z-Anatomy also includes these adapted models: "Brainder" and "White matter"
  (University of Washington); "Cranial Nerves and Foramina" (University of
  Dundee, CAHID, CC BY 4.0); "Anatomy of the Inner Ear" (University of Dundee
  School of Medicine, **CC BY-NC-SA 4.0**, non-commercial); "Kidney"
  (lissiecowley, **CC BY-NC 4.0**, non-commercial).
- **Descriptions:** adapted from [Wikipedia](https://en.wikipedia.org)
  (CC BY-SA 4.0), as collected by Z-Anatomy.

- **Scan viewer:** [NiiVue](https://github.com/niivue/niivue) and
  [dcm2niix](https://github.com/rordenlab/dcm2niix) (BSD-2-Clause);
  [PDF.js](https://github.com/mozilla/pdf.js) (Apache-2.0).

The models and texts in `public/models`, `public/data` and `public/desc` are
shared under **CC BY-SA 4.0**; see [`ATTRIBUTION.md`](ATTRIBUTION.md). The
source code (everything else) is under the [MIT licence](LICENSE).

For education only. Not a substitute for professional medical advice.
