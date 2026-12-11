import { useEffect, useMemo, useRef, useState } from 'react';
import { DATA_DRAGON } from '../lib/dataDragon';
import type { ChampionSummary } from '../types';

type ChampionSelectorProps = {
  champions: ChampionSummary[];
  championId: string;
  championName: string;
  version: string;
  loading: boolean;
  error: string;
  onSelect: (championId: string) => void;
};

function ArrowIcon({ direction }: { direction: 'up' | 'down' }) {
  const rotation = direction === 'up' ? -90 : 90;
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

export function ChampionSelector({
  champions,
  championId,
  championName,
  version,
  loading,
  error,
  onSelect,
}: ChampionSelectorProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const selectorRef = useRef<HTMLDivElement>(null);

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
        setIsOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function chooseChampion(selectedId: string) {
    onSelect(selectedId);
    setQuery('');
    setIsOpen(false);
  }

  return (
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
          aria-expanded={isOpen}
          aria-controls='champion-options'
          aria-autocomplete='list'
          placeholder={loading ? 'Loading champions…' : 'Search champions'}
          value={isOpen ? query : championName || query}
          onFocus={() => {
            setIsOpen(true);
            setQuery('');
          }}
          onChange={event => {
            setQuery(event.target.value);
            setIsOpen(true);
          }}
          disabled={loading || Boolean(error)}
        />
        <span className='champion-count'>{champions.length} CHAMPIONS</span>
        <ArrowIcon direction={isOpen ? 'up' : 'down'} />
      </div>
      {isOpen && !loading && (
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
                  width='32'
                  height='32'
                  decoding='async'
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
  );
}
