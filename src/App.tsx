import { useEffect, useMemo, useRef, useState } from 'react';
import './App.css';

const DATA_DRAGON = 'https://ddragon.leagueoflegends.com';
const DESCRIPTION_PREFERENCE_KEY = 'rift-atlas-show-ability-descriptions';

type DescriptionPreference = {
  enabled: boolean;
  error?: string;
};

type SkillKey = 'Q' | 'W' | 'E';
type SkillOrder = [SkillKey, SkillKey, SkillKey];
type SkillLevel = SkillKey | 'R';
type AbilityKey = 'P' | SkillKey | 'R';

type SkillOrderRecommendation = {
  maxOrder: SkillOrder;
  levelOrder: SkillLevel[];
  pickRate: number;
  winRate: number;
  games: number;
  patch: string | null;
  url: string;
};

type SkillOrderSnapshot = {
  generatedAt: string;
  champions: Record<string, SkillOrderRecommendation | null>;
  invalidChampionIds: string[];
};

const SKILL_KEYS = ['Q', 'W', 'E'] as const;
const DEFAULT_SKILL_ORDER: SkillOrder = ['Q', 'W', 'E'];
const LEVELING_PLAN = [0, 1, 2, 0, 0, 'R', 0, 1, 0, 1, 'R', 1, 1, 2, 2, 'R', 2, 2] as const;

type ChampionSummary = {
  id: string;
  name: string;
  title: string;
};

type DataDragonImage = {
  full: string;
};

type Ability = {
  name: string;
  description: string;
  image: DataDragonImage;
  cooldown?: number[];
  cooldownBurn?: string;
  cost?: number[];
  costBurn?: string;
  maxrank?: number;
};

type DisplayAbility = Ability & {
  key: AbilityKey;
  maxRank: number;
};

type Champion = ChampionSummary & {
  partype: string;
  image: DataDragonImage;
  passive: Ability;
  spells: Ability[];
};

type ChampionResponse = {
  data: Record<string, Champion>;
};

const responseCache = new Map<string, Promise<unknown>>();

function fetchJson<T>(url: string): Promise<T> {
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

function formatNumber(value: number, maximumFractionDigits = 1): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits }).format(value);
}

function progressionValues(values: number[] | undefined, burn: string | undefined): number[] {
  if (values?.length) return values;
  if (!burn) return [];
  return burn
    .split('/')
    .map(value => Number(value.trim()))
    .filter(Number.isFinite);
}

function formatCost(value: number): string {
  return value === 0 ? 'Free' : formatNumber(value);
}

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

function parseSkillOrderSnapshot(value: unknown): SkillOrderSnapshot {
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
      ? rawRecommendation['levelOrder'] ?? []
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

function getSkillRanksAtLevel(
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
      order.find(key => ranks[key] < maxBasicRank) ??
      order.find(key => ranks[key] < 5);
    if (nextSkill) ranks[nextSkill] += 1;
  }

  return ranks;
}

