'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useChannel } from '@scooproute/realtime/react';
import { Button } from '@scooproute/ui';

export type Role = 'customer' | 'vendor';

interface ThreadMessage {
  id: string;
  sender: Role;
  body: string;
  createdAt: string;
}

/**
 * t39 — a single conversation. Loads history from the API, subscribes to the
 * shared realtime channel for live delivery (deduping by id, since the sender
 * also receives their own published message), and sends via the API (which
 * persists, broadcasts, and notifies). Works without realtime — sends still
 * land via the POST response, they just don't stream to the other tab live.
 */
export function MessageThread({
  role,
  channelName,
  counterpartyId,
  counterpartyName,
}: {
  role: Role;
  channelName: string;
  counterpartyId: string;
  counterpartyName: string;
}) {
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const seen = useRef<Set<string>>(new Set());
  const scrollRef = useRef<HTMLDivElement>(null);

  const add = useCallback((m: ThreadMessage) => {
    if (seen.current.has(m.id)) return;
    seen.current.add(m.id);
    setMessages((prev) => [...prev, m]);
  }, []);

  // Load history whenever the open conversation changes.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    seen.current = new Set();
    setMessages([]);
    (async () => {
      try {
        const res = await fetch(`/api/messages?with=${encodeURIComponent(counterpartyId)}`);
        const data = (await res.json()) as { messages?: ThreadMessage[] };
        if (cancelled) return;
        for (const m of data.messages ?? []) {
          seen.current.add(m.id);
        }
        setMessages(data.messages ?? []);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [counterpartyId]);

  // Live delivery.
  useChannel(channelName, (msg) => {
    if (msg.name === 'message') add(msg.data as ThreadMessage);
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: counterpartyId, body }),
      });
      if (res.ok) {
        const data = (await res.json()) as { message: ThreadMessage };
        add(data.message);
        setDraft('');
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-outline-variant/60 px-4 py-3">
        <p className="font-heading text-body-lg font-semibold text-on-surface">{counterpartyName}</p>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
        {loading ? (
          <p className="text-body-md text-on-surface-variant">Loading…</p>
        ) : messages.length === 0 ? (
          <p className="text-body-md text-on-surface-variant">
            No messages yet. Say hello to {counterpartyName}.
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.sender === role;
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] rounded-lg px-3 py-2 text-body-md ${
                    mine
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container text-on-surface'
                  }`}
                >
                  {m.body}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-outline-variant/60 p-3">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder="Message…"
          aria-label="Message"
          className="h-11 flex-1 rounded-full border border-outline-variant bg-surface-container-lowest px-4 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/30"
        />
        <Button size="sm" onClick={() => void send()} disabled={sending || !draft.trim()}>
          Send
        </Button>
      </div>
    </div>
  );
}
