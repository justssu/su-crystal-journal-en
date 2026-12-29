#!/usr/bin/env python3
"""Makes ios/App/Widget/SuGoz.ttf: the figures are blocks of light, 0 1 2 3 4 5 swell and fade (their strength is in the colour table), 6 - 9 are
empty. Used as a mask on a running timer it lets a light come up softly and go out again within ten seconds; many of them, one after another and
well over each other, read as one calm light that travels (Goz in Canli.swift). A hard on / off looked jerky (owner)."""
import struct, sys
U = 1000
def glyph(full):
    if not full: return b''
    b = struct.pack('>hhhhh', 1, 0, -200, U, 800) + struct.pack('>HH', 3, 0) + bytes([1] * 4) + struct.pack('>hhhh', 0, 0, U, 0) + struct.pack('>hhhh', -200, U, 0, -U)
    return b + b'\0' * (-len(b) % 4)
chars = [ord(c) for c in ' 0123456789:.,-']; g = [glyph(False)] + [glyph(chr(c) in '012345') for c in chars]; n = len(g)
loca, glyf = [0], b''
for x in g: glyf += x; loca.append(len(glyf))
seg = [(c, c, i + 1 - c) for i, c in enumerate(chars)]; seg = sorted(seg) + [(0xFFFF, 0xFFFF, 1)]; k = len(seg); e = 1
while e * 2 <= k: e *= 2
import math
sub = struct.pack('>HHHHHHH', 4, 16 + 8 * k, 0, 2 * k, 2 * e, int(math.log2(e)), 2 * k - 2 * e) + b''.join(struct.pack('>H', s[1]) for s in seg) + b'\0\0' + b''.join(struct.pack('>H', s[0]) for s in seg) + b''.join(struct.pack('>H', s[2] & 0xFFFF) for s in seg) + b'\0\0' * k
names = {1: 'SuGoz', 2: 'Regular', 3: 'SuGoz-Regular', 4: 'SuGoz', 6: 'SuGoz-Regular'}; rec, data = b'', b''
for i, t in sorted(names.items()): t = t.encode('utf-16-be'); rec += struct.pack('>HHHHHH', 3, 1, 0x409, i, len(t), len(data)); data += t
guc = [math.sin(math.pi * (d + 1) / 7) ** 2 for d in range(6)]; bas = 1 + chars.index(48)
T = {
 b'COLR': struct.pack('>HHIIH', 0, 6, 14, 14 + 36, 6) + b''.join(struct.pack('>HHH', bas + d, d, 1) for d in range(6)) + b''.join(struct.pack('>HH', bas, d) for d in range(6)),
 b'CPAL': struct.pack('>HHHHIH', 0, 6, 1, 6, 14, 0) + b''.join(bytes([255, 255, 255, round(255 * a)]) for a in guc),
 b'OS/2': struct.pack('>HhHHHhhhhhhhhhhh10sIIII4sHHHhhhHH', 3, U, 400, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, b'\0' * 10, 1, 0, 0, 0, b'SU  ', 64, 32, 58, 800, -200, 0, 800, 200) + struct.pack('>IIhhHHH', 1, 0, 500, 700, 0, 32, 1),
 b'cmap': struct.pack('>HHHHI', 0, 1, 3, 1, 12) + sub, b'glyf': glyf,
 b'head': struct.pack('>IIIIHHQQhhhhHHhhh', 0x10000, 0x10000, 0, 0x5F0F3CF5, 3, U, 0, 0, 0, -200, U, 800, 0, 8, 2, 1, 0),
 b'hhea': struct.pack('>IhhhHhhhhhhhhhhhH', 0x10000, 800, -200, 0, U, 0, 0, U, 1, 0, 0, 0, 0, 0, 0, 0, n), b'hmtx': struct.pack('>Hh', U, 0) * n, b'loca': struct.pack('>%dI' % (n + 1), *loca),
 b'maxp': struct.pack('>IHHHHHHHHHHHHHH', 0x10000, n, 4, 1, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0), b'name': struct.pack('>HHH', 0, len(names), 6 + len(rec)) + rec + data, b'post': struct.pack('>IIhhIIIII', 0x30000, 0, 0, 0, 1, 0, 0, 0, 0)}
def cs(b): b += b'\0' * (-len(b) % 4); return sum(struct.unpack('>%dI' % (len(b) // 4), b)) & 0xFFFFFFFF
m = len(T); e = 8; off = 12 + 16 * m; d, body = struct.pack('>IHHHH', 0x10000, m, 128, 3, 16 * m - 128), b''
for t in sorted(T): b = T[t]; d += t + struct.pack('>III', cs(b), off + len(body), len(b)); body += b + b'\0' * (-len(b) % 4)
f = bytearray(d + body); adj = (0xB1B0AFBA - cs(bytes(f))) & 0xFFFFFFFF; i = 12 + 16 * sorted(T).index(b'head'); at = struct.unpack('>I', f[i + 8:i + 12])[0]; f[at + 8:at + 12] = struct.pack('>I', adj); open(sys.argv[1], 'wb').write(f)
