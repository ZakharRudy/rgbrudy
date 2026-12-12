"""Prepare the Windows x64 sidecar on a build host with Python and pip."""
import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'runtime'
REQ = ROOT / 'requirements-win.txt'
URL = 'https://api.nuget.org/v3-flatcontainer/python/3.12.10/python.3.12.10.nupkg'
SHA = '0eb85c2dfccccf1b17352de4c397f69194035b7d37149eacc16f1147d93de3b8'


def prepare():
    if not (OUT / 'tools/python.exe').exists():
        with tempfile.TemporaryDirectory() as tmp:
            archive = Path(tmp) / 'python.zip'
            urllib.request.urlretrieve(URL, archive)
            if hashlib.sha256(archive.read_bytes()).hexdigest() != SHA:
                raise ValueError('Unexpected CPython package checksum')
            with zipfile.ZipFile(archive) as z:
                z.extractall(OUT, [f for f in z.namelist() if f.startswith('tools/')])
    subprocess.run([sys.executable, '-m', 'pip', 'install', '--upgrade', '--no-compile',
                    '--target', str(OUT / 'tools/Lib/site-packages'),
                    '--platform', 'win_amd64', '--python-version', '312',
                    '--implementation', 'cp', '--abi', 'cp312',
                    '--only-binary=:all:', '--no-deps', '-r', str(REQ)], check=True)


if __name__ == '__main__':
    prepare()
