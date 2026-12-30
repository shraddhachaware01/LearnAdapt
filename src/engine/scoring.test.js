// Run from repo root: node --test src/engine/scoring.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateRoadmap } from './scoring.js';

test('roadmap is weakest-first, strong topics excluded', () => {
  const roadmap = generateRoadmap({
    'promise-basics': { correct: 3, total: 3 },
    'promise-states': { correct: 1, total: 3 },
    'then-catch': { correct: 2, total: 3 },
  });
  assert.deepEqual(roadmap, ['promise-states', 'then-catch']);
});

test('equal weakness keeps assessment order', () => {
  const roadmap = generateRoadmap({
    'async-await': { correct: 1, total: 3 },
    'promise-states': { correct: 1, total: 3 },
  });
  assert.deepEqual(roadmap, ['async-await', 'promise-states']);
});

test('exact fraction orders before rounded percentage', () => {
  const roadmap = generateRoadmap({
    a: { correct: 67, total: 100 },
    b: { correct: 2, total: 3 },
  });
  assert.deepEqual(roadmap, ['b', 'a']);
});
