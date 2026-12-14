import React, { useMemo, useState } from "react";
import { Check, Coins, Eye, Gift, LogIn, Search } from "lucide-react";
import { toast } from "@/components/ui/sonner";
import { previewTheme, STYLE_LABELS, themeDef, useThemeMode } from "@/lib/themes";
import SkinPreview from "@/components/SkinPreview";
import { useFeatured } from "@/hooks/useFeatured";
import WishStar from "@/components/WishStar";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const SLOT_LABELS: Record<string, string> = {
  site: "WHOLE-SITE THEMES",
  bg: "SITE BACKGROUNDS",
  stumbl_skin: "STUMBL RUSH BEAN SKINS",
  weapon_wrap: "PAINTBALL WRAPS",
  bowling_ball: "3D BOWLING BALLS",
  bowling_pins: "3D BOWLING PINS",
  golf_ball: "GOLF BALLS (SHARED)",
  golf_club: "3D GOLF CLUB SETS",
  golf_trail: "3D GOLF BALL TRAILS",
  golf_theme: "MINI GOLF COURSE THEMES",
  bird: "FLAPPY BIRD SKINS",
  snake: "SNAKE SKINS",
  paddle: "PONG PADDLES",
  pool_cue: "POOL CUES",
  pool_table: "POOL TABLES",
  slope_ball: "3D SLOPE BALLS",
  chess_board: "CHESS BOARDS",
  table: "ROULETTE TABLES",
  pinball_table: "PINBALL CABINETS",
  drag_livery: "DRAG RACE LIVERIES",
  tetris_skin: "TETRIS MATRIX SKINS",
  ttt_skin: "NOUGHTS & CROSSES SETS",
  reaction_skin: "REACTION PADS",
  whack_skin: "WHACK-A-MOLE TURFS",
  minesweeper_skin: "MINESWEEPER GRIDS",
  clicker_skin: "CLICKER PADS",
  battleships_skin: "BATTLESHIPS RADARS",
  paint_frame: "MS PAINT STUDIO FRAMES",
};
const SLOT_BADGE: Record<string, string> = {
  site: "WHOLE-SITE THEME",
  bg: "SITE BACKGROUND",
  stumbl_skin: "FOR: STUMBL RUSH (3D OBSTACLE ROYALE)",
  weapon_wrap: "FOR: PAINTBALL BATTLEFIELD (ALL MARKERS)",
  bowling_ball: "FOR: BOWLING (SOLO & 2P)",
  bowling_pins: "FOR: BOWLING (SOLO)",
  golf_ball: "FOR: MINI GOLF & 3D GOLF",
  golf_club: "FOR: 3D PRO GOLF (ALL CLUBS)",
  golf_trail: "FOR: 3D PRO GOLF BALL TRACER",
  golf_theme: "FOR: MINI GOLF (SOLO)",
  bird: "FOR: FLAPPY BIRD",
  snake: "FOR: SNAKE",
  paddle: "FOR: PONG",
  pool_cue: "FOR: 8-BALL POOL",
  pool_table: "FOR: 8-BALL POOL",
  slope_ball: "FOR: 3D SLOPE",
  chess_board: "FOR: CHESS",
  table: "FOR: ROULETTE",
  pinball_table: "FOR: SPACE PINBALL",
  drag_livery: "FOR: PIXEL DRAG RACE",
  tetris_skin: "FOR: TETRIS",
  ttt_skin: "FOR: NOUGHTS & CROSSES",
  reaction_skin: "FOR: REACTION TEST",
  whack_skin: "FOR: WHACK-A-MOLE",
  minesweeper_skin: "FOR: MINESWEEPER",
  clicker_skin: "FOR: CLICKER",
  battleships_skin: "FOR: BATTLESHIPS",
  paint_frame: "FOR: MS PAINT",
};
const SLOT_ORDER = [
  "site",
  "bg",
  "stumbl_skin",
  "weapon_wrap",
  "bowling_ball",
  "bowling_pins",
  "golf_ball",
  "golf_club",
  "golf_trail",
  "golf_theme",
  "pool_cue",
  "pool_table",
  "bird",
  "snake",
  "paddle",
  "slope_ball",
  "chess_board",
  "table",
  "pinball_table",
  "drag_livery",
  "tetris_skin",
  "ttt_skin",
  "reaction_skin",
  "whack_skin",
  "minesweeper_skin",
  "clicker_skin",
  "battleships_skin",
  "paint_frame",
];

