'use strict';

// Dynamic imports resolve relative to the importing bundle, not this page.
// Use document-relative absolute URLs for lazily imported modules.
window.__tiffVisualizerVendorAssets = {
  wasm: './media/wasm/tiff-wasm.wasm',
  workers: {
    'decodeWorker.bundle.js': './media/decodeWorker.bundle.js',
    'pngDecodeWorker.bundle.js': './media/pngDecodeWorker.bundle.js',
    'fastRawWorker.bundle.js': './media/fastRawWorker.bundle.js',
    'layeredDecodeWorker.bundle.js': './media/layeredDecodeWorker.bundle.js',
    'xeniumTileWorker.bundle.js': './media/xeniumTileWorker.bundle.js',
    'xeniumCellsWorker.bundle.js': './media/xeniumCellsWorker.bundle.js',
  },
  transcriptsWasm: './media/wasm/transcripts-wasm.wasm',
  barcode: {
    worker: './media/barcodeWorker.bundle.js',
    wasm: './media/wasm/tapirscan-medium.wasm',
  },
  jxlWasm: './media/wasm/jxl-wasm.wasm',
  codecWasm: './media/wasm/codec-wasm.wasm',
  geotiff: './media/geotiff.min.js',
  pako: './media/pako.min.js',
  parseExr: './media/parse-exr.js',
  layeredPreviewFallback: new URL('./media/layeredPreviewFallback.bundle.js', document.baseURI)
    .href,
  imagejRoi: new URL('./media/imagejRoi.bundle.js', document.baseURI).href,
};

window.__tiffVisualizerVendorAssets.workers['pngDecodeWorker.bundle.js'] =
  './media/pngDecodeWorker.bundle.js';
(function absoluteAssets(assets) {
  for (const key of Object.keys(assets)) {
    if (typeof assets[key] === 'string') assets[key] = new URL(assets[key], document.baseURI).href;
    else if (assets[key] && typeof assets[key] === 'object') absoluteAssets(assets[key]);
  }
})(window.__tiffVisualizerVendorAssets);
