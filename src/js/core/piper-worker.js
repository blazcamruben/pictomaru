/* Trabajador de la voz natural: ejecuta el modelo Piper con ONNX Runtime Web fuera del hilo principal
   (la pantalla no se congela mientras se genera la voz y el WebView de Android permite WebAssembly aquí). */
/* global ort, importScripts */
let session = null;
self.addEventListener('error', ev => self.postMessage({ id: -1, ok: false, error: (ev.message || 'error') + ' ' + (ev.filename || '') + ':' + (ev.lineno || '') }));
self.addEventListener('message', async e => {
  const { id, type } = e.data;
  try {
    if (type === 'piper-init') {
      if (!session) {
        importScripts(e.data.ortUrl + 'ort.wasm.min.js');
        // Dentro de un trabajador, ONNX Runtime se instala como su propio «trabajador proxy» (self.onmessage): se quita.
        self.onmessage = null;
        ort.env.wasm.wasmPaths = e.data.ortUrl;
        ort.env.wasm.numThreads = 1;
        const model = e.data.model || await (await fetch(e.data.modelUrl)).arrayBuffer();   // descargada: llega ya leída
        session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
      }
      self.postMessage({ id, ok: true });
    } else if (type === 'piper-run') {
      const I64 = a => BigInt64Array.from(a.map(BigInt));
      const { ids, scales, sid } = e.data;
      const feeds = {
        input: new ort.Tensor('int64', I64(ids), [1, ids.length]),
        input_lengths: new ort.Tensor('int64', I64([ids.length]), [1]),
        scales: new ort.Tensor('float32', Float32Array.from(scales), [3])
      };
      if (sid !== null && sid !== undefined) feeds.sid = new ort.Tensor('int64', I64([sid]), [1]);
      const out = await session.run(feeds);
      const audio = new Float32Array(out[session.outputNames[0]].data);
      self.postMessage({ id, ok: true, audio }, [audio.buffer]);
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
});
