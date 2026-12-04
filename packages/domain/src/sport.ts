export const SPORTS = ["football", "ice_hockey", "volleyball"] as const;

export type Sport = (typeof SPORTS)[number];

export const isSport = (value: string): value is Sport => SPORTS.some((sport) => sport === value);
