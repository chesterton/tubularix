"""Junta src/ en un único tubularix.html que se abre con doble clic, sin servidor."""
import base64, hashlib, json, pathlib
RELEASE = '1.13.1'
root = pathlib.Path(__file__).parent
src = root / 'src'
read = lambda n: (src / n).read_text(encoding='utf8')
def face(family, file, weight, rng=''):
    data = base64.b64encode((src / 'fonts' / file).read_bytes()).decode()
    return f"@font-face{{font-family:{family};font-weight:{weight};font-display:swap;src:url(data:font/woff2;base64,{data}) format('woff2');{rng}}}"
fonts = '\n'.join([
    face('Monoton', 'monoton.woff2', 400),
    face('Saira', 'saira-ext.woff2', '100 900', 'unicode-range:U+0100-02BA,U+1E00-1E9F;'),
    face('Saira', 'saira.woff2', '100 900', 'unicode-range:U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2191,U+2193;'),
])
scripts = '\n'.join(read(n + '.js') for n in ['pieces', 'engine', 'ai', 'replay', 'movie', 'session', 'i18n', 'i18n2', 'render', 'stereo', 'vr', 'input', 'audio', 'scores', 'music', 'vendor/peerjs.min', 'link', 'main'])
# Para jugar online, los dos archivos tienen que simular exactamente igual.
rules = hashlib.sha256(''.join(read(n + '.js') for n in ['pieces', 'engine', 'session', 'link']).encode()).hexdigest()[:10]
scripts = scripts.replace('{{rules}}', rules).replace('{{release}}', RELEASE)
html = read('index.html').replace('/*{{fonts}}*/', fonts).replace('/*{{style.css}}*/', read('style.css')).replace('/*{{scripts}}*/', scripts)
(root / 'tubularix.html').write_text(html.replace('{{web}}', ''), encoding='utf8')
print(len(html) // 1024, 'KB')

# Versión web: el mismo juego, instalable y sin conexión. `build` cambia con cualquier cambio y sirve para avisar de versiones nuevas.
web, extra = root / 'web', src / 'web'
web.mkdir(exist_ok=True)
page = html.replace('</title>', '</title>\n' + (extra / 'head.html').read_text(encoding='utf8').strip(), 1)
build = hashlib.sha256(page.encode() + b''.join(p.read_bytes() for p in sorted(extra.iterdir()))).hexdigest()[:10]
(web / 'tubularix.html').write_text(page.replace('{{web}}', build), encoding='utf8')
(web / 'version.json').write_text(json.dumps({'build': build}) + '\n')
(web / 'sw.js').write_text((extra / 'sw.js').read_text(encoding='utf8').replace('{{build}}', build), encoding='utf8')
for f in ['index.html', 'manifest.json', *(p.name for p in extra.glob('*.png'))]:
    (web / f).write_bytes((extra / f).read_bytes())
print('web', build)
