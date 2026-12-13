"use client";

import { useState } from "react";
import { downloadExport, type ExportFormat } from "@/lib/export";
import type { Marker, Point, Trip } from "@/lib/types";

const FORMATS: ExportFormat[] = ["gpx", "kml", "csv"];

export default function ExportMenu({
    trip,
    points,
    markers,
}: {
    trip: Trip;
    points: Point[];
    markers: Marker[];
}) {
    const [open, setOpen] = useState(false);
    return (
        <div className="export">
            <button onClick={() => setOpen(!open)}>내보내기</button>
            {open && (
                <div className="export-menu">
                    {FORMATS.map((f) => (
                        <button
                            key={f}
                            onClick={() => {
                                downloadExport(f, trip, points, markers);
                                setOpen(false);
                            }}
                        >
                            {f.toUpperCase()}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}