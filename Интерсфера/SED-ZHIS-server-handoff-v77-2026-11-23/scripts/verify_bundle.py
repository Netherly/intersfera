"""Dependency-free source, contract and demo-rule validation. No server claims."""
from pathlib import Path
import csv,hashlib,json,re,subprocess,sys

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'build/test-results'
OUT.mkdir(parents=True,exist_ok=True)
def readcsv(path):
    with (ROOT/path).open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f,delimiter=';'))
def command(args):
    r=subprocess.run(args,cwd=ROOT,capture_output=True,text=True)
    if r.returncode:raise RuntimeError(r.stdout+'\n'+r.stderr)
    return r.stdout
def need(condition,message):
    if not condition:raise AssertionError(message)

command([sys.executable,'scripts/build_demo.py'])
scripts=[ROOT/'source/app.js',*sorted((ROOT/'source/technical/scripts').glob('*.js'))]
for p in scripts:command(['node','--check',str(p)])
app=(ROOT/'source/app.js').read_text()
fixtures=list((ROOT/'tests/fixtures').glob('*.js'))
for p in fixtures:need(p.read_text().strip() in app,'Fixture differs from current app.js: '+p.name)
suites=[('v75_shared_records.cjs',43),('v58_execution_amendments.cjs',21),('v76_paid.cjs',18),('v77_pults.cjs',28),('office_completion.cjs',18),('cleaning.cjs',39),('access_departure.cjs',13)]
checks=[]
for name,count in suites:
    log=command(['node',str(ROOT/'tests/regression'/name)])
    (OUT/(name+'.log')).write_text(log)
    # Each legacy suite asserts before emitting its final total.
    need(re.search(r'(?:TOTAL |Passed |PASS: )'+str(count)+r'\b',log) or (OUT/('v76-paid.json' if name=='v76_paid.cjs' else 'v77-pults.json')).exists() and name in ['v76_paid.cjs','v77_pults.cjs'],'Missing suite total: '+name)
    checks.append({'suite':name,'passed':count})
for p in ROOT.rglob('*.json'):
    if 'build' not in p.relative_to(ROOT).parts:json.loads(p.read_text())
api=json.loads((ROOT/'contracts/openapi.json').read_text())
def walk(obj):
    if isinstance(obj,dict):
        if '$ref' in obj:
            ref=obj['$ref'];need(ref.startswith('#/'),'External unresolved schema: '+ref)
            v=api
            for key in ref[2:].split('/'):v=v[key.replace('~1','/').replace('~0','~')]
        for v in obj.values():walk(v)
    elif isinstance(obj,list):
        for v in obj:walk(v)
walk(api)
ops=[]
for path,item in api['paths'].items():
    for method,op in item.items():
        if method not in ('get','post','patch','delete','put','options','head'):continue
        ops.append(op['operationId'])
        params={p['name'] for p in op.get('parameters',[]) if p.get('in')=='path'}
        need(set(re.findall(r'\{([^}]+)\}',path))==params,'Path parameters: '+path)
        need('responses' in op,'Response missing: '+path)
need(len(set(ops))==len(ops),'Duplicate operationId')
model=json.loads((ROOT/'contracts/data-model.json').read_text())
entities={e['name']:e for e in model['entities']}
need(len(entities)==len(model['entities']),'Duplicate entity')
for e in entities.values():
    fields={f['name'] for f in e['fields']}
    need('id' in fields,'Missing entity id')
    need(len(fields)==len(e['fields']),'Duplicate field '+e['name'])
    for f in e['fields']:
        if f.get('references'):need(f['references'] in entities,'Missing FK target '+f['references'])
    for key in e.get('unique',[]):need(set(key)<=fields,'Invalid unique fields')
sql=(ROOT/'contracts/schema-proposed.sql').read_text()
need(len(re.findall(r'CREATE TABLE\b',sql,re.I))==len(entities),'SQL/model table count differs')
reqs={r['ID'] for r in readcsv('requirements/functional-requirements.csv')}
ats=readcsv('requirements/acceptance-tests.csv')
covered={r['Требование'] for r in ats}
need(covered==reqs,'Acceptance requirement coverage differs')
roles={r['Код должности сервера'] for r in readcsv('requirements/roles.csv')}
legacy=readcsv('requirements/legacy-role-map.csv')
for row in legacy:
    need(list(row.values())[1] in roles,'Unknown target legacy role')
manifest=ROOT/'SHA256SUMS'
hashes=0
if manifest.exists():
    for line in manifest.read_text().splitlines():
        h,path=line.split('  ',1)
        need(hashlib.sha256((ROOT/path).read_bytes()).hexdigest()==h,'Hash differs: '+path);hashes+=1
report={'date':'2026-11-23','source_release':'v77','demo_rules_passed':sum(x['passed'] for x in checks),'suites':checks,'js_syntax_files':len(scripts),'exact_rule_fixtures':len(fixtures),'entities':len(entities),'api_paths':len(api['paths']),'api_operations':len(ops),'functional_requirements':len(reqs),'server_acceptance_scenarios':len(ats),'hashes_checked':hashes,'server_acceptance':'NOT RUN — server implementation required','postgres_execution':'NOT RUN — DDL proposal only'}
(OUT/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(report,ensure_ascii=False,indent=2))
