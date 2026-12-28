"""float bakes -> webp. Light is stored as sqrt(x/8)."""
import numpy as np, sys; from PIL import Image; from scipy import ndimage as ndi; from lib import OUT, TMP
def go(n):
    a=np.load(f'{TMP}/{n}.npy').astype('f4'); print(n,a.shape,np.percentile(a[a>0],[50,95,99.9]))
    if n=='ws_color': e=np.where(a<=.0031308,a*12.92,1.055*np.maximum(a,1e-9)**(1/2.4)-.055)
    else:
        m=ndi.median_filter(a,size=(3,3,1)); s=ndi.gaussian_filter(m,(.7,.7,0)); cov=(a.sum(2,keepdims=True)>0); a=np.where(cov,s,a); e=np.sqrt(np.clip(a/8,0,1))
    Image.fromarray((np.clip(e,0,1)*255+.5).astype('u1')).save(f'{OUT}/{n}.webp',quality=86,method=4)
for n in sys.argv[1:]: go(n)
