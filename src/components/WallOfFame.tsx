import React, { useEffect, useState } from "react";
import { Crown, Plus, Star, Trash2, Trophy } from "lucide-react";
import { api, apiUrl, getSuperwall } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { AvatarIcon } from "@/lib/avatars";
import LevelBadge from "@/components/LevelBadge";
import PlayerProfileModal, { PlayerProfileTarget } from "@/components/PlayerProfileModal";

export default function WallOfFame({ sfx }: { sfx: any }) {
  const { user } = useAuth();
  const isAdmin = !!user?.is_admin;
  const [entries, setEntries] = useState<any[]>([]);
  const [supers, setSupers] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [profileTarget, setProfileTarget] = useState<PlayerProfileTarget | null>(null);

  const load = () =>
    fetch(apiUrl("/api/wall"))
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setEntries(d))
      .catch(() => {});

  const loadSupers = () =>
    getSuperwall()
      .then((d) => Array.isArray(d) && setSupers(d))
      .catch(() => {});

  useEffect(() => {
    load();
    loadSupers();
  }, []);

  const submit = async () => {
    if (!note.trim() || busy) return;
    setBusy(true);
    setErr("");
    sfx.click();
    try {
      const res = await fetch(apiUrl("/api/wall"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || "anon", note: note.trim() }),
      });
      if (res.status === 429) {
        setErr("slow down! rate limited.");
        setBusy(false);
        return;
      }
      if (!res.ok) {
        setErr("could not post.");
        setBusy(false);
        return;
      }
      setNote("");
      sfx.good();
      await load();
    } catch {
      setErr("connection error.");
    }
    setBusy(false);
  };

  const del = async (id: string) => {
    try {
      await api(`/admin/wall/${id}`, { method: "DELETE" });
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const medal = ["#ffd400", "#c0c7d0", "#cd7f32"];

  return (
    <section id="wall" className="eb-section" data-testid="section-wall">
      <h2 className="eb-h2">
        <Crown size={22} /> SUPER WALL OF FAME
      </h2>
      <p className="eb-section-sub">
        the reigning champions — each legend appears once, ranked by their best game.
      </p>
      <div className="eb-superwall" data-testid="superwall">
        {supers.length === 0 && (
          <div className="eb-muted">no champions yet — set a high score to claim your throne ✦</div>
        )}
        {supers.map((s, i) => (
          <div
            key={s.handle}
            className={`eb-champ ${i < 3 ? "top" : ""}`}
            data-testid="superwall-item"
          >
            <span className="eb-champ-rank" style={i < 3 ? { color: medal[i] } : undefined}>
              {i < 3 ? <Crown size={18} /> : String(i + 1).padStart(2, "0")}
            </span>
            <button
              type="button"
              onClick={() => setProfileTarget({ username: s.handle, avatar: s.avatar, level: s.level })}
              className="eb-champ-name flex items-center gap-2 text-left bg-transparent border-0 p-0 cursor-pointer hover:text-[var(--eb-cyan)] transition-colors"
              title={`View ${s.handle}'s profile`}
              data-testid={`superwall-profile-${s.handle}`}
            >
              <AvatarIcon name={s.avatar || "crown"} size={20} className="shrink-0 opacity-90" />
              <span className="truncate">{s.handle}</span>
              {s.level != null && <LevelBadge level={s.level} size="sm" />}
            </button>
            <span className="eb-champ-game">{s.game}</span>
            <span className="eb-champ-score">{s.score}</span>
          </div>
        ))}
      </div>

      <h2 className="eb-h2 eb-wall-h2">
        <Trophy size={22} /> WALL OF FAME
      </h2>
      <p className="eb-section-sub">the certified cool people. add your name.</p>
      <div className="eb-wall-form">
        <input
          data-testid="wall-name"
          className="eb-field eb-field-sm"
          placeholder="handle"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          data-testid="wall-note"
          className="eb-field"
          placeholder="drop a note..."
          value={note}
          maxLength={120}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        <button
          data-testid="wall-submit"
          className="eb-btn"
          onClick={submit}
          disabled={busy}
        >
          <Plus size={14} /> ADD
        </button>
      </div>
      {err && (
        <div className="eb-err" data-testid="wall-err">
          {err}
        </div>
      )}
      <div className="eb-wall-grid" data-testid="wall-list">
        {entries.length === 0 && <div className="eb-muted">be the first on the wall ✦</div>}
        {entries.map((e) => (
          <div key={e.id} className="eb-star" data-testid="wall-item">
            <div className="eb-star-name">
              <button
                type="button"
                onClick={() => setProfileTarget({ username: e.name })}
                className="inline-flex items-center gap-1.5 bg-transparent border-0 p-0 text-inherit font-inherit cursor-pointer hover:text-[var(--eb-cyan)] transition-colors"
                title={`View ${e.name}'s profile`}
              >
                <Star size={12} /> {e.name}
              </button>
              {isAdmin && (
                <button
                  className="eb-star-del"
                  onClick={() => del(e.id)}
                  title="delete"
                  data-testid="wall-del"
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
            <div className="eb-star-note">{e.note}</div>
          </div>
        ))}
      </div>
      <PlayerProfileModal target={profileTarget} onClose={() => setProfileTarget(null)} />
    </section>
  );
}
