from rembg import remove,new_session
from PIL import Image,ImageFilter
import numpy as np
src=Image.open('src/akuta_src.png').convert('RGB')
A=np.array(remove(src,session=new_session('isnet-anime')))[...,3].astype(float)
im=np.array(src).astype(float); mn=im.min(2)
def er(m,k): return np.array(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MinFilter(k)))>127
core=er(A>200,11)
ca=np.clip((228-mn)/(228-150),0,1)
out=np.maximum(ca,core.astype(float))
ex=np.zeros_like(core)
ex[330:470,455:665]=True   # クラバット
ex[170:350,560:745]=True   # 顔・手
out=np.where(ex,np.maximum(A/255,ca),out)
bg=240.0
aa=np.maximum(out,1e-3)[...,None]
dec=(~core)&(~ex)
fg=np.where(dec[...,None],np.clip((im-(1-aa)*bg)/aa,0,255),im)
o=np.dstack([fg,out*255]).astype(np.uint8); o[o[...,3]<16,3]=0
r=Image.fromarray(o,'RGBA'); r=r.crop(r.getbbox()); r.save('akuta_cutout.png'); print(r.size)
for col,n in [((255,106,0,255),'c1'),((40,40,40,255),'c2')]:
  b=Image.new('RGBA',r.size,col);b.alpha_composite(r);b.convert('RGB').resize((r.width//2,r.height//2)).save(n+'.jpg')
  b.crop((300,0,900,560)).convert('RGB').save(n+'_head.jpg')
