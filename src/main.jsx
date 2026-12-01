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
  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#0A0A0C] px-6 text-center text-white">
          <div className="rounded-2xl border border-orange-500/30 bg-white/5 p-6 max-w-md">
            <h1 className="text-lg font-extrabold text-orange-400">ScanQ Recovery Mode</h1>
            <p className="mt-2 text-xs text-slate-300">
              Something went wrong while rendering the page.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 rounded-full bg-orange-500 px-5 py-2 text-xs font-bold text-white hover:bg-orange-600"
            >
              Reload ScanQ
            </button>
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
