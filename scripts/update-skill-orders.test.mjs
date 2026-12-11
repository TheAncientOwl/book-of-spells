import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSkillOrderPage } from './update-skill-orders.mjs';

const skillOrderPage = `
  <title>Akshan Middle Build Patch 16.24 | OP.GG</title>
  <table>
    <caption>SkillOrder Table</caption>
    <tbody>
      <tr>
        <td>
          <strong>Q</strong><strong>E</strong><strong>W</strong>
          <strong>E</strong><strong>Q</strong><strong>R</strong>
        </td>
        <td><strong>39.36%</strong><span>1,196 games</span></td>
        <td><strong>57.14%</strong></td>
      </tr>
    </tbody>
  </table>
`;

test('parses OP.GG priority and aggregate stats from the first skill-order row', () => {
  const result = parseSkillOrderPage(skillOrderPage, 'https://op.gg/lol/champions/akshan/build');

  assert.deepEqual(result, {
    maxOrder: ['Q', 'E', 'W'],
    levelOrder: ['E', 'Q', 'R'],
    pickRate: 39.36,
    winRate: 57.14,
    games: 1196,
    patch: '16.24',
    url: 'https://op.gg/lol/champions/akshan/build',
  });
});

test('returns no recommendation when the skill-order markup is missing', () => {
  assert.equal(parseSkillOrderPage('<html><body>No data</body></html>', 'https://op.gg'), null);
});
