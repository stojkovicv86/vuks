"""Builds the self-hosted font files in public/fonts/ (run once; output is committed).

One file per face instead of separate latin and latin-ext files: Latin, Latin-1, Latin Extended-A
(all Serbian Latin letters) and the punctuation the site uses. Archivo stays variable on the
weight axis (400-700); width is pinned at 100% to keep the file small.
Symbols outside Google's latin ranges (arrows, check marks) are left out on purpose: the site has
always drawn them with the system font, so the look does not change.

Source fonts (OFL): github.com/google/fonts ofl/archivo/Archivo[wdth,wght].ttf,
ofl/ibmplexmono/IBMPlexMono-Regular.ttf and -Medium.ttf.
Usage: python scripts/build-fonts.py <folder with the source .ttf files>
Needs: pip install fonttools brotli
"""
import sys, os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'fonts')
UNICODES = (list(range(0x20, 0x7F)) + list(range(0xA0, 0x100)) + list(range(0x100, 0x180)) +
            [0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x2039, 0x203A, 0x20AC, 0x2122, 0x2212])

def build(src, out, axes=None):
    f = TTFont(os.path.join(SRC, src))
    if axes:
        f = instancer.instantiateVariableFont(f, axes, updateFontNames=False)
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['*']
    opts.hinting = False
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    s = subset.Subsetter(options=opts)
    s.populate(unicodes=UNICODES)
    s.subset(f)
    path = os.path.join(OUT, out)
    f.flavor = 'woff2'
    f.save(path)
    print(out, os.path.getsize(path), 'bytes')

build('archivo-var.ttf', 'archivo-v1.woff2', axes={'wght': (400, 700), 'wdth': 100})
build('plex-400.ttf', 'plex-mono-400-v1.woff2')
build('plex-500.ttf', 'plex-mono-500-v1.woff2')
