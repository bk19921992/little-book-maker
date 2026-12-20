import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guestPlanError } from './guestPlanError.ts';
import type { StoryConfig } from '../types';

const choices = { storyType: 'Bedtime', setting: 'Garden', lengthPages: 10, imageStyle: 'Crayon' } as StoryConfig;
const error = (message: string) => new Error('[story-plan] ' + message);

test('guest preview preserves clear limits, safety guidance and validation for these choices', () => {
  for (const message of [
    "Some of the story details aren't suitable for a children's book. Please adjust them and try again.",
    'You have made a few story plans already today. Create a free account to keep going.',
  ]) assert.equal(guestPlanError(error(message), choices), message);
  const tooLong = 'Setting is too long (100 characters max).';
  assert.equal(guestPlanError(error(tooLong), { ...choices, setting: 'x'.repeat(101) }), tooLong);
  assert.notEqual(guestPlanError(error(tooLong), choices), tooLong);
});

test('guest preview keeps service diagnostics out of the warning', () => {
  for (const failure of [error('Failed to send a request to the Edge Function'), error('gateway error with diagnostic body'), null]) {
    assert.equal(guestPlanError(failure, choices), 'We couldn’t show your plan. Your choices are still here. Please try again later.');
  }
});
