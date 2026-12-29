import { describe, expect, it } from 'vitest';
import { gor, akit, yerlestir, type Kutu } from '../../src/components/editor/serbest';

const K = (k: string, x: number, y: number, w: number, h: number): Kutu => ({ k, x, y, w, h });
const ustuste = (l: Kutu[]) => l.some((a, i) => l.some((b, j) => i < j && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h));

describe('free boxes', () => {
  it('keeps boxes that touch nothing where they are', () => {
    const l = [K('a', 10, 10, 100, 40), K('b', 300, 10, 100, 40)];
    expect(yerlestir(l, 600).map((b) => [b.k, b.x, b.y])).toEqual([['a', 10, 10], ['b', 300, 10]]);
  });
  it('never lets two boxes lie on each other, at any width', () => {
    for (const W of [260, 340, 490, 780]) {
      const l = Array.from({ length: 14 }, (_, i) => K('k' + i, (i * 137) % 700, (i * 61) % 400, 120 + ((i * 53) % 130), 30 + ((i * 29) % 90)));
      const y = yerlestir(l, W); expect(ustuste(y)).toBe(false); for (const b of y) { expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.w).toBeLessThanOrEqual(W); }
    }
  });
  it('the box in the hand keeps its place and the others make way', () => {
    const y = yerlestir([K('a', 0, 0, 200, 50), K('el', 50, 20, 200, 50)], 600, 'el');
    expect(y.find((b) => b.k === 'el')).toMatchObject({ x: 50, y: 20 }); expect(y.find((b) => b.k === 'a')!.y).toBe(78);
  });
});

describe('lines round the boxes', () => {
  // a line of 400 px of words, 20 px high
  const olc = (_: number, w: number) => Math.ceil(400 / w) * 20;
  it('is an ordinary page without boxes', () => { expect(akit(3, 600, [], olc).map((s) => [s.y, s.w, s.it])).toEqual([[0, 600, 0], [22, 600, 0], [44, 600, 0]]); });
  it('grows narrower beside a box on the right', () => { const [a] = akit(1, 600, [K('a', 350, 0, 250, 90)], olc); expect(a.w).toBe(340); expect(a.y).toBe(0); expect(a.h).toBe(40); });
  it('goes below a box that leaves too little room', () => { const [a, b] = akit(2, 600, [K('a', 40, 10, 300, 90)], olc); expect(a.y).toBe(110); expect(b.y).toBe(132); });
  it('never lies on a box, whatever the boxes and the width', () => {
    for (const W of [260, 340, 490, 780]) for (let t = 0; t < 40; t++) {
      const kut = yerlestir(Array.from({ length: 6 }, (_, i) => K('k' + i, (i * 97 + t * 31) % 700, (i * 83 + t * 17) % 500, 60 + ((i * 53 + t * 7) % 190), 24 + ((i * 29 + t * 11) % 120))), W);
      const l = akit(12, W, kut, olc).map((s, i) => K('s' + i, 0, s.y, s.w, s.h)); expect(ustuste([...kut, ...l])).toBe(false);
    }
  });
});

describe('a place on another paper', () => {
  const at = { k: 'a', x: 500, y: 400, w: 300, p: 600 };
  it('stays exactly the same on a paper of about the same width', () => { expect(gor(at, 700)).toEqual(at); expect(gor({ k: 'a', x: 1, y: 2 }, 100)).toEqual({ k: 'a', x: 1, y: 2 }); });
  it('goes between the lines on the phone and keeps its own width there', () => { const g = gor(at, 270); expect(g.dar).toBe(true); expect(Math.round((g.w! * 270) / 1000)).toBe(180); });
  it('is never wider than the paper', () => { expect(gor({ ...at, w: 900 }, 270).w).toBe(1000); });
  it('keeps its distance to the lines on a much wider paper', () => { const g = gor(at, 1200); expect(g.dar).toBe(false); expect((g.y * 1200) / 1000).toBeCloseTo(240); });
});
