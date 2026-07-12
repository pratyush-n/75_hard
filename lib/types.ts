export type Rules = { diet: boolean; workouts: boolean; water: boolean; read: boolean; photo: boolean };

export type TrackerMedia = {
  id: string;
  entry_day: number;
  type: "image" | "video";
  storage_path: string;
  created_at: string;
  url?: string;
};

export type Entry = {
  day: number;
  date: string;
  workout1: string | null;
  workout2: string | null;
  diet: string | null;
  reading: string | null;
  water_litres: number | null;
  notes: string | null;
  rules: Rules;
  created_at: string;
  updated_at: string;
  media?: TrackerMedia[];
};

export const emptyRules: Rules = { diet: false, workouts: false, water: false, read: false, photo: false };
