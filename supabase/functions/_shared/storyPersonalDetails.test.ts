import { test } from 'node:test'
import assert from 'node:assert/strict'
import { favouriteToyPrompt, leadPronounPrompt, storyPlanPersonalRules } from './storyPersonalDetails.ts'

test('blank or malformed toy input is an instruction to omit the placeholder', () => {
  for (const value of [null, undefined, '', '   ', 5]) assert.match(favouriteToyPrompt(value), /No favourite toy was supplied.*Do not invent one/)
})
test('toy details collapse whitespace, preserve supplied words, and have a bounded length', () => {
  assert.equal(favouriteToyPrompt('  a blue \n  knitted rabbit  '), '- Favourite toy supplied by the reader: a blue knitted rabbit')
  assert.ok(favouriteToyPrompt('X'.repeat(100)).endsWith('X'.repeat(80)))
  assert.doesNotMatch(favouriteToyPrompt('X'.repeat(100)), /X{81}/)
})
test('plan defaults to neutral pronouns even with a named child and keeps a supplied toy consistent', () => {
  const rules = storyPlanPersonalRules({ children: ['Sam'], personal: { favouriteToy: 'blue bear' } })
  assert.match(rules, /blue bear/)
  assert.match(rules, /one persistent object/)
  assert.match(rules, /singular they\/them/)
  assert.match(rules, /A name alone does not establish gender/)
})
test('explicit pronouns override the default only for the first named child', () => {
  assert.match(storyPlanPersonalRules({ children: ['Sam', 'Sasha'], personal: { leadPronouns: 'she' } }), /Use she\/her for the first named child \("Sam"\)/)
  assert.match(leadPronounPrompt({ children: ['Sam'], personal: { leadPronouns: 'he' } }), /Use he\/him/)
  assert.doesNotMatch(leadPronounPrompt({ children: [], personal: { leadPronouns: 'she' } }), /she\/her/)
  assert.doesNotMatch(leadPronounPrompt({ children: ['Sam'], personal: { leadPronouns: 'other' } }), /Use other/)
})
