# Cuts Archivo down to what the site uses: Latin-1 and a few marks, in the weights and
# widths in the styles. pip install fonttools brotli, then run from web/.
from fontTools import subset
from fontTools.varLib import instancer

source = 'node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-%s.woff2'
signs = [*range(0x20, 0x7F), *range(0xA0, 0x100), 0x2013, 0x2014, *range(0x2018, 0x201F), 0x2026]

for style, name, width in (('normal', 'archivo', 100), ('italic', 'archivo-italic', (94, 100))):
    options = subset.Options(layout_features=['*'], flavor='woff2')
    font = subset.load_font(source % style, options)
    font = instancer.instantiateVariableFont(font, {'wdth': width, 'wght': (500, 600, 900)}, inplace=True)
    cut = subset.Subsetter(options)
    cut.populate(unicodes=signs)
    cut.subset(font)
    subset.save_font(font, f'src/fonts/{name}.woff2', options)
