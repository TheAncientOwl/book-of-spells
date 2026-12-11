import type { SkillKey, SkillLevel, SkillOrder, SkillOrderSnapshot } from '../types';

export const SKILL_KEYS = ['Q', 'W', 'E'] as const;
export const DEFAULT_SKILL_ORDER: SkillOrder = ['Q', 'W', 'E'];
const LEVELING_PLAN = [0, 1, 2, 0, 0, 'R', 0, 1, 0, 1, 'R', 1, 1, 2, 2, 'R', 2, 2] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSkillOrder(value: unknown): value is SkillOrder {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every(key => key === 'Q' || key === 'W' || key === 'E') &&
    new Set(value).size === 3
  );
}

function isSkillLevelOrder(value: unknown): value is SkillLevel[] {
  return (
    Array.isArray(value) &&
    value.every(key => key === 'Q' || key === 'W' || key === 'E' || key === 'R')
  );
}

export function parseSkillOrderSnapshot(value: unknown): SkillOrderSnapshot {
  if (
    !isRecord(value) ||
    typeof value['generatedAt'] !== 'string' ||
    !isRecord(value['champions'])
  ) {
    throw new Error('The saved OP.GG skill-order data has an invalid format.');
  }

  const champions: SkillOrderSnapshot['champions'] = {};
  const invalidChampionIds: string[] = [];
  for (const [championId, rawRecommendation] of Object.entries(value['champions'])) {
    if (rawRecommendation === null) {
      champions[championId] = null;
      continue;
    }

    const levelOrder = isRecord(rawRecommendation)
      ? (rawRecommendation['levelOrder'] ?? [])
      : undefined;
    if (
      !isRecord(rawRecommendation) ||
      !isSkillOrder(rawRecommendation['maxOrder']) ||
      !isSkillLevelOrder(levelOrder) ||
      typeof rawRecommendation['pickRate'] !== 'number' ||
      !Number.isFinite(rawRecommendation['pickRate']) ||
      typeof rawRecommendation['winRate'] !== 'number' ||
      !Number.isFinite(rawRecommendation['winRate']) ||
      typeof rawRecommendation['games'] !== 'number' ||
      !Number.isInteger(rawRecommendation['games']) ||
      !(typeof rawRecommendation['patch'] === 'string' || rawRecommendation['patch'] === null) ||
      typeof rawRecommendation['url'] !== 'string'
    ) {
      champions[championId] = null;
      invalidChampionIds.push(championId);
      continue;
    }

    let sourceUrl: URL;
    try {
      sourceUrl = new URL(rawRecommendation['url']);
    } catch {
      champions[championId] = null;
      invalidChampionIds.push(championId);
      continue;
    }
    if (sourceUrl.origin !== 'https://op.gg') {
      champions[championId] = null;
      invalidChampionIds.push(championId);
      continue;
    }

    champions[championId] = {
      maxOrder: rawRecommendation['maxOrder'],
      levelOrder,
      pickRate: rawRecommendation['pickRate'],
      winRate: rawRecommendation['winRate'],
      games: rawRecommendation['games'],
      patch: rawRecommendation['patch'],
      url: rawRecommendation['url'],
    };
  }

  return { generatedAt: value['generatedAt'], champions, invalidChampionIds };
}

export function getSkillRanksAtLevel(
  level: number,
  order: SkillOrder,
  levelOrder: SkillLevel[] = [],
): Record<SkillKey | 'R', number> {
  const ranks: Record<SkillKey | 'R', number> = { Q: 0, W: 0, E: 0, R: 0 };
  if (levelOrder.length === 0) {
    for (const step of LEVELING_PLAN.slice(0, level)) {
      const key = step === 'R' ? 'R' : order[step];
      ranks[key] += 1;
    }
    return ranks;
  }

  const knownSteps = levelOrder.slice(0, level);
  for (const key of knownSteps) {
    ranks[key] += 1;
  }

  for (let nextLevel = knownSteps.length + 1; nextLevel <= level; nextLevel += 1) {
    if ([6, 11, 16].includes(nextLevel) && ranks.R < 3) {
      ranks.R += 1;
      continue;
    }

    const maxBasicRank = Math.min(5, Math.floor((nextLevel + 1) / 2));
    const nextSkill =
      order.find(key => ranks[key] < maxBasicRank) ?? order.find(key => ranks[key] < 5);
    if (nextSkill) ranks[nextSkill] += 1;
  }

  return ranks;
}
