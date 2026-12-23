"""Crop figures out of the PYQ question images into public/pyq-fig/.
Boxes are (left, top, right, bottom) in pixels of public/pyq/<book>/<n>.png."""
import os
from PIL import Image
ROOT = os.path.join(os.path.dirname(__file__), '..', 'public')
SPEC = {
 ('atom',13): {'': (40,140,375,318)},
 ('atom',16): {'a':(40,185,262,402),'b':(372,185,592,402),'c':(40,410,262,622),'d':(372,410,600,622)},
 ('atom',50): {'a':(40,150,290,318),'b':(360,160,595,328),'c':(40,350,290,545),'d':(360,345,595,545)},
 ('atom',57): {'a':(60,222,232,385),'b':(372,255,545,352),'c':(60,395,232,555),'d':(372,390,545,555)},
 ('atom',63): {'': (10,85,445,315)},
 ('atom',69): {'a':(60,140,345,290),'b':(60,295,345,440),'c':(60,455,325,575),'d':(60,575,325,700)},
 ('atom',71): {'': (10,95,350,355)},
 ('mole',73): {'': (8,130,425,615)},
 ('solutions',13): {'a':(102,115,282,300),'b':(338,115,505,290),'c':(562,115,755,300)},
 ('solutions',22): {'a':(80,140,268,298),'b':(425,140,605,298),'c':(80,305,280,470),'d':(425,305,625,470)},
 ('solutions',57): {'': (85,180,350,390)},
 ('solutions',60): {'a':(85,92,320,272),'b':(425,90,665,300),'c':(85,292,320,475),'d':(425,302,665,475)},
 ('solutions',62): {'a':(90,130,214,238),'b':(258,130,392,238),'c':(430,130,565,238),'d':(605,130,740,238)},
 ('solutions',63): {'a':(80,92,275,266),'b':(425,92,640,240),'c':(80,265,300,442),'d':(425,265,625,442)},
 ('solutions',80): {'': (60,92,425,295)},
 ('solutions',83): {'a':(105,178,315,365),'b':(445,178,635,345)},
}
for (book,n),boxes in SPEC.items():
    im = Image.open(os.path.join(ROOT,'pyq',book,f'{n}.png')).convert('RGB')
    os.makedirs(os.path.join(ROOT,'pyq-fig',book), exist_ok=True)
    for k,box in boxes.items():
        name = f'{n}.png' if not k else f'{n}-{k}.png'
        im.crop(box).save(os.path.join(ROOT,'pyq-fig',book,name))
print('ok')
