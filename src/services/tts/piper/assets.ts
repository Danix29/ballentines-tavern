// Generado: cada archivo queda fijado por versión, tamaño y SHA-256. No se empaqueta ninguno en la app.
export interface Asset { url: string; bytes: number; sha256: string }
export interface PiperVoice { id: string; label: string; hint: string; model: Asset; config: Asset }

export const ENGINE = {
  "ortWasm": {
    "url": "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort-wasm-simd-threaded.wasm",
    "bytes": 11246032,
    "sha256": "207d02be4591c156b0a98f024f3d58005b5b04c92274d759fb390338c63559ea"
  },
  "ortLoader": {
    "url": "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort-wasm-simd-threaded.mjs",
    "bytes": 24618,
    "sha256": "745eb7c0ce6f18a6aa521971b2877babc7ffb27eecb58ab3bc6e5ef4692672e8"
  },
  "phonemeWasm": {
    "url": "https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm",
    "bytes": 635212,
    "sha256": "b777cd107a91d2bcc6a1ea46f2c26a662a7407394fe84589198aeaa83dd7a9d6"
  },
  "phonemeData": {
    "url": "https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data",
    "bytes": 18077249,
    "sha256": "29f1025eb23a5b5c192cd14a6efbce4509402ff265405072ee6f7d1a09b78f8c"
  }
} satisfies Record<string, Asset>;

export const VOICES: PiperVoice[] = [
  {
    "id": "es_ES-carlfm-x_low",
    "label": "Voz rápida (ligera)",
    "hint": "Recomendada para móviles",
    "model": {
      "url": "https://huggingface.co/rhasspy/piper-voices/resolve/614fc090ceb399b07c52e6c9e4c8cc6523a44b9f/es/es_ES/carlfm/x_low/es_ES-carlfm-x_low.onnx",
      "bytes": 28130791,
      "sha256": "d69677323a907cd4963f42b29c20a98b5d6bfa7f3e64df339915e4650c00d125"
    },
    "config": {
      "url": "https://huggingface.co/rhasspy/piper-voices/resolve/614fc090ceb399b07c52e6c9e4c8cc6523a44b9f/es/es_ES/carlfm/x_low/es_ES-carlfm-x_low.onnx.json",
      "bytes": 4159,
      "sha256": "d9bdfa9ff01eb2bc9e62e7d2593939d1e4c4d8eb7cf75f972731539d12399966"
    }
  },
  {
    "id": "es_ES-davefx-medium",
    "label": "Voz natural (alta calidad)",
    "hint": "Para ordenador o móviles potentes",
    "model": {
      "url": "https://huggingface.co/rhasspy/piper-voices/resolve/614fc090ceb399b07c52e6c9e4c8cc6523a44b9f/es/es_ES/davefx/medium/es_ES-davefx-medium.onnx",
      "bytes": 63221984,
      "sha256": "d2c9224e122321aac3c33343957fff4d0f465226cb74c66b0f520ca3f8c0dd07"
    },
    "config": {
      "url": "https://huggingface.co/rhasspy/piper-voices/resolve/614fc090ceb399b07c52e6c9e4c8cc6523a44b9f/es/es_ES/davefx/medium/es_ES-davefx-medium.onnx.json",
      "bytes": 6175,
      "sha256": "7d82d069eccca0f87963bd23c33166fe1ef6d24a6b231543931bfe692397f256"
    }
  }
];
