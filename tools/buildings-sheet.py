import sys; from PIL import Image
n=sys.argv[2:]; im=Image.new('RGB',(1800,506*((len(n)+1)//2)))
for i,a in enumerate(n): im.paste(Image.open(f'C:/Game/shots/buildings-{a}.jpg').resize((900,506)),((i%2)*900,(i//2)*506))
im.save(f'C:/Game/shots/buildings-sheet{sys.argv[1]}.jpg',quality=88)
