import { Component, type ReactNode } from 'react';

interface TabErrorBoundaryProps {
  resetKey: string;
  children: ReactNode;
}

interface TabErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

/**
 * Evita que un error puntual al montar/cambiar una pestaña en iOS Safari o PWA
 * deje la aplicación congelada en pantalla blanca.
 */
export class TabErrorBoundary extends Component<
  TabErrorBoundaryProps,
  TabErrorBoundaryState
> {
  state: TabErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): TabErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Error inesperado al mostrar esta vista.',
    };
  }

  componentDidUpdate(prevProps: TabErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: null });
    }
  }

  componentDidCatch(): void {
    // Error capturado de forma controlada por la UI de recuperación
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: null });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/40 bg-rose-950/20 px-4 py-8 text-center">
          <div className="text-sm font-bold text-rose-200">
            No se pudo cargar esta pestaña
          </div>
          {this.state.errorMessage && (
            <p className="max-w-md text-xs text-slate-400">{this.state.errorMessage}</p>
          )}
          <button
            type="button"
            onClick={this.handleRetry}
            className="min-h-11 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            Reintentar
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
