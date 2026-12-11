import { DATA_DRAGON } from '../lib/dataDragon';
import { AbilityList } from './AbilityList';
import { SkillOrderCard } from './SkillOrderCard';
import type {
  Champion,
  DescriptionPreference,
  DisplayAbility,
  SkillKey,
  SkillOrderRecommendation,
} from '../types';

type ChampionProfileProps = {
  champion: Champion;
  version: string;
  championLevel: number;
  abilities: DisplayAbility[];
  abilityRanks: Record<SkillKey | 'R', number>;
  descriptionPreference: DescriptionPreference;
  skillOrderRecommendation: SkillOrderRecommendation | null;
  skillOrderLoading: boolean;
  skillOrderError: string;
  skillOrderRecordInvalid: boolean;
  onChampionLevelChange: (level: number) => void;
  onDescriptionPreferenceChange: (enabled: boolean) => void;
};

export function ChampionProfile({
  champion,
  version,
  championLevel,
  abilities,
  abilityRanks,
  descriptionPreference,
  skillOrderRecommendation,
  skillOrderLoading,
  skillOrderError,
  skillOrderRecordInvalid,
  onChampionLevelChange,
  onDescriptionPreferenceChange,
}: ChampionProfileProps) {
  return (
    <>
      <section className='champion-header' aria-label='Champion overview'>
        <div className='portrait-wrap'>
          <div className='portrait-ring'>
            <img
              className='champion-portrait'
              src={`${DATA_DRAGON}/cdn/${version}/img/champion/${champion.id}.png`}
              alt={`${champion.name} portrait`}
              width='86'
              height='86'
              fetchPriority='high'
              decoding='async'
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
                onChange={event => onDescriptionPreferenceChange(event.target.checked)}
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
        <SkillOrderCard
          champion={champion}
          version={version}
          recommendation={skillOrderRecommendation}
          loading={skillOrderLoading}
          error={skillOrderError}
          recordInvalid={skillOrderRecordInvalid}
        />
        <section
          className='level-controls ability-level-controls'
          aria-label='Champion level controls'
        >
          <button
            type='button'
            className='level-button level-down'
            disabled={championLevel <= 1}
            onClick={() => onChampionLevelChange(Math.max(1, championLevel - 1))}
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
            onClick={() => onChampionLevelChange(Math.min(18, championLevel + 1))}
          >
            <span aria-hidden='true'>+</span> Level up
          </button>
        </section>
        <AbilityList
          abilities={abilities}
          champion={champion}
          version={version}
          abilityRanks={abilityRanks}
          descriptionEnabled={descriptionPreference.enabled}
        />
      </section>
    </>
  );
}
