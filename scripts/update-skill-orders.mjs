import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA_DRAGON = 'https://ddragon.leagueoflegends.com';
const OPGG = 'https://op.gg';
const REQUEST_DELAY_MS = 1000;
const RETRY_DELAY_MS = 3000;
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const projectDirectory = resolve(scriptDirectory, '..');

const delay = milliseconds => new Promise(resolveDelay => setTimeout(resolveDelay, milliseconds));

export function parseSkillOrderPage(html, url) {
  const captionIndex = html.search(/<caption>\s*SkillOrder Table\s*<\/caption>/i);
  if (captionIndex < 0) return null;

  const tableEnd = html.indexOf('</table>', captionIndex);
  const table = html.slice(captionIndex, tableEnd < 0 ? undefined : tableEnd);
  const bodyStart = table.search(/<tbody\b/i);
  if (bodyStart < 0) return null;

  const rowStart = table.indexOf('<tr', bodyStart);
  const rowEnd = table.indexOf('</tr>', rowStart);
  if (rowStart < 0 || rowEnd < 0) return null;
  const row = table.slice(rowStart, rowEnd);
  const badges = [...row.matchAll(/<strong\b[^>]*>\s*([QWER])\s*<\/strong>/gi)].map(match =>
    match[1].toUpperCase(),
  );
  const maxOrder = badges.slice(0, 3);
  const levelOrder = badges.slice(3);
  if (
    maxOrder.length !== 3 ||
    new Set(maxOrder).size !== 3 ||
    !['Q', 'W', 'E'].every(key => maxOrder.includes(key)) ||
    levelOrder.length === 0
  ) {
    return null;
  }

  const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(match => match[1]);
  const pickRate = cells[1]?.match(/<strong\b[^>]*>([\d.]+)%<\/strong>/i);
  const games = cells[1]?.match(/([\d,]+)\s+games?/i);
  const winRate = cells[2]?.match(/<strong\b[^>]*>([\d.]+)%<\/strong>/i);
  if (!pickRate || !games || !winRate) return null;

  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '';
  const patch = title.match(/Patch\s+([\d.]+)/i)?.[1] ?? null;

  return {
    maxOrder,
    levelOrder,
    pickRate: Number(pickRate[1]),
    winRate: Number(winRate[1]),
    games: Number(games[1].replaceAll(',', '')),
    patch,
    url,
  };
}

async function fetchHtml(url) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    let response;
    try {
      response = await fetch(url, {
        headers: {
          accept: 'text/html,application/xhtml+xml',
          'user-agent': 'RiftAtlasSkillOrderSnapshot/1.0',
        },
        signal: AbortSignal.timeout(20000),
      });
    } catch (error) {
      if (attempt === 2) throw error;
      await delay(RETRY_DELAY_MS * (attempt + 1));
      continue;
    }

    if (response.ok) {
      if (new URL(response.url).pathname !== new URL(url).pathname) {
        throw new Error(`OP.GG redirected ${url} to ${response.url}`);
      }
      return response.text();
    }
    if (response.status !== 429 && response.status < 500) {
      throw new Error(`OP.GG returned ${response.status} for ${url}`);
    }
    if (attempt === 2) {
      throw new Error(`OP.GG returned ${response.status} after retries for ${url}`);
    }

    const retryAfter = Number(response.headers.get('retry-after'));
    await delay(
      Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : RETRY_DELAY_MS * (attempt + 1),
    );
  }

  throw new Error(`Unable to fetch ${url}`);
}

async function fetchChampionList() {
  const versionsResponse = await fetch(`${DATA_DRAGON}/api/versions.json`);
  if (!versionsResponse.ok) {
    throw new Error(`Data Dragon returned ${versionsResponse.status} for versions.json`);
  }
  const versions = await versionsResponse.json();
  const version = versions[0];
  if (typeof version !== 'string') {
    throw new Error('Data Dragon did not provide a current patch version.');
  }

  const championResponse = await fetch(`${DATA_DRAGON}/cdn/${version}/data/en_US/champion.json`);
  if (!championResponse.ok) {
    throw new Error(`Data Dragon returned ${championResponse.status} for champion.json`);
  }
  const championData = await championResponse.json();
  const champions = Object.values(championData.data ?? {});
  if (champions.length === 0) {
    throw new Error('Data Dragon returned an empty champion list.');
  }

  return { version, champions };
}

async function scrapeChampion(champion) {
  const slug = champion.id.toLowerCase();
  const url = new URL(`/lol/champions/${slug}/build`, OPGG);

  const html = await fetchHtml(url);
  const recommendation = parseSkillOrderPage(html, url.toString());
  if (!recommendation) {
    console.warn(`No OP.GG skill-order row found for ${champion.id}.`);
  }
  return recommendation;
}

async function main() {
  const { version, champions } = await fetchChampionList();
  const championOrders = {};
  const failures = [];
  let recommendationsFound = 0;

  for (let index = 0; index < champions.length; index += 1) {
    const champion = champions[index];
    try {
      championOrders[champion.id] = await scrapeChampion(champion);
      if (championOrders[champion.id]) recommendationsFound += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push(`${champion.id}: ${message}`);
      championOrders[champion.id] = null;
      console.error(`Failed to scrape ${champion.id}: ${message}`);
    }

    if (index < champions.length - 1) {
      await delay(REQUEST_DELAY_MS);
    }
  }

  const minimumRecommendations = Math.ceil(champions.length * 0.7);
  if (recommendationsFound < minimumRecommendations) {
    throw new Error(
      `Only found ${recommendationsFound} skill orders for ${champions.length} champions; refusing to publish an incomplete snapshot.`,
    );
  }

  const snapshot = {
    source: 'OP.GG',
    generatedAt: new Date().toISOString(),
    dataDragonVersion: version,
    filters: {
      region: 'global',
      queue: 'ranked',
      tier: 'emerald_plus',
      position: 'OP.GG default for each champion',
    },
    champions: championOrders,
  };
  const outputPath = resolve(projectDirectory, 'public/skill-orders.json');
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(snapshot, null, 2)}\n`);

  console.log(
    `Wrote ${recommendationsFound}/${champions.length} OP.GG skill orders for patch ${version} to ${outputPath}.`,
  );
  if (failures.length > 0) {
    console.warn(`${failures.length} champion page requests failed.`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
