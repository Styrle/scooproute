'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as Ably from 'ably';

export type RealtimeStatus = 'disabled' | 'connecting' | 'connected' | 'error';

interface RealtimeContextValue {
  client: Ably.Realtime | null;
  status: RealtimeStatus;
}

const RealtimeContext = createContext<RealtimeContextValue>({
  client: null,
  status: 'disabled',
});

export interface RealtimeProviderProps {
  children: ReactNode;
  /** Endpoint returning an Ably token request for the signed-in user. */
  tokenUrl?: string;
}

/**
 * t33 — realtime gateway. Probes the token endpoint first; only spins up an Ably
 * connection when realtime is configured and the user is authenticated. Without
 * `ABLY_API_KEY` (or when signed out) it stays 'disabled' and renders children
 * untouched, so the app works fully without realtime.
 */
export function RealtimeProvider({ children, tokenUrl = '/api/realtime/token' }: RealtimeProviderProps) {
  const [client, setClient] = useState<Ably.Realtime | null>(null);
  const [status, setStatus] = useState<RealtimeStatus>('disabled');

  useEffect(() => {
    let cancelled = false;
    let instance: Ably.Realtime | null = null;

    (async () => {
      try {
        const probe = await fetch(tokenUrl);
        if (cancelled) return;
        if (!probe.ok) {
          setStatus('disabled');
          return;
        }
        setStatus('connecting');
        instance = new Ably.Realtime({
          authCallback: async (_params, callback) => {
            try {
              const r = await fetch(tokenUrl);
              if (!r.ok) throw new Error(`token request failed (${r.status})`);
              const tokenRequest = (await r.json()) as Ably.TokenRequest;
              callback(null, tokenRequest);
            } catch (err) {
              callback(err instanceof Error ? err.message : 'token error', null);
            }
          },
        });
        instance.connection.on('connected', () => {
          if (!cancelled) setStatus('connected');
        });
        instance.connection.on('failed', () => {
          if (!cancelled) setStatus('error');
        });
        if (!cancelled) setClient(instance);
      } catch {
        if (!cancelled) setStatus('disabled');
      }
    })();

    return () => {
      cancelled = true;
      instance?.close();
    };
  }, [tokenUrl]);

  const value = useMemo<RealtimeContextValue>(() => ({ client, status }), [client, status]);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtimeStatus(): RealtimeStatus {
  return useContext(RealtimeContext).status;
}

export interface ChannelHandle {
  /** Publish from the client (e.g. a vendor broadcasting location, t34). */
  publish: (event: string, data: unknown) => Promise<boolean>;
}

/**
 * Subscribe to a channel and get a stable publish handle. A null channel name
 * (or unconfigured realtime) makes this a no-op, so callers can pass a name that
 * isn't ready yet without guarding.
 */
export function useChannel(
  channelName: string | null,
  onMessage?: (msg: Ably.Message) => void,
): ChannelHandle {
  const { client } = useContext(RealtimeContext);
  const cbRef = useRef(onMessage);
  cbRef.current = onMessage;

  useEffect(() => {
    if (!client || !channelName) return;
    const channel = client.channels.get(channelName);
    const listener = (msg: Ably.Message) => cbRef.current?.(msg);
    void channel.subscribe(listener);
    return () => {
      channel.unsubscribe(listener);
    };
  }, [client, channelName]);

  return useMemo<ChannelHandle>(
    () => ({
      publish: async (event, data) => {
        if (!client || !channelName) return false;
        await client.channels.get(channelName).publish(event, data);
        return true;
      },
    }),
    [client, channelName],
  );
}

export { channels } from './channels';
