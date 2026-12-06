import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fitStoryPage } from './fitPage.ts'
import { contractViolations } from '../_shared/textContract.ts'

const level = 'Early 4–5'
const size = '210 mm square'
const base = 'Pip ran past the bed and put the red toy on the rug. It was soft and warm in his paws.'
test('wrap takes precedence and preserves every word', () => {
  assert.equal(fitStoryPage(base, level, size)?.replace(/\n/g, ' '), base)
})
test('last resort can cut a tail only at a complete sentence boundary and never below the minimum', () => {
  const tooLong = `${base} A long cold wind swept over the hill on the dark side of the old town.`
  assert.equal(fitStoryPage(tooLong, level, size), undefined)
  const result = fitStoryPage(tooLong, level, size, true)!
  assert.equal(result.replace(/\n/g, ' '), base)
  assert.deepEqual(contractViolations(result, level, size), [])
  assert.equal(fitStoryPage('Pip ran. He ran across the dark grass in the rain and over to the shed and then', level, size, true), undefined)
})
