import test from 'node:test';
import assert from 'node:assert/strict';
import { displayLabel } from '../../../src/core/display.js';

test('displayLabel removes an emoji marker from a heading', () => {
  assert.equal(displayLabel('⟦emoji::calendar_spiral:⟧ Date'), 'Date');
});

test('displayLabel keeps the words of a status and drops other markers', () => {
  assert.equal(displayLabel('Checkout > Refunds ⟦status:DRAFT⟧ ⟦mention:abc123⟧'), 'Checkout > Refunds DRAFT');
});

test('displayLabel leaves an ordinary label alone', () => {
  assert.equal(displayLabel('Checkout > Refunds (2)'), 'Checkout > Refunds (2)');
});

test('displayLabel never returns an empty label', () => {
  assert.equal(displayLabel('⟦emoji::tada:⟧'), '(untitled section)');
});