export default function Shop({ onLogin }: { onLogin: () => void }) {
  const { user, setUser, items, adminSale, claimDaily } = useAuth();
  const mode = useThemeMode();
  const [slotF, setSlotF] = useState("all");
  const [styleF, setStyleF] = useState("all");
  const [statusF, setStatusF] = useState("all");
  const [sortBy, setSortBy] = useState("default");
  const [searchQ, setSearchQ] = useState("");
  const featured = useFeatured();
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const shopItems = useMemo(
    () => items.filter((i: any) => !i.crate_only && !i.level_exclusive && !i.challenge_exclusive),
    [items]
  );

  const slots = useMemo(
    () =>
      ([...new Set(shopItems.map((i: any) => i.slot))] as string[]).sort(
        (a, b) => SLOT_ORDER.indexOf(a) - SLOT_ORDER.indexOf(b)
      ),
    [shopItems]
  );

  const owned = (item: any) => item.price === 0 || (user?.inventory || []).includes(item.id);
  const equipped = (item: any) => user?.equipped?.[item.slot] === item.id;

  const visibleSlots = useMemo(
    () => (slotF === "all" ? slots : slots.filter((s) => s === slotF)),
    [slots, slotF]
  );

  const act = async (path: string, item_id: string, okMsg: string) => {
    setErr("");
    setMsg("");
    try {
      const u = await api(path, { method: "POST", body: { item_id } });
      setUser(u);
      setMsg(okMsg);
      toast.success(okMsg);
      if (path === "/shop/equip") previewTheme(null);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const daily = async () => {
    setErr("");
    setMsg("");
    try {
      const a = await claimDaily();
      setMsg(`+${a} coins`);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const effectivePrice = (item: any) =>
    featured && featured.item.id === item.id ? featured.price : Number(item.price || 0);

  const filterAndSort = (list: any[], slot: string) => {
    const q = searchQ.trim().toLowerCase();
    const filtered = list.filter((i) => {
      if (i.slot !== slot) return false;
      if (slot === "site" && styleF !== "all" && themeDef(i.id, items).style !== styleF) return false;
      if (q && !i.name.toLowerCase().includes(q) && !(SLOT_BADGE[slot] || "").toLowerCase().includes(q)) {
        return false;
      }
      if (statusF === "owned" && !owned(i)) return false;
      if (statusF === "unowned" && owned(i)) return false;
      if (statusF === "equipped" && !equipped(i)) return false;
      return true;
    });

    if (sortBy === "price_asc") {
      return [...filtered].sort((a, b) => effectivePrice(a) - effectivePrice(b));
    }
    if (sortBy === "price_desc") {
      return [...filtered].sort((a, b) => effectivePrice(b) - effectivePrice(a));
    }
    if (sortBy === "name") {
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    }
    return filtered;
  };

  return (
    <div className="eb-shop" data-testid="game-shop">
      <div className="eb-shop-bar">
        {user ? (
          <>
            <span className="eb-acc-coins">
              <Coins size={18} /> <b data-testid="shop-coins">{user.coins.toLocaleString()}</b> coins
            </span>
            <button className="eb-btn" onClick={daily} data-testid="shop-daily">
              <Gift size={14} /> DAILY 200
            </button>
          </>
        ) : (
          <>
            <span className="eb-muted">
              log in to buy skins — coins and unlocks save to your account.
            </span>
            <button className="eb-btn" onClick={onLogin} data-testid="shop-login">
              <LogIn size={14} /> LOG IN
            </button>
          </>
        )}
        {msg && (
          <span className="eb-ok" data-testid="shop-msg">
            {msg}
          </span>
        )}
        {err && (
          <span className="eb-err" data-testid="shop-err">
            {err}
          </span>
        )}
      </div>

      {adminSale && adminSale.pct > 0 && (
        <div
          className="eb-panel mb-4 p-3 border-2 flex flex-wrap items-center justify-between gap-2"
          style={{
            borderColor: "#ff2fb9",
            background: "linear-gradient(90deg, rgba(255,47,185,0.16), rgba(0,229,255,0.12))",
          }}
          data-testid="shop-admin-sale-banner"
        >
          <div className="text-xs font-mono font-bold text-white flex items-center gap-2">
            <span className="px-2 py-0.5 bg-[#ff2fb9] text-black">-{adminSale.pct}% OFF</span>
            <span>{adminSale.label || "ADMIN FLASH SALE ACTIVE"}</span>
          </div>
          {adminSale.expires_at && (
            <span className="text-[11px] font-mono text-[var(--eb-cyan)]">
              Ends {new Date(adminSale.expires_at).toLocaleTimeString()}
            </span>
          )}
        </div>
      )}

      {/* Dropdown & Search Toolbar for easy selection */}
      <div
        className="eb-panel"
        style={{
          padding: 12,
          marginBottom: 18,
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          alignItems: "center",
        }}
        data-testid="shop-toolbar"
      >
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 10, minWidth: 180, flex: "1 1 180px" }}>
          <span className="eb-muted">CATEGORY</span>
          <select
            className="eb-field"
            value={slotF}
            onChange={(e) => setSlotF(e.target.value)}
            data-testid="shop-category-select"
          >
            <option value="all">ALL CATEGORIES ({shopItems.length})</option>
            {slots.map((s) => (
              <option key={s} value={s}>
                {SLOT_LABELS[s] || s.toUpperCase()} ({shopItems.filter((i: any) => i.slot === s).length})
              </option>
            ))}
          </select>
        </label>

        {(slotF === "all" || slotF === "site") && (
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 10, minWidth: 160, flex: "1 1 160px" }}>
            <span className="eb-muted">THEME STYLE</span>
            <select
              className="eb-field"
              value={styleF}
              onChange={(e) => setStyleF(e.target.value)}
              data-testid="shop-style-select"
            >
              <option value="all">ALL STYLES</option>
              {Object.keys(STYLE_LABELS).map((s) => (
                <option key={s} value={s}>
                  {STYLE_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
        )}

        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 10, minWidth: 140, flex: "1 1 140px" }}>
          <span className="eb-muted">FILTER</span>
          <select
            className="eb-field"
            value={statusF}
            onChange={(e) => setStatusF(e.target.value)}
            data-testid="shop-status-select"
          >
            <option value="all">ALL ITEMS</option>
            <option value="unowned">NOT OWNED</option>
            <option value="owned">OWNED</option>
            <option value="equipped">EQUIPPED</option>
          </select>
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 10, minWidth: 150, flex: "1 1 150px" }}>
          <span className="eb-muted">SORT BY</span>
          <select
            className="eb-field"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            data-testid="shop-sort-select"
          >
            <option value="default">FEATURED / DEFAULT</option>
            <option value="price_asc">PRICE: LOW TO HIGH</option>
            <option value="price_desc">PRICE: HIGH TO LOW</option>
            <option value="name">NAME: A TO Z</option>
          </select>
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 10, minWidth: 180, flex: "1.4 1 180px" }}>
          <span className="eb-muted">SEARCH</span>
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <Search size={13} style={{ position: "absolute", left: 10, opacity: 0.6, pointerEvents: "none" }} />
            <input
              className="eb-field"
              style={{ paddingLeft: 30, width: "100%" }}
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="search cues, cars, themes..."
              data-testid="shop-search"
            />
          </div>
        </label>
      </div>

      {visibleSlots.map((slot) => {
        const list = filterAndSort(shopItems, slot);
        if (list.length === 0) return null;
        return (
          <div className="eb-shop-group" key={slot}>
            <h3 className="eb-shop-head">{SLOT_LABELS[slot] || slot.toUpperCase()}</h3>
            <div className="eb-shop-grid">
              {list.map((item: any) => {
                const isFeatured = Boolean(featured && featured.item.id === item.id);
                return (
                  <div
                    key={item.id}
                    className={`eb-shop-card ${equipped(item) ? "on" : ""} ${
                      isFeatured ? "featured" : ""
                    }`}
                    data-testid={`shop-item-${item.id}`}
                  >
                    {item.admin_sale ? (
                      <span
                        className="eb-totw-badge"
                        style={{ background: "#ff2fb9", color: "#000" }}
                        data-testid={`shop-sale-badge-${item.id}`}
                      >
                        {item.admin_sale.label || "ADMIN SALE"} · -{item.admin_sale.pct}%
                      </span>
                    ) : featured && featured.item.id === item.id ? (
                      <span className="eb-totw-badge" data-testid="shop-featured-badge">
                        THEME OF THE DAY · -{Math.round(featured.discount * 100)}%
                      </span>
                    ) : null}
                    <SkinPreview
                      item={item}
                      mode={mode}
                      testid={`shop-preview-${item.id}`}
                    />
                    <div className="eb-shop-name">{item.name}</div>
                    <div className="eb-shop-tags">
                      <span className="eb-tag" style={{ color: "var(--eb-cyan)", borderColor: "var(--eb-cyan)" }}>
                        {SLOT_BADGE[slot] || slot.toUpperCase()}
                      </span>
                    </div>
                    {slot === "site" && (
                      <div className="eb-shop-style">
                        {STYLE_LABELS[themeDef(item.id, items).style]}
                        <span className="eb-shop-style-btns">
                          {!owned(item) && <WishStar item={item} />}
                          <button
                            className="eb-icon-btn"
                            title="Preview on the whole site"
                            onClick={() => previewTheme(item.id)}
                            data-testid={`shop-try-${item.id}`}
                          >
                            <Eye size={13} />
                          </button>
                        </span>
                      </div>
                    )}
                    <div className="eb-shop-price">
                      {item.price === 0 ? (
                        item.original_price && item.original_price > 0 ? (
                          <>
                            <s>{item.original_price.toLocaleString()}</s> FREE!
                          </>
                        ) : (
                          "free"
                        )
                      ) : item.admin_sale && item.original_price ? (
                        <>
                          <s>{item.original_price.toLocaleString()}</s>{" "}
                          {item.price.toLocaleString()} coins
                        </>
                      ) : featured && featured.item.id === item.id ? (
                        <>
                          <s>{featured.base_price.toLocaleString()}</s>{" "}
                          {featured.price.toLocaleString()} coins
                        </>
                      ) : (
                        `${item.price.toLocaleString()} coins`
                      )}
                    </div>
                    {!user ? (
                      <span className="eb-muted">log in</span>
                    ) : equipped(item) ? (
                      <span className="eb-ok">
                        <Check size={13} /> equipped
                      </span>
                    ) : owned(item) ? (
                      <button
                        className="eb-toggle"
                        onClick={() => act("/shop/equip", item.id, `${item.name} equipped`)}
                        data-testid={`equip-${item.id}`}
                      >
                        EQUIP
                      </button>
                    ) : (
                      <button
                        className="eb-btn"
                        onClick={() => act("/shop/buy", item.id, `bought ${item.name}`)}
                        data-testid={`buy-${item.id}`}
                      >
                        BUY
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {visibleSlots.every((slot) => filterAndSort(shopItems, slot).length === 0) && (
        <div className="eb-panel eb-empty-state" data-testid="shop-empty">
          <p>no items match those filters.</p>
          <button
            className="eb-btn"
            onClick={() => {
              setSlotF("all");
              setStyleF("all");
              setStatusF("all");
              setSearchQ("");
            }}
          >
            RESET FILTERS
          </button>
        </div>
      )}
    </div>
  );
}
