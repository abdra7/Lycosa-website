# Geometry and colours of the Lycosa spider (numpy, scipy, Pillow). Used by spider_fur.py. x=right, f=forward, h=height above ground
import numpy as np
from PIL import Image, ImageFilter
from scipy.spatial import cKDTree
rng=np.random.default_rng(11)
import os
REF=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','source-images','spider-storyboard.jpg')
ref=np.asarray(Image.open(REF).convert('RGB').filter(ImageFilter.GaussianBlur(.6)),float)/255
_x=np.arange(80,312);_m=np.clip(np.round(2*195.67-_x).astype(int),0,ref.shape[1]-1)
_f=ref[18:200].copy();ref[18:200,80:312]=.5*(_f[:,_x]+_f[:,_m])   # symmetric face markings
OF,OH=.45,.36
def B(p): p=np.asarray(p,float); return np.stack([p[...,0],-(p[...,1]+OF),p[...,2]-OH],-1)
def Bv(p): p=np.asarray(p,float); return np.stack([p[...,0],-p[...,1],p[...,2]],-1)
def nz(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
lin=lambda c:np.where(c<=.04045,c/12.92,((np.clip(c,0,1)+.055)/1.055)**2.4)
hexc=lambda s:np.array([int(s[i:i+2],16)/255 for i in(0,2,4)])
def samp(px,py):
    x=np.clip(px,0,ref.shape[1]-1.01);y=np.clip(py,0,ref.shape[0]-1.01);i=x.astype(int);j=y.astype(int);a=(x-i)[:,None];b=(y-j)[:,None]
    return (ref[j,i]*(1-a)+ref[j,i+1]*a)*(1-b)+(ref[j+1,i]*(1-a)+ref[j+1,i+1]*a)*b

# ---------- skeleton (rest = standing pose) ----------
LEG={1:[(.105,-.13,.29),(.235,-.195,.545),(.302,-.010,.20),(.287,.060,.012)],
     2:[(.125,-.20,.29),(.320,-.275,.555),(.485,-.225,.19),(.540,-.195,.012)],
     3:[(.125,-.27,.29),(.320,-.38,.545),(.475,-.52,.19),(.525,-.58,.012)],
     4:[(.105,-.34,.30),(.290,-.48,.600),(.440,-.78,.21),(.475,-.87,.012)]}
PALP=[(.085,-.045,.285),(.150,.030,.315),(.118,.062,.135)]
BONES={'root':((0,-.45,0),(0,-.33,0),None),
 'body':((0,-.40,.36),(0,-.24,.37),'root'),
 'head':((0,-.24,.37),(0,.0,.38),'body'),
 'abdomen':((0,-.42,.37),(0,-.92,.36),'body'),
 'chelicera.L':((.052,-.04,.29),(.052,-.015,.13),'head'),
 'chelicera.R':((-.052,-.04,.29),(-.052,-.015,.13),'head')}
for sd,sx in(('L',1),('R',-1)):
    m=lambda p:(p[0]*sx,p[1],p[2])
    BONES[f'palp_1.{sd}']=(m(PALP[0]),m(PALP[1]),'head')
    BONES[f'palp_2.{sd}']=(m(PALP[1]),m(PALP[2]),f'palp_1.{sd}')
    for k,J in LEG.items():
        for i in range(3): BONES[f'leg{k}_{i+1}.{sd}']=(m(J[i]),m(J[i+1]),'body' if i==0 else f'leg{k}_{i}.{sd}')
BN=list(BONES);BI={b:i for i,b in enumerate(BN)}

parts=[]   # base surfaces: dict(V,F,N,flow,uv,W,kind,aux)
def grid_faces(nu,nv,wrap=True):
    F=[]
    for i in range(nu-1):
        for j in range(nv if wrap else nv-1):
            j2=(j+1)%nv; F.append((i*nv+j,i*nv+j2,(i+1)*nv+j2,(i+1)*nv+j))
    return F
def outward(V,F,c):
    # make winding outward (in x,f,h space, then flipped by B's reflection check later)
    return F
def tube(path,rad,nv=12,step=.022,squash=1.0):
    P=[np.array(p,float) for p in path]
    pts=[P[0]]
    for i in range(1,len(P)-1):   # rounded corners
        d=min(.115,.42*np.linalg.norm(P[i]-P[i-1]),.42*np.linalg.norm(P[i+1]-P[i]))
        a=P[i]+nz(P[i-1]-P[i])*d;b=P[i]+nz(P[i+1]-P[i])*d
        for t in np.linspace(0,1,9): pts.append((1-t)**2*a+2*t*(1-t)*(P[i]*1.0)+t*t*b)
    pts.append(P[-1]);pts=np.array(pts)
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]
    n=max(6,int(s[-1]/step));sn=np.linspace(0,s[-1],n)
    C=np.stack([np.interp(sn,s,pts[:,k]) for k in range(3)],1)
    T=nz(np.gradient(C,axis=0));t=sn/s[-1]
    up=np.array([0,0,1.]);S=nz(np.cross(T,np.broadcast_to(nz(np.cross(P[-1]-P[0],up)),T.shape)))  # stable frame in leg plane
    Q=nz(np.cross(T,S));r=rad(t,sn)
    V=[];N=[];Fl=[];A=[]
    for i in range(n):
        for j in range(nv):
            a=2*np.pi*j/nv;nn=np.cos(a)*S[i]+np.sin(a)*Q[i]
            V.append(C[i]+r[i]*nn);N.append(nn);Fl.append(T[i]);A.append((t[i],j/nv,sn[i]))
    V=np.array(V);A=np.array(A);F=grid_faces(n,nv)
    F.append(tuple(range(nv-1,-1,-1)));F.append(tuple((n-1)*nv+j for j in range(nv)))
    # round the tip
    return V,F,np.array(N),np.array(Fl),A
