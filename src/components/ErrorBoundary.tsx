import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  private handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F5F7F9] px-6">
          <div className="max-w-md w-full bg-white border border-[#E2E7EE] rounded-2xl p-8 text-center">
            <div className="mx-auto w-12 h-12 rounded-xl bg-[#FDECEC] text-[#B91C1C] flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#0D1B2A] mb-2">
              Unable to load PWallet
            </h1>
            <p className="text-sm text-[#526071] mb-6 leading-relaxed">
              We ran into a display or connection issue while opening your wallet. Refresh to try
              again.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0066CC] text-white text-sm font-medium hover:bg-[#0052A3] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Wallet
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
