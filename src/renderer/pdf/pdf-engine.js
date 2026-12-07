/**
 * PDF Engine — wraps PDF.js for page rendering in Electron renderer.
 * Uses pdfjs-dist v4 ESM build with dynamic import.
 * PDF.js worker is disabled (fake worker) for simplicity in Electron.
 */
window.PDFEngine = (() => {
  let pdfLib = null;
  let currentDoc = null;
  const canvasTasks = new WeakMap();
  let _initPromise = null;
  const _thumbCache = new Map();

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

    async renderPage(pageNum, canvas, scale = 1.0, textLayerEl = null) {
      if (!currentDoc) throw new Error('No document loaded');
      const prevTask = canvasTasks.get(canvas);
      if (prevTask) {
        try { prevTask.cancel(); } catch {}
        canvasTasks.delete(canvas);
      }

      const page = await currentDoc.getPage(pageNum);
      const dpr = window.devicePixelRatio || 1;
      const cssViewport = page.getViewport({ scale });
      const viewport = page.getViewport({ scale: scale * dpr });

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(cssViewport.width)}px`;
      canvas.style.height = `${Math.floor(cssViewport.height)}px`;

      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const task = page.render({ canvasContext: ctx, viewport });
      canvasTasks.set(canvas, task);
      try {
        await task.promise;
      } catch (e) {
        if (e.name !== 'RenderingCancelledException') throw e;
      } finally {
        if (canvasTasks.get(canvas) === task) {
          canvasTasks.delete(canvas);
        }
      }

      if (textLayerEl && pdfLib?.TextLayer) {
        await this.renderTextLayer(page, textLayerEl, cssViewport);
      }
    },

    async renderTextLayer(page, container, viewport) {
      if (!container || !pdfLib?.TextLayer) return;
      container.innerHTML = '';
      container.style.width = `${Math.floor(viewport.width)}px`;
      container.style.height = `${Math.floor(viewport.height)}px`;
      container.style.setProperty('--scale-factor', viewport.scale);

      try {
        const textContent = await page.getTextContent();
        const textLayer = new pdfLib.TextLayer({
          textContentSource: textContent,
          container,
          viewport,
        });
        await textLayer.render();
      } catch (err) {
        console.warn('TextLayer render skipped:', err);
      }
    },

    async getPageSize(pageNum, scale = 1.0) {
      if (!currentDoc) return { width: 600, height: 840 };
      const page = await currentDoc.getPage(pageNum);
      const vp = page.getViewport({ scale });
      return { width: Math.floor(vp.width), height: Math.floor(vp.height) };
    },

    getNumPages() {
      return currentDoc ? currentDoc.numPages : 0;
    },

    /**
     * Render page 1 of a PDF file as a cached JPEG data URL thumbnail.
     * @param {string} filePath
     * @returns {Promise<string|null>}
     */
    async renderThumbnail(filePath) {
      if (!filePath) return null;
      if (_thumbCache.has(filePath)) return _thumbCache.get(filePath);

      try {
        await ensureInit();
        const buffer = await window.api.files.readPdf(filePath);
        if (!buffer) return null;

        const doc = await pdfLib.getDocument({ data: new Uint8Array(buffer) }).promise;
        const page = await doc.getPage(1);
        const baseViewport = page.getViewport({ scale: 1.0 });
        const targetWidth = 240;
        const scale = targetWidth / baseViewport.width;
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport }).promise;
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        doc.destroy();

        _thumbCache.set(filePath, dataUrl);
        return dataUrl;
      } catch (err) {
        console.warn('Thumbnail render failed:', filePath, err);
        return null;
      }
    },

    async getOutline() {
      if (!currentDoc) return [];
      try {
        const outline = await currentDoc.getOutline();
        if (!outline || !outline.length) return [];

        const resolveOutlineItem = async (item) => {
          let pageNumber = 1;
          if (item.dest) {
            try {
              let explicitDest = item.dest;
              if (typeof item.dest === 'string') {
                explicitDest = await currentDoc.getDestination(item.dest);
              }
              if (Array.isArray(explicitDest) && explicitDest[0]) {
                const pageIndex = await currentDoc.getPageIndex(explicitDest[0]);
                pageNumber = pageIndex + 1;
              }
            } catch (e) {
              // destination parse fallback
            }
          }
          const result = {
            title: item.title || 'Untitled Section',
            page: pageNumber,
            items: [],
          };
          if (item.items && item.items.length) {
            result.items = await Promise.all(item.items.map(resolveOutlineItem));
          }
          return result;
        };

        return await Promise.all(outline.map(resolveOutlineItem));
      } catch (err) {
        console.warn('Could not read PDF outline:', err);
        return [];
      }
    },

    async getPageText(pageNum) {
      if (!currentDoc || pageNum < 1 || pageNum > currentDoc.numPages) return '';
      try {
        const page = await currentDoc.getPage(pageNum);
        const textContent = await page.getTextContent();
        return textContent.items.map(item => item.str).join(' ');
      } catch (err) {
        console.warn(`Could not extract text for page ${pageNum}:`, err);
        return '';
      }
    },

    async search(query, onProgress = null) {
      if (!currentDoc || !query || !query.trim()) return [];
      const numPages = currentDoc.numPages;
      const normalizedQuery = query.toLowerCase().trim();
      const results = [];

      for (let p = 1; p <= numPages; p++) {
        const text = await this.getPageText(p);
        const lowerText = text.toLowerCase();
        let index = lowerText.indexOf(normalizedQuery);

        while (index !== -1) {
          const start = Math.max(0, index - 40);
          const end = Math.min(text.length, index + query.length + 60);
          let snippet = text.substring(start, end).trim();
          if (start > 0) snippet = '...' + snippet;
          if (end < text.length) snippet = snippet + '...';

          results.push({
            page: p,
            snippet,
            query,
          });

          // Limit matches per page to avoid overload
          if (results.filter(r => r.page === p).length >= 3) break;
          index = lowerText.indexOf(normalizedQuery, index + normalizedQuery.length);
        }

        if (onProgress) onProgress(p / numPages);
      }

      return results;
    },

    destroy() {
      if (currentDoc) { currentDoc.destroy(); currentDoc = null; }
      pdfLib = null;
      _initPromise = null;
    },
  };
})();
