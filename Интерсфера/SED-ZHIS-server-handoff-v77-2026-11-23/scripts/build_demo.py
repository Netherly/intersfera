"""Rebuild the unchanged offline v77 demo from extracted source. Python standard library only."""
from pathlib import Path
import base64,json,hashlib,argparse
p=argparse.ArgumentParser();p.add_argument('--output',default='build/SED-ZHIS-demo-v77.html');args=p.parse_args()
root=Path(__file__).resolve().parents[1];inventory=json.loads((root/'source/inventory.json').read_text())
tech=(root/'source/technical/template.html').read_text()
for item in inventory['technical_scripts']:
 token=f"__ZHIS_SCRIPT_{item['index']:02}__";assert tech.count(token)==1
 tech=tech.replace(token,(root/item['path']).read_text())
for i,path in enumerate(inventory['styles']):tech=tech.replace(f'__ZHIS_STYLE_{i:02}__',(root/path).read_text())
shell=(root/'source/shell.html').read_text().replace('__ZHIS_APP_SCRIPT__',(root/'source/app.js').read_text()).replace('__ZHIS_TECHNICAL_BASE64__',base64.b64encode(tech.encode()).decode())
out=Path(args.output);out=out if out.is_absolute() else root/out;out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(shell.encode())
digest=hashlib.sha256(out.read_bytes()).hexdigest()
if digest!=inventory['source_sha256']:raise SystemExit('Source differs from fixed v77 release. Review the change and create a new release manifest.')
print('OK identical v77 build:',out.name,digest)
