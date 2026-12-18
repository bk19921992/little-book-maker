import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clearSetupRecovery, loadSetupRecovery, saveSetupRecovery, setupChoices } from './setupRecovery.ts';
import type { StoryConfig } from '../types.ts';

test('setup recovery keeps preset choices in selection order and excludes personal and generated data', () => {
  const choices = setupChoices({
    storyType: 'Fantasy',
    setting: 'Enchanted forest',
    themePreset: 'Calm pastels',
    palette: ['injected'],
    characters: ['Gentle dragon', 'Custom character', 'Wise owl', 'Gentle dragon'],
    themeCustom: 'Custom theme',
    children: ['Child'],
    personal: { dedication: 'A quiet afternoon' },
    characterPhotos: { reference: { id: 'photo-id', storagePath: 'private/photo' } },
    scenePlanDraft: { issues: [] },
    storyId: 'book-id',
    accessToken: 'token',
    paymentIntent: 'intent-id',
  });
  assert.equal(choices.storyType, 'Fantasy');
  assert.equal(choices.setting, 'Enchanted forest');
  assert.equal(choices.themePreset, 'Calm pastels');
  assert.deepEqual(choices.characters, ['Gentle dragon', 'Wise owl']);
  assert.equal(choices.palette?.[0], '#FFB5A7');
  for (const key of ['children', 'personal', 'themeCustom', 'characterPhotos', 'scenePlanDraft', 'storyId', 'accessToken', 'paymentIntent']) {
    assert.equal(Object.prototype.hasOwnProperty.call(choices, key), false, key);
  }
});

test('setup recovery validates bounded settings and drops custom choices', () => {
  const choices = setupChoices({
    storyType: 'Custom story',
    setting: 'Custom setting',
    readingLevel: '<unknown>',
    chapterCount: 90,
    lengthPages: 500,
    pageSize: 'A4 landscape',
    pageLayout: 'overlay',
    formatMode: 'manual',
  });
  assert.equal(choices.storyType, '');
  assert.equal(choices.setting, '');
  assert.equal(choices.readingLevel, 'Early 4–5');
  assert.equal(choices.chapterCount, 3);
  assert.equal(choices.lengthPages, 10);
  assert.equal(choices.pageSize, 'A4 landscape');
  assert.equal(choices.pageLayout, 'overlay');
  assert.equal(choices.formatMode, 'manual');
});

test('setup recovery survives repeated reloads for its owner and clears invalid or reset drafts', (context) => {
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    },
  });
  context.after(() => { Reflect.deleteProperty(globalThis, 'sessionStorage'); });
  const initial = setupChoices({}) as StoryConfig;
  const config = { ...initial, storyType: 'Fantasy' };
  saveSetupRecovery('account-a', config, initial);
  assert.equal(loadSetupRecovery('account-a')?.storyType, 'Fantasy');
  assert.equal(loadSetupRecovery('account-a')?.storyType, 'Fantasy');
  assert.equal(loadSetupRecovery('account-b'), null);
  assert.equal(loadSetupRecovery('account-a'), null);
  saveSetupRecovery(null, config, initial);
  assert.equal(loadSetupRecovery(null)?.storyType, 'Fantasy');
  clearSetupRecovery();
  assert.equal(loadSetupRecovery(null), null);

  saveSetupRecovery(null, config, initial);
  saveSetupRecovery(null, initial, initial);
  assert.equal(loadSetupRecovery(null), null);

  for (const raw of ['{', '{"version":0,"owner":null,"choices":{"storyType":"Fantasy"}}']) {
    sessionStorage.setItem('sprout-make-setup', raw);
    assert.equal(loadSetupRecovery(null), null);
    assert.equal(sessionStorage.getItem('sprout-make-setup'), null);
  }
});
