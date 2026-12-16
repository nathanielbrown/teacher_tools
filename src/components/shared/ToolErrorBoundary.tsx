import React, { Component, ErrorInfo, ReactNode } from 'react';
import { RefreshCcw, Home, AlertTriangle } from 'lucide-react';

interface ToolErrorBoundaryProps {
  children: ReactNode;
  onGoHome?: () => void;
}

interface ToolErrorBoundaryState {
  hasError: boolean;
}

/**
 * React requires a class component for getDerivedStateFromError / componentDidCatch.
 * Isolates runtime errors inside an individual tool so the rest of the app keeps working.
 */
export class ToolErrorBoundary extends Component<ToolErrorBoundaryProps, ToolErrorBoundaryState> {
  state: ToolErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ToolErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Tool crashed:', error, info.componentStack);
  }

  handleRetry = (): void => {
    this.setState({ hasError: false });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface border-4 border-border rounded-[2.5rem] p-8 text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-caution-bg text-caution flex items-center justify-center">
            <AlertTriangle size={32} />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-text">Oops! Something went wrong</h2>
            <p className="text-sm text-text/70 font-medium">
              This tool ran into a problem. Try reloading it or go back to the dashboard.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={this.handleRetry}
              className="px-5 py-3 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 hover:opacity-90 transition-all active:scale-95"
            >
              <RefreshCcw size={15} /> Try Again
            </button>
            {this.props.onGoHome && (
              <button
                onClick={() => {
                  this.setState({ hasError: false });
                  this.props.onGoHome?.();
                }}
                className="px-5 py-3 rounded-xl bg-background border-2 border-border text-text font-black text-xs uppercase tracking-wider flex items-center gap-2 hover:opacity-90 transition-all active:scale-95"
              >
                <Home size={15} /> Dashboard
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
