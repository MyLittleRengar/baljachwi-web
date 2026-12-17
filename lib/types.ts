export type Trip = {
    id: string;
    name: string;
    started_at: number;
    ended_at: number | null;
    share_token: string | null;
    activity_type: string;
    deleted_at?: number;
    share_expires_at?: number;
    share_privacy_m?: number;
    share_view_count?: number;
    share_last_viewed_at?: number;
    share_stop_on_end?: boolean;
};

export type Point = {
    latitude: number;
    longitude: number;
    recorded_at: number;
    segment: number;
};

export type Marker = {
    id: string;
    latitude: number;
    longitude: number;
    title: string;
    memo: string;
};