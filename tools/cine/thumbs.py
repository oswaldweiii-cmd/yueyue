# 山頭清單用的小山景：每座百岳的大圖裁山頂那一塊，拼成 10×10 一張（第 n 高在第 n 格）
from PIL import Image,ImageEnhance
S=112;O=Image.new('RGB',(S*10,S*10))
for r in range(1,101):
    im=Image.open(f'tiles/peak/1/{r}.webp').convert('RGB');w,h=im.size;c=int(w*.62);x=(w-c)//2;y=int(h*.43)-c//2
    t=im.crop((x,y,x+c,y+c)).resize((S,S),Image.LANCZOS);t=ImageEnhance.Contrast(ImageEnhance.Brightness(t).enhance(1.12)).enhance(1.08)
    O.paste(t,(((r-1)%10)*S,((r-1)//10)*S))
O.save('tiles/peak/1/thumb.webp',quality=74,method=6)
