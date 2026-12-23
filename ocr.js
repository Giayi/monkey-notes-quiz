(function (root) {
  'use strict';
  var worker = null, initializing = null, progressCb = null;

  function ensure() {
    if (worker) return Promise.resolve(worker);
    if (initializing) return initializing;
    if (typeof Tesseract === 'undefined') {
      return Promise.reject(new Error('OCR 引擎未加载（vendor/tesseract.min.js）'));
    }
    initializing = Tesseract.createWorker('chi_sim+eng', 1, {
      workerPath: 'vendor/worker.min.js',
      corePath: 'vendor',
      langPath: 'vendor',
      gzip: true,
      logger: function (m) { if (progressCb) progressCb(m); }
    }).then(function (w) { worker = w; return w; })
      .catch(function (e) { initializing = null; throw e; });
    return initializing;
  }

  function cleanText(s) {
    return String(s || '')
      .replace(/(?<=[一-鿿]) +(?=[一-鿿])/g, '')
      .split('\n')
      .map(function (l) { return l.trim(); })
      .filter(function (l, i, arr) { return l || (i > 0 && arr[i - 1]); })
      .join('\n')
      .trim();
  }

  function recognize(imageSource, onProgress) {
    progressCb = onProgress || null;
    return ensure().then(function (w) {
      return w.recognize(imageSource, {}, { blocks: true, text: true });
    }).then(function (res) {
      var data = res.data;
      var lines = [];
      (data.blocks || []).forEach(function (b) {
        (b.paragraphs || []).forEach(function (p) {
          (p.lines || []).forEach(function (l) {
            if (l.text && l.text.trim()) lines.push({ text: l.text, bbox: l.bbox });
          });
        });
      });
      return { text: cleanText(data.text || ''), lines: lines };
    });
  }

  root.OCR = { recognize: recognize };
})(typeof self !== 'undefined' ? self : this);