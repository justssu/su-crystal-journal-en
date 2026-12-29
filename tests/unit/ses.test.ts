import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { sha256js } from '../../src/lib/sha';
describe('sha256 without crypto.subtle', () => { it('is the same as the real one', () => { for (const n of [0, 1, 55, 56, 63, 64, 65, 1000, 70001]) { const d = new Uint8Array(n).map((_, i) => (i * 31 + n) & 255); expect(sha256js(d)).toBe(createHash('sha256').update(d).digest('hex')); } }); });
