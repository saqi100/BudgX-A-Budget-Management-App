import { describe, expect, it } from 'vitest';

import { apiBase } from './apiBase';

describe('apiBase', () => {
  it('joins the server URL without a double slash', () => {
    expect(apiBase('https://budget.example.com')).toBe(
      'https://budget.example.com/cc-api',
    );
    expect(apiBase('https://budget.example.com/')).toBe(
      'https://budget.example.com/cc-api',
    );
    expect(apiBase('https://budget.example.com//')).toBe(
      'https://budget.example.com/cc-api',
    );
  });

  it('uses a relative path when there is no server URL', () => {
    expect(apiBase(null)).toBe('/cc-api');
    expect(apiBase('')).toBe('/cc-api');
  });
});
