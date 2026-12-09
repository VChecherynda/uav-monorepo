import { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '@/contexts/auth';
import type { WSConnectionStatus, WSMessage } from '@uav/shared';
import { routeMessage } from '../lib/routeMessage';
import { refreshTokenPairOnce } from '@/lib/apiFetch';

const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL ?? 'ws://localhost:4000/ws/drones';

const MAX_RETRY_DELAY = 16000;
const HEARTBEAT_TIMEOUT_MS = 6000;
const RECONNECT_WINDOW_MS = 60_000;

function parseAccessTokenExpiresAt(accessToken: string): Date {
  const payload = accessToken.split('.')[1];

  if (!payload) {
    throw new Error('Payload is empty');
  }

  const formatted = payload.replaceAll('-', '+').replaceAll('_', '/');
  const decoded = atob(formatted);
  const parsed = JSON.parse(decoded) as { exp: number };

  return new Date(parsed.exp * 1000);
}

export function useRealtimeChannel() {
  const [status, setStatus] = useState<WSConnectionStatus>('connecting');
  const [retryTrigger, setRetryTrigger] = useState(0);

  const userId = useAuthStore((s) => s.user?.id);

  const wsRef = useRef<WebSocket | null>(null);
  const heartbeatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryRef = useRef<number>(0);
  const disconnectedAtRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    function resetHeartbeat(ws: WebSocket) {
      if (heartbeatTimerRef.current) {
        clearTimeout(heartbeatTimerRef.current);
      }

      heartbeatTimerRef.current = setTimeout(() => {
        console.warn('[WS] heartbeat timeout - connection appears dead');
        ws.close();
      }, HEARTBEAT_TIMEOUT_MS);
    }

    function backOffBeforeConnect() {
      setStatus('reconnecting');

      if (disconnectedAtRef.current === null) {
        disconnectedAtRef.current = Date.now();
      }

      if (Date.now() - disconnectedAtRef.current > RECONNECT_WINDOW_MS) {
        setStatus('lost');
        return;
      }

      const delay = Math.min(1000 * 2 ** retryRef.current, MAX_RETRY_DELAY);
      retryRef.current++;

      retryTimerRef.current = setTimeout(connect, delay);
    }

    async function connect() {
      let accessToken = useAuthStore.getState().accessToken;
      const now = new Date();

      if (!accessToken) {
        return;
      }

      if (parseAccessTokenExpiresAt(accessToken) < now) {
        try {
          await refreshTokenPairOnce();
        } catch {
          if (cancelled) {
            return;
          }
          backOffBeforeConnect();
          return;
        }

        if (cancelled) {
          return;
        }

        accessToken = useAuthStore.getState().accessToken;
        if (!accessToken) {
          return;
        }
      }

      const wsURL = `${WS_URL}?token=${encodeURIComponent(accessToken)}`;
      const ws = new WebSocket(wsURL);

      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) return;
        retryRef.current = 0;
        disconnectedAtRef.current = null;
        console.log('[WS] open');
        setStatus('open');
        resetHeartbeat(ws);
      };

      ws.onmessage = (event) => {
        resetHeartbeat(ws);
        try {
          const message = JSON.parse(event.data) as WSMessage;
          routeMessage(message);
        } catch (e) {
          console.error('Bad WS payload', e);
        }
      };

      ws.onclose = (event) => {
        if (cancelled) return;
        console.log('[WS] close', event.code, event.reason);

        backOffBeforeConnect();

        if (heartbeatTimerRef.current) {
          clearTimeout(heartbeatTimerRef.current);
          heartbeatTimerRef.current = null;
        }
      };

      ws.onerror = () => ws.close();
    }

    connect();

    return () => {
      cancelled = true;

      if (heartbeatTimerRef.current) {
        clearTimeout(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }

      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }

      wsRef.current?.close();
    };
  }, [userId, retryTrigger]);

  const reconnect = () => {
    retryRef.current = 0;
    disconnectedAtRef.current = null;
    setRetryTrigger((n) => n + 1); // ← змінює deps → useEffect re-runs
  };

  return {
    status,
    reconnect,
  };
}
