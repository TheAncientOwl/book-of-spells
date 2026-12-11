import { DATA_DRAGON, formatNumber } from '../lib/dataDragon';
import { SKILL_KEYS } from '../lib/skillOrder';
import type { Champion, SkillOrderRecommendation } from '../types';

type SkillOrderCardProps = {
  champion: Champion;
  version: string;
  recommendation: SkillOrderRecommendation | null;
  loading: boolean;
  error: string;
  recordInvalid: boolean;
};

export function SkillOrderCard({
  champion,
  version,
  recommendation,
  loading,
  error,
  recordInvalid,
}: SkillOrderCardProps) {
  return (
    <div className='skill-order-card' aria-label={`${champion.name} skill order`}>
      <div className='skill-order-title'>
        <h2>{champion.name} Skill order</h2>
        {recommendation && (
          <a
            aria-label={`View ${champion.name} skill order on OP.GG`}
            href={recommendation.url}
            rel='noreferrer'
            target='_blank'
          >
            <svg aria-hidden='true' viewBox='0 0 24 24'>
              <path d='m9 5 7 7-7 7' />
            </svg>
          </a>
        )}
      </div>
      {loading ? (
        <p className='skill-order-empty' role='status'>
          Loading OP.GG skill order…
        </p>
      ) : recommendation ? (
        <div className='skill-order-content'>
          <div className='skill-order-main'>
            <div
              aria-label={`Max priority: ${recommendation.maxOrder.join(' then ')}`}
              className='skill-order-priority'
              role='img'
            >
              {recommendation.maxOrder.map((key, index) => {
                const spell = champion.spells[SKILL_KEYS.indexOf(key)];
                if (!spell) return null;
                return (
                  <div className='skill-priority-step' key={key}>
                    <span className='skill-priority-icon'>
                      <img
                        src={`${DATA_DRAGON}/cdn/${version}/img/spell/${spell.image.full}`}
                        alt=''
                        width='32'
                        height='32'
                        decoding='async'
                      />
                      <span className={`skill-order-key skill-order-key-${key.toLowerCase()}`}>
                        {key}
                      </span>
                    </span>
                    {index < recommendation.maxOrder.length - 1 && (
                      <svg aria-hidden='true' className='skill-order-chevron' viewBox='0 0 24 24'>
                        <path d='m9 5 7 7-7 7' />
                      </svg>
                    )}
                  </div>
                );
              })}
            </div>
            {recommendation.levelOrder.length > 0 ? (
              <div
                aria-label={`Skill ranks by level: ${recommendation.levelOrder.join(', ')}`}
                className='skill-level-sequence'
                role='img'
              >
                {recommendation.levelOrder.map((key, index) => (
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
              aria-label={`${formatNumber(recommendation.pickRate, 2)}% pick rate, ${formatNumber(recommendation.games, 0)} games`}
              className='skill-order-pick-rate'
            >
              <strong>{formatNumber(recommendation.pickRate, 2)}%</strong>
              <span>{formatNumber(recommendation.games, 0)} games</span>
            </div>
            <div
              aria-label={`${formatNumber(recommendation.winRate, 2)}% win rate`}
              className='skill-order-win-rate'
            >
              {formatNumber(recommendation.winRate, 2)}%
            </div>
          </div>
        </div>
      ) : (
        <p className='skill-order-empty' role='status'>
          {error
            ? `OP.GG skill order unavailable: ${error} Rank highlights use the default Q > W > E order.`
            : recordInvalid
              ? `OP.GG skill-order data for ${champion.name} is invalid. Rank highlights use the default Q > W > E order.`
              : 'No OP.GG skill order found for this champion. Rank highlights use the default Q > W > E order.'}
        </p>
      )}
    </div>
  );
}
