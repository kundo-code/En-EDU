import struct,zlib,math
def chunk(t,d):
    return struct.pack(">I",len(d))+t+d+struct.pack(">I",zlib.crc32(t+d)&0xffffffff)
def poly(x,y,p):
    return sum((a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0] for a,b in zip(p,p[1:]+p[:1]))%2
def icon(n):
    rows=[]
    for j in range(n):
        row=bytearray([0])
        for i in range(n):
            x,y=(i+.5)*192/n,(j+.5)*192/n
            c=(36,118,75)
            if (x-96)**2+(y-96)**2<=76**2:c=(223,243,203)
            if (x-96)**2/55**2+(y-105)**2/47**2<=1 or poly(x,y,[(39,34),(79,61),(113,61),(153,34),(146,102),(96,149),(46,102)]):c=(232,141,66)
            if poly(x,y,[(45,100),(96,124),(148,100),(132,139),(96,154),(60,139)]):c=(255,243,218)
            if (x-75)**2+(y-96)**2<=6.5**2 or (x-118)**2+(y-96)**2<=6.5**2 or (x-96)**2/8.5**2+(y-123)**2/6.5**2<=1:c=(32,59,53)
            row.extend(c)
        rows.append(row)
    with open(f'icon-{n}.png','wb') as f:f.write(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',n,n,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(rows),9))+chunk(b'IEND',b''))
for n in (192,512):icon(n)
