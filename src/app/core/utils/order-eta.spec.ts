import { computeEta, formatMinutesLeft } from './order-eta';

const NOW = Date.parse('2026-04-09T18:30:00.000Z');

describe('computeEta', () => {
  it('prefers the server estimated_delivery_time', () => {
    const eta = computeEta(
      { estimated_delivery_time: '2026-04-09T18:45:00.000Z', created_at: '2026-04-09T18:00:00Z' },
      10,
      NOW,
    );
    expect(eta?.target.toISOString()).toBe('2026-04-09T18:45:00.000Z');
    expect(eta?.minutesLeft).toBe(15);
  });

  it('falls back to created_at + wait minutes', () => {
    const eta = computeEta({ created_at: '2026-04-09T18:20:00.000Z' }, 25, NOW);
    expect(eta?.target.toISOString()).toBe('2026-04-09T18:45:00.000Z');
  });

  it('returns null with an invalid created_at, no wait time or no source', () => {
    expect(computeEta({ created_at: 'nope' }, 20, NOW)).toBeNull();
    expect(computeEta({ created_at: '2026-04-09T18:20:00.000Z' }, 0, NOW)).toBeNull();
    expect(computeEta({ created_at: '2026-04-09T18:20:00.000Z' }, undefined, NOW)).toBeNull();
    expect(computeEta({} as never, 20, NOW)).toBeNull();
  });

  it('ignores an invalid server value and uses the fallback', () => {
    const eta = computeEta(
      { estimated_delivery_time: 'bad', created_at: '2026-04-09T18:20:00.000Z' },
      10,
      NOW,
    );
    expect(eta?.minutesLeft).toBe(0);
  });

  it('gives positive, zero and negative minutes', () => {
    const at = (iso: string) => computeEta({ estimated_delivery_time: iso } as never, 0, NOW);
    expect(at('2026-04-09T18:42:30.000Z')?.minutesLeft).toBe(12);
    expect(at('2026-04-09T18:30:30.000Z')?.minutesLeft).toBe(0);
    expect(at('2026-04-09T18:26:30.000Z')?.minutesLeft).toBe(-3);
  });
});

describe('formatMinutesLeft', () => {
  it('formats remaining, imminent and late', () => {
    expect(formatMinutesLeft(12)).toBe('in 12 min');
    expect(formatMinutesLeft(0)).toBe('less than 1 min');
    expect(formatMinutesLeft(-3)).toBe('3 min late');
  });

  it('handles the boundaries', () => {
    expect(formatMinutesLeft(1)).toBe('in 1 min');
    expect(formatMinutesLeft(59)).toBe('in 59 min');
    expect(formatMinutesLeft(-1)).toBe('1 min late');
    expect(formatMinutesLeft(-59)).toBe('59 min late');
  });
});
