import assert from 'node:assert/strict';
import { test } from 'node:test';
import { modelLabel } from '../cli/pricing.mjs';

test('model ids read as their marketing names, dates never taken for a version', () => {
  const cases = {
    'claude-3-opus-20240229': 'Opus 3',
    'claude-3-5-sonnet-20241022': 'Sonnet 3.5',
    'claude-3-5-haiku-20241022': 'Haiku 3.5',
    'claude-3-7-sonnet-20250219': 'Sonnet 3.7',
    'claude-opus-4-20250514': 'Opus 4',
    'claude-sonnet-4-20250514': 'Sonnet 4',
    'claude-opus-4-1-20250805': 'Opus 4.1',
    'claude-sonnet-4-5-20250929': 'Sonnet 4.5',
    'claude-haiku-4-5-20251001': 'Haiku 4.5',
    'claude-opus-4-5': 'Opus 4.5',
    'claude-opus-5-5': 'Opus 5.5',
    'claude-fable-5-2': 'Fable 5.2',
    'claude-sonnet-5': 'Sonnet 5',
  };
  for (const [id, label] of Object.entries(cases)) assert.equal(modelLabel(id), label, id);
  assert.equal(modelLabel(''), 'Unknown');
  assert.equal(modelLabel('gpt-4o'), 'gpt-4o');
});
