import { useEffect, useState } from 'react';
import type { SubjectId, SubjectReport } from '../types/bci';

export type ReportState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; report: SubjectReport };

/** REST base of the backend that serves the given WebSocket URL. */
export function apiBase(wsUrl: string): string {
  try {
    const u = new URL(wsUrl);
    return `${u.protocol === 'wss:' ? 'https' : 'http'}://${u.host}`;
  } catch {
    return 'http://127.0.0.1:8000';
  }
}

/** Offline evaluation of one subject, produced by backend/train_ensemble.py. */
export function useReport(base: string, subject: SubjectId, retryKey: unknown): ReportState {
  const [state, setState] = useState<ReportState>({ kind: 'loading' });
  useEffect(() => {
    const abort = new AbortController();
    setState({ kind: 'loading' });
    fetch(`${base}/api/report/${subject}`, { signal: abort.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setState({ kind: 'ready', report: (await res.json()) as SubjectReport });
      })
      .catch((e: Error) => {
        if (e.name !== 'AbortError') setState({ kind: 'error', message: e.message });
      });
    return () => abort.abort();
  }, [base, subject, retryKey]);
  return state;
}
