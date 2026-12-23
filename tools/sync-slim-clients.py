"""Convert reviewed slim sources locally; never fetch third-party rules or modify client configs."""
from pathlib import Path
import json,ipaddress
ROOT=Path(__file__).resolve().parents[1]
manifest=json.loads((ROOT/'Rules-Conversion/slim-sources.json').read_text())
outputs={};report={}
maptype={'DOMAIN':'domain','DOMAIN-SUFFIX':'domain_suffix','DOMAIN-KEYWORD':'domain_keyword','IP-CIDR':'ip_cidr','IP-CIDR6':'ip_cidr6'}
qxmap={'DOMAIN':'host','DOMAIN-SUFFIX':'host-suffix','DOMAIN-KEYWORD':'host-keyword','IP-CIDR':'ip-cidr','IP-CIDR6':'ip6-cidr'}
for rel in manifest['sources']:
 p=ROOT/rel;name=p.stem;rows=[]
 for num,line in enumerate(p.read_text().splitlines(),1):
  line=line.split(" //",1)[0].strip()
  if not line or line.startswith(('#',';','//')):continue
  if name=='China' or p.suffix=='.domainset':
   line=('DOMAIN-SUFFIX,'+line[1:]) if line.startswith('.') else ('DOMAIN,'+line)
  fields=[v.strip() for v in line.split(',')];typ=fields[0]
  if typ not in maptype:raise ValueError(f'{rel}:{num}: unsupported type {typ}; no silent omission')
  val=fields[1]
  if typ.startswith('IP-CIDR'):ipaddress.ip_network(val,strict=True)
  elif not val or any(c.isspace() for c in val) or ',' in val:raise ValueError(f'Invalid domain {val}')
  opts=[v for v in fields[2:] if v=='no-resolve'];row=','.join([typ,val]+opts)
  if row not in rows:rows.append(row)
 if not rows:raise ValueError(f'Empty source {rel}')
 header='# Source: https://raw.githubusercontent.com/RileyFinn213/profiles/main/'+rel+'\n# Generated from published slim rules; keep upstream attribution.\n'
 egern={};nr={};qx=[]
 for line in rows:
  f=line.split(',');typ,val=f[:2];isnr='no-resolve' in f[2:]
  target=nr if isnr and typ.startswith('IP-CIDR') else egern
  target.setdefault(maptype[typ]+'_set',[]).append(val)
  policy='direct' if name in ['China','Domestic'] else 'proxy'
  qx.append(', '.join([qxmap[typ],val,policy]))
 def put(path,text):outputs[path]=text
 put('Loon/Rules/'+name+'.list',header+'\n'.join(rows)+'\n')
 put('Stash/Rules/'+name+'.list',header+'\n'.join(rows)+'\n')
 put('Stash/Rules/'+name+'.yaml',header+json.dumps({'payload':rows},ensure_ascii=False,indent=2)+'\n')
 put('FlClash/Rules/'+name+'.yaml',header+'payload:\n'+'\n'.join('  - '+json.dumps(r,ensure_ascii=False) for r in rows)+'\n')
 put('Egern/Rules/'+name+'.yaml',header+json.dumps(egern,ensure_ascii=False,indent=2)+'\n')
 put('Egern/Rules/'+name+'-no-resolve.yaml',header+json.dumps({'no_resolve':True,**nr},ensure_ascii=False,indent=2)+'\n')
 put('Quantumult X/Rule/'+name+'.list',header+'# Policies are placeholders; set force-policy when importing if needed. QX DNS-resolution behavior is not identical to Surge no-resolve.\n'+'\n'.join(qx)+'\n')
 report[name]={'source':rel,'source_rules':len(rows),'Loon':len(rows),'Stash':len(rows),'FlClash':len(rows),'Egern_normal':sum(map(len,egern.values())),'Egern_no_resolve':sum(map(len,nr.values())),'QuantumultX':len(qx)}
 assert sum(map(len,egern.values()))+sum(map(len,nr.values()))==len(rows)
for rel,text in outputs.items():
 p=ROOT/rel;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(text)
summary={'categories':len(report),'generated_files':len(outputs),'counts':report,'limitations':['Native apps not run; syntax/row counts validated only.','Egern no-resolve sidecar must remain included when source contains IP rules.','QX policy placeholders are preserved; force-policy should match the intended group.','No client config sections or legacy unreviewed files removed.','JSON documents with comments are used as valid YAML; no new PyYAML dependency.']}
(ROOT/'Rules-Conversion/slim-client-report.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
print(json.dumps({'categories':len(report),'generated_files':len(outputs),'omitted_rules':0}))