function cleanDescription(description: string): string {
  return description
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function readDescriptionPreference(): DescriptionPreference {
  try {
    const savedPreference = window.localStorage.getItem(DESCRIPTION_PREFERENCE_KEY);
    return { enabled: savedPreference === null || savedPreference === 'true' };
  } catch (error: unknown) {
    return {
      enabled: true,
      error: `Could not load this preference: ${
        error instanceof Error ? error.message : 'browser storage is unavailable.'
      }`,
    };
  }
}

function ArrowIcon({ direction }: { direction: 'up' | 'down' | 'left' | 'right' }) {
  const rotation = { up: -90, right: 0, down: 90, left: 180 }[direction];
  return (
    <svg
      aria-hidden='true'
      className='arrow-icon'
      viewBox='0 0 24 24'
      style={{ transform: `rotate(${rotation}deg)` }}
    >
      <path d='M5 12h14M13 5l7 7-7 7' />
    </svg>
  );
}

function App() {
  const [version, setVersion] = useState('');
  const [champions, setChampions] = useState<ChampionSummary[]>([]);
  const [championId, setChampionId] = useState('Akshan');
  const [champion, setChampion] = useState<Champion | null>(null);
  const [championLevel, setChampionLevel] = useState(1);
  const [descriptionPreference, setDescriptionPreference] = useState(
    readDescriptionPreference,
  );
  const [query, setQuery] = useState('');
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [championError, setChampionError] = useState('');
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [championLoading, setChampionLoading] = useState(true);
  const [retryCatalog, setRetryCatalog] = useState(0);
  const [retryChampion, setRetryChampion] = useState(0);
  const [skillOrderSnapshot, setSkillOrderSnapshot] = useState<SkillOrderSnapshot | null>(null);
  const [skillOrderLoading, setSkillOrderLoading] = useState(true);
  const [skillOrderError, setSkillOrderError] = useState('');
  const selectorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}skill-orders.json`, {
          cache: 'no-cache',
        });
        if (!response.ok) {
          throw new Error(`Could not load the saved OP.GG snapshot (${response.status}).`);
        }
        const data: unknown = await response.json();
        if (active) setSkillOrderSnapshot(parseSkillOrderSnapshot(data));
      } catch (error: unknown) {
        if (!active) return;
        setSkillOrderError(
          error instanceof Error ? error.message : 'Could not load the saved OP.GG snapshot.',
        );
      } finally {
        if (active) setSkillOrderLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const versions = await fetchJson<string[]>(`${DATA_DRAGON}/api/versions.json`);
        const latestVersion = versions[0];
        const response = await fetchJson<{ data: Record<string, ChampionSummary> }>(
          `${DATA_DRAGON}/cdn/${latestVersion}/data/en_US/champion.json`,
        );
        if (!active) return;
        setVersion(latestVersion);
        setChampions(Object.values(response.data).sort((a, b) => a.name.localeCompare(b.name)));
      } catch (error: unknown) {
        if (!active) return;
        setCatalogError(error instanceof Error ? error.message : 'Unable to load champion data.');
      } finally {
        if (active) setCatalogLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [retryCatalog]);

  useEffect(() => {
    if (!version || !championId) return;
    let active = true;

    fetchJson<ChampionResponse>(
      `${DATA_DRAGON}/cdn/${version}/data/en_US/champion/${championId}.json`,
    )
      .then(response => {
        if (!active) return;
        const selectedChampion = response.data[championId];
        if (!selectedChampion) throw new Error(`Champion data for ${championId} was not found.`);
        setChampion(selectedChampion);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setChampionError(error instanceof Error ? error.message : 'Unable to load this champion.');
      })
      .finally(() => {
        if (active) setChampionLoading(false);
      });

    return () => {
      active = false;
    };
  }, [version, championId, retryChampion]);

  const abilities = useMemo<DisplayAbility[]>(() => {
    if (!champion) return [];
    return [
      { ...champion.passive, key: 'P', maxRank: 0 },
      ...champion.spells.map((spell, index) => ({
        ...spell,
        key: (['Q', 'W', 'E', 'R'] as const)[index] ?? 'R',
        maxRank: spell.maxrank ?? (index === 3 ? 3 : 5),
      })),
    ];
  }, [champion]);
  const skillOrderRecommendation =
    skillOrderSnapshot?.champions[championId] ?? null;
  const skillOrderRecordInvalid =
    skillOrderSnapshot?.invalidChampionIds.includes(championId) ?? false;
  const skillOrder = skillOrderRecommendation?.maxOrder ?? DEFAULT_SKILL_ORDER;
  const abilityRanks = getSkillRanksAtLevel(
    championLevel,
    skillOrder,
    skillOrderRecommendation?.levelOrder,
  );
  const filteredChampions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return champions;
    return champions.filter(item =>
      `${item.name} ${item.title}`.toLowerCase().includes(normalizedQuery),
    );
  }, [champions, query]);
  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (selectorRef.current && !selectorRef.current.contains(event.target as Node)) {
        setSelectorOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function chooseChampion(selectedId: string) {
    if (selectedId !== championId) {
      setChampionLoading(true);
      setChampionError('');
      setChampion(null);
      setChampionLevel(1);
      setChampionId(selectedId);
    }
    setQuery('');
    setSelectorOpen(false);
  }

  function retryChampionLoad() {
    setChampion(null);
    setChampionLoading(true);
    setChampionError('');
    setRetryChampion(attempt => attempt + 1);
  }

  function updateDescriptionPreference(enabled: boolean) {
    try {
      window.localStorage.setItem(DESCRIPTION_PREFERENCE_KEY, String(enabled));
      setDescriptionPreference({ enabled });
    } catch (error: unknown) {
      setDescriptionPreference({
        enabled,
        error: `Could not save this preference: ${
          error instanceof Error ? error.message : 'browser storage is unavailable.'
        }`,
      });
    }
  }

  return (
    <main className='app-shell min-h-screen px-0 py-8 sm:px-6 sm:py-12'>
      <div className='ambient ambient-one' aria-hidden='true' />
      <div className='ambient ambient-two' aria-hidden='true' />
      <header className='page-brand mx-auto mb-5 flex max-w-3xl items-center justify-between'>
        <div className='flex items-center gap-3'>
          <img className='brand-mark' src={`${import.meta.env.BASE_URL}favicon.svg`} alt='' />
          <div>
            <p className='brand-name'>
              BOOK<span> OF </span>SPELLS
            </p>
            <p className='brand-caption'>CHAMPION REFERENCE</p>
          </div>
        </div>
        <div className='live-indicator'>
          <span /> LIVE DATA
        </div>
      </header>

      <section className='dashboard-card mx-auto max-w-3xl'>
        <div className='card-glow' aria-hidden='true' />
        <div className='card-content'>
          <div className='selector-wrap' ref={selectorRef}>
            <label className='eyebrow' htmlFor='champion-search'>
              CHOOSE YOUR CHAMPION
            </label>
            <div className='selector-control'>
              <svg aria-hidden='true' viewBox='0 0 24 24' className='search-icon'>
                <circle cx='10.8' cy='10.8' r='6.8' />
                <path d='m16 16 4 4' />
              </svg>
              <input
                id='champion-search'
                role='combobox'
                aria-expanded={selectorOpen}
                aria-controls='champion-options'
                aria-autocomplete='list'
                placeholder={catalogLoading ? 'Loading champions…' : 'Search champions'}
                value={selectorOpen ? query : (champion?.name ?? query)}
                onFocus={() => {
                  setSelectorOpen(true);
                  setQuery('');
                }}
                onChange={event => {
                  setQuery(event.target.value);
                  setSelectorOpen(true);
                }}
                disabled={catalogLoading || Boolean(catalogError)}
              />
              <span className='champion-count'>{champions.length} CHAMPIONS</span>
              <ArrowIcon direction={selectorOpen ? 'up' : 'down'} />
            </div>
            {selectorOpen && !catalogLoading && (
              <div id='champion-options' className='champion-options' role='listbox'>
                {filteredChampions.length ? (
                  filteredChampions.slice(0, 60).map(item => (
                    <button
                      className={`champion-option ${item.id === championId ? 'selected' : ''}`}
                      key={item.id}
                      type='button'
                      role='option'
                      aria-selected={item.id === championId}
                      onClick={() => chooseChampion(item.id)}
                    >
                      <img
                        src={`${DATA_DRAGON}/cdn/${version}/img/champion/${item.id}.png`}
                        alt=''
                      />
                      <span>{item.name}</span>
                      <small>{item.title}</small>
                    </button>
                  ))
                ) : (
                  <p className='empty-options'>No champions match “{query}”.</p>
                )}
                {filteredChampions.length > 60 && (
                  <p className='options-hint'>Keep typing to narrow your search.</p>
                )}
              </div>
            )}
          </div>

          {catalogError ? (
            <div className='state-message error-message' role='alert'>
              <span className='state-icon'>!</span>
              <div>
                <strong>Couldn’t reach Data Dragon</strong>
                <p>{catalogError}</p>
              </div>
              <button
                type='button'
                className='text-button'
                onClick={() => {
                  setCatalogError('');
                  setCatalogLoading(true);
                  setRetryCatalog(attempt => attempt + 1);
                }}
              >
                Try again
              </button>
            </div>
          ) : catalogLoading || championLoading ? (
            <div className='loading-state' role='status'>
              <span className='loader' />
              <span>{catalogLoading ? 'Loading the Rift…' : 'Summoning champion data…'}</span>
            </div>
          ) : championError ? (
            <div className='state-message error-message' role='alert'>
              <span className='state-icon'>!</span>
              <div>
                <strong>Champion data unavailable</strong>
                <p>{championError}</p>
              </div>
              <button type='button' className='text-button' onClick={retryChampionLoad}>
                Try again
              </button>
            </div>
          ) : champion && abilities.length ? (
            <>
              <section className='champion-header' aria-label='Champion overview'>
                <div className='portrait-wrap'>
                  <div className='portrait-ring'>
                    <img
                      className='champion-portrait'
                      src={`${DATA_DRAGON}/cdn/${version}/img/champion/${champion.id}.png`}
                      alt={`${champion.name} portrait`}
                    />
                  </div>
                  <div className='level-badge'>
                    <span>LVL</span>
                    <strong>{championLevel}</strong>
                  </div>
                </div>
                <div className='champion-heading'>
                  <span className='eyebrow'>CHAMPION PROFILE</span>
                  <h1>{champion.name}</h1>
                  <p className='champion-title'>{champion.title}</p>
                  <div className='champion-heading-meta'>
                    <span className='patch-badge'>
                      <span /> PATCH {version}
                    </span>
                    <label className='description-toggle champion-description-toggle'>
                      <input
                        type='checkbox'
                        checked={descriptionPreference.enabled}
                        onChange={event => updateDescriptionPreference(event.target.checked)}
                      />
                      <span>Tooltips</span>
                    </label>
                  </div>
                </div>
              </section>

              <section className='ability-section' aria-label='Ability details'>
                {descriptionPreference.error && (
                  <p className='preference-error' role='status'>
                    {descriptionPreference.error}
                  </p>
                )}
                <div className='skill-order-card' aria-label={`${champion.name} skill order`}>
                  <div className='skill-order-title'>
                    <h2>{champion.name} Skill order</h2>
                    {skillOrderRecommendation && (
                      <a
                        aria-label={`View ${champion.name} skill order on OP.GG`}
                        href={skillOrderRecommendation.url}
                        rel='noreferrer'
                        target='_blank'
                      >
                        <svg aria-hidden='true' viewBox='0 0 24 24'>
                          <path d='m9 5 7 7-7 7' />
                        </svg>
                      </a>
                    )}
                  </div>
                  {skillOrderLoading ? (
                    <p className='skill-order-empty' role='status'>
                      Loading OP.GG skill order…
                    </p>
                  ) : skillOrderRecommendation ? (
                    <div className='skill-order-content'>
                      <div className='skill-order-main'>
                        <div
                          aria-label={`Max priority: ${skillOrderRecommendation.maxOrder.join(' then ')}`}
                          className='skill-order-priority'
                          role='img'
                        >
                          {skillOrderRecommendation.maxOrder.map((key, index) => {
                            const spell = champion.spells[SKILL_KEYS.indexOf(key)];
                            if (!spell) return null;
                            return (
                              <div className='skill-priority-step' key={key}>
                                <span className='skill-priority-icon'>
                                  <img
                                    src={`${DATA_DRAGON}/cdn/${version}/img/spell/${spell.image.full}`}
                                    alt=''
                                  />
                                  <span className={`skill-order-key skill-order-key-${key.toLowerCase()}`}>
                                    {key}
                                  </span>
                                </span>
                                {index < skillOrderRecommendation.maxOrder.length - 1 && (
                                  <svg
                                    aria-hidden='true'
                                    className='skill-order-chevron'
                                    viewBox='0 0 24 24'
                                  >
                                    <path d='m9 5 7 7-7 7' />
                                  </svg>
                                )}
                              </div>
                            );
                          })}
                        </div>
                        {skillOrderRecommendation.levelOrder.length > 0 ? (
                          <div
                            aria-label={`Skill ranks by level: ${skillOrderRecommendation.levelOrder.join(', ')}`}
                            className='skill-level-sequence'
                            role='img'
                          >
                            {skillOrderRecommendation.levelOrder.map((key, index) => (
                              <span
                                aria-hidden='true'
                                className={`skill-level-chip skill-order-key-${key.toLowerCase()}`}
                                key={`${key}-${index}`}
                                title={`Level ${index + 1}: ${key}`}
                              >
                                {key}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className='skill-sequence-empty' role='status'>
                            Per-level sequence unavailable in this snapshot.
                          </p>
                        )}
                      </div>
                      <div className='skill-order-stats' aria-label='Skill-order statistics'>
                        <div
                          aria-label={`${formatNumber(skillOrderRecommendation.pickRate, 2)}% pick rate, ${formatNumber(skillOrderRecommendation.games, 0)} games`}
                          className='skill-order-pick-rate'
                        >
                          <strong>{formatNumber(skillOrderRecommendation.pickRate, 2)}%</strong>
                          <span>{formatNumber(skillOrderRecommendation.games, 0)} games</span>
                        </div>
                        <div
                          aria-label={`${formatNumber(skillOrderRecommendation.winRate, 2)}% win rate`}
                          className='skill-order-win-rate'
                        >
                          {formatNumber(skillOrderRecommendation.winRate, 2)}%
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className='skill-order-empty' role='status'>
                      {skillOrderError
                        ? `OP.GG skill order unavailable: ${skillOrderError} Rank highlights use the default Q > W > E order.`
                        : skillOrderRecordInvalid
                          ? `OP.GG skill-order data for ${champion.name} is invalid. Rank highlights use the default Q > W > E order.`
                          : 'No OP.GG skill order found for this champion. Rank highlights use the default Q > W > E order.'}
                    </p>
                  )}
                </div>
                <section
                  className='level-controls ability-level-controls'
                  aria-label='Champion level controls'
                >
                  <button
                    type='button'
                    className='level-button level-down'
                    disabled={championLevel <= 1}
                    onClick={() => setChampionLevel(level => Math.max(1, level - 1))}
                  >
                    <span aria-hidden='true'>−</span> Level down
                  </button>
                  <div className='level-track' aria-hidden='true'>
                    <span style={{ width: `${((championLevel - 1) / 17) * 100}%` }} />
                  </div>
                  <button
                    type='button'
                    className='level-button level-up'
                    disabled={championLevel >= 18}
                    onClick={() => setChampionLevel(level => Math.min(18, level + 1))}
                  >
                    <span aria-hidden='true'>+</span> Level up
                  </button>
                </section>
                <div className='ability-list'>
                  {abilities.map((ability, index) => {
                    const isPassiveAbility = index === 0;
                    const currentRank =
                      ability.key === 'P' ? 0 : abilityRanks[ability.key];
                    const cooldownValues = progressionValues(
                      ability.cooldown,
                      ability.cooldownBurn,
                    );
                    const costValues = progressionValues(ability.cost, ability.costBurn);

                    return (
                      <article
                        className={`ability-card ${descriptionPreference.enabled ? '' : 'compact'}`}
                        key={`${ability.key}-${ability.name}`}
                      >
                        <div className='ability-identity'>
                          <div className='spell-icon-wrap'>
                            <img
                              src={`${DATA_DRAGON}/cdn/${version}/img/${isPassiveAbility ? 'passive' : 'spell'}/${ability.image.full}`}
                              alt=''
                            />
                            <span className='key-chip'>{ability.key}</span>
                          </div>
                          <div className='ability-name-wrap'>
                            <h3>{ability.name}</h3>
                            {!isPassiveAbility && (
                              <div className='ability-name-meta'>
                                <span className='ability-rank-badge'>
                                  RANK {currentRank}/{ability.maxRank}
                                </span>
                              </div>
                            )}
                            {descriptionPreference.enabled && (
                              <p>{cleanDescription(ability.description)}</p>
                            )}
                          </div>
                        </div>
                        <div className='ability-stats'>
                          {isPassiveAbility ? (
                            <div className='passive-note'>
                              <span className='stat-label'>PASSIVE</span>
                              <strong>Always active</strong>
                            </div>
                          ) : (
                            <>
                              {cooldownValues.length > 0 && (
                                <div className='ability-stat-row'>
                                  <span className='stat-label'>COOLDOWN</span>
                                  <div
                                    className='cooldown-values'
                                    aria-label={`Cooldown progression: ${cooldownValues.map(value => `${formatNumber(value)} seconds`).join(', ')}`}
                                  >
                                    {cooldownValues.map((value, cooldownIndex) => (
                                      <span
                                        className={
                                          currentRank > 0 &&
                                          cooldownIndex ===
                                            Math.min(currentRank, cooldownValues.length) - 1
                                            ? 'current'
                                            : ''
                                        }
                                        key={`${value}-${cooldownIndex}`}
                                      >
                                        {formatNumber(value)}
                                        <small>s</small>
                                        {cooldownIndex < cooldownValues.length - 1 && <i>/</i>}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {costValues.length > 0 && (
                                <div className='ability-stat-row'>
                                  <span className='stat-label'>
                                    {champion.partype === 'None'
                                      ? 'COST'
                                      : `${champion.partype.toUpperCase()} COST`}
                                  </span>
                                  {costValues.every(value => value === costValues[0]) ? (
                                    <strong className='stat-value'>
                                      {formatCost(costValues[0])}
                                    </strong>
                                  ) : (
                                    <div
                                      className='cooldown-values'
                                      aria-label={`Cost progression: ${costValues.map(formatCost).join(', ')}`}
                                    >
                                      {costValues.map((value, costIndex) => (
                                        <span
                                          className={
                                            currentRank > 0 &&
                                            costIndex === Math.min(currentRank, costValues.length) - 1
                                              ? 'current'
                                              : ''
                                          }
                                          key={`${value}-${costIndex}`}
                                        >
                                          {formatCost(value)}
                                          {costIndex < costValues.length - 1 && <i>/</i>}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            </>
          ) : null}
          <footer className='card-footer'>
            <span>RIOT GAMES DATA DRAGON</span>
            {version && <span>v{version}</span>}
          </footer>
        </div>
      </section>
      <p className='page-footnote'>
        Unofficial community reference · Ability data from Data Dragon; skill-order data from OP.GG.
      </p>
    </main>
  );
}

export default App;
