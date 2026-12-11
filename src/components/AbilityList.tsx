import {
  cleanDescription,
  DATA_DRAGON,
  formatCost,
  formatNumber,
  progressionValues,
} from '../lib/dataDragon';
import type { Champion, DisplayAbility, SkillKey } from '../types';

type AbilityListProps = {
  abilities: DisplayAbility[];
  champion: Champion;
  version: string;
  abilityRanks: Record<SkillKey | 'R', number>;
  descriptionEnabled: boolean;
};

export function AbilityList({
  abilities,
  champion,
  version,
  abilityRanks,
  descriptionEnabled,
}: AbilityListProps) {
  return (
    <div className='ability-list'>
      {abilities.map((ability, index) => {
        const isPassiveAbility = index === 0;
        const currentRank = ability.key === 'P' ? 0 : abilityRanks[ability.key];
        const cooldownValues = progressionValues(ability.cooldown, ability.cooldownBurn);
        const costValues = progressionValues(ability.cost, ability.costBurn);

        return (
          <article
            className={`ability-card ${descriptionEnabled ? '' : 'compact'}`}
            key={`${ability.key}-${ability.name}`}
          >
            <div className='ability-identity'>
              <div className='spell-icon-wrap'>
                <img
                  src={`${DATA_DRAGON}/cdn/${version}/img/${isPassiveAbility ? 'passive' : 'spell'}/${ability.image.full}`}
                  alt=''
                  width='43'
                  height='43'
                  decoding='async'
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
                {descriptionEnabled && <p>{cleanDescription(ability.description)}</p>}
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
                              cooldownIndex === Math.min(currentRank, cooldownValues.length) - 1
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
                        <strong className='stat-value'>{formatCost(costValues[0])}</strong>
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
  );
}
