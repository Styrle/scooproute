'use client';

import { useState } from 'react';
import { channels } from '@scooproute/realtime/react';
import { MessageThread, type Role } from './MessageThread';

export interface ConversationItem {
  counterpartyId: string;
  counterpartyName: string;
  lastBody: string | null;
  lastAt: string | null;
  unread: number;
}

/**
 * t39 — messaging surface shared by both sides. Lists conversations and opens a
 * thread. The realtime channel name is the ordered (customer, vendor) pair, so
 * the client builds it from its own id + the counterparty depending on which
 * side it is.
 */
export function MessagesClient({
  role,
  selfId,
  conversations,
}: {
  role: Role;
  /** Customer: the user's id. Vendor: the vendor profile id. */
  selfId: string;
  conversations: ConversationItem[];
}) {
  const [openId, setOpenId] = useState<string | null>(
    conversations.length === 1 ? (conversations[0]?.counterpartyId ?? null) : null,
  );

  const open = conversations.find((c) => c.counterpartyId === openId) ?? null;
  const channelFor = (counterpartyId: string) =>
    role === 'customer'
      ? channels.conversation(selfId, counterpartyId)
      : channels.conversation(counterpartyId, selfId);

  if (conversations.length === 0) {
    return (
      <div className="rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-6 text-center">
        <p className="font-heading text-body-lg font-semibold text-on-surface">No conversations</p>
        <p className="mt-1 text-body-md text-on-surface-variant">
          {role === 'customer'
            ? 'Once a van accepts your area you can chat with the vendor here.'
            : 'Accept a zone to start chatting with customers in it.'}
        </p>
      </div>
    );
  }

  return (
    <div className="grid min-h-0 gap-md md:grid-cols-[18rem_1fr]">
      {/* List — full width on mobile until a thread is open. */}
      <ul
        className={`flex flex-col gap-1 ${open ? 'hidden md:flex' : 'flex'}`}
        aria-label="Conversations"
      >
        {conversations.map((c) => {
          const active = c.counterpartyId === openId;
          return (
            <li key={c.counterpartyId}>
              <button
                type="button"
                onClick={() => setOpenId(c.counterpartyId)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors ${
                  active ? 'bg-primary/10' : 'hover:bg-surface-container'
                }`}
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary-container font-heading text-label-md text-on-secondary-container">
                  {c.counterpartyName.slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-heading text-body-md font-semibold text-on-surface">
                      {c.counterpartyName}
                    </span>
                    {c.unread > 0 && (
                      <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-label-sm text-on-primary">
                        {c.unread}
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-label-md text-on-surface-variant">
                    {c.lastBody ?? 'Start the conversation'}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* Thread */}
      <div
        className={`min-h-0 rounded-lg border border-outline-variant/60 bg-surface-container-lowest ${
          open ? 'flex h-[28rem] flex-col md:h-[32rem]' : 'hidden md:flex md:h-[32rem]'
        }`}
      >
        {open ? (
          <>
            <button
              type="button"
              onClick={() => setOpenId(null)}
              className="border-b border-outline-variant/60 px-4 py-2 text-left text-label-md text-primary md:hidden"
            >
              ← All conversations
            </button>
            <div className="min-h-0 flex-1">
              <MessageThread
                role={role}
                channelName={channelFor(open.counterpartyId)}
                counterpartyId={open.counterpartyId}
                counterpartyName={open.counterpartyName}
              />
            </div>
          </>
        ) : (
          <div className="grid h-full place-items-center p-6 text-center text-body-md text-on-surface-variant">
            Pick a conversation to start chatting.
          </div>
        )}
      </div>
    </div>
  );
}
