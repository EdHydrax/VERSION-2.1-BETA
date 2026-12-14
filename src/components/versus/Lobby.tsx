import { useEffect, useState, type ReactNode } from "react";
import { Bot, Coins, Copy, Swords, Users, X } from "lucide-react";
import { getVersusStats } from "@/lib/api";
import type { VersusInfo } from "@/hooks/useVersus";

interface LobbyStats {
  online?: Record<string, number>;
  win_coins?: number;
  cpu_win_coins?: number;
  me?: {
    wins: number;
    losses: number;
    streak: number;
    bountied?: boolean;
    bounty_reward?: number;
  } | null;
}

export default function Lobby({
  game,
  phase,
  info,
  onConnect,
  onPlayCpu,
  onCancel,
  extra,
}: {
  game: string;
  phase: string;
  info: VersusInfo;
  onConnect: (opts: { mode: string; room?: string; wager?: number }) => void;
  onPlayCpu: () => void;
  onCancel: () => void;
  extra?: ReactNode;
}) {
  const [wager, setWager] = useState(0);
  const [code, setCode] = useState("");
  const [stats, setStats] = useState<LobbyStats | null>(null);

  useEffect(() => {
    getVersusStats().then(setStats).catch(() => {});
  }, []);

  const online = info.online?.[game] ?? stats?.online?.[game] ?? 0;

  if (phase === "queue" || phase === "room") {
    return (
      <div className="eb-vs-lobby" data-testid="vs-waiting">
        <h3 className="eb-shop-head">{phase === "room" ? "PRIVATE ROOM OPEN" : "LOOKING FOR AN OPPONENT"}</h3>
        {info.roomCode && (
          <p className="eb-vs-code" data-testid="vs-room-code">
            <Copy size={16} /> CODE: <b>{info.roomCode}</b> — send it to a mate
          </p>
        )}
        {phase === "queue" && (
          <p className="eb-muted" data-testid="vs-countdown">
            searching...{" "}
            <span>{info.secondsLeft != null ? `${info.secondsLeft}s until a CPU steps in` : ""}</span>
          </p>
        )}
        <div className="eb-controls">
          <button className="eb-btn" onClick={onPlayCpu} data-testid="vs-play-cpu">
            <Bot size={14} /> PLAY CPU NOW
          </button>
          <button className="eb-toggle" onClick={onCancel} data-testid="vs-cancel">
            <X size={14} /> CANCEL
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="eb-vs-lobby" data-testid="vs-lobby">
      <div className="eb-vs-meta">
        <span>
          <Users size={13} /> <b>{online}</b> online in {game}
        </span>
        <span>
          <Coins size={13} /> +{stats?.win_coins ?? 100} win · +{stats?.cpu_win_coins ?? 10} vs CPU
        </span>
        {stats?.me && (
          <span>
            record: <b>{stats.me.wins}W-{stats.me.losses}L</b> · streak{" "}
            <b data-testid="vs-my-streak">{stats.me.streak}</b>
          </span>
        )}
      </div>
      {info.error && (
        <div className="eb-err" data-testid="vs-error">
          {info.error}
        </div>
      )}
      {extra}
      <div className="eb-vs-wager">
        <span>
          <Coins size={14} /> SIDE BET
        </span>
        <input
          className="eb-field eb-field-sm"
          value={wager}
          onChange={(e) => setWager(Math.max(0, Math.min(1000, Number(e.target.value.replace(/\D/g, "")) || 0)))}
          data-testid="vs-wager"
        />
        <input
          type="range"
          min="0"
          max="1000"
          step="50"
          value={wager}
          onChange={(e) => setWager(Number(e.target.value))}
          data-testid="vs-wager-slider"
        />
        <small className="eb-muted">both players stake the lower amount — winner takes the pot (max 1000)</small>
      </div>
      <div className="eb-controls">
        <button className="eb-btn" onClick={() => onConnect({ mode: "quick", wager })} data-testid="vs-quick">
          <Swords size={14} /> QUICK MATCH
        </button>
        <button className="eb-toggle" onClick={() => onConnect({ mode: "private", wager })} data-testid="vs-create-room">
          <Users size={14} /> CREATE PRIVATE ROOM
        </button>
      </div>
      <div className="eb-vs-join">
        <input
          className="eb-field eb-field-sm"
          placeholder="room code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 5))}
          data-testid="vs-join-code"
        />
        <button
          className="eb-toggle"
          onClick={() => code.length === 5 && onConnect({ mode: "private", room: code, wager })}
          data-testid="vs-join-room"
        >
          JOIN ROOM
        </button>
      </div>
    </div>
  );
}