def ell(c,r,nu,nv,pitch=0,shape=None):
    # poles along f axis
    V=[];A=[]
    for i in range(nu):
        th=np.pi*(i+.0)/(nu-1);th=np.clip(th,.004,np.pi-.004)
        for j in range(nv):
            ph=2*np.pi*j/nv;V.append((np.sin(th)*np.sin(ph),np.cos(th),np.sin(th)*np.cos(ph)));A.append((i/(nu-1),j/nv,0))
    U=np.array(V)
    X=U.copy()
    if shape is not None: X=shape(X)
    X=X*np.array(r)
    ca,sa=np.cos(pitch),np.sin(pitch)
    R=np.array([[1,0,0],[0,ca,-sa],[0,sa,ca]]);X=X@R.T+np.array(c)
    return X,grid_faces(nu,nv),np.array(A),U
def vnormals(V,F):
    N=np.zeros_like(V)
    for f in F:
        a,b,c=V[f[0]],V[f[1]],V[f[2]];d=V[f[-1]]
        n=np.cross(c-a,d-b) if len(f)==4 else np.cross(b-a,c-a)
        for i in f:N[i]+=n
    N=nz(N);
    if ((V-V.mean(0))*N).sum()<0:N=-N
    return N
def Wone(n,b): W=np.zeros((n,len(BN)));W[:,BI[b]]=1;return W
def add(kind,V,F,N,flow,A,W,**k):
    flow=nz(flow-(flow*N).sum(1,keepdims=True)*N); parts.append(dict(kind=kind,V=V,F=F,N=N,flow=flow,A=A,W=W,**k))

# --- cephalothorax (head + thorax, one surface) ---
HC=(0,-.205,.388);HR=(.188,.205,.168)
def headshape(X):
    X=X.copy();f=X[:,1]
    X[:,1]=np.where(f>0,np.sign(f)*np.abs(f)**.80,f)            # flatter face
    up=X[:,2]>0
    X[:,0]*=1+.10*ss(.0,.8,f)*np.where(up,.2,1)                 # cheeks
    X[:,2]=np.where(up,X[:,2]*(1+.10*ss(-.6,.3,f)-.10*ss(.0,-.9,f)),X[:,2]*.95)
    return X
