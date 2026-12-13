"use client";

import Calendar from "@/components/Calendar";
import { ACTIVITY_KEYS, activityLabel } from "@/lib/activity";
import { baseFilter, dayCounts, type Filters, type Period, type Sort } from "@/lib/filters";
import type { Trip } from "@/lib/types";

type Props = {
    trips: Trip[];
    filters: Filters;
    onChange: (f: Filters) => void;
};

export default function TripFilters({ trips, filters, onChange }: Props) {
    const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
    const counts = filters.calendar ? dayCounts(baseFilter(trips, filters)) : {};

    return (
        <div className="filters">
            <input
                placeholder="기록 이름 검색"
                value={filters.query}
                onChange={(e) => set({ query: e.target.value })}
            />
            <div className="row wrap">
                <select value={filters.type} onChange={(e) => set({ type: e.target.value })}>
                    <option value="all">전체 유형</option>
                    {ACTIVITY_KEYS.map((k) => (
                        <option key={k} value={k}>
                            {activityLabel(k)}
                        </option>
                    ))}
                </select>
                <select
                    value={filters.period}
                    disabled={filters.calendar}
                    onChange={(e) => set({ period: e.target.value as Period })}
                >
                    <option value="all">전체 기간</option>
                    <option value="week">최근 7일</option>
                    <option value="month">이번 달</option>
                    <option value="year">올해</option>
                </select>
                <select value={filters.sort} onChange={(e) => set({ sort: e.target.value as Sort })}>
                    <option value="newest">최신순</option>
                    <option value="oldest">오래된순</option>
                    <option value="distance">거리 긴 순</option>
                    <option value="duration">시간 긴 순</option>
                </select>
                <button onClick={() => set({ calendar: !filters.calendar, day: null })}>
                    {filters.calendar ? "목록 보기" : "달력 보기"}
                </button>
            </div>
            {filters.calendar && (
                <Calendar
                    month={filters.month}
                    counts={counts}
                    selectedDay={filters.day}
                    onMonth={(m) => set({ month: m, day: null })}
                    onDay={(d) => set({ day: d })}
                />
            )}
        </div>
    );
}