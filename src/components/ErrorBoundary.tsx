// Crash protection: an error in one screen shows a friendly card with "Try again" instead of a white page.
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';
import { reportError } from '../lib/telemetry';

type Props = { children: ReactNode; inline?: boolean };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Screen crashed', error, info.componentStack);
    if (!/Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(error.message)) reportError(error, { componentStack: info.componentStack ?? '' });
    // a new app version was deployed while this tab was open: the old screen file is gone → reload once
    if (/Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(error.message)) {
      try { if (!sessionStorage.getItem('su:reloaded')) { sessionStorage.setItem('su:reloaded', '1'); location.reload(); } } catch { /* storage blocked */ }
    }
  }
  render() {
    if (!this.state.error) return this.props.children;
    const card = (
      <section className="glass panel crash" role="alert">
        <span className="script">Something went wrong</span>
        <p className="muted">This screen hit an unexpected problem. Your notes are safe — nothing was lost.</p>
        <div className="row" style={{ gap: 8, justifyContent: 'center' }}>
          <button type="button" className="btn btn-primary" onClick={() => this.setState({ error: null })}><RotateCcw size={15} />Try again</button>
          <button type="button" className="btn btn-glass" onClick={() => location.reload()}><RefreshCw size={15} />Reload the app</button>
        </div>
      </section>
    );
    return this.props.inline ? card : <div className="auth">{card}</div>;
  }
}
