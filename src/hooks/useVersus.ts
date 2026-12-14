import { useCallback, useEffect, useRef, useState } from "react";
import { getToken, wsUrl } from "@/lib/api";
import { useGameActivity } from "@/lib/activeGame";

function getWsBase() {
  return wsUrl("/api/ws/versus");
}

export interface VersusInfo {
  secondsLeft?: number;
  online?: Record<string, number>;
  roomCode?: string;
  me?: { id: string; username: string; cpu: boolean };
  opponent?: { id: string; username: string; cpu: boolean } | null;
  wager?: number;
  pot?: number;
  note?: string;
  error?: string;
  result?: {
    winner_id: string | null;
    winner: string;
    you_won: boolean;
    draw?: boolean;
    reason: string;
    coins_awarded: number;
    xp_awarded?: number;
    level_up?: boolean;
    new_level?: number;
    wager: number;
    bounty_bonus: number;
  };
}

export function useVersus(game: string, onMessage?: (msg: Record<string, unknown>) => void) {
  const wsRef = useRef<WebSocket | null>(null);
  const cbRef = useRef(onMessage);
  const [phase, setPhase] = useState<"idle" | "queue" | "room" | "matched" | "playing" | "over">("idle");
  const [info, setInfo] = useState<VersusInfo>({});

  useGameActivity(`versus-hook-${game}`, phase === "matched" || phase === "playing");

  useEffect(() => {
    cbRef.current = onMessage;
  }, [onMessage]);

  const close = useCallback(() => {
    const ws = wsRef.current;
    wsRef.current = null;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify({ type: "quit" }));
      } catch {
        // noop
      }
    }
    if (ws) ws.close();
  }, []);

  useEffect(() => () => close(), [close]);

  const send = useCallback((msg: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }, []);

  const connect = useCallback(
    ({ mode = "quick", room = "", wager = 0, diff = "medium" }: { mode?: string; room?: string; wager?: number; diff?: string } = {}) => {
      close();
      setInfo({});
      setPhase(mode === "private" && !room ? "room" : "queue");
      const q = new URLSearchParams({
        token: getToken() || "",
        game,
        mode,
        room,
        wager: String(wager),
        diff,
      });
      const ws = new WebSocket(`${getWsBase()}?${q.toString()}`);
      wsRef.current = ws;

      ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data);
        switch (msg.type) {
          case "queue":
            setInfo((i) => ({ ...i, secondsLeft: msg.seconds_left, online: msg.online }));
            break;
          case "room_code":
            setInfo((i) => ({ ...i, roomCode: msg.room }));
            setPhase("room");
            break;
          case "matched":
            setInfo((i) => ({ ...i, me: msg.you, opponent: msg.opponent, roomCode: msg.room }));
            setPhase("matched");
            break;
          case "wager":
            setInfo((i) => ({ ...i, wager: msg.wager, pot: msg.pot }));
            break;
          case "info":
            setInfo((i) => ({ ...i, note: msg.message }));
            break;
          case "start":
            setPhase("playing");
            break;
          case "error":
          case "opponent_left":
            setInfo((i) => ({ ...i, error: msg.message }));
            setPhase("idle");
            break;
          case "result":
            setInfo((i) => ({ ...i, result: msg }));
            setPhase("over");
            break;
          default:
            break;
        }
        cbRef.current?.(msg);
      };

      const keepalive = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "ping" }));
      }, 25000);

      ws.onclose = () => {
        clearInterval(keepalive);
        if (wsRef.current === ws) wsRef.current = null;
      };
    },
    [game, close]
  );

  const reset = useCallback(() => {
    close();
    setPhase("idle");
    setInfo({});
  }, [close]);

  return { phase, info, connect, send, close, reset, setInfo };
}
