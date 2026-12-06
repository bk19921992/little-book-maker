import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateStoryConfig } from './validation.ts'

const base = { storyType: 'Bedtime', setting: 'Bedroom', lengthPages: 6 }
test('invalid illustration styles fail validation before the story model or quota is touched', () => {
  for (const imageStyle of [undefined, null, '', {}, {other:' '}, {other:4}, 42]) {
    assert.equal(validateStoryConfig({...base, imageStyle}), 'Please choose an illustration style.')
  }
  assert.equal(validateStoryConfig({...base, imageStyle:'x'.repeat(101)}), 'Illustration style is too long (100 characters max).')
  assert.equal(validateStoryConfig({...base, imageStyle:'Picture-book'}), null)
  assert.equal(validateStoryConfig({...base, imageStyle:{other:'Ink wash'}}), null)
})
