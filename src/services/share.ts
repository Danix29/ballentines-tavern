export const OFFICIAL_URL = 'https://danix29.github.io/ballentines-tavern/';
export const RELEASES_URL = 'https://github.com/Danix29/ballentines-tavern/releases';

/** QR en SVG generado en local (la librería se carga solo al usarlo). */
export async function qrSvg(text: string): Promise<string> {
  const { default: QRCode } = await import('qrcode');
  return QRCode.toString(text, { type: 'svg', margin: 2, color: { dark: '#000000', light: '#ffffff' } });
}
