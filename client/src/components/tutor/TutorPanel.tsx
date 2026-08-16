import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { useAuth } from '../../state/AuthContext';
import { Spinner } from '../ui/Primitives';

interface TutorMessage {
  id?: string;
  role: 'user' | 'tutor';
  content: string;
  created_at?: string;
}

export function TutorPanel() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !user) return;
    api.get<{ messages: TutorMessage[] }>('/tutor/history?sessionKey=default').then((d) => {
      setMessages(d.messages.length ? d.messages : [{ role: 'tutor', content: `Hi ${user.displayName.split(' ')[0]}, I'm the iForge Tutor. Tell me what you're working on, or what broke — I'll help you work through it rather than just handing you the answer.` }]);
    }).catch(() => {});
  }, [open, user]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  if (!user) return null;

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', content: text }]);
    setSending(true);
    try {
      const res = await api.post<{ reply: string; engine: string }>('/tutor/message', { sessionKey: 'default', message: text, context: {} });
      setMessages((m) => [...m, { role: 'tutor', content: res.reply }]);
    } catch {
      setMessages((m) => [...m, { role: 'tutor', content: 'Something went wrong reaching the tutor. Try again in a moment.' }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-accent-500 px-4 py-3 text-sm font-medium text-white shadow-lg shadow-accent-500/20 hover:bg-accent-600"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 2a7 7 0 0 0-7 7c0 2.4 1.2 4.5 3 5.8V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.2c1.8-1.3 3-3.4 3-5.8a7 7 0 0 0-7-7Z" stroke="currentColor" strokeWidth="1.6"/><path d="M9 21h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
        {open ? 'Close Help' : 'Help'}
      </button>

      {open && (
        <div className="fixed bottom-20 right-5 z-50 flex h-[32rem] w-96 flex-col overflow-hidden rounded-xl border border-base-600 bg-base-850 shadow-2xl">
          <div className="border-b border-base-700 px-4 py-3">
            <p className="text-sm font-semibold text-base-100">iForge Tutor</p>
            <p className="text-xs text-base-400">Asks first, hints second, answers last — on purpose.</p>
          </div>
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {messages.map((m, i) => (
              <div key={i} className={`text-sm rounded-lg px-3 py-2 max-w-[90%] whitespace-pre-wrap ${m.role === 'user' ? 'ml-auto bg-accent-500/15 text-accent-100' : 'bg-base-800 text-base-200'}`}>
                {m.content}
              </div>
            ))}
            {sending && <div className="flex items-center gap-2 text-xs text-base-400"><Spinner className="h-3.5 w-3.5" /> thinking…</div>}
          </div>
          <div className="border-t border-base-700 p-2.5 flex gap-2">
            <input
              className="input"
              placeholder="What are you stuck on?"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
            />
            <button className="btn-primary" onClick={send} disabled={sending}>Send</button>
          </div>
        </div>
      )}
    </>
  );
}
