# annulus.py <picture> <cx> <cy> <r0> <r1>: the mean colour of the wheel's band by the hour, and across it
import sys, math
from PIL import Image
im=Image.open(sys.argv[1]).convert('RGB'); cx,cy,r0,r1=map(float,sys.argv[2:6]); px=im.load()
print('hour   mean colour       luminance')
for k in range(12):
    n=0; s=[0,0,0]
    for y in range(int(cy-r1-1),int(cy+r1+2)):
        for x in range(int(cx-r1-1),int(cx+r1+2)):
            r=math.hypot(x-cx,y-cy)
            if r0<=r<=r1:
                a=(math.degrees(math.atan2(x-cx,cy-y))+15)%360
                if int(a//30)==k:
                    p=px[x,y]; n+=1
                    for i in range(3): s[i]+=p[i]
    m=[round(v/n) for v in s]; print(f'{k or 12:3}   {m}   {round(.2126*m[0]+.7152*m[1]+.0722*m[2])}')
