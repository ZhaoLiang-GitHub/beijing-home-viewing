#!/usr/bin/env python3
"""Create a GitHub Pages artifact from the verified public snapshot allowlist."""
from pathlib import Path
import argparse,hashlib,json,shutil

def prepare(root,output):
    root=Path(root).resolve();output=Path(output).resolve()
    assert output!=root and output not in root.parents,'Output cannot replace the source directory or its ancestors'
    assert not output.exists(),'Use a new/empty output directory'
    manifest=json.loads((root/'snapshot-manifest.json').read_text());data=json.loads((root/'current-houses.json').read_text())
    assert len(data['communities'])==manifest['communities']
    selected=[]
    for name,sha in manifest['files'].items():
        rel=Path(name);assert not rel.is_absolute()and '..'not in rel.parts,name
        assert rel.parts[0]in {'assets','downloads'}or name in {'index.html','gallery.html','gallery.js','gallery.css','ranking.html','favorites.html','app.js','styles.css','ranking.js','ranking.css','plan-favorites.js','housing-source.js','metro-network.json','community-coverage.json','current-houses.json'},name
        src=root/rel;assert src.is_file()and not src.is_symlink(),name
        assert root in src.resolve().parents,name
        assert hashlib.sha256(src.read_bytes()).hexdigest()==sha,'Unverified snapshot file: '+name
        selected.append((src,rel))
    output.mkdir(parents=True)
    for src,rel in selected:
        dst=output/rel;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dst)
    shutil.copy2(root/'snapshot-manifest.json',output/'snapshot-manifest.json')
    (output/'.nojekyll').touch()
    return {'source_updated':manifest['source_updated'],'verified_snapshot_files':len(selected),'output_files':len([p for p in output.rglob('*')if p.is_file()]),'output':str(output)}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',default=str(Path(__file__).resolve().parents[1]));p.add_argument('--output',required=True);a=p.parse_args();print(json.dumps(prepare(a.root,a.output),ensure_ascii=False))
