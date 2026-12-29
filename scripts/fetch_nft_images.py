#!/usr/bin/env python3
"""Stores every NFT image of public/collections.json in this site (public/nft/), so collections open fast on every device
and stay available even when IPFS / CDNs are slow:
  public/nft/full/<id>.<ext>   full resolution (never downscaled): the CDN's AVIF/WebP at quality 95, or the original file
  public/nft/thumb/<id>.<ext>  480 px preview for grids
Adds "lf" (full) and "lt" (thumb) paths to each item. Re-running only fetches what is missing.
Usage: python3 scripts/fetch_nft_images.py
"""
import hashlib, json, os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'public', 'collections.json')
OUT = os.path.join(ROOT, 'public', 'nft')
EXT = {'image/avif': 'avif', 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/svg+xml': 'svg'}
ACCEPT = 'image/avif,image/webp,image/png,image/jpeg,*/*;q=0.5'
CDN = re.compile(r'nft2-cdn\.alchemy\.com/cdn-cgi/image/[^/]+')


def nid(n):
    return hashlib.sha1(f"{n['contract']}:{n['tokenId']}".encode()).hexdigest()[:16]


def full_sources(n):
    o, t = n.get('original') or '', n.get('thumb') or ''
    out = []
    if CDN.search(t):  # Cloudflare full-size (scale-down never upscales) at quality 95
        out.append(CDN.sub('nft2-cdn.alchemy.com/cdn-cgi/image/width=8000,height=8000,fit=scale-down,format=auto,quality=95', t))
    if re.match(r'https://(raw2|i2c)\.seadn\.io/', o):
        out.append(re.sub(r'^https://raw2\.', 'https://i2c.', o).split('?')[0] + '?w=8000')
        out.append(o)
    if o:
        out.append(o)
    if t:
        out.append(t)
    return out


def thumb_sources(n):
    t = n.get('thumb') or ''
    out = []
    if CDN.search(t):
        out.append(CDN.sub('nft2-cdn.alchemy.com/cdn-cgi/image/width=480,height=480,fit=scale-down,format=auto,quality=82', t))
    if re.search(r'seadn\.io/', t):
        out.append(t.split('?')[0] + '?w=480')
    if t:
        out.append(t)
    return out


def fetch(url):
    req = urllib.request.Request(url, headers={'Accept': ACCEPT, 'User-Agent': 'Mozilla/5.0 (journal image cache)'})
    with urllib.request.urlopen(req, timeout=90) as r:
        ctype = (r.headers.get('Content-Type') or '').split(';')[0].strip().lower()
        body = r.read()
    if ctype not in EXT or len(body) < 200:
        raise ValueError(f'not an image: {ctype}')
    return EXT[ctype], body


def store(n, kind, sources):
    key = nid(n)
    d = os.path.join(OUT, kind)
    for f in os.listdir(d):
        if f.startswith(key + '.'):
            return f'nft/{kind}/{f}'
    last = None
    for u in sources:
        try:
            ext, body = fetch(u)
            p = os.path.join(d, f'{key}.{ext}')
            with open(p, 'wb') as fh:
                fh.write(body)
            return f'nft/{kind}/{key}.{ext}'
        except Exception as e:  # try the next source
            last = e
    print(f'  ! {kind} {n.get("name")!r}: {last}', file=sys.stderr)
    return None


def main():
    for k in ('full', 'thumb'):
        os.makedirs(os.path.join(OUT, k), exist_ok=True)
    data = json.load(open(DATA))
    items = [n for n in data['items'] if not n.get('video')]

    def work(n):
        n['lt'] = store(n, 'thumb', thumb_sources(n)) or n.get('lt')
        n['lf'] = store(n, 'full', full_sources(n)) or n.get('lf')
        return n

    done = 0
    with ThreadPoolExecutor(max_workers=10) as ex:
        for _ in ex.map(work, items):
            done += 1
            if done % 50 == 0:
                print(f'{done}/{len(items)}')
    json.dump(data, open(DATA, 'w'), ensure_ascii=False, separators=(',', ':'))
    size = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(OUT) for f in fs)
    print(f'done: {sum(1 for n in items if n.get("lf"))} full, {sum(1 for n in items if n.get("lt"))} thumbs, {size / 1e6:.0f} MB')


if __name__ == '__main__':
    main()
