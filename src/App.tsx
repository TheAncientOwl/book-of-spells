import { useMemo, useState } from 'react';
import { ChampionProfile } from './components/ChampionProfile';
import { ChampionSelector } from './components/ChampionSelector';
import { useChampionData } from './hooks/useChampionData';
import { useSkillOrderSnapshot } from './hooks/useSkillOrderSnapshot';
import { DEFAULT_SKILL_ORDER, getSkillRanksAtLevel } from './lib/skillOrder';
import type { DescriptionPreference, DisplayAbility } from './types';
import './App.css';

const DESCRIPTION_PREFERENCE_KEY = 'rift-atlas-show-ability-descriptions';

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

function App() {
  const [championLevel, setChampionLevel] = useState(1);
  const [descriptionPreference, setDescriptionPreference] = useState(readDescriptionPreference);
  const {
    version,
    champions,
    championId,
    champion,
    catalogError,
    championError,
    catalogLoading,
    championLoading,
    chooseChampion: selectChampion,
    retryCatalogLoad,
    retryChampionLoad,
  } = useChampionData();
  const {
    snapshot: skillOrderSnapshot,
    loading: skillOrderLoading,
    error: skillOrderError,
  } = useSkillOrderSnapshot();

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

  const skillOrderRecommendation = skillOrderSnapshot?.champions[championId] ?? null;
  const skillOrderRecordInvalid =
    skillOrderSnapshot?.invalidChampionIds.includes(championId) ?? false;
  const abilityRanks = getSkillRanksAtLevel(
    championLevel,
    skillOrderRecommendation?.maxOrder ?? DEFAULT_SKILL_ORDER,
    skillOrderRecommendation?.levelOrder,
  );

  function chooseChampion(selectedId: string) {
    if (selectedId !== championId) {
      setChampionLevel(1);
      selectChampion(selectedId);
    }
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
          <img
            className='brand-mark'
            src={`${import.meta.env.BASE_URL}favicon.svg`}
            alt=''
            width='38'
            height='38'
          />
          <div>
            <p className='brand-name'>
              BOOK<span> OF </span>SPELLS
            </p>
            <p className='brand-caption'>CHAMPION REFERENCE</p>
          </div>
        </div>
        <div className='header-actions'>
          <a
            className='github-link'
            href='https://github.com/TheAncientOwl/book-of-spells'
            target='_blank'
            rel='noreferrer'
            aria-label='View the Book of Spells GitHub repository'
          >
            <svg aria-hidden='true' viewBox='0 0 19 19'>
              <path
                fillRule='evenodd'
                clipRule='evenodd'
                d='M9.356 1.85C5.05 1.85 1.57 5.356 1.57 9.694a7.84 7.84 0 0 0 5.324 7.44c.387.079.528-.168.528-.376 0-.182-.013-.805-.013-1.454-2.165.467-2.616-.935-2.616-.935-.349-.91-.864-1.143-.864-1.143-.71-.48.051-.48.051-.48.787.051 1.2.805 1.2.805.695 1.194 1.817.857 2.268.649.064-.507.27-.857.49-1.052-1.728-.182-3.545-.857-3.545-3.87 0-.857.31-1.558.8-2.104-.078-.195-.349-1 .077-2.078 0 0 .657-.208 2.14.805a7.5 7.5 0 0 1 1.946-.26c.657 0 1.328.092 1.946.26 1.483-1.013 2.14-.805 2.14-.805.426 1.078.155 1.883.078 2.078.502.546.799 1.247.799 2.104 0 3.013-1.818 3.675-3.558 3.87.284.247.528.714.528 1.454 0 1.052-.012 1.896-.012 2.156 0 .208.142.455.528.377a7.84 7.84 0 0 0 5.324-7.441c.013-4.338-3.48-7.844-7.773-7.844'
              />
            </svg>
          </a>
          <div className='live-indicator'>
            <span /> LIVE DATA
          </div>
        </div>
      </header>

      <section className='dashboard-card mx-auto max-w-3xl'>
        <div className='card-glow' aria-hidden='true' />
        <div
          className={`card-content ${descriptionPreference.enabled ? '' : 'compact-content'}`}
        >
          <ChampionSelector
            champions={champions}
            championId={championId}
            championName={champion?.name ?? ''}
            version={version}
            loading={catalogLoading}
            error={catalogError}
            onSelect={chooseChampion}
          />

          {catalogError ? (
            <div className='state-message error-message' role='alert'>
              <span className='state-icon'>!</span>
              <div>
                <strong>Couldn’t reach Data Dragon</strong>
                <p>{catalogError}</p>
              </div>
              <button type='button' className='text-button' onClick={retryCatalogLoad}>
                Try again
              </button>
            </div>
          ) : catalogLoading || championLoading ? (
            <div
              className={`loading-state ${descriptionPreference.enabled ? '' : 'compact-loading'}`}
              role='status'
            >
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
            <ChampionProfile
              champion={champion}
              version={version}
              championLevel={championLevel}
              abilities={abilities}
              abilityRanks={abilityRanks}
              descriptionPreference={descriptionPreference}
              skillOrderRecommendation={skillOrderRecommendation}
              skillOrderLoading={skillOrderLoading}
              skillOrderError={skillOrderError}
              skillOrderRecordInvalid={skillOrderRecordInvalid}
              onChampionLevelChange={setChampionLevel}
              onDescriptionPreferenceChange={updateDescriptionPreference}
            />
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