V,F,A,U=ell(HC,HR,34,40,0,headshape);N=vnormals(V,F);N[:40]=(0,1,0);N[-40:]=(0,-1,0)
fr=ss(-.17,-.31,V[:,1])
W=np.zeros((len(V),len(BN)));W[:,BI['head']]=1-fr;W[:,BI['body']]=fr
x,f,h=V.T;face=ss(.15,.6,N[:,1])
fl=np.stack([x*3.2,-1+0*x,np.clip((h-.40)*5,-.5,.9)],1)
low=ss(.352,.335,h)*face
fl=fl*(1-low[:,None])+np.stack([-x*2.5,0*x,-1+0*x],1)*low[:,None]
add('head',V,F,N,fl,A,W);HEADV,HEADF,HEADN=V,F,N
# --- abdomen ---
AC=(0,-.690,.402);AR=(.198,.285,.190);AP=np.radians(15)
def abshape(X):
    X=X.copy();b=-X[:,1]
    X[:,0]*=1+.08*b;X[:,2]*=1+.04*b
    return X
V,F,A,U=ell(AC,AR,34,40,AP,abshape);N=vnormals(V,F);N[:40]=(0,1,0);N[-40:]=(0,-1,0)
wb=.55*ss(-.50,-.43,V[:,1]);W=np.zeros((len(V),len(BN)));W[:,BI['abdomen']]=1-wb;W[:,BI['body']]=wb
add('abdomen',V,F,N,np.tile((0,-1.,-.35),(len(V),1)),A,W,U=U)
# --- legs, palps, chelicerae ---
def limbW(V,s,joints,names,bl):
    # weights along limb by arc position s relative to joint arc positions
    W=np.zeros((len(V),len(BN)));a=[1-ss(j-bl,j+bl,s) for j in joints]
    prev=np.zeros(len(V))
    for nme,c in zip(names,a+[np.ones(len(V))]):
        w=np.clip(c-prev,0,1);W[:,BI[nme]]+=w;prev=np.maximum(prev,c)
    return W/W.sum(1,keepdims=True)
for sd,sx in(('L',1),('R',-1)):
    M=np.array([sx,1,1.])
    for k,J in LEG.items():
        path=[np.array(p)*M for p in J]
        rad=lambda t,s:np.interp(t,[0,.12,.33,.5,.72,.88,.965,1],[.044,.049,.048,.045,.038,.030,.025,.012])
        V,F,N,Fl,A=tube(path,rad)
        L=[np.linalg.norm(path[i+1]-path[i]) for i in range(3)];tot=A[:,2].max();sc=tot/sum(L)
        W=limbW(V,A[:,2],[L[0]*sc,(L[0]+L[1])*sc],[f'leg{k}_{i}.{sd}' for i in(1,2,3)],.045)
        add('leg',V,F,N,Fl,A,W,jt=(L[0]*sc/tot,(L[0]+L[1])*sc/tot),sx=sx)
    path=[np.array(p)*M for p in PALP]
    V,F,N,Fl,A=tube(path,lambda t,s:np.interp(t,[0,.3,.6,.9,1],[.026,.030,.030,.026,.012]),10,.018)
    L=[np.linalg.norm(path[i+1]-path[i]) for i in range(2)];sc=A[:,2].max()/sum(L)
    add('palp',V,F,N,Fl,A,limbW(V,A[:,2],[L[0]*sc],[f'palp_1.{sd}',f'palp_2.{sd}'],.03),sx=sx,jt=(L[0]/sum(L),))
    # spinnerets
    path=[np.array(p)*M for p in[(.022,-.925,.285),(.030,-.965,.262),(.032,-.995,.245)]]
    V,F,N,Fl,A=tube(path,lambda t,s:np.interp(t,[0,1],[.013,.005]),6,.02)
    add('spin',V,F,N,Fl,A,Wone(len(V),'abdomen'),sx=sx)

