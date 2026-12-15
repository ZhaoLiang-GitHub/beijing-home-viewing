#!/usr/bin/env python3
"""Verify the repository snapshot against its static export and public Site."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import argparse,hashlib,json,re,urllib.request,urllib.parse

def verify(root,source=None,site_url=None,full=False):
    root=Path(root);manifest=json.loads((root/'snapshot-manifest.json').read_text());files=manifest['files'];data=json.loads((root/'current-houses.json').read_text())
    for rel,sha in files.items():
        p=Path(rel);assert not p.is_absolute()and '..'not in p.parts,rel
        assert hashlib.sha256((root/p).read_bytes()).hexdigest()==sha,'Repository hash mismatch: '+rel
        if source:assert (Path(source)/p).read_bytes()==(root/p).read_bytes(),'Export mismatch: '+rel
    base=(site_url or manifest['public_url']).rstrip('/')+'/'
    selected=list(files)if full else ['gallery.js','gallery.css','current-houses.json','community-coverage.json','metro-network.json','app.js','ranking.js','plan-favorites.js','housing-source.js','styles.css','ranking.css']
    selected=list(dict.fromkeys(['index.html','ranking.html','favorites.html','gallery.html']+selected))
    def check(rel):
        req=urllib.request.Request(base+urllib.parse.quote(rel),headers={'User-Agent':'Housing snapshot alignment check'})
        with urllib.request.urlopen(req,timeout=45)as response:
            assert response.status==200,rel;blob=response.read()
        if rel in ['index.html','ranking.html','favorites.html','gallery.html']:
            match=re.search(r'<script[^>]*id="housing-data"[^>]*>(.*?)</script>',blob.decode('utf-8'),re.S)
            assert match and json.loads(match.group(1))==data,'Published page data mismatch: '+rel
        else:assert hashlib.sha256(blob).hexdigest()==files[rel],'Published file mismatch: '+rel
        return rel
    with ThreadPoolExecutor(max_workers=4)as pool:checked=list(pool.map(check,selected))
    return {'aligned':True,'snapshot':data['updated'],'local_files_checked':len(files),'remote_files_checked':len(checked),'remote_scope':'all snapshot files'if full else'page datasets, JSON data and application scripts/styles','site_url':base,'communities':manifest['communities'],'displayed_houses':manifest['displayed_houses']}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',default=str(Path(__file__).resolve().parents[1]));p.add_argument('--source-dist');p.add_argument('--site-url');p.add_argument('--full',action='store_true',help='Also download and hash all images and Excel/CSV files.');a=p.parse_args();print(json.dumps(verify(a.root,a.source_dist,a.site_url,a.full),ensure_ascii=False))
