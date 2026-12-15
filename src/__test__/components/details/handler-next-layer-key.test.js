import { nextLayerKey } from '@components/details/handler';

describe('nextLayerKey', () => {
  it('returns the base key when nothing carries it yet', () => {
    expect(nextLayerKey([], 'a')).toBe('a');
    expect(nextLayerKey(['ab', 'b'], 'a')).toBe('a');
  });

  it('counts one past the highest repetition in use', () => {
    expect(nextLayerKey(['a'], 'a')).toBe('a.1');
    expect(nextLayerKey(['a', 'a.1'], 'a')).toBe('a.2');
    expect(nextLayerKey(['a', 'a.2'], 'a')).toBe('a.3');
    expect(nextLayerKey(['a.1'], 'a')).toBe('a.2');
    expect(nextLayerKey(['a', 'a.2.1'], 'a')).toBe('a.3');
  });
});
