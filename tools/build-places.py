"""Build local search data from GeoNames CC BY 4.0 CN.zip and cities15000.zip.
Run python3 tools/build-places.py DIRECTORY_WITH_BOTH_ARCHIVES.
"""
from pathlib import Path
import gzip
import re
import sys
from zipfile import ZipFile

PROVINCES = dict(zip('01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 18 19 20 21 22 23 24 25 26 28 29 30 31 32 33'.split(),
                     '安徽 浙江 江西 江苏 吉林 青海 福建 黑龙江 河南 河北 湖南 湖北 新疆 西藏 甘肃 广西 贵州 辽宁 内蒙古 宁夏 北京 上海 山西 山东 陕西 天津 云南 广东 海南 四川 重庆'.split()))
SOURCE = Path(sys.argv[1])
OUTPUT = Path(__file__).resolve().parents[1] / 'public' / 'places'
OUTPUT.mkdir(exist_ok=True)


def rows(name):
    with ZipFile(SOURCE / (name + '.zip')) as archive, archive.open(name + '.txt') as stream:
        for line in stream:
            yield line.decode('utf8').rstrip('\n').split('\t')


def chinese(row):
    for label in [row[1], *row[3].split(',')]:
        label = label.replace(' ', '')
        if re.fullmatch('[一-鿿]+', label):
            yield label


districts = {}
places = {}
for row in rows('CN'):
    if row[7] == 'ADM2':
        names = list(chinese(row))
        districts[row[11]] = next((s for s in names if s.endswith(('市', '州', '地区', '盟'))), next(iter(names), ''))
    if row[6] == 'P' and row[7] not in ('PPLH', 'PPLQ', 'PPLW'):
        village = next((name for name in chinese(row) if name.endswith('村')), None)
        if village:
            places[int(row[0])] = (village, row[10], row[11], row[4], row[5])

for row in rows('cities15000'):
    name = row[1]
    if row[8] == 'CN':
        name = next(chinese(row), name)
    places.setdefault(int(row[0]), (name, row[8], '', row[4], row[5]))

# The browser downloads all shards for local search. A server resolving an
# explicit public place ID needs only one small shard, even in a cold Worker.
shards = [[] for _ in range(32)]
for key, (name, region, area, lat, lon) in sorted(places.items()):
    label = PROVINCES.get(region, region) + districts.get(area, '')
    shards[key % 32].append(f'{key}\t{name}\t{label}\t{lat}\t{lon}\n')
for i, lines in enumerate(shards):
    (OUTPUT / f'{i}.bin').write_bytes(gzip.compress(''.join(lines).encode(), compresslevel=9, mtime=0))
print(len(places), 'places')
