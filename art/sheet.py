import sys
from PIL import Image
d='art/out/shots/'
ims=[Image.open(d+n+'.png').convert('RGB') for n in sys.argv[2:]]
h=int(sys.argv[1]); ims=[i.resize((round(i.width*h/i.height),h)) for i in ims]
s=Image.new('RGB',(sum(i.width+8 for i in ims),h)); x=0
for i in ims: s.paste(i,(x,0)); x+=i.width+8
s.save('art/out/look.jpg',quality=90)