# --- jaws ---
JC=(0,-.062,.236);JR=(.106,.070,.100)
def jawshape(X):
    X=X.copy();h=X[:,2];X[:,0]*=1-.20*ss(.1,-1,h);X[:,1]=np.where(X[:,1]>0,np.abs(X[:,1])**.82,X[:,1])
    X[:,1]*=1-.10*np.exp(-(X[:,0]/.10)**2)       # soft parting in the middle
    return X
V,F,A,U=ell(JC,JR,26,34,0,jawshape);N=vnormals(V,F);N[:34]=(0,1,0);N[-34:]=(0,-1,0)
wl=ss(-.035,.035,V[:,0]);W=np.zeros((len(V),len(BN)));W[:,BI['chelicera.L']]=wl;W[:,BI['chelicera.R']]=1-wl
add('cheli',V,F,N,np.stack([V[:,0]*2.2,.10+0*V[:,0],-1+0*V[:,0]],1),A,W,sx=1)

# ---------- eyes ----------
FS=925.;FX=lambda px:(px-533)/FS;FH=lambda py:.418+(243-py)/FS   # storyboard front view (3x crop) -> model
EY=[(.0435,.4170,.0222),(.0205,.3555,.0122),(.0545,.3585,.0118),(.0960,.4430,.0068)]
eyes=[]
from scipy.interpolate import griddata
fm=HEADN[:,1]>.05
def surf_f(x,h): return float(griddata(HEADV[fm][:,[0,2]],HEADV[fm][:,1],[(x,h)],method='linear')[0])
for ex,eh,r in EY:
    for sx in(1,-1):
        f0=surf_f(ex*sx,eh);i=cKDTree(HEADV).query((ex*sx,f0,eh))[1]
        d=nz(np.array([0,1.,0])*.75+HEADN[i]*.45)
        eyes.append((np.array([ex*sx,f0,eh])-HEADN[i]*r*.34,r,d))
EYC=np.array([e[0] for e in eyes]);EYR=np.array([e[1] for e in eyes])

# ---------- colours (sRGB in, albedo out) ----------
C=dict(blue=hexc('4b5a9c'),deep=hexc('26326e'),grey=hexc('74748a'),sil=hexc('a9abc0'),dark=hexc('181b2c'),elec=hexc('4f7dff'))
def nrand(p,sc,seed=0):   # smooth value noise
    q=p*sc+seed*17.3;return .5+.5*np.sin(q[:,0]*2.1+1.7*np.sin(q[:,1]*1.3+seed))*np.sin(q[:,1]*1.9+1.3*np.sin(q[:,2]*1.7))*np.cos(q[:,2]*2.3+q[:,0]*.7)
