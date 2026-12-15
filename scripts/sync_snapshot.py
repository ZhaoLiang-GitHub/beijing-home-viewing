#!/usr/bin/env python3
"""Copy only public housing artifacts from a validated static export."""
from pathlib import Path
import argparse,hashlib,json,shutil,re
from public_export import sanitize_dist
FILES={'index.html','gallery.html','gallery.js','gallery.css','ranking.html','favorites.html','app.js','ranking.js','plan-favorites.js','housing-source.js','styles.css','ranking.css','current-houses.json','community-coverage.json','metro-network.json'}
FOLDERS={'assets','downloads'}
def sync(source,destination):
    source=Path(source).resolve();destination=Path(destination).resolve();assert source!=destination
    data=json.loads((source/'current-houses.json').read_text());assert data['communities']
    previous=destination/'snapshot-manifest.json'
    managed=json.loads(previous.read_text()).get('files',{})if previous.exists()else {}
    selected={p.relative_to(source).as_posix():p for p in source.rglob('*')if p.is_file()and (p.relative_to(source).as_posix()in FILES or p.relative_to(source).parts[0]in FOLDERS)}
    assert FILES<=set(selected)
    for relative in managed:
        path=Path(relative)
        assert not path.is_absolute()and '..'not in path.parts
        if relative not in selected and (relative in FILES or path.parts[0]in FOLDERS):
            (destination/path).unlink(missing_ok=True)
    for relative,p in selected.items():
        target=destination/relative;target.parent.mkdir(parents=True,exist_ok=True)
        if not target.exists()or target.read_bytes()!=p.read_bytes():shutil.copy2(p,target)
    sanitized=sanitize_dist(destination)
    hashes={rel:hashlib.sha256((destination/rel).read_bytes()).hexdigest()for rel in sorted(selected)}
    report={'source_updated':data['updated'],'public_url':'https://beijing-home-viewing-1205.zhaoliang-zl.chatgpt.site/','communities':len(data['communities']),'displayed_houses':sum(len(c['houses'])for c in data['communities']),'qualified_houses':sum(c['confirmedCount']for c in data['communities']),'floorplan_references':data['imageCount'],'coverage_records':len(json.loads((source/'community-coverage.json').read_text())['items']),'files':hashes}
    readme=destination/'README.md'
    if readme.exists():
        text=readme.read_text();text=re.sub(r'当前确认清单涉及.*?实时快照时间',f"当前确认清单涉及 {report['communities']} 个小区、累计通过条件的 {report['qualified_houses']} 套房源。每小区按单价保留前 10 套，页面和 Excel 实际展示 {report['displayed_houses']} 套，附 {report['floorplan_references']} 张户型图引用。前10名外的房源仍保留合格档案，不改为不合格。实时快照时间",text,count=1);readme.write_text(text)
    previous.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');return {k:v for k,v in report.items()if k!='files'}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source-dist',required=True);p.add_argument('--destination',default=str(Path(__file__).resolve().parents[1]));args=p.parse_args();print(json.dumps(sync(args.source_dist,args.destination),ensure_ascii=False))
