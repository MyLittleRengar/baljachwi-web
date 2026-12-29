import type { Marker, Point, Trip } from "./types";

export type ExportFormat = "gpx" | "kml" | "csv";

const esc = (s: string) =>
    s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
const iso = (ms: number) => new Date(ms).toISOString();
const c = (n: number) => n.toFixed(7);

function segments(points: Point[]): Point[][] {
    const map = new Map<number, Point[]>();
    points.forEach((p) => {
        const k = p.segment ?? 0;
        const list = map.get(k) ?? [];
        list.push(p);
        map.set(k, list);
    });
    return [...map.keys()].sort((a, b) => a - b).map((k) => map.get(k)!);
}

function gpx(trip: Trip, points: Point[], markers: Marker[]) {
    let s = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    s += `<gpx version="1.1" creator="발자취" xmlns="http://www.topografix.com/GPX/1/1">\n`;
    s += `  <metadata><name>${esc(trip.name)}</name><time>${iso(trip.started_at)}</time></metadata>\n`;
    markers.forEach((m) => {
        s += `  <wpt lat="${c(m.latitude)}" lon="${c(m.longitude)}"><name>${esc(m.title)}</name>`;
        if (m.memo) s += `<desc>${esc(m.memo)}</desc>`;
        s += `</wpt>\n`;
    });
    s += `  <trk><name>${esc(trip.name)}</name><type>${esc(trip.activity_type)}</type>\n`;
    segments(points).forEach((seg) => {
        s += `    <trkseg>\n`;
        seg.forEach((p) => {
            s += `      <trkpt lat="${c(p.latitude)}" lon="${c(p.longitude)}"><time>${iso(p.recorded_at)}</time></trkpt>\n`;
        });
        s += `    </trkseg>\n`;
    });
    s += `  </trk>\n</gpx>\n`;
    return s;
}

function kml(trip: Trip, points: Point[], markers: Marker[]) {
    let s = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n<Document>\n`;
    s += `  <name>${esc(trip.name)}</name>\n`;
    s += `  <Style id="route"><LineStyle><color>ffe5881e</color><width>4</width></LineStyle></Style>\n`;
    markers.forEach((m) => {
        s += `  <Placemark><name>${esc(m.title)}</name>`;
        if (m.memo) s += `<description>${esc(m.memo)}</description>`;
        s += `<Point><coordinates>${c(m.longitude)},${c(m.latitude)},0</coordinates></Point></Placemark>\n`;
    });
    segments(points)
        .filter((seg) => seg.length >= 2)
        .forEach((seg, i) => {
            s += `  <Placemark><name>${esc(trip.name)} 구간 ${i + 1}</name><styleUrl>#route</styleUrl>`;
            s += `<LineString><tessellate>1</tessellate><coordinates>`;
            s += seg.map((p) => `${c(p.longitude)},${c(p.latitude)},0`).join(" ");
            s += `</coordinates></LineString></Placemark>\n`;
        });
    s += `</Document>\n</kml>\n`;
    return s;
}

// 엑셀이 수식으로 실행하지 않도록 = + - @ 등으로 시작하는 글자 앞에 '를 붙인다
const csvField = (raw: string) => {
    const v = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
};

function csv(_trip: Trip, points: Point[], markers: Marker[]) {
    let s = "\uFEFF"; // 엑셀에서 한글이 깨지지 않게 BOM을 붙임
    s += "type,segment,time,time_ms,latitude,longitude,accuracy,title,memo\n";
    [...points]
        .sort((a, b) => a.recorded_at - b.recorded_at)
        .forEach((p) => {
            s += `point,${p.segment ?? 0},${iso(p.recorded_at)},${p.recorded_at},${c(p.latitude)},${c(p.longitude)},,,\n`;
        });
    markers.forEach((m) => {
        s += `marker,,,,${c(m.latitude)},${c(m.longitude)},,${csvField(m.title)},${csvField(m.memo)}\n`;
    });
    return s;
}

const MIME: Record<ExportFormat, string> = {
    gpx: "application/gpx+xml",
    kml: "application/vnd.google-earth.kml+xml",
    csv: "text/csv",
};

export function downloadExport(format: ExportFormat, trip: Trip, points: Point[], markers: Marker[]) {
    const text = format === "gpx" ? gpx(trip, points, markers) : format === "kml" ? kml(trip, points, markers) : csv(trip, points, markers);
    const safe = trip.name.replace(/[\\/:*?"<>|]/g, "_").trim() || "발자취";
    const url = URL.createObjectURL(new Blob([text], { type: `${MIME[format]};charset=utf-8` }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safe}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}