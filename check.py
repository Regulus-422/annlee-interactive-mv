"""Run the K01 regression suite from a fresh clone. Requires Node.js 18+."""
from pathlib import Path
import os
import subprocess
import sys

root = Path(__file__).resolve().parent
node = os.environ.get('NODE', 'node')
subprocess.run([sys.executable, 'build.py', '--check'], cwd=root, check=True)
for name, *args in [
    ('test', 'index.html'),
    ('code_only', 'index.html'),
    ('camera_test', '--strict'),
    ('entry_clearance', '--strict'),
    ('contact', '--strict', '--mode=perfect,early,miss,late,drop'),
    ('contact', '--strict', '--mode=perfect,early,miss,late,drop', '--motion'),
]:
    subprocess.run([node, 'tests/' + name + '.cjs', *args], cwd=root, check=True)
print('K01 checks passed')
