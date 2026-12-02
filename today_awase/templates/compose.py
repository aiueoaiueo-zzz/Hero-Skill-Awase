import json
from PIL import Image,ImageDraw
def R(f,w=None):
  im=Image.open(f).convert('RGBA')
  return im if w is None else im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
bg=R('bg.jpg');top=Image.new('RGBA',(1080,1920),(0,0,0,0))
s=761/637;v=R('video.png',761)
ix,iy=round(13*s),round(18*s);iw,ih=round(604*s)//2*2,round(1254*s)//2*2;rad=round(30*s)
S=4;m=Image.new('L',(iw*S,ih*S),0);ImageDraw.Draw(m).rounded_rectangle((0,0,iw*S-1,ih*S-1),rad*S,fill=255);m=m.resize((iw,ih),Image.LANCZOS);m.save('smask.png')
hole=Image.new('L',v.size,255);hole.paste(Image.eval(m,lambda a:255-a),(ix,iy))
v.putalpha(Image.composite(v.getchannel('A'),Image.new('L',v.size,0),hole))
bg.alpha_composite(v,(256,347))
L=[('title.png',86,178,None),('tag.png',86,163,None)]
y=400;stack=[]
for k in ['s_vs','s_tm','s_st']:
  im=R(k+'.png',245);stack.append((im,68,y));y+=im.height+24
print('stats bottom',y-24)
for f,x,yy,w in L: top.alpha_composite(R(f,w),(x,yy))
top.alpha_composite(stack[1][0],stack[1][1:]);top.alpha_composite(stack[2][0],stack[2][1:])
top.alpha_composite(R('brand.png',303),(68,1741));top.alpha_composite(R('sound.png',319),(717,306))
top.alpha_composite(stack[0][0],stack[0][1:])
bg.convert('RGB').save('sbase.png');top.save('stop.png')
open('sdims.sh','w').write(f'X={256+ix};Y={347+iy};W={iw};H={ih}\n')
