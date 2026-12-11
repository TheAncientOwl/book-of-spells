import { useEffect, useState } from 'react';
import { DATA_DRAGON, fetchJson } from '../lib/dataDragon';
import type { Champion, ChampionResponse, ChampionSummary } from '../types';

export function useChampionData() {
  const [version, setVersion] = useState('');
  const [champions, setChampions] = useState<ChampionSummary[]>([]);
  const [championId, setChampionId] = useState('Akshan');
  const [champion, setChampion] = useState<Champion | null>(null);
  const [catalogError, setCatalogError] = useState('');
  const [championError, setChampionError] = useState('');
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [championLoading, setChampionLoading] = useState(true);
  const [retryCatalog, setRetryCatalog] = useState(0);
  const [retryChampion, setRetryChampion] = useState(0);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const versions = await fetchJson<string[]>(`${DATA_DRAGON}/api/versions.json`);
        const latestVersion = versions[0];
        if (!latestVersion) throw new Error('Data Dragon did not return a patch version.');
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

  function chooseChampion(selectedId: string) {
    if (selectedId !== championId) {
      setChampionLoading(true);
      setChampionError('');
      setChampion(null);
      setChampionId(selectedId);
    }
  }

  function retryCatalogLoad() {
    setCatalogError('');
    setCatalogLoading(true);
    setRetryCatalog(attempt => attempt + 1);
  }

  function retryChampionLoad() {
    setChampion(null);
    setChampionLoading(true);
    setChampionError('');
    setRetryChampion(attempt => attempt + 1);
  }

  return {
    version,
    champions,
    championId,
    champion,
    catalogError,
    championError,
    catalogLoading,
    championLoading,
    chooseChampion,
    retryCatalogLoad,
    retryChampionLoad,
  };
}
