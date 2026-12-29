import { describe, expect, it } from 'vitest';
import { sekil, type Nokta } from '../../src/su19/sekil';

const titrek = (p: number[][]): Nokta[] => p.map((q, i) => [q[0] + Math.sin(i * 1.7) * 2.5, q[1] + Math.cos(i * 2.3) * 2.5, 0.5]);
const yol = (k: number[][], n = 24) => k.slice(1).flatMap((b, i) => Array.from({ length: n }, (_, j) => [k[i][0] + ((b[0] - k[i][0]) * j) / n, k[i][1] + ((b[1] - k[i][1]) * j) / n]));

describe('a shape held still', () => {
  it('a trembling line grows straight', () => { const s = sekil(titrek(yol([[100, 100], [400, 108]]))); expect(s?.ad).toBe('line'); expect(new Set(s!.p.map((q) => q[1])).size).toBe(1); });
  it('a round one becomes a circle', () => { const s = sekil(titrek(Array.from({ length: 60 }, (_, i) => [300 + 90 * Math.cos(i / 9.8), 300 + 96 * Math.sin(i / 9.8)]))); expect(s?.ad).toBe('circle'); });
  it('three corners become a triangle', () => { expect(sekil(titrek(yol([[200, 100], [320, 300], [80, 300], [203, 104]])))?.ad).toBe('triangle'); });
  it('four corners become a box', () => { expect(sekil(titrek(yol([[100, 100], [380, 104], [376, 290], [104, 286], [102, 103]])))?.ad).toBe('box'); });
  it('letters and scribbles stay as she drew them', () => {
    expect(sekil(titrek(yol([[100, 100], [160, 300], [200, 140], [250, 300], [300, 100]])))).toBeNull();
    expect(sekil(titrek(Array.from({ length: 50 }, (_, i) => [200 + i * 2, 200 + Math.sin(i / 5) * 60])))).toBeNull();
    expect(sekil([[1, 1, 0.5], [2, 2, 0.5]])).toBeNull();
  });
});
