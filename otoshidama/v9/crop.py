from PIL import Image, ImageDraw
spec={'takoko':(350,690,210),'ryu':(375,515,160),'ura':(360,590,160),'meru':(360,715,180),'istaka':(500,650,235),'ichihime':(375,610,240)}
for n,(cx,cy,r) in spec.items():
    im=Image.open(f's_{n}.png').convert('RGB')
    c=im.crop((cx-r,cy-r,cx+r,cy+r)).resize((500,500),Image.LANCZOS)
    m=Image.new('L',(2000,2000),0);ImageDraw.Draw(m).ellipse((0,0,1999,1999),fill=255);m=m.resize((500,500),Image.LANCZOS)
    c.putalpha(m);c.save(f'c_{n}.png')
