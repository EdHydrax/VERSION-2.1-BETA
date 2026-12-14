import React, { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Crosshair, MapPin, Play, Shield, Sparkles, Trophy, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getToken, wsUrl } from "@/lib/api";
import { MAPS, MAP_LIST, MapId, RARITIES, RARITY_ORDER, RoyaleMode } from "@/lib/royaleData";
import {
  PaintballSkinDef,
  loadSavedPaintballSkin,
  resolvePaintballSkin,
  savePaintballSkinSelection,
} from "@/lib/royaleSkins";
import PaintballSkinPicker from "@/components/games/PaintballSkinPicker";
import PaintballWrapPicker from "@/components/games/PaintballWrapPicker";
import Royale3DArena, { OnlineArenaCallbacks, OnlineArenaSnapshot } from "@/components/games/Royale3DArena";

interface LobbyPlayer {
  id: string;
  name: string;
  teamId: number;
  wrap?: { id: string; name: string };
  skin?: PaintballSkinDef;
}

export default function OnlineRoyale3D({ onLogin }: { onLogin: () => void }) {
  const { user, refreshUser, skinItem } = useAuth();
  const activeWrap = skinItem("weapon_wrap", "wrap_default");

  const [skinSelection, setSkinSelection] = useState(() => loadSavedPaintballSkin());
  const activeSkin = useMemo(
    () => resolvePaintballSkin(skinSelection.selectedId, skinSelection.customSkin),
    [skinSelection],
  );

  const [mode, setMode] = useState<RoyaleMode>("solo");
  const [mapChoice, setMapChoice] = useState<"random" | MapId>("random");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const [stage, setStage] = useState<"menu" | "waiting" | "playing" | "result">("menu");
  const [lobby, setLobby] = useState<{
    code: string;
    isPrivate: boolean;
    hostId: string;
    mode: RoyaleMode;
    requestedMap: "random" | MapId;
    countdown: number;
    players: LobbyPlayer[];
  } | null>(null);

  const [matchInfo, setMatchInfo] = useState<{
    myId: string;
    myTeamId: number;
    mapId: MapId;
    mapSeed: number;
    mode: RoyaleMode;
    spawn: { x: number; z: number; y: number; yaw: number };
  } | null>(null);

  const [result, setResult] = useState<{
    won: boolean;
    placement: number;
    totalPlayers: number;
    kills: number;
    damage: number;
    coins_awarded: number;
    xp_awarded: number;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const snapshotRef = useRef<OnlineArenaSnapshot | null>(null);

  const disconnect = () => {
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    snapshotRef.current = null;
    setLobby(null);
    setMatchInfo(null);
    setStage("menu");
  };

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const connect = (action: "quick" | "create" | "join") => {
    const token = getToken();
    if (!token || !user) {
      onLogin();
      return;
    }
    setError("");
    setResult(null);
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
    }

    const qs = new URLSearchParams({
      token,
      action,
      mode,
      map: mapChoice,
      room: joinCode.trim().toUpperCase(),
      skin: JSON.stringify(activeSkin),
    });
    const ws = new WebSocket(wsUrl(`/api/ws/royale?${qs.toString()}`));
    wsRef.current = ws;

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "error") {
          setError(msg.message || "connection error");
          setStage("menu");
          return;
        }
        if (msg.type === "lobby_state") {
          setLobby({
            code: msg.code,
            isPrivate: msg.isPrivate,
            hostId: msg.hostId,
            mode: msg.mode,
            requestedMap: msg.requestedMap,
            countdown: msg.countdown,
            players: msg.players || [],
          });
          setStage("waiting");
          return;
        }
        if (msg.type === "match_start") {
          snapshotRef.current = null;
          setMatchInfo({
            myId: msg.myId,
            myTeamId: msg.myTeamId,
            mapId: msg.mapId,
            mapSeed: msg.mapSeed,
            mode: msg.mode,
            spawn: msg.spawn,
          });
          setStage("playing");
          return;
        }
        if (msg.type === "state_snapshot") {
          snapshotRef.current = msg;
          return;
        }
        if (msg.type === "match_result") {
          setResult({
            won: Boolean(msg.won),
            placement: msg.placement || 1,
            totalPlayers: msg.totalPlayers || 2,
            kills: msg.kills || 0,
            damage: msg.damage || 0,
            coins_awarded: msg.coins_awarded || 0,
            xp_awarded: msg.xp_awarded || 0,
          });
          refreshUser().catch(() => {});
        }
      } catch {
        // ignore parse errors
      }
    };

    ws.onclose = () => {
      wsRef.current = null;
    };
  };

  const sendWs = (payload: unknown) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  if (stage === "playing" && matchInfo) {
    const callbacks: OnlineArenaCallbacks = {
      myId: matchInfo.myId,
      myTeamId: matchInfo.myTeamId,
      initialSpawn: matchInfo.spawn,
      snapshotRef,
      onSendPose: (pose) => sendWs({ type: "pose", ...pose }),
      onShootEvent: (ev) => sendWs({ type: "shoot", ...ev }),
      onOpenChest: (chestId) => sendWs({ type: "open_chest", chestId }),
      onPickupLoot: (lootId) => sendWs({ type: "pickup_loot", lootId }),
      onUseConsumable: (kind) => sendWs({ type: "heal", kind }),
    };

    return (
      <Royale3DArena
        key={`${matchInfo.mapId}_${matchInfo.mapSeed}`}
        mapId={matchInfo.mapId}
        mapSeed={matchInfo.mapSeed}
        mode={matchInfo.mode}
        botCount={0}
        wrapItem={activeWrap}
        playerSkin={activeSkin}
        playerName={user?.username || "YOU"}
        online={callbacks}
        onlineMatchResult={result}
        onExit={disconnect}
        onQuickRedrop={() => connect("quick")}
        onMatchEnd={() => {}}
      />
    );
  }

  return (
    <div className="space-y-4" data-testid="online-royale3d">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--eb-line)] pb-3">
        <div>
          <h3 className="text-lg font-bold flex items-center gap-2 text-[var(--eb-cyan)]">
            <Crosshair size={18} /> PAINTBALL BATTLEFIELD ONLINE — MULTIPLAYER + CPU
          </h3>
          <p className="text-xs text-[var(--eb-muted)]">
            Drop into Solos or Duos paintball arenas across BLOC (2–4p), Sunset Isle (4–8p), Snowy Village (4–8p), and Pacific Island (6–10p). Empty
            slots auto-fill with CPU bots when you drop.
          </p>
        </div>

        <div className="px-2.5 py-1.5 border border-[var(--eb-line)] bg-[var(--eb-bg-soft)] text-xs flex items-center gap-2">
          <Sparkles size={13} className="text-[var(--eb-lime)]" />
          <span>
            PAINTBALL WRAP: <strong>{activeWrap?.name || "Factory Polymer Wrap"}</strong>
          </span>
        </div>
      </div>

      {error && (
        <div className="p-2.5 border border-rose-500 bg-rose-950/40 text-rose-200 text-xs font-mono">
          {error}
        </div>
      )}

      {!user ? (
        <div className="p-5 border border-[var(--eb-line)] bg-[var(--eb-bg-soft)] text-center space-y-3">
          <p className="text-sm">Sign in to queue online matches, earn coin payouts, and show off your 14 custom skins &amp; paintball wraps.</p>
          <button type="button" className="eb-btn eb-btn-primary" onClick={onLogin}>
            SIGN IN TO PLAY ONLINE
          </button>
        </div>
      ) : stage === "menu" ? (
        <div className="space-y-4">
          <PaintballSkinPicker
            selectedId={skinSelection.selectedId}
            customSkin={skinSelection.customSkin}
            onChange={(selectedId, customSkin) => {
              setSkinSelection({ selectedId, customSkin });
              savePaintballSkinSelection(selectedId, customSkin);
            }}
          />
          <PaintballWrapPicker onLogin={onLogin} />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <div className="p-3 border border-[var(--eb-line)] bg-[var(--eb-bg-soft)] space-y-2">
              <div className="text-xs font-bold text-[var(--eb-cyan)] flex items-center gap-1.5">
                <Users size={14} /> SQUAD MODE
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(["solo", "duo"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`p-2.5 border text-left ${
                      mode === m ? "border-[var(--eb-lime)] bg-[var(--eb-lime)]/10" : "border-[var(--eb-line)]"
                    }`}
                    data-testid={`online-royale-mode-${m}`}
                  >
                    <div className="font-bold text-sm">{m === "solo" ? "SOLOS" : "DUOS"}</div>
                    <div className="text-[11px] text-[var(--eb-muted)]">
                      {m === "solo" ? "Every player for themselves" : "Teams of 2 (pairs friends or bots)"}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 border border-[var(--eb-line)] bg-[var(--eb-bg-soft)] space-y-2">
              <div className="text-xs font-bold text-[var(--eb-cyan)] flex items-center gap-1.5">
                <MapPin size={14} /> MAP POOL
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMapChoice("random")}
                  className={`p-2.5 border text-left ${
                    mapChoice === "random" ? "border-[var(--eb-lime)] bg-[var(--eb-lime)]/10" : "border-[var(--eb-line)]"
                  }`}
                >
                  <div className="font-bold text-sm">RANDOM MAP</div>
                  <div className="text-[11px] text-[var(--eb-muted)]">Rotates all 4 arenas</div>
                </button>
                {MAP_LIST.map((mp) => (
                  <button
                    key={mp.id}
                    type="button"
                    onClick={() => setMapChoice(mp.id)}
                    className={`p-2.5 border text-left ${
                      mapChoice === mp.id ? "border-[var(--eb-lime)] bg-[var(--eb-lime)]/10" : "border-[var(--eb-line)]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm" style={{ color: mp.accentColor }}>
                        {mp.name.toUpperCase()}
                      </span>
                      <span className="eb-tag text-[10px]">{mp.recommendedPlayers}</span>
                    </div>
                    <div className="text-[11px] text-[var(--eb-muted)]">{mp.subtitle}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="eb-btn eb-btn-primary flex-1 py-2.5 font-bold flex items-center justify-center gap-2"
                onClick={() => connect("quick")}
                data-testid="online-royale-quick"
              >
                <Play size={16} /> QUICK MATCH
              </button>
              <button
                type="button"
                className="eb-btn py-2.5 font-bold"
                onClick={() => connect("create")}
                data-testid="online-royale-create"
              >
                CREATE PRIVATE ROOM
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ENTER 5-CHAR ROOM CODE"
                maxLength={5}
                className="eb-input font-mono uppercase flex-1"
              />
              <button
                type="button"
                className="eb-btn"
                disabled={joinCode.trim().length < 4}
                onClick={() => connect("join")}
              >
                JOIN ROOM
              </button>
            </div>
          </div>

          <div className="p-3 border border-[var(--eb-line)] bg-[var(--eb-bg-soft)] space-y-2 text-xs">
            <div className="font-bold text-[var(--eb-lime)] flex items-center gap-1.5">
              <Shield size={14} /> ONLINE PAYOUTS &amp; PAINTBALL WRAPS
            </div>
            <p className="text-[var(--eb-muted)]">
              Victory pays <strong>100 coins</strong> (or <strong>25</strong> in solo-human bot lobbies) plus{" "}
              <strong>+10 coins per elimination</strong>.
            </p>
            <div className="space-y-1 pt-1">
              {RARITY_ORDER.map((rid) => (
                <div key={rid} className="flex items-center justify-between font-mono text-[11px]">
                  <span style={{ color: RARITIES[rid].color }}>{RARITIES[rid].label.toUpperCase()}</span>
                  <span className="text-[var(--eb-muted)]">{Math.round(RARITIES[rid].damageMult * 100)}% DMG</span>
                </div>
              ))}
            </div>
          </div>
          </div>
        </div>
      ) : stage === "waiting" && lobby ? (
        <div className="p-4 border-2 border-[var(--eb-cyan)] bg-[var(--eb-bg-soft)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs text-[var(--eb-muted)]">
                {lobby.isPrivate ? "PRIVATE ROOM" : "PUBLIC MATCHMAKING"} · {lobby.mode.toUpperCase()} ·{" "}
                {lobby.requestedMap === "random" ? "RANDOM MAP" : MAPS[lobby.requestedMap].name.toUpperCase()}
              </div>
              <div className="text-xl font-mono font-bold text-[var(--eb-lime)] flex items-center gap-2">
                CODE: {lobby.code}
                <button
                  type="button"
                  className="eb-btn text-xs py-0.5 px-2"
                  onClick={() => {
                    navigator.clipboard?.writeText(lobby.code);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                >
                  <Copy size={12} /> {copied ? "COPIED" : "COPY"}
                </button>
              </div>
            </div>
            {!lobby.isPrivate && lobby.countdown > 0 && (
              <div className="px-3 py-1.5 border border-[var(--eb-lime)] font-mono text-sm">
                DROPPING IN <strong>{lobby.countdown}s</strong>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[var(--eb-cyan)]">
              HUMAN PLAYERS READY ({lobby.players.length}):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {lobby.players.map((p) => (
                <div
                  key={p.id}
                  className="p-2 border border-[var(--eb-line)] bg-[var(--eb-bg)] flex items-center justify-between text-xs font-mono"
                >
                  <span className="flex items-center gap-2">
                    {p.skin && (
                      <span
                        className="w-3 h-3 inline-block border border-white/40"
                        style={{ backgroundColor: p.skin.suitColor }}
                      />
                    )}
                    {p.name} {lobby.mode === "duo" ? `(TEAM ${p.teamId})` : ""}
                  </span>
                  <span className="text-[var(--eb-muted)]">
                    {p.skin?.name || "Cobalt Striker"} · {p.wrap?.name || "Factory Polymer Wrap"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="eb-btn eb-btn-primary font-bold"
              onClick={() => sendWs({ type: "start_now" })}
              data-testid="online-royale-start-now"
            >
              <Play size={14} /> DROP NOW (FILL REMAINING WITH BOTS)
            </button>
            <button type="button" className="eb-btn" onClick={disconnect}>
              LEAVE LOBBY
            </button>
          </div>
        </div>
      ) : stage === "result" && result ? (
        <div
          className="p-5 border-2 bg-[var(--eb-bg-soft)] space-y-3 font-mono"
          style={{ borderColor: result.won ? "var(--eb-lime)" : "#f43f5e" }}
        >
          <div
            className="text-2xl font-black flex items-center gap-2"
            style={{ color: result.won ? "var(--eb-lime)" : "#fb7185" }}
          >
            <Trophy size={22} />
            {result.won
              ? "VICTORY!"
              : `SPLAT! — POSITION #${result.placement} OF ${result.totalPlayers}`}
          </div>
          <div className="text-xs text-slate-300">
            ELIMS: {result.kills} · DAMAGE: {result.damage} · COINS: +{result.coins_awarded} · XP: +{result.xp_awarded}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="eb-btn eb-btn-primary" onClick={() => connect("quick")}>
              DROP STRAIGHT BACK IN
            </button>
            <button type="button" className="eb-btn" onClick={disconnect}>
              BACK TO MENU
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
