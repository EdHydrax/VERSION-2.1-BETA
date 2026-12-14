import { useEffect, useState } from "react";
import { getFeatured } from "@/lib/api";

export interface FeaturedThemeData {
  item: {
    id: string;
    name: string;
    slot: string;
    value: string;
    theme?: { style: string; c: [string, string, string, string, string] };
  };
  week: string;
  ends_at: string;
  discount: number;
  base_price: number;
  price: number;
}

let cache: FeaturedThemeData | null = null;

export function useFeatured() {
  const [f, setF] = useState<FeaturedThemeData | null>(cache);
  useEffect(() => {
    if (cache && new Date(cache.ends_at) > new Date()) return;
    getFeatured()
      .then((d) => {
        cache = d;
        setF(d);
      })
      .catch(() => {});
  }, []);
  return f;
}
