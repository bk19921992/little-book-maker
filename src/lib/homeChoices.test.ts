import { test } from 'node:test';
import assert from 'node:assert/strict';
import { characters, genres, themes, starterConfig, readPicks } from './homeChoices.ts';
import { settingPresets, characterPresets, storyTypePresets, themePresets } from './presets.ts';

test('all starter combinations use real editable presets, with no private or billing state', () => {
  for (const genre of genres) for (const hero of characters) for (const theme of themes) {
    const config = starterConfig([genre, hero, theme, { storyId: 'fake', children: ['private'] }]);
    assert.ok(config);
    assert.deepEqual(Object.keys(config).sort(), ['characters','palette','setting','storyType','themePreset']);
    assert.ok(storyTypePresets.some(p => p.name === config.storyType));
    assert.ok(characterPresets.some(p => p.name === config.characters?.[0]));
    assert.ok(settingPresets.some(p => p.name === config.setting));
    assert.deepEqual(config.palette, themePresets.find(p => p.name === theme)?.palette);
    assert.ok(config.palette?.length);
  }
});
test('unknown and partial input cannot skip full setup', () => {
  for (const input of [undefined, {}, [], ['Adventure'], ['Bedtime','unknown','Calm pastels'], ['Fantasy','Curious cat','custom']]) {
    assert.equal(starterConfig(input), null);
  }
  assert.deepEqual(readPicks(['unknown','Dancing bear',null]), ['', 'Dancing bear', '']);
});
