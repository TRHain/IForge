import { useEffect, useRef, useState } from 'react';
import { loadXterm } from '../../lib/xtermClient';
import { getToken, wsUrl } from '../../lib/api';
import { Spinner } from '../ui/Primitives';

export function SandboxTerminal({ sandboxId }: { sandboxId: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    let term: any;
    let ws: WebSocket | undefined;

    (async () => {
      try {
        const { Terminal } = await loadXterm();
        if (disposed || !containerRef.current) return;
        term = new Terminal({
          convertEol: true,
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: 13,
          theme: { background: '#0a0d12', foreground: '#e7eaf0', cursor: '#4f8cff' },
        });
        term.open(containerRef.current);
        term.writeln('\x1b[90mconnecting to sandbox…\x1b[0m');

        const token = getToken();
        ws = new WebSocket(wsUrl('/ws/terminal', { token: token ?? '', sandboxId }));
        ws.binaryType = 'arraybuffer';

        ws.onopen = () => setLoading(false);
        ws.onmessage = (evt) => {
          const data = evt.data instanceof ArrayBuffer ? new Uint8Array(evt.data) : evt.data;
          term.write(typeof data === 'string' ? data : new TextDecoder().decode(data));
        };
        ws.onerror = () => setError('Terminal connection error.');
        ws.onclose = () => term.writeln('\r\n\x1b[90m[connection closed]\x1b[0m');

        term.onData((data: string) => { ws?.readyState === WebSocket.OPEN && ws.send(data); });
      } catch (err: any) {
        setError('Could not load the terminal (xterm.js failed to load from the CDN — check your internet connection).');
        setLoading(false);
      }
    })();

    return () => { disposed = true; ws?.close(); term?.dispose?.(); };
  }, [sandboxId]);

  return (
    <div className="rounded-lg border border-base-700 bg-base-950 overflow-hidden">
      <div className="flex items-center gap-1.5 border-b border-base-700 bg-base-900 px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-bad/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-warn/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-good/70" />
        <span className="ml-2 text-xs text-base-400 font-mono">sandbox terminal</span>
        {loading && <Spinner className="h-3 w-3 ml-auto text-accent-400" />}
      </div>
      {error ? <p className="p-4 text-sm text-bad">{error}</p> : <div ref={containerRef} className="p-1 h-80" />}
    </div>
  );
}
