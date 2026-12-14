import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, clearToken, getToken, setToken } from "@/lib/api";

export interface User {
  id: string;
  username: string;
  coins: number;
  diamonds?: number;
  inventory: string[];
  equipped: Record<string, string>;
  last_daily: string | null;
  is_admin: boolean;
  avatar: string;
  unlocked_avatars?: string[];
  wishlist: string[];
  completed_challenges?: string[];
  challenge_progress?: Record<string, number>;
  car_colors?: Record<string, string>;
  owned_paints?: Record<string, string[]>;
  car_liveries?: Record<string, string>;
  owned_liveries?: Record<string, string[]>;
  car_cosmetics?: Record<string, Record<string, string>>;
  owned_cosmetics?: Record<string, string[]>;
  car_engine_swaps?: Record<string, string>;
  owned_engine_swaps?: Record<string, string[]>;
  xp?: number;
  level?: number;
  claimed_level_rewards?: number[];
  free_crates?: Record<string, number>;
}

export interface AdminSaleInfo {
  pct: number;
  label: string;
  expires_at: string | null;
}

export interface ShopItem {
  id: string;
  slot: string;
  name: string;
  price: number | null;
  original_price?: number | null;
  admin_sale?: AdminSaleInfo | null;
  value: string;
  pattern: string;
  alt?: string;
  rarity?: string;
  supply?: number | null;
  crate_only?: boolean;
  level_exclusive?: boolean;
  unlock_level?: number;
  secret?: boolean;
  theme?: { style: string; c: [string, string, string, string, string] };
}

interface AuthContextValue {
  user: User | null;
  setUser: (u: User | null) => void;
  ready: boolean;
  items: ShopItem[];
  adminSale: AdminSaleInfo | null;
  reloadShop: () => Promise<void>;
  login: (username: string, password: string) => Promise<User>;
  register: (username: string, password: string) => Promise<User>;
  logout: () => void;
  claimDaily: () => Promise<number>;
  setAvatar: (avatar: string) => Promise<User>;
  changeUsername: (username: string) => Promise<User>;
  changePassword: (current: string, newPassword: string) => Promise<void>;
  refreshUser: () => Promise<User>;
  skin: (slot: string, fallback: string) => string;
  skinItem: (slot: string, fallbackId: string) => ShopItem | null;
}

const AuthCtx = createContext<AuthContextValue | null>(null);

export const useAuth = () => {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<ShopItem[]>([]);
  const [adminSale, setAdminSale] = useState<AdminSaleInfo | null>(null);

  const reloadShop = useCallback(async () => {
    try {
      const d = await api("/shop");
      setItems(d.items || []);
      setAdminSale(d.admin_sale || null);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    reloadShop();
  }, [reloadShop, user?.inventory?.length]);

  useEffect(() => {
    if (!getToken()) {
      setReady(true);
      return;
    }
    api("/auth/me")
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    const onAbuseUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ refreshShop?: boolean; refreshUser?: boolean }>).detail;
      if (detail?.refreshShop) reloadShop();
      if (detail?.refreshUser && getToken()) {
        api("/auth/me").then(setUser).catch(() => {});
      }
    };
    window.addEventListener("eb:abuse-update", onAbuseUpdate);
    return () => window.removeEventListener("eb:abuse-update", onAbuseUpdate);
  }, [reloadShop]);

  const login = useCallback(async (username: string, password: string) => {
    const d = await api("/auth/login", { method: "POST", auth: false, body: { username, password } });
    setToken(d.token);
    setUser(d.user);
    return d.user;
  }, []);

  const register = useCallback(async (username: string, password: string) => {
    const d = await api("/auth/register", { method: "POST", auth: false, body: { username, password } });
    setToken(d.token);
    setUser(d.user);
    return d.user;
  }, []);

  const logout = useCallback(() => {
    api("/auth/logout", { method: "POST" }).catch(() => {});
    clearToken();
    setUser(null);
  }, []);

  const claimDaily = useCallback(async () => {
    const d = await api("/coins/daily", { method: "POST" });
    setUser(d.user);
    return d.awarded;
  }, []);

  const setAvatar = useCallback(async (avatar: string) => {
    const u = await api("/auth/avatar", { method: "POST", body: { avatar } });
    setUser(u);
    return u;
  }, []);

  const changeUsername = useCallback(async (username: string) => {
    const u = await api("/auth/change-username", { method: "POST", body: { username } });
    setUser(u);
    return u;
  }, []);

  const changePassword = useCallback(async (current: string, new_password: string) => {
    await api("/auth/change-password", { method: "POST", body: { current, new_password } });
  }, []);

  const refreshUser = useCallback(async () => {
    const u = await api("/auth/me");
    setUser(u);
    return u;
  }, []);

  const skin = useCallback(
    (slot: string, fallback: string) => {
      const id = user?.equipped?.[slot];
      const item = items.find((i) => i.id === id);
      return item ? item.value : fallback;
    },
    [user, items]
  );

  const skinItem = useCallback(
    (slot: string, fallbackId: string) => {
      const id = user?.equipped?.[slot] || fallbackId;
      return items.find((i) => i.id === id) || items.find((i) => i.id === fallbackId) || null;
    },
    [user, items]
  );

  const value = useMemo(
    () => ({
      user,
      setUser,
      ready,
      items,
      adminSale,
      reloadShop,
      login,
      register,
      logout,
      claimDaily,
      setAvatar,
      changeUsername,
      changePassword,
      refreshUser,
      skin,
      skinItem,
    }),
    [
      user,
      ready,
      items,
      adminSale,
      reloadShop,
      login,
      register,
      logout,
      claimDaily,
      setAvatar,
      changeUsername,
      changePassword,
      refreshUser,
      skin,
      skinItem,
    ]
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
