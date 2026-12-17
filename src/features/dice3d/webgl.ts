let webglProbe: boolean | null = null;
/** WebGL puede no estar disponible (emuladores, WebView sin GPU): en ese caso se usa la tirada rápida 2D. */
export function webglAvailable(): boolean {
  if (webglProbe === null) {
    try {
      const c = document.createElement('canvas');
      const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
      webglProbe = !!gl;
      gl?.getExtension('WEBGL_lose_context')?.loseContext(); // no dejar el contexto de prueba vivo
    } catch {
      webglProbe = false;
    }
  }
  return webglProbe;
}
