import { describe, expect, test } from 'vitest';
import { sum } from '../../src/sample/sum';

test('adds 1 + 2 to equal 3', () => {
  expect(sum(1, 2)).toBe(3)
})

describe('sum function', () => {
  test('should return the sum of two positive numbers', () => {
    expect(sum(5, 10)).toBe(15);
  });
});
