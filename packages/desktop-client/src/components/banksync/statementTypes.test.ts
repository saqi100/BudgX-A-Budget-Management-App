import { describe, expect, it } from 'vitest';

import { statementAccept } from './statementTypes';

describe('statementAccept', () => {
  it('offers only files Actual reads itself without cc-sync', () => {
    expect(statementAccept(false)).toBe('.csv,.tsv,.ofx,.qfx,.qif,.xml');
  });

  it('adds PDF and Excel when cc-sync answers', () => {
    const accept = statementAccept(true).split(',');
    expect(accept).toEqual(
      expect.arrayContaining(['.pdf', '.xlsx', '.xls', '.ods', '.csv']),
    );
  });
});
