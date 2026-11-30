import { describe, expect, it } from 'vitest';
import { eurCentsSchema } from './index';

describe('EUR cents contract', () => {
  it.each([0, 1500, Number.MAX_SAFE_INTEGER])('accepts integer cents: %s', (value) => {
    expect(eurCentsSchema.parse(value)).toBe(value);
  });

  it.each([-1, 15.5, '1500', NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, null])(
    'rejects invalid or lossy monetary input: %s',
    (value) => { expect(eurCentsSchema.safeParse(value).success).toBe(false); },
  );
});
