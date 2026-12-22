import { changeRange, monthRange, rangeBefore } from './customRange';

describe('custom range', () => {
  const december = monthRange('2026-12');

  it('starts as the whole month', () => {
    expect(december).toEqual({ start: '2026-12-01', end: '2026-12-31' });
  });

  it('allows exactly one year and no more', () => {
    expect(changeRange(december, 'start', '2026-01-01')).toEqual({
      start: '2026-01-01',
      end: '2026-12-31',
    });
    expect(changeRange(december, 'start', '2025-06-15')).toEqual({
      start: '2025-06-15',
      end: '2026-06-14',
    });
    expect(changeRange(december, 'end', '2028-03-10')).toEqual({
      start: '2027-03-11',
      end: '2028-03-10',
    });
  });

  it('never runs backwards', () => {
    expect(changeRange(december, 'start', '2027-02-05')).toEqual({
      start: '2027-02-05',
      end: '2027-02-05',
    });
    expect(changeRange(december, 'end', '2026-11-05')).toEqual({
      start: '2026-11-05',
      end: '2026-11-05',
    });
  });

  it('compares with the same number of days before', () => {
    expect(rangeBefore({ start: '2026-12-11', end: '2026-12-20' })).toEqual({
      start: '2026-12-01',
      end: '2026-12-10',
    });
  });
});
