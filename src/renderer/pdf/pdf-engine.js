/**
 * PDF Engine — wraps PDF.js for page rendering in Electron renderer.
 * Uses pdfjs-dist v4 ESM build with dynamic import.
 * PDF.js worker is disabled (fake worker) for simplicity in Electron.
 */
window.PDFEngine = (() => {
  let pdfLib = null;
  let currentDoc = null;
  let renderTask = null;
  let _initPromise = null;

  async function ensureInit() {
    if (pdfLib) return;
    if (_initPromise) return _initPromise;

    _initPromise = (async () => {
      const mod = await import('../../../node_modules/pdfjs-dist/legacy/build/pdf.mjs');
      pdfLib = mod;
      // Use the worker from the same package
      pdfLib.GlobalWorkerOptions.workerSrc = new URL(
        '../../../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
        import.meta.url
      ).href;
    })();

    return _initPromise;
  }

  return {
    async loadDocument(filePath) {
      await ensureInit();

      const buffer = await window.api.files.readPdf(filePath);
      if (!buffer) throw new Error('Could not read PDF file');

      if (currentDoc) {
        currentDoc.destroy();
        currentDoc = null;
      }

      const uint8 = new Uint8Array(buffer);
      const loadingTask = pdfLib.getDocument({ data: uint8 });
      currentDoc = await loadingTask.promise;
      return currentDoc.numPages;
    },

    async renderPage(pageNum, canvas, scale = 1.0) {
      if (!currentDoc) throw new Error('No document loaded');
      if (renderTask) {
        renderTask.cancel();
        renderTask = null;
      }

      const page = await currentDoc.getPage(pageNum);
      const dpr = window.devicePixelRatio || 1;
      const viewport = page.getViewport({ scale: scale * dpr });

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
      canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      renderTask = page.render({ canvasContext: ctx, viewport });
      try {
        await renderTask.promise;
      } catch (e) {
        if (e.name !== 'RenderingCancelledException') throw e;
      }
      renderTask = null;
    },

    getNumPages() {
      return currentDoc ? currentDoc.numPages : 0;
    },

    destroy() {
      if (renderTask) { renderTask.cancel(); renderTask = null; }
      if (currentDoc) { currentDoc.destroy(); currentDoc = null; }
      pdfLib = null;
      _initPromise = null;
    },
  };
})();
