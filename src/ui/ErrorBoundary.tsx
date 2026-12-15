import { Component, type ErrorInfo, type ReactNode } from 'react';
import { log } from '@/core/logger';

/** Evita la pantalla en negro: ante un error de render muestra un mensaje y permite reiniciar la vista. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    log.error('react', error.message, { stack: info.componentStack?.slice(0, 400) });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-lg font-semibold">Algo ha fallado</p>
        <p className="text-sm text-mute">{this.state.error.message}</p>
        <button className="btn-primary" onClick={() => this.setState({ error: null })}>Reintentar</button>
      </div>
    );
  }
}