GAIN=1.35
def colour(part,p,n,a,jit):
    m=len(p);x,f,h=p.T;k=part['kind'];r=rng.random(m)
    if k=='head':
        front=samp((533+np.clip(FS*x,-148,148)+jit[:,0]*1)/3+18,(243-np.clip(FS*(h-.418),-128,132)+jit[:,1]*1)/3+18)
        top=samp((358+np.clip(x/.185,-1,1)*92)/2.2+700,(400+np.clip((-.03-f)/.38,0,1)*178)/2.2+247)
        front=np.clip((front-.36)*1.75+.34,0.015,1);wf=np.maximum(ss(.12,.40,n[:,1]),ss(-.075,-.045,f))[:,None]
        X=np.abs(x)*FS;Y=(h-.418)*FS;g=lambda v,m,w:np.exp(-((v-m)/w)**2)
        inn=12+.17*np.clip(Y-20,0,200)   # pale V stripes, dark centre line, dark brow patches
        pale=g(X,inn+7,10)*ss(18,40,Y)*ss(150,118,Y)+.8*g(X,0,12)*ss(-55,-30,Y)*ss(45,20,Y)
        pale=pale+.9*g(Y,-122+.50*X,15)*ss(100,80,X)+.45*g(X,44,30)*g(Y,-34,9)
        dk=g(X,0,8)*ss(30,55,Y)+g(X,58,17)*g(Y,80,17)+.7*g(X,0,6)*ss(-95,-120,Y)
        front=np.clip(front*1.25+.05,0,1)*GAIN*(1-.88*np.clip(dk,0,1))[:,None];front=front+np.clip(pale-dk,0,1)[:,None]*(np.array([.95,.96,1.0])-front)*.92
        th=np.arctan2(x,f+.235);rr=np.hypot(x,(f+.235)*1.0);ray=.5+.5*np.cos(th*8)
        st=ray**1.5*ss(.015,.04,rr)*ss(.19,.13,rr);bor=ss(.125,.16,np.abs(x))+ss(.12,.16,np.abs(f+.22))*.6
        dkp=ss(.02,.06,np.abs(x))*ss(.14,.10,np.abs(x))*ss(.13,.08,np.abs(f+.225))*(1-ray)+np.exp(-(rr/.028)**2)
        top=top*.85;top=top*(1-.75*np.clip(dkp,0,1))[:,None];top=top+np.clip(.75*st+.5*bor,0,1)[:,None]*(np.array([.80,.84,1.0])-top)*.95
        c=top*(1-wf)+front*wf
        side=ss(.35,-.1,n[:,2])[:,None]*(1-wf);c=c*(1-side*.7)+(C['grey']*.75+C['blue']*.25)*side*.7
        under=ss(-.3,-.8,n[:,2])[:,None];c=c*(1-under*.6)
    elif k=='abdomen':
        u=np.clip(x/.205,-.93,.93);v=np.clip((-.45-f)/.49,0,1)
        top=samp((358+u*113)/2.2+700,(610+v*272)/2.2+247)
        ang=np.arctan2(x,h-.36);tuft=.5+.5*np.sin(ang*13+1.6*np.sin(f*23+ang*3))*np.sin(f*21+2.5*np.sin(ang*4)+jit[:,0]*.25)
        L_=top.mean(1,keepdims=True);top=np.clip((L_-.33)*2.0+.26,.03,1)*(top/np.maximum(L_,.05))*1.0;top=top*(.30+.25*r[:,None])+(np.array([.78,.80,.95])-top*.3)*(ss(.50,.80,tuft)*.85)[:,None]
        blue=C['blue']*(.55+.7*r[:,None]);w=ss(.25,-.45,n[:,2])[:,None]
        c=top*(1-w)+blue*w;c=c*(1-.45*ss(-.5,-1,n[:,2])[:,None])
    elif k in('leg','palp'):
        t=a[:,0];d=np.clip(n[:,2]*.6+n[:,1]*.45+.15,0,1);g=ss(.15,.75,d)
        g=g*(.55+.6*nrand(p,14,1))
        mix=C['blue'][None]*(1-g[:,None])+C['grey'][None]*g[:,None]
        c=mix.copy();c[r<.30]=c[r<.30]*.38;s=(r>.80);c[s]=c[s]*.4+C['sil']*.65
        for j in part['jt']: # pale joint band with dark band behind it
            b=np.exp(-((t-j-.02)/.014)**2)[:,None];c=c*(1-b*.55)+C['sil']*b*.55
            b=np.exp(-((t-j-.075)/.03)**2)[:,None];c=c*(1-b*.40)
        c=c*(1-.55*ss(.18,.02,t)[:,None]);c=c*(1-.80*ss(.90,.98,t)[:,None])
        if k=='palp':c=c*.55+C['grey']*.42*(.8+.5*r[:,None])
    elif k=='cheli':
        c=C['grey']*(.62+.55*r[:,None]);c[r<.3]*=.45;c=c*(1-.94*ss(.240+.30*np.abs(x),.266+.30*np.abs(x),h)[:,None]);c=c*(1-.75*ss(.225,.135,h)[:,None])
    else:c=np.tile(C['dark']*1.4,(m,1))
    if k in('head',):   # dark sockets
        dd=np.min(np.linalg.norm(p[:,None]-EYC[None],axis=2)/EYR[None],axis=1);c=c*(.10+.90*ss(1.02,1.34,dd)[:,None])
    return np.clip(c,0,1)

