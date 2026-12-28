import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Something went wrong.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Team Elite ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
          <img
            src="/logo.jpeg"
            alt="Team Elite"
            className="w-16 h-16 rounded-full ring-2 ring-amber-400"
          />
          <h1 className="royal-title text-xl font-black text-amber-400">
            TEAM ELITE
          </h1>
          <p className="text-xs text-zinc-400 max-w-xs">
            A display hiccup happened. Your saved matches & player stats are completely safe.
          </p>
          <p className="text-[11px] text-zinc-500 max-w-xs break-words">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-amber-400 text-zinc-950 font-black text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            Reload App
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
