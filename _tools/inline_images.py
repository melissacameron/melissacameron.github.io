"""Embed a private page's images into its HTML before it is encrypted.

Usage: python3 _tools/inline_images.py _private/<slug>/index.html <output.html>

Image paths in the page look like /<slug>/<folder>/<file>. Each one is read from
_private/<slug>/<folder>/<file> and written into the page as a data: URL, so the
images are encrypted along with the text and the files are never published.
Lightbox links (class="shot-link") get href="#": the lightbox opens the image
from the <img> itself, so the data doesn't need to be stored twice.
"""
import base64
import os
import re
import sys

MIME = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.mp4': 'video/mp4',
}

src_path, out_path = sys.argv[1], sys.argv[2]
private_dir = os.path.dirname(os.path.dirname(os.path.abspath(src_path)))
slug = os.path.basename(os.path.dirname(os.path.abspath(src_path)))
html = open(src_path, encoding='utf-8').read()

# Notes to self in <!-- comments --> stay in the private source only.
html = re.sub(r'<!--.*?-->\n?', '', html, flags=re.S)

# Lightbox links: drop the duplicate path.
html = re.sub(r'(<a class="shot-link") href="[^"]*"', r'\1 href="#"', html)

cache = {}
missing = []


def data_url(match):
    rel = match.group(2)
    if rel not in cache:
        path = os.path.join(private_dir, slug, rel)
        ext = os.path.splitext(path)[1].lower()
        if not os.path.isfile(path) or ext not in MIME:
            missing.append(rel)
            return match.group(0)
        with open(path, 'rb') as f:
            cache[rel] = 'data:%s;base64,%s' % (MIME[ext], base64.b64encode(f.read()).decode('ascii'))
    return '%s"%s"' % (match.group(1), cache[rel])


html = re.sub(r'(\bsrc=)"/' + re.escape(slug) + r'/([^"]+)"', data_url, html)

if missing:
    sys.exit('Missing images for %s: %s' % (slug, ', '.join(missing)))
# Nothing should still point at a published image path.
leftover = re.findall(r'"/' + re.escape(slug) + r'/[0-9a-f]{16}/[^"]*"', html)
if leftover:
    sys.exit('Image paths left in %s: %s' % (slug, ', '.join(leftover)))

with open(out_path, 'w', encoding='utf-8') as f:
    f.write(html)
print('Embedded %d image(s) in %s' % (len(cache), slug))
