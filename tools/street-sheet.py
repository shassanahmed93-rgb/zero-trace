from PIL import Image
import re,sys
n=re.findall(r"(\w+): \[\[",open('tools/street-look.mjs').read().split('const V =')[1].split('const T')[0])+['t0','t1','t2','t3']
for a in range(0,len(n),6):
  im=Image.new('RGB',(1800,1520))
  for i,k in enumerate(n[a:a+6]): im.paste(Image.open('shots/street-'+k+'.png').convert('RGB').resize((900,506)),((i%2)*900,(i//2)*507))
  im.save('shots/street-sheet%d.png'%(a//6))
