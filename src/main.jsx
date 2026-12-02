import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    try {
      console.error('ScanQ UI ErrorBoundary caught:', error, info);
    } catch {}
  }
  handleResetAndReload = () => {
    try {
      if (typeof localStorage !== 'undefined') {
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith('resto_session_')) localStorage.removeItem(k);
        });
      }
    } catch {}
    window.location.reload();
  };
  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#0A0A0C] px-6 text-center text-white">
          <div className="rounded-2xl border border-orange-500/30 bg-white/5 p-6 max-w-md w-full">
            <h1 className="text-lg font-extrabold text-orange-400">ScanQ Recovery Mode</h1>
            <p className="mt-2 text-xs text-slate-300">
              A temporary display issue occurred. Tap below to refresh safely.
            </p>
            {this.state.error?.message && (
              <p className="mt-2 rounded-lg bg-black/40 px-3 py-1.5 text-[10px] font-mono text-slate-400 break-words">
                {String(this.state.error.message).slice(0, 140)}
              </p>
            )}
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                onClick={() => this.setState({ error: null })}
                className="rounded-full bg-orange-500 px-5 py-2 text-xs font-bold text-white hover:bg-orange-600"
              >
                Continue
              </button>
              <button
                onClick={this.handleResetAndReload}
                className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/20"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
