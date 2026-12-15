import { test } from 'node:test'
import assert from 'node:assert/strict'
import { storyModelOptions, useNextModels } from './modelTrial.ts'
import { resolveImageModel, generateOneImage, editImageWithReference } from '../generate-images/openai.ts'
import { generateBookDraft } from '../story-write/bookDraft.ts'

const pilotId = '12345678-1234-4234-9234-123456789abc';
const env = (key: string) => key === 'OPENAI_NEXT_MODELS_TEST_USER_ID' ? pilotId : undefined;

test('the new model pilot requires the signed-in account to match exactly', () => {
  assert.equal(useNextModels(env, pilotId), true);
  assert.equal(useNextModels(env, undefined), false);
  assert.equal(useNextModels(env, '99999999-1111-4444-9999-123456789abc'), false);
  assert.equal(useNextModels(() => '*', pilotId), false);
  assert.equal(resolveImageModel(env, pilotId), 'gpt-image-2.6-sunburst');
  assert.equal(resolveImageModel(env), 'gpt-image-2.5-sunburst');
  assert.deepEqual(storyModelOptions(false), { model: 'gpt-4.1' });
});

test('the ASTRA pilot uses JSON story output and a bounded low reasoning request', async () => {
  let count = 0;
  const result = await generateBookDraft({ key: 'fixture', nextModel: true, prompts: ['test prompt'], pageNumbers: [1], castLock: 'Use the fixed cast.', fetcher: async (url, init) => {
    count++;
    assert.equal(url, 'https://api.openai.com/v1/chat/completions');
    const sent = JSON.parse(String(init?.body));
    assert.equal(sent.model, 'gpt-6.3-astra');
    assert.equal(sent.reasoning_effort, 'low');
    assert.equal(sent.max_completion_tokens, 600);
    assert.deepEqual(sent.response_format, { type: 'json_object' });
    return Response.json({ choices: [{ message: { content: '{"pages":[{"page":1,"text":"The child finds the red boots."}]}' }}] });
  }});
  assert.equal(count, 1);
  assert.equal(result.size, 1);
});

test('2.6 sends tracked medium complexity for generation and one reference edit, plus JPEG', async () => {
  const calls: string[] = [];
  const fetcher: typeof fetch = async (url, init) => {
    calls.push(String(url));
    const body = init?.body;
    const read = body instanceof FormData ? (key: string) => body.get(key) : (key: string) => JSON.parse(String(body))[key];
    assert.equal(read('model'), 'gpt-image-2.6-sunburst');
    assert.equal(read('complexity'), 'medium');
    assert.equal(read('quality'), 'medium');
    assert.equal(read('output_format'), 'jpeg');
    assert.equal(read('size'), '1024x1024');
    if (body instanceof FormData) assert.ok(body.get('image[]') instanceof Blob);
    return Response.json({ data: [{ b64_json: 'AAAA' }] });
  };
  const model = resolveImageModel(env, pilotId);
  await generateOneImage('fixture', model, '1024x1024', 'medium', 'Test', fetcher);
  await editImageWithReference('fixture', model, '1024x1024', 'medium', 'Test', 'data:image/jpeg;base64,AAAA', fetcher);
  assert.deepEqual(calls, ['https://api.openai.com/v1/images/generations', 'https://api.openai.com/v1/images/edits']);
});
