"""Keep the yunxinfw.com exception scoped to the fmz200 rejectAd resource."""
from pathlib import Path
import re
import subprocess

SOURCE = 'https://raw.githubusercontent.com/fmz200/wool_scripts/main/Loon/rule/rejectAd.list'
TARGET = 'yunxinfw.com'


def excluded(line):
    rule = re.split(r'\s+(?:#|;|//)', line.strip(), maxsplit=1)[0]
    if not rule or rule.startswith(('#', ';', '//')):
        return False
    fields = [x.strip() for x in rule.split(',')]
    if len(fields) == 1:
        host = fields[0]
    elif fields[0].upper() in ('DOMAIN', 'DOMAIN-SUFFIX', 'DOMAIN-WILDCARD'):
        host = fields[1]
    else:
        # Never silently discard a compound rule that may cover unrelated hosts.
        if re.search(r'(?<![\w-])yunxinfw\.com(?![\w.-])', rule, re.I):
            raise ValueError(f'Review new rejectAd rule: {rule}')
        return False
    host = host.strip('\"\'').lower().rstrip('.')
    return host == TARGET or host.endswith('.' + TARGET)


def refresh_surge():
    data = subprocess.check_output(['curl', '-fsSL', '--retry', '2', '--max-time', '60', SOURCE])
    lines = data.decode('utf-8').splitlines(keepends=True)
    kept = [line for line in lines if not excluded(line)]
    if not any(re.match(r'^DOMAIN(?:-SUFFIX)?,', line, re.I) for line in kept):
        raise ValueError('Empty or unrecognized rejectAd download')
    path = Path(__file__).resolve().parents[1] / 'Legacy/Surge/Rules/rejectAd.list'
    path.write_bytes(''.join(kept).encode('utf-8'))


if __name__ == '__main__':
    refresh_surge()
