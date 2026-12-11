"""Sanitize a public static housing snapshot without rewriting Excel formulas/caches."""
from pathlib import Path
import hashlib,json,re,zipfile,xml.etree.ElementTree as ET
LOCAL_PATH=re.compile(r'(?:file://)?(?:\.\./)*(?:/)?(?:Users|home)/[^<>"\r\n]+')

def sanitize_workbook(path, plan_assets=None):
    path=Path(path);plan_assets=plan_assets or {};changes=0
    with zipfile.ZipFile(path) as src:
        contents={i.filename:src.read(i.filename) for i in src.infolist()};infos=src.infolist()
    before={n:b for n,b in contents.items() if n.startswith('xl/worksheets/')and n.endswith('.xml')}
    media={n:hashlib.sha256(b).hexdigest()for n,b in contents.items()if n.startswith('xl/media/')}
    for name,blob in list(contents.items()):
        if not name.endswith(('.xml','.rels')):continue
        value=blob.decode('utf-8')
        def replace(m):
            nonlocal changes
            changes+=1
            asset=plan_assets.get(m.group().split('/')[-1])
            return '../'+asset if asset else '../index.html'
        cleaned=LOCAL_PATH.sub(replace,value)
        if cleaned!=value:
            ET.fromstring(cleaned)
            contents[name]=cleaned.encode('utf-8')
    # Cached formula values and embedded floorplans must survive byte for byte.
    for n,b in before.items():
        a=ET.fromstring(b);c=ET.fromstring(contents[n]);ns={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
        formula=lambda x:[ET.tostring(v,encoding='unicode')for v in x.findall('.//s:c[s:f]',ns)]
        assert formula(a)==formula(c),'Formula/cache changed: '+n
    assert media=={n:hashlib.sha256(b).hexdigest()for n,b in contents.items()if n.startswith('xl/media/')}
    if changes:
        temp=path.with_suffix('.public.tmp')
        with zipfile.ZipFile(temp,'w')as dst:
            for info in infos:dst.writestr(info,contents[info.filename])
        temp.replace(path)
    assert all(b'/Users/'not in b and b'file://'not in b for n,b in contents.items()if n.endswith(('.xml','.rels')))
    return changes

def sanitize_dist(dist,plan_assets=None):
    dist=Path(dist);report={}
    for f in sorted((dist/'downloads').glob('*.xlsx')):report[f.name]=sanitize_workbook(f,plan_assets)
    for f in dist.rglob('*'):
        if f.is_file()and f.suffix in {'.html','.js','.json','.css'}:
            text=f.read_text();assert not re.search(r'(?:file://|/Users/|/home/|localhost[:/]|127\.0\.0\.1)',text),'Private path in '+str(f)
    return report
