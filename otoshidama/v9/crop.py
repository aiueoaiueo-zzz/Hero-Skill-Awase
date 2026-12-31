from PIL import Image, ImageDraw
spec={'takoko':(360,712,356),'ryu':(340,620,270),'ura':(310,710,251),'meru':(331,822,308),'istaka':(337,736,290),'ichihime':(325,680,295)}
for n,(cx,cy,r) in spec.items():
    im=Image.open(f's_{n}.png').convert('RGB')
    c=im.crop((cx-r,cy-r,cx+r,cy+r)).resize((500,500),Image.LANCZOS)
    m=Image.new('L',(2000,2000),0);ImageDraw.Draw(m).ellipse((0,0,1999,1999),fill=255);m=m.resize((500,500),Image.LANCZOS)
    c.putalpha(m);c.save(f'c_{n}.png')
