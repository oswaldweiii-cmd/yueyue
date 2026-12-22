import glob,os
from PIL import Image
O='/home/claude/yueyue/tiles/peak/1/';os.makedirs(O,exist_ok=True)
for f in glob.glob('shots/*.png'):
    o=O+os.path.basename(f)[:-4]+'.webp'
    if os.path.exists(o) and os.path.getmtime(o)>os.path.getmtime(f): continue
    try: Image.open(f).convert('RGB').resize((640,1385),3).save(o,quality=72,method=6)
    except Exception as e: print(f,e)
