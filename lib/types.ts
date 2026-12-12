export type Trip = {
    id: string;
    name: string;
    started_at: number;
    ended_at: number | null;
  };
  
  export type Point = {
    latitude: number;
    longitude: number;
    recorded_at: number;
  };
  
  export type Marker = {
    id: string;
    latitude: number;
    longitude: number;
    title: string;
    memo: string;
  };