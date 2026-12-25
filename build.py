"""Recreate the self-contained K01 web player from source, with no downloads."""
from pathlib import Path
from base64 import b64encode
import json
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
SRC = ROOT / 'src'
ASSETS = ROOT / 'assets'


def source(name):
    return (SRC / name).read_text(encoding='utf-8')


def data_uri(name, mime):
    data = b64encode((ASSETS / name).read_bytes()).decode('ascii')
    return f'data:{mime};base64,{data}'


def notes():
    chart = source('scene_demo.gd').split('"K01": {', 1)[1].split('"K02":', 1)[0]
    tails = {int(l): int(r) for l, r in re.findall(r'(\d+):(\d+)', chart)}
    keys = [[int(b), k, tails.get(int(b))] for b, k in re.findall(r'(\d+):"([LSR])"', chart)]
    if len(keys) != 13 or len(tails) != 3:
        raise ValueError('Unexpected note or hold count in K01')
    return keys


def build():
    subprocess.run([sys.executable, str(SRC / 'formation.py')], check=True)
    game = source('game.js')
    native_rail = source('combat.gd').split('const RAIL := ', 1)[1]
    web_rail = game.split('const railKeys=', 1)[1]
    read_array = json.JSONDecoder().raw_decode
    if read_array(native_rail)[0] != read_array(web_rail)[0]:
        raise ValueError('Camera rails have diverged')
    pack = dict(formation=json.loads(source('formation.json')), notes=notes(),
                wav=data_uri('K01-Cold-Start.wav', 'audio/wav'))
    order = ['geometry', 'body', 'rig', 'staff', 'annlee', 'lab', 'monitor', 'renderer']
    keys = dict(assets=json.dumps(pack, separators=(',', ':')),
                render='\n'.join(source(f'{name}.js') for name in order), game=game)
    for face in ('Display', 'Signal', 'Marks'):
        keys[face.lower()] = data_uri(f'ANNLEE-{face}.otf', 'font/otf')
    shell = source('shell.html').replace('@@lettering@@', source('lettering.css'))
    html = re.sub(r'@@(\w+)@@', lambda m: keys[m[1]], shell)
    if html.count('</script>') != 3 or '@@' in html:
        raise ValueError('Unexpected shell structure')
    if any(key in html.lower() for key in ['.glb', '.gltf', 'data:image/', 'fetch(']):
        raise ValueError('Unexpected runtime asset')
    return html.encode('utf-8')


if __name__ == '__main__':
    data = build()
    output = ROOT / 'index.html'
    if sys.argv[1:] == ['--check']:
        if not output.exists() or output.read_bytes() != data:
            raise SystemExit('index.html differs from source. Run python3 build.py')
        print('Verified index.html against source')
    elif not sys.argv[1:]:
        output.write_bytes(data)
        print(f'Built {output.name} ({len(data):,} bytes)')
    else:
        raise SystemExit('Usage: python3 build.py [--check]')
