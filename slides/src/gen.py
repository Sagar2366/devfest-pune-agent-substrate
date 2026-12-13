import json
p=json.load(open('parts.json')); head=open('v4_head.js').read(); body=open('v5_body.js').read()
for k in ['CORE','ARCH','ZT','VS','NEED']: body=body.replace('${'+k+'}', p[k])
open('build_v5.js','w').write(head+"\n"+body)
