// The GW2 API v2 responses this app reads, trimmed to the fields it uses. Field names are the API's.

export type Tier = { count: number; points: number };

/**
 * One objective of an achievement: a line of text, or an item, skin or mini to collect (by id, often with a hint in
 * `text`). A handful of achievements list empty objects.
 */
export type Bit = { type?: "Text" | "Item" | "Skin" | "Minipet"; id?: number; text?: string };

export type Achievement = {
  id: number;
  name: string;
  description: string;
  requirement: string;
  icon?: string;
  /** Pvp, Repeatable, Hidden, RequiresUnlock, Daily, Weekly, Monthly, IgnoreNearlyComplete, Permanent… */
  flags: string[];
  tiers: Tier[];
  prerequisites?: number[];
  /** Most AP a Repeatable can ever give; -1 on a few whose tiers pay nothing. */
  point_cap?: number;
  bits?: Bit[];
};

/** One entry of /v2/account/achievements: only achievements the account has touched appear. */
export type Progress = {
  id: number;
  current?: number;
  max?: number;
  done: boolean;
  /** Finished runs of a Repeatable. */
  repeated?: number;
  /** Present on RequiresUnlock achievements; absent means unlocked. */
  unlocked?: boolean;
  /** Indexes into the achievement's `bits` that are done, on this run for a Repeatable. Left out once it's done. */
  bits?: number[];
};

export type Category = {
  id: number;
  name: string;
  order: number;
  icon: string;
  achievements: { id: number; flags?: string[] }[];
};

export type Group = { id: string; name: string; order: number; categories: number[] };

export type Account = {
  name: string;
  access: string[];
  /** Both need the progression permission. */
  daily_ap?: number;
  monthly_ap?: number;
};

export type TokenInfo = { permissions: string[] };

/** The part of an item, skin or mini this app shows. */
export type Named = { id: number; name: string; icon?: string };

/** GW2 Efficiency's count of tracked accounts that have finished each achievement, keyed by id. */
export type Unlocks = { total: number; updatedAt: string; data: Record<string, number> };
