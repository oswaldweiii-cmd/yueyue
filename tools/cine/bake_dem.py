# 首頁立體地形：內政部 20 m DTM → 1 m 精度 terrain-rgb（無損 webp），z7–11，不用外部地圖服務
import glob,os,numpy as np
from PIL import Image
T='/home/claude/osmhacktw/tiles-ghp/tiles/';O='/home/claude/yueyue/tiles/dem/1/'
for z in range(7,12):
    for f in glob.glob(f'{T}{z}/*/*.png'):
        x,y=f.split('/')[-2],os.path.basename(f)[:-4]; m=np.asarray(Image.open(f).convert('RGB')).astype(int); e=-10000+(m[...,0]*65536+m[...,1]*256+m[...,2])*.1
        e=np.round(np.where(e<0,0,e)); v=np.round((e+10000)*10).astype(int); os.makedirs(f'{O}{z}/{x}',exist_ok=True)
        Image.fromarray(np.stack([v>>16,(v>>8)&255,v&255],-1).astype(np.uint8)).save(f'{O}{z}/{x}/{y}.webp',lossless=True,quality=80,method=6)