# ---------- fur cards ----------
SPEC=dict(face=(4200,.040,.0088,17),head=(2300,.064,.015,24),abdomen=(3100,.092,.021,19),leg=(1200,.077,.0128,22),palp=(420,.050,.012,21),cheli=(1500,.072,.0105,14),spin=(20,.03,.012,15))
def sample(part,n):
    V,N,Fl,A,W=(part[k] for k in('V','N','flow','A','W'))
    T=[];
    for f in part['F']:
        if len(f)==4:T+=[(f[0],f[1],f[2]),(f[0],f[2],f[3])]
    T=np.array(T);ar=np.linalg.norm(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]),axis=1)
    m=n*4;ti=rng.choice(len(T),m,p=ar/ar.sum());u=rng.random((m,2));fl=u.sum(1)>1;u[fl]=1-u[fl];b=np.c_[1-u.sum(1),u]
    I=lambda X:(X[T[ti]]*b[:,:,None]).sum(1)
    Aw=A.copy();a=I(A)
    p=I(V);rad=np.sqrt(ar.sum()/n/2.9);tree=cKDTree(p);alive=np.ones(m,bool);keep=[]
    for i in range(m):
        if alive[i]:
            keep.append(i);alive[tree.query_ball_point(p[i],rad)]=False
            if len(keep)>=n:break
    k=np.array(keep);return p[k],nz(I(N))[k],nz(I(Fl))[k],a[k],I(W)[k]
HP=ell(HC,HR,34,40,0,headshape)[0]
headtree=cKDTree(HEADV)
def inside_head(p,mg=.0):
    q=(p-np.array(HC))/(np.array(HR)*(1-mg));return (q**2).sum(1)<1
def inside_ab(p,mg=0.):
    q=p-np.array(AC);ca,sa=np.cos(-AP),np.sin(-AP);R=np.array([[1,0,0],[0,ca,-sa],[0,sa,ca]]);q=q@R.T/(np.array(AR)*(1-mg));return (q**2).sum(1)<1
