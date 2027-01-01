export function About({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
        <h2>About Anatomy 3D</h2>
        <p>
          An interactive 3D atlas of the human skeleton, joints, muscles, nervous system and organs. Drag to rotate, pinch or scroll
          to zoom, two-finger drag (or right-drag) to pan, and tap a structure to learn about it.
        </p>
        <h3>How to use</h3>
        <ul>
          <li>Turn layers on and off, and make them see-through with the sliders.</li>
          <li>Tap a part to highlight it and read its description. Tap empty space to clear.</li>
          <li>“Show only this” hides everything else.</li>
          <li>Search a muscle group, such as “hip flexors” or “rotator cuff”, to highlight all its muscles at once.</li>
          <li>
            “My scans” turns your own CT or MRI files into a 3D view, and shows the parts named in your report on the
            body. Your files never leave your device.
          </li>
          <li>Install it on your phone with the “Install app” button at the top.</li>
        </ul>
        <h3>Credits &amp; licence</h3>
        <ul className="credits">
          <li>
            3D models: <a href="https://www.z-anatomy.com" target="_blank" rel="noreferrer">Z-Anatomy</a>, the open
            source atlas of anatomy (CC BY-SA 4.0), via the{' '}
            <a href="https://github.com/LluisV/Z-Anatomy" target="_blank" rel="noreferrer">Z-Anatomy PC project</a>.
          </li>
          <li>Based on BodyParts3D, © The Database Center for Life Science (CC BY-SA 2.1 Japan).</li>
          <li>
            Also includes adapted models: “Brainder” and “White matter” (University of Washington), “Cranial Nerves
            and Foramina” (University of Dundee, CAHID, CC BY 4.0) and “Anatomy of the Inner Ear” (University of Dundee
            School of Medicine, CC BY-NC-SA 4.0) and “Kidney” (lissiecowley, CC BY-NC 4.0).
          </li>
          <li>
            Descriptions: adapted from <a href="https://en.wikipedia.org" target="_blank" rel="noreferrer">Wikipedia</a>{' '}
            (CC BY-SA 4.0) as collected by Z-Anatomy.
          </li>
          <li>The models and texts in this app are shared under CC BY-SA 4.0. The app's source code is MIT licensed.</li>
        </ul>
        <p className="muted">For education only. Not a substitute for professional medical advice.</p>
      </div>
    </div>
  );
}
