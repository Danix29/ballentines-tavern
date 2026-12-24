import { Component, type ErrorInfo, type ReactNode } from 'react';
import { log, redact } from '@/core/logger';
import { isChunkLoadError } from '@/core/humanError';
import { copyText } from '@/services/clipboard';

/** Evita la pantalla en negro: ante un error de render muestra un mensaje y permite reiniciar la vista. */
export class ErrorBoundary extends Component<{ children: ReactNode; label?: string; compact?: boolean }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    // Trazas largas: el Reporte Técnico necesita el stack completo (la redacción de claves se aplica en el logger).
    log.error('react', `${this.props.label ?? 'app'}: ${error.message}`, { stack: (error.stack ?? '').slice(0, 1500), component: info.componentStack?.slice(0, 1500) });
  }
  render() {
    if (!this.state.error) return this.props.children;
    if (this.props.compact) {
      return (
        <div className="card my-3 text-center" role="alert">
          <p className="text-sm text-mute">Esta sección ha fallado: {this.state.error.message}</p>
          <button className="btn mt-2 !py-1.5 text-xs" onClick={() => (isChunkLoadError(this.state.error?.message ?? '') ? window.location.reload() : this.setState({ error: null }))}>Reintentar</button>
        </div>
      );
    }
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center" role="alert">
        <p className="text-lg font-semibold">Algo ha fallado</p>
        <p className="text-sm text-mute">{this.state.error.message}</p>
        <button className="btn-primary" onClick={() => (isChunkLoadError(this.state.error?.message ?? '') ? window.location.reload() : this.setState({ error: null }))}>{isChunkLoadError(this.state.error.message) ? 'Actualizar la app' : 'Reintentar'}</button>
        <button className="btn" onClick={() => window.location.reload()}>Recargar la app</button>
        <button className="text-xs text-mute underline underline-offset-4" onClick={() => void copyText(redact(`${this.props.label ?? 'app'}: ${this.state.error?.stack ?? this.state.error?.message}`), 'Detalles copiados.')}>Copiar detalles del error</button>
      </div>
    );
  }
}
