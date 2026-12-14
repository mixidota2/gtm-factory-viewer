"""Check the October 2026 JFnet fixture against page 2 of the official PDF."""
import argparse
from decimal import Decimal
import hashlib
import json
from pathlib import Path
import re
import subprocess
import unicodedata

SOURCE_URL = 'https://www.jfnet.or.jp/wp/wp-content/uploads/2026/11/getujidata-2026-10.pdf'
SOURCE_SHA256 = '1a5031dcb7e56f837a3342c283a4a7096474054989e7422152d556e998ad912b'
FIELDS = ('companies', 'shops', 'sales', 'shop_count', 'customers', 'spend_per_customer')
LABELS = ('合計', '洋風', '和風', '麺類', '持ち帰り米飯・回転寿司', 'その他')
ROW = re.compile(
    r'\(N=\s*(\d+)\)\s+\(N=\s*(\d+)\)\s+'
    r'(\d+\.\d)%\s+(\d+\.\d)%\s+(\d+\.\d)%\s+(\d+\.\d)%\s*$'
)

def parse(page):
    page = unicodedata.normalize('NFKC', page)
    if '10月度全店データ' not in re.sub(r'\s+', '', page):
        raise ValueError('Expected the October all-store table on PDF page 2')
    lines = page.splitlines()
    rows = [(i, match) for i, line in enumerate(lines) if (match := ROW.search(line))]
    if len(rows) < 8 or '全体' not in re.sub(r'\s+', '', rows[0][1].string):
        raise ValueError('Could not locate the all-industry, fast-food and next-industry rows')
    result = {}
    for label, ((i, row), (j, _)) in zip(LABELS, zip(rows[1:7], rows[2:8]), strict=True):
        heading = re.sub(r'\s+', '', lines[i][:row.start()] + ''.join(lines[i + 1:j]))
        token = label.replace('・', '/')
        # The column to the left has one katakana character per line for the group name.
        heading = re.sub(r'^[フアァーストド]+|[フアァーストド]+$', '', heading)
        if heading != token:
            raise ValueError(f'Unexpected heading for {label}: {heading!r}')
        values = [int(row[1]), int(row[2]), *(Decimal(x) for x in row.groups()[2:])]
        result[label] = dict(zip(FIELDS, values, strict=True))
    return result

def check(pdf, fixture):
    data = json.loads(fixture.read_text(), parse_float=Decimal)
    if (data['source_url'], data['period'], data['pdf_page'], data['printed_page'], data['table']) != (
        SOURCE_URL, '2026-10', 2, 1, '10月度全店データ'
    ):
        raise ValueError('The fixture identifies a different source table')
    digest = hashlib.sha256(pdf.read_bytes()).hexdigest()
    if digest != SOURCE_SHA256:
        raise ValueError(f'Official JFnet PDF bytes changed; review the new edition manually ({digest})')
    result = parse(subprocess.run(
        ['pdftotext', '-f', '2', '-l', '2', '-layout', str(pdf), '-'],
        check=True, capture_output=True, encoding='utf-8', timeout=12,
    ).stdout)
    expected = {'合計': data['total'], **data['groups']}
    if expected.keys() != result.keys():
        raise ValueError('The fixture labels differ from the official table')
    for label, fields in result.items():
        if expected[label] != fields:
            raise ValueError(f'{label}: official {fields!r}; fixture {expected[label]!r}')
    print(json.dumps({'source_url': SOURCE_URL, 'pdf_page': 2, 'pdf_sha256': digest, 'verified_rows': list(result), 'verified_numeric_cells': 36},
        ensure_ascii=False))

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('pdf', type=Path)
    parser.add_argument('fixture', type=Path)
    args = parser.parse_args()
    check(args.pdf, args.fixture)
