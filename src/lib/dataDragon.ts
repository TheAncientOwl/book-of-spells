import type { Ability } from '../types';

export const DATA_DRAGON = 'https://ddragon.leagueoflegends.com';

const responseCache = new Map<string, Promise<unknown>>();

export function fetchJson<T>(url: string): Promise<T> {
  const cached = responseCache.get(url);
  if (cached) return cached as Promise<T>;

  const request = fetch(url).then(async response => {
    if (!response.ok) {
      throw new Error(`Data Dragon returned ${response.status} for this request.`);
    }
    return response.json() as Promise<T>;
  });

  responseCache.set(url, request);
  request.catch(() => responseCache.delete(url));
  return request;
}

export function formatNumber(value: number, maximumFractionDigits = 1): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits }).format(value);
}

export function progressionValues(
  values: number[] | undefined,
  burn: string | undefined,
): number[] {
  if (values?.length) return values;
  if (!burn) return [];
  return burn
    .split('/')
    .map(value => Number(value.trim()))
    .filter(Number.isFinite);
}

export function formatCost(value: number): string {
  return value === 0 ? 'Free' : formatNumber(value);
}

export function cleanDescription(description: Ability['description']): string {
  return description
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