def cards():
    out=dict(V=[],N=[],UV=[],C=[],W=[],F=[]);nvtot=0
    for part,kk in [(q,q['kind']) for q in parts]+[(parts[0],'face')]:
        k=part['kind'];n,L0,w0,lift=SPEC[kk];p,nn,fl,a,W=sample(part,n*(3 if kk=='face' else 1))
        ok=nn[:,1]>.15 if kk=='face' else np.ones(len(p),bool)
        if k!='head':ok&=~inside_head(p,.02)
        if k!='abdomen':ok&=~inside_ab(p,.02)
        if k=='head':
            dd=np.min(np.linalg.norm(p[:,None]-EYC[None],axis=2)-EYR[None]*1.12,axis=1);ok&=dd>0
        p,nn,fl,a,W=p[ok],nn[ok],fl[ok],a[ok],W[ok];m=len(p)
        L=L0*rng.uniform(.75,1.25,m);wd=w0*rng.uniform(.8,1.2,m);lf=np.radians(np.maximum(lift+rng.normal(0,7,m),lift*.5))
        t=a[:,0]
        if k in('leg','palp'):
            L*=np.interp(t,[0,.1,.35,.75,.93,1],[.7,.9,1.1,.92,.52,.30]);long=rng.random(m)<.05;L[long]*=1.2;lf[long]+=.18
        if k=='head':
            fc=ss(.15,.65,nn[:,1]);de=np.min(np.linalg.norm(p[:,None]-EYC[None],axis=2)-EYR[None],axis=1)
            L*=1-.45*fc;L=np.minimum(L,.018+de*.9);lf*=1-.30*fc;wd*=1-.25*fc
            crp=ss(.35,.7,nn[:,2])*ss(-.08,-.13,p[:,1]);L*=1-.48*crp;lf*=1-.25*crp
            # comb away from nearest eye
            i=np.argmin(np.linalg.norm(p[:,None]-EYC[None],axis=2)-EYR[None],axis=1);aw=p-EYC[i];aw=nz(aw-(aw*nn).sum(1,keepdims=True)*nn);wa=(np.exp(-de/.012)*.9)[:,None]
            fl=nz(fl*(1-wa)+aw*wa)
        if k=='abdomen':L*=np.interp(t,[0,.25,1],[.6,1,1.1]);long=rng.random(m)<.08;L[long]*=1.3;lf[long]+=.2
        fl=nz(fl+rng.normal(0,.16,(m,3)));fl=nz(fl-(fl*nn).sum(1,keepdims=True)*nn)
        d0=fl*np.cos(lf)[:,None]+nn*np.sin(lf)[:,None];up=nz(nn-(nn*d0).sum(1,keepdims=True)*d0)
        sd=np.cross(d0,up);ro=rng.normal(0,.55,m)[:,None];sv=sd*np.cos(ro)+up*np.sin(ro);cu=nz(np.cross(sv,d0));cu*=np.sign((cu*nn).sum(1,keepdims=True)+1e-9)
        curl=(-np.sin(lf)*rng.uniform(.15,.6,m))[:,None]
        root=p-nn*.001
        jit=rng.normal(0,1,(m,2));c=colour(part,p+(fl*(L*.55)[:,None] if k in('head','abdomen') else 0),nn,a,jit);c=c*(rng.uniform(.85,1.15,(m,1)) if k=='head' else rng.uniform(.72,1.28,(m,1)))
        tipblue={'head':.07,'abdomen':.14,'leg':.42,'palp':.30,'cheli':.05,'spin':.2}[k]
        nj=nz(nn+rng.normal(0,.16,(m,3)))
        vi=rng.integers(0,8,m);flip=rng.random(m)<.5
        ringset=[(0,0.),(1,.5),(2,1.)] if kk in('head','abdomen') else [(0,0.),(2,1.)]
        for r,s in ringset:
            q=root+d0*(L*s)[:,None]+up*(curl*L[:,None]*s*s)
            nr=nz(nj*(1-.12*s)+d0*(.25*s))
            sh=(.48,.92,1.10)[r];cc=c*sh;cc=cc*(1-tipblue*s*s)+(C['blue']*1.15)*tipblue*s*s
            for e in(-1,1):
                out['V'].append(q+sv*(e*wd/2)[:,None]);out['N'].append(nr)
                u=(vi+np.where((e>0)^flip,.985,.015))/8;out['UV'].append(np.c_[u,np.full(m,.004+s*.99)]);out['C'].append(lin(np.clip(cc,0,1)));out['W'].append(W)
        # vertex index: ring r, side e -> nvtot + (2r+e)*m + i
        i=np.arange(m)+nvtot
        for r in range(len(ringset)-1):
            a0,b0,b1,a1=i+2*r*m,i+(2*r+1)*m,i+(2*r+3)*m,i+(2*r+2)*m
            # winding so that front face agrees with body normal
            Va=np.concatenate(out['V'][-2*len(ringset):]);loc=lambda q:q-nvtot
            g=np.cross(Va[loc(b0)]-Va[loc(a0)],Va[loc(a1)]-Va[loc(a0)]);s=(g*nn).sum(1)>0
            q=np.where(s[:,None],np.c_[a0,b0,b1,a1],np.c_[a0,a1,b1,b0]);out['F'].append(q)
        nvtot+=2*len(ringset)*m
    return {k:np.concatenate(v) for k,v in out.items()}
