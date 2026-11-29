import json,struct,sys,io
from PIL import Image
for f in sys.argv[1:]:
    b=open(f,'rb').read()
    jl=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+jl]); bin0=20+jl+8
    tris=0
    for m in j.get('meshes',[]):
        for p in m['primitives']:
            if 'indices' in p: tris+=j['accessors'][p['indices']]['count']//3
            else: tris+=j['accessors'][p['attributes']['POSITION']]['count']//3
    verts=sum(j['accessors'][p['attributes']['POSITION']]['count'] for m in j['meshes'] for p in m['primitives'])
    imgs=[]
    for im in j.get('images',[]):
        bv=j['bufferViews'][im['bufferView']]; d=b[bin0+bv.get('byteOffset',0):bin0+bv.get('byteOffset',0)+bv['byteLength']]
        imgs.append(f"{im.get('mimeType')} {Image.open(io.BytesIO(d)).size}")
    anims=[]
    for a in j.get('animations',[]):
        mx=max(j['accessors'][s['input']].get('max',[0])[0] for s in a['samplers'])
        anims.append(f"{a.get('name')} {mx:.2f}s")
    print(f, json.dumps({'tris':tris,'verts':verts,'meshes':len(j['meshes']),'nodes':len(j['nodes']),'skins':len(j.get('skins',[])),'joints':[len(s['joints']) for s in j.get('skins',[])],'images':imgs,'anims':anims,'materials':[m.get('name') for m in j.get('materials',[])]}))
