# Hair for the strong-computer spider: tufts (one record each); the page draws several hairs per tuft.
# Run: python3 tools/spider_fur.py   (needs numpy, scipy, Pillow)
# Out: spider-fur.bin = header line (JSON, padded to 1024 bytes) + 32 bytes per tuft, in random order.
import os,json,numpy as np
import spider_model as M
from spider_model import nz,ss,parts,EYC,EYR,BN
rng=np.random.default_rng(5)
#        tufts  length  width   lift  spread
SPEC=dict(
 leg   =(2700,.040,.00125,15,.0080),
 palp  =(1000,.030,.0011,15,.0062),
 head  =(5600,.034,.00115,18,.0080),
 face  =(5600,.021,.0009,16,.0052),
 abdomen=(9500,.066,.0013,15,.0090),
 cheli =(3600,.042,.00105,10,.0060),
 spin  =(60,.022,.0016,15,.004))
LONG=dict(leg=(170,.068),abdomen=(500,.100),head=(160,.052),palp=(40,.042))   # single long hairs
def pick(part,n):
    V,N,Fl,A,W=(part[k] for k in('V','N','flow','A','W'))
    T=np.array([t for f in part['F'] if len(f)==4 for t in((f[0],f[1],f[2]),(f[0],f[2],f[3]))])
    ar=np.linalg.norm(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]),axis=1)
    c=np.cumsum(ar);ti=np.searchsorted(c,(np.arange(n)+rng.random(n))/n*c[-1]).clip(0,len(T)-1)   # even over the area
    u=rng.random((n,2));fl=u.sum(1)>1;u[fl]=1-u[fl];b=np.c_[1-u.sum(1),u]
    I=lambda X:(X[T[ti]]*b[:,:,None]).sum(1)
    return I(V),nz(I(N)),nz(I(Fl)),I(A),I(W)
R=dict(p=[],tip=[],d=[],n=[],c=[],w=[],wd=[],sp=[],blue=[])
def grow(part,kind,n,L0,w0,lift,spread,long=False):
    k=part['kind'];p,nn,fl,a,W=pick(part,n)
    ok=np.ones(n,bool)
    if kind=='face':ok&=nn[:,1]>.15
    if k!='head':ok&=~M.inside_head(p,.02)
    if k!='abdomen':ok&=~M.inside_ab(p,.02)
    if k=='head':ok&=np.min(np.linalg.norm(p[:,None]-EYC[None],axis=2)-EYR[None]*1.06,axis=1)>0
    p,nn,fl,a,W=(q[ok] for q in(p,nn,fl,a,W));m=len(p);t=a[:,0]
    L=L0*rng.uniform(.75,1.25,m);lf=np.radians(np.maximum(lift+rng.normal(0,6,m)+(11 if long else 0),lift*.5));wd=w0*rng.uniform(.8,1.25,m)*(1.15 if long else 1)
    if k in('leg','palp'):
        L*=np.interp(t,[0,.1,.35,.75,.93,1],[.7,.95,1.1,.9,.55,.34])
        for j in part['jt']:L*=1-.45*np.exp(-((t-j-.01)/.016)**2)      # short hair on the joints: they show, as on the picture
    if k=='head':
        de=np.min(np.linalg.norm(p[:,None]-EYC[None],axis=2)-EYR[None],axis=1);L=np.minimum(L,.007+de*.75)
        fc=ss(.15,.65,nn[:,1]);lf*=1-.35*fc
        i=np.argmin(np.linalg.norm(p[:,None]-EYC[None],axis=2)-EYR[None],axis=1);aw=p-EYC[i];aw=nz(aw-(aw*nn).sum(1,keepdims=True)*nn)
        wa=(np.exp(-de/.011)*.9)[:,None];fl=nz(fl*(1-wa)+aw*wa)
    if k=='abdomen':L*=np.interp(t,[0,.25,1],[.6,1,1.15])
    fl=nz(fl+rng.normal(0,.13,(m,3)));fl=nz(fl-(fl*nn).sum(1,keepdims=True)*nn)
    d=fl*np.cos(lf)[:,None]+nn*np.sin(lf)[:,None]
    end=nz(d-nn*(np.sin(lf)*rng.uniform(.25,.9,m))[:,None])            # it bends back to the body
    tip=(d*.55+end*.45)*L[:,None]
    jit=rng.normal(0,1,(m,2));c=M.colour(part,p+(fl*(L*.5)[:,None] if k in('head','abdomen') else 0),nn,a,jit)
    c=c*rng.uniform(.78,1.22,(m,1))
    # near the body and between the legs it is darker
    R['p'].append(p-nn*.0015);R['tip'].append(tip);R['d'].append(d);R['n'].append(nn);R['c'].append(c);R['w'].append(W);R['wd'].append(wd)
    R['sp'].append(np.full(m,.0004 if long else spread));R['blue'].append(np.full(m,{'head':.10,'abdomen':.22,'leg':.55,'palp':.35,'cheli':.06,'spin':.3}[k]))
for part in parts:
    k=part['kind']
    grow(part,k,*SPEC[k])
    if k in LONG:n,L=LONG[k];s=SPEC[k];grow(part,k,n,L,s[2],s[3],s[4],True)
grow(parts[0],'face',SPEC['face'][0]*3,*SPEC['face'][1:])
R={k:np.concatenate(v) for k,v in R.items()};n=len(R['p']);o=rng.permutation(n);R={k:v[o] for k,v in R.items()}
g=lambda v:np.stack([v[:,0],v[:,2],v[:,1]],1)                          # (x,f,h) -> three.js (x,h,f)
P=g(R['p']-np.array([0,-M.OF,M.OH]));tip,d,nn=g(R['tip']),g(R['d']),g(R['n'])
W=R['w'];j=np.argsort(-W,1)[:,:2];w=np.take_along_axis(W,j,1);w0=w[:,0]/np.maximum(w.sum(1),1e-9)
rec=np.zeros(n,np.dtype([('p','<i2',4),('t','<i2',4),('d','i1',4),('n','i1',4),('c','u1',4),('b','u1',4)]))
q16=lambda x,s:np.round(np.clip(x/s,-1,1)*32767)
rec['p'][:,:3]=q16(P,1.2);rec['p'][:,3]=q16(R['sp'],.02);rec['t'][:,:3]=q16(tip,.2);rec['t'][:,3]=q16(R['wd'],.004)
rec['d'][:,:3]=np.round(d*127);rec['n'][:,:3]=np.round(nn*127)
rec['c'][:,:3]=np.round(np.clip(R['c'],0,1)*255);rec['c'][:,3]=np.round(R['blue']*255)
rec['b'][:,0],rec['b'][:,1],rec['b'][:,2]=j[:,0],j[:,1],np.round(w0*255)
head=json.dumps(dict(tufts=n,bones=BN,scale=dict(p=1.2,spread=.02,tip=.2,width=.004))).encode().ljust(1024)
assert len(head)==1024 and rec.itemsize==32,(len(head),rec.itemsize)
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','site','assets','spider','spider-fur.bin'),'wb').write(head+rec.tobytes());print(n,'tufts',len(head)+rec.nbytes,'bytes')