def base():
    V=[];N=[];UV=[];Cc=[];W=[];F=[];o=0
    for part in parts:
        a=part['A'];k=part['kind'];m=len(part['V'])
        rep=dict(head=(6,2),abdomen=(6,3),leg=(2,5),palp=(1,2),cheli=(2,2),spin=(1,1))[k]
        c=colour(part,part['V'],part['N'],a,np.zeros((m,2)))
        if k!='head':c=c*.6+c.mean(0)*.0
        V.append(part['V']);N.append(part['N']);W.append(part['W']);Cc.append(lin(np.clip(c*.50,0,1)))
        UV.append(np.c_[a[:,1]*rep[0],a[:,0]*rep[1]])
        # winding check + seam-safe uv per corner
        g_=lambda f:np.cross(part['V'][f[2]]-part['V'][f[0]],part['V'][f[3]]-part['V'][f[1]])@part['N'][list(f)].mean(0)
        flip=sum(np.sign(g_(f)) for f in part['F'] if len(f)==4)<0
        for f in part['F']:
            if len(f)!=4:
                if k in('leg','palp','cheli','spin') and f[0]==0 or f[0]==part['F'][-2][0]:continue   # hidden root cap
            elif (g_(f)<0)!=flip:continue   # inner-knee fold, hidden under fur
            if flip and len(f)==4:f=f[::-1]
            if k=='head' and part['N'][list(f)].mean(0)[1]>.45: F.append((tuple(i+o for i in f),part['V'][list(f)][:,0]*2.2+.5,part['V'][list(f)][:,2]*4,(3,1)))
            else: F.append((tuple(i+o for i in f),part['A'][list(f)][:,1],part['A'][list(f)][:,0],rep))
        o+=m
    return dict(V=np.concatenate(V),N=np.concatenate(N),C=np.concatenate(Cc),W=np.concatenate(W),F=F)
def eyemesh():
    V=[];N=[];UV=[];F=[];W=[];o=0
    for c,r,d in eyes:
        nu,nv=(16,36) if r>.02 else(9,20)
        rt=nz(np.cross(d,[0,0,1.]));up=np.cross(rt,d)
        for i in range(nu):
            th=max(.0,i/(nu-1)*np.pi*.62)
            for j in range(nv):
                ph=2*np.pi*j/nv;l=np.array([np.sin(th)*np.cos(ph),np.sin(th)*np.sin(ph),np.cos(th)])
                n=rt*l[0]+up*l[1]+d*l[2];V.append(c+r*n);N.append(n);UV.append((.5+l[0]*.5,.5+l[1]*.5))
        g=grid_faces(nu,nv)
        for f in g:
            p=np.array([V[o+i] for i in f]);nn=np.array([N[o+i] for i in f]).mean(0)
            gg=np.cross(p[2]-p[0],p[3]-p[1]);f=f if gg@nn>0 else f[::-1];F.append(tuple(i+o for i in f))
        o+=nu*nv
    return dict(V=np.array(V),N=np.array(N),UV=np.array(UV),F=F,W=Wone(len(V),'head'))
def fangs():
    V=[];N=[];F=[];W=[];o=0
    for sd,sx in(('L',1),('R',-1)):
        M=np.array([sx,1,1.]);path=[np.array(p)*M for p in[(.030,-.052,.165),(.028,-.044,.142),(.022,-.054,.126)]]
        v,f,n,_,_=tube(path,lambda t,s:np.interp(t,[0,1],[.017,.002]),8,.012);V.append(v);N.append(n);W.append(Wone(len(v),f'chelicera.{sd}'))
        for q in f:
            if len(q)==4:
                p=v[list(q)];q=q if np.cross(p[2]-p[0],p[3]-p[1])@n[list(q)].mean(0)>0 else q[::-1];F.append(tuple(i+o for i in q))
        o+=len(v)
    return dict(V=np.concatenate(V),N=np.concatenate(N),F=F,W=np.concatenate(W))
