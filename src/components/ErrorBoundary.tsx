import React, { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary]", error?.message, error?.stack, info.componentStack);
    // Expose error globally for debugging
    (window as unknown as Record<string, unknown>).__ERROR__ = { message: error?.message, stack: error?.stack, componentStack: info.componentStack };
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <div className="flex flex-col items-center justify-center gap-4 p-8 rounded-2xl border border-destructive/30 bg-destructive/5 text-center min-h-[200px]">
          <div className="p-3 rounded-full bg-destructive/10">
            <AlertTriangle className="w-6 h-6 text-destructive" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">Une erreur inattendue s'est produite</h3>
            <p className="text-xs text-muted-foreground max-w-md font-mono break-all text-left">
              {this.state.error?.message || this.state.error?.toString() || "Unknown error"}
              {this.state.error?.stack && (
                <pre className="mt-2 text-[10px] max-h-40 overflow-auto whitespace-pre-wrap">
                  {this.state.error.stack.slice(0, 500)}
                </pre>
              )}
            </p>
          </div>
          <button
            onClick={this.handleReset}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Réessayer
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}