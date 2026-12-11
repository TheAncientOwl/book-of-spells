export type DescriptionPreference = {
  enabled: boolean;
  error?: string;
};

export type SkillKey = 'Q' | 'W' | 'E';
export type SkillOrder = [SkillKey, SkillKey, SkillKey];
export type SkillLevel = SkillKey | 'R';
export type AbilityKey = 'P' | SkillKey | 'R';

export type SkillOrderRecommendation = {
  maxOrder: SkillOrder;
  levelOrder: SkillLevel[];
  pickRate: number;
  winRate: number;
  games: number;
  patch: string | null;
  url: string;
};

export type SkillOrderSnapshot = {
  generatedAt: string;
  champions: Record<string, SkillOrderRecommendation | null>;
  invalidChampionIds: string[];
};

export type ChampionSummary = {
  id: string;
  name: string;
  title: string;
};

export type DataDragonImage = {
  full: string;
};

export type Ability = {
  name: string;
  description: string;
  image: DataDragonImage;
  cooldown?: number[];
  cooldownBurn?: string;
  cost?: number[];
  costBurn?: string;
  maxrank?: number;
};

export type DisplayAbility = Ability & {
  key: AbilityKey;
  maxRank: number;
};

export type Champion = ChampionSummary & {
  partype: string;
  image: DataDragonImage;
  passive: Ability;
  spells: Ability[];
};

export type ChampionResponse = {
  data: Record<string, Champion>;
};
