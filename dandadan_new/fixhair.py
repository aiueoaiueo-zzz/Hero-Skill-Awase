from PIL import Image,ImageFilter
import numpy as np
im=np.array(Image.open('dl/do00.png').convert('RGB')).astype(float)
A=np.load('oka_alpha.npy').astype(float)
def morph(m,k,op):
    i=Image.fromarray((m*255).astype(np.uint8));i=i.filter(ImageFilter.MaxFilter(k) if op=='d' else ImageFilter.MinFilter(k));return np.array(i)>127
core=morph(A>200,13,'e')
band=morph(A>10,31,'d')&~core
box=np.zeros_like(core);box[55:228,512:795]=True;box[311:340,520:566]=True
reg=band&box
bg=246.0
mn=im.min(axis=2)
a=np.clip((bg-mn)/(bg-45),0,1)
a[mn>222]=0
a=a**0.85
out=A/255.0
out=np.where(reg,a,out)
top=np.zeros_like(box);top[55:185,512:795]=True
out[(top|(band&box))&(mn>222)]=0
# 全体のふちを1px削って白いにじみを消す
er=np.array(Image.fromarray((out*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))).astype(float)/255
out=np.where(reg,out,np.minimum(out,er))
# 前景色を背景（白）から分離
aa=np.maximum(out,1e-3)[...,None]
fg=np.where(reg[...,None],np.clip((im-(1-aa)*bg)/aa,0,255),im)
o=np.dstack([fg,out*255]).astype(np.uint8)
o[o[...,3]<20,3]=0
img=Image.fromarray(o,'RGBA');img=img.crop(img.getbbox());img.save('okarun.png');print(img.size)
c=img.crop((0,0,img.width,340))
for col,n in [((255,106,0,255),'h1'),((40,40,40,255),'h2')]:
    b=Image.new('RGBA',c.size,col);b.alpha_composite(c);b.resize((c.width*2,c.height*2)).save(n+'.png')
