/** Enter envía, salvo con Shift o mientras el teclado aún está componiendo una palabra. */
export function submitsMessage(e: { key: string; shiftKey?: boolean; nativeEvent?: { isComposing?: boolean; keyCode?: number } }): boolean {
  return e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing && e.nativeEvent?.keyCode !== 229;
}
