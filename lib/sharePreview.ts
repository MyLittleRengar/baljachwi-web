export type SharePreview = {
    name: string;
    started_at: number;
    ended_at: number | null;
    activity_type: string;
    distance_m: number;
    route: { lat: number; lon: number; seg: number }[];
  };
  
  /** 서버에서 미리보기 정보를 가져옴 (조회수는 오르지 않음). 없거나 만료면 null */
  export async function fetchSharePreview(token: string): Promise<SharePreview | null> {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/get_share_preview`, {
        method: "POST",
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_KEY!,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ p_token: token }),
        cache: "no-store",
      });
      if (!res.ok) return null;
      return ((await res.json()) as SharePreview | null) ?? null;
    } catch {
      return null;
    }
  }
  
  /** 경로를 width x height 안에 비율을 맞춰 그리기 위한 좌표로 바꿈 */
  export function projectRoute(
    route: SharePreview["route"],
    width: number,
    height: number,
    pad: number
  ) {
    if (route.length === 0) {
      return { lines: [] as string[], start: null as number[] | null, end: null as number[] | null };
    }
    const lats = route.map((p) => p.lat);
    const lons = route.map((p) => p.lon);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);
    const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
    const w = Math.max((maxLon - minLon) * k, 1e-6);
    const h = Math.max(maxLat - minLat, 1e-6);
    const scale = Math.min((width - 2 * pad) / w, (height - 2 * pad) / h);
    const ox = (width - w * scale) / 2;
    const oy = (height - h * scale) / 2;
    const pt = (p: { lat: number; lon: number }) => [
      ox + (p.lon - minLon) * k * scale,
      oy + (maxLat - p.lat) * scale,
    ];
  
    const segs = new Map<number, string[]>();
    route.forEach((p) => {
      const [x, y] = pt(p);
      const list = segs.get(p.seg) ?? [];
      list.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      segs.set(p.seg, list);
    });
    const lines = [...segs.values()].filter((l) => l.length >= 2).map((l) => l.join(" "));
    return { lines, start: pt(route[0]), end: pt(route[route.length - 1]) };
  }