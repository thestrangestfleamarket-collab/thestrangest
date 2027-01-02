# the music and the sounds, all made here
import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve,lfilter
from scipy.io import wavfile
R=44100;N=120*R;rng=np.random.default_rng(7)
dry=np.zeros((N,2));wet=np.zeros((N,2))
def put(x,t,g=1,pan=0,send=.35):
    i=int(t*R)
    if i>=N:return
    x=x[:N-i]*g;s=np.stack([x*np.sqrt(.5*(1-pan)),x*np.sqrt(.5*(1+pan))],1);dry[i:i+len(x)]+=s*(1-send*.5);wet[i:i+len(x)]+=s*send
def filt(x,lo=None,hi=None,o=2):
    if lo:x=sosfilt(butter(o,lo,'hp',fs=R,output='sos'),x)
    if hi:x=sosfilt(butter(o,hi,'lp',fs=R,output='sos'),x)
    return x
T=lambda d:np.arange(int(d*R))/R
def env(d,a,r):
    t=T(d);return np.clip(t/a,0,1)*np.clip((d-t)/r,0,1)
def pink(d):
    return lfilter([.05,-.096,.051,-.0044],[1,-2.495,2.017,-.522],rng.standard_normal(int(d*R)))
D=146.83;SC=[0,1,4,5,7,8,10]
def f(n,o=0):
    k,s=divmod(n,7);return D*2**(k+o+SC[s]/12)
def harp(fr,d=3.2,b=.5):
    p=R/fr;n=int(p);x=filt(rng.uniform(-1,1,n),hi=1800+5200*b,o=1);e=np.zeros(int(d*R));e[:n]=x-x.mean()
    a=np.zeros(n+2);a[0]=1;g=.9975;fr_=p-n;a[n]=-g*(.5+.25*(1-fr_));a[n+1]=-g*(.5-.25*(1-fr_))
    y=lfilter([1],a,e);y/=abs(y).max()+1e-9;return y*env(d,.001,.5)
def ney(fr,d,v=.5,slide=0):
    t=T(d);vib=.006*np.sin(2*np.pi*5.1*t)*np.clip((t-.35)/.6,0,1);sl=-slide*np.exp(-t*9)
    ph=2*np.pi*np.cumsum(fr*(1+vib+sl))/R;x=np.sin(ph)+.34*np.sin(2*ph)+.2*np.sin(3*ph)+.05*np.sin(4*ph)
    br=filt(rng.standard_normal(len(t)),fr*1.2,fr*5)*.33*(1+.7*np.exp(-t*8));e=env(d,.09,min(.35,d*.4))*(1+.12*np.sin(2*np.pi*5.1*t))
    return (x*.5+br)*e*v
def choir(fr,d,v=.3):
    t=T(d);x=np.zeros(len(t))
    for c in(-.006,-.002,.003,.007):
        ph=2*np.pi*fr*(1+c)*t+rng.uniform(0,6)+.4*np.sin(2*np.pi*(.2+abs(c)*20)*t);x+=sum(np.sin(k*ph)/k**1.3 for k in range(1,9))
    y=sum(filt(filt(x,a,None),None,b)*g for a,b,g in((90,420,1),(500,900,.5),(2100,2900,.12)));return y*env(d,min(2.2,d*.4),min(2.5,d*.45))*v*.25
def dum(v=1,fr=62):
    t=T(1.2);return v*(np.sin(2*np.pi*(fr*t+fr*.05*(1-np.exp(-t*18))*1))*np.exp(-t*5.2)+.35*filt(rng.standard_normal(len(t)),60,420)*np.exp(-t*28)+.25*np.sin(2*np.pi*fr*2.3*t)*np.exp(-t*12))
def tek(v=1):
    t=T(.25);return v*filt(rng.standard_normal(len(t)),900,5200)*np.exp(-t*48)*.6+v*.25*np.sin(2*np.pi*420*t)*np.exp(-t*40)
def sis(v=1,d=.5):
    t=T(d);x=filt(rng.standard_normal(len(t)),5200,12000)*.4+sum(np.sin(2*np.pi*q*t+k) for k,q in enumerate((5230,6710,7920,9340)))*.05
    return x*np.exp(-t*9)*(.4+.6*(np.sin(2*np.pi*19*t)>0))*v
def grind(d,v=1):
    x=filt(pink(d)*rng.standard_normal(int(d*R)).clip(-1,1)*0+pink(d),70,900);t=T(d)
    m=np.interp(t,np.arange(0,d+.1,.045),rng.uniform(.15,1,len(np.arange(0,d+.1,.045))))
    c=np.zeros(len(t));k=rng.integers(0,len(t)-400,int(d*34));c[k]=rng.uniform(.2,1,len(k));c=filt(fftconvolve(c,np.exp(-np.arange(400)/60))[:len(t)]*rng.standard_normal(len(t)),900,6000)
    return (x*m*2.4+c*.5)*env(d,.35,.7)*v
def boom(v=1,d=3.5):
    t=T(d);return v*(np.sin(2*np.pi*(34*t+6*(1-np.exp(-t*6))))*np.exp(-t*1.7)+filt(rng.standard_normal(len(t)),30,300)*np.exp(-t*4)*1.3+filt(rng.standard_normal(len(t)),300,3000)*np.exp(-t*16)*.4)
def water(d,v):
    t=T(d);x=filt(rng.standard_normal(len(t)),180,900)*(.6+.4*np.sin(2*np.pi*.23*t))+.4*filt(rng.standard_normal(len(t)),900,3000)*(.5+.5*np.sin(2*np.pi*.31*t+1))**2;return x*env(d,1.2,1.6)*v
def wind(d,v,c=500):
    t=T(d);a=filt(rng.standard_normal(len(t)),c*.6,c*1.2);b=filt(rng.standard_normal(len(t)),c*1.2,c*2.4);m=.5+.5*np.sin(2*np.pi*.17*t+.6*np.sin(.9*t));return(a*(1-m)+b*m*.7)*env(d,1.5,1.8)*v
def clang(v=1):
    t=T(1.6);return v*sum(np.sin(2*np.pi*q*t)*np.exp(-t*(3+k*1.6))/(1+k*.4) for k,q in enumerate((612,1387,2210,3178,4620)))*.3+v*.5*filt(rng.standard_normal(len(t)),1500,8000)*np.exp(-t*45)
def shimmer(d,v,o=2):
    x=np.zeros(int(d*R))
    for k in range(int(d*9)):
        t0=rng.uniform(0,d-1.2);q=T(1.2);i=int(t0*R);y=np.sin(2*np.pi*f(int(rng.choice([0,2,4,7,9,11])),o)*q)*np.exp(-q*4.5);x[i:i+len(y)]+=y*rng.uniform(.3,1)
    return x*env(d,1,1.2)*v

S=[0,10,24,37.5,51.5,65,79.5,93.5,107.5]
# ground under everything
t=T(120);dr=sum(a*np.sin(2*np.pi*D/2*m*t+.5*np.sin(2*np.pi*.07*t*(1+m*.1))) for m,a in((.5,.8),(1,.6),(1.5,.28),(2,.16),(3,.05)))
put(dr*np.interp(t,[0,3,10,37,40,51,66,79,92,104,108,118,120],[0,.6,.6,.5,.9,.6,.8,.7,.8,.9,.6,.5,0]),0,.085,0,.3)
put(wind(120,1,320),0,.045)
# stone being cut at each new panel
for i,s in enumerate(S):put(grind(3.6,1),s+(.7 if i==0 else 0),.34,-.25 if i not in(3,4,5) else .25,.5)
put(boom(.8),.5,.5,0,.8)
# 0 title: a slow call on the reed
for a,n,d,o in((2.4,4,1.5,1),(3.9,5,.45,1),(4.35,4,.45,1),(4.8,2,.9,1),(5.7,1,.5,1),(6.2,0,2.6,1)):put(ney(f(n,o),d,.5,.05),a,.34,.15,.7)
for a,n in((3,(0,4)),(6.2,(0,4,7))):
    for k in n:put(choir(f(k,-1),5,1),a,.2,0,.7)
put(dum(1,52),6.2,.7,0,.6)
# 1 water, then the sunrise
put(water(14,1),10,.13,0,.3)
for k in range(10):put(harp(f([0,2,4,5,7,5,4,2,1,0][k],0),4,.3),11+k*.62,.22,-.3+.06*k,.6)
for k,n in enumerate((0,4,7,9,11)):put(choir(f(n,-1),8-k*.5,1),15.6+k*.35,.16+.02*k,0,.7)
put(shimmer(6,1),17.2,.06,0,.8);put(boom(.7),18.2,.35,0,.8)
for k in range(15):put(harp(f(k,0),3.5,.6),17.4+k*.085,.2,-.6+k*.085,.6)
for a,n,d in((19,7,1.1),(20.1,8,.4),(20.5,7,.5),(21,5,.5),(21.5,4,1.9)):put(ney(f(n,0)*2,d,.5,.04),a,.24,.2,.7)
# 2 the good king: a dance (maqsum), harp tune
b=.345
def maqsum(s,e,v,heavy=0):
    k=0
    while s+k*8*b/2<e:
        q=s+k*4*b
        if q>=e:break
        for p,h in((0,'d'),(.5,'t'),(1.5,'t'),(2,'d'),(3,'t')):
            if q+p*b*1>=e:break
            x=dum(1,66 if not heavy else 50) if h=='d' else tek(1);put(x,q+p*b+rng.normal(0,.004),v*(1 if h=='d' else .55),.1 if h=='d' else -.25,.35)
        for p in range(8):put(tek(.3),q+p*b/2+rng.normal(0,.004),v*.25,.35,.3)
        put(sis(1),q+3.5*b,v*.13,.5,.4);k+=1
maqsum(25.2,36.6,.42)
mel=[7,8,7,5,4,5,7,4, 5,4,2,1,0,1,2,4, 7,8,9,8,7,5,4,5, 4,2,1,2,1,0,0,0]
for k,n in enumerate(mel):
    a=25.2+k*b
    if a<36.5:
        put(harp(f(n,0),2.4,.7),a,.27,-.2,.45)
        if k%4==0:put(harp(f([0,4,0,3][k//4%4],-1),3,.35),a,.26,.2,.45)
for a,n,d in((30.7,4,1),(31.7,5,.35),(32.05,7,1.3),(33.4,8,.35),(33.75,7,.35),(34.1,5,.7),(34.8,4,1.6)):put(ney(f(n,0)*2,d,.5,.03),a,.2,.3,.6)
# 3 the chest: low pulse, slam, storm
for k in range(7):put(dum(1,46),38.4+k*.68,.5+.05*k,0,.5)
for a,n in((38,(0,1)),(40.6,(0,1,4))):
    for k in n:put(choir(f(k,-2)*2,4,1),a,.22,0,.6)
put(grind(1.2,1),41.9,.5,-.1,.4);put(boom(1.3,4),43,1.0,0,.8);put(tek(1),43.0,.8,0,.6)
put(wind(8,1,600),43.8,.2,.2,.4);put(water(8,1),44,.3,0,.4);put(filt(rng.standard_normal(int(7.5*R)),2500,9000)*env(7.5,1.5,1.5),44,.03,0,.3)
for a,p in((45.95,-.6),(48.05,.5),(49.65,-.1)):put(boom(1,4.5),a,.62,p,.9);put(filt(rng.standard_normal(R),800,7000)*np.exp(-T(1)*11),a-.05,.2,p,.7)
for a,n,d in((45.4,7,1.2),(46.6,8,.9),(47.5,7,.5),(48,5,.5),(48.5,4,.8),(49.3,1,.8),(50.1,0,1.8)):put(ney(f(n,0),d,.5,.05),a,.28,-.2,.8)
# 4 Isis: a lament, then wings and breath
put(water(8,1),51.5,.11,.3,.3)
for a,n,d in((52.6,4,1.3),(53.9,5,.4),(54.3,7,1.2),(55.5,8,.4),(55.9,7,.9),(56.8,4,1.2)):put(ney(f(n,0)*2,d,.5,.05),a,.25,.2,.8)
for k in range(9):put(harp(f([0,4,7,5,1,5,0,4,7][k],0),3.5,.3),52.4+k*.62,.18,-.3,.6)
for k in range(5):
    a=57.1+k*2*np.pi/2.2*1.0
    if a<64.5:x=filt(rng.standard_normal(int(1.3*R)),120,900)*np.sin(np.pi*T(1.3)/1.3)**2;put(x,a,.3,-.2,.5)
for k,n in enumerate((0,2,4,7,9)):put(choir(f(n,0),7.5,1),57.6+k*.4,.13,0,.8)
put(shimmer(6,1),59.2,.07,0,.8)
for k in range(12):put(harp(f(k+2,0),3,.6),59.4+k*.14,.17,.5-k*.08,.6)
# 5 the duel
maqsum(66,71.9,.72,1)
for k in range(16):put(dum(1,48),66+k*b,.28,0,.4)
for a in(68.15,69.82):put(clang(1),a,.42,0,.6);put(boom(.5,1.5),a,.5,0,.5)
for a in(67.7,69.3,71.3):put(filt(rng.standard_normal(int(.35*R)),500,3500)*np.sin(np.pi*T(.35)/.35)**2,a,.28,0,.3)
put(boom(1.2,4),71.87,.95,0,.8);put(clang(.8),71.87,.35,0,.7);put(boom(.6,2),72.95,.55,-.3,.6)
for k,n in enumerate((0,4,7,11,14)):put(choir(f(n,-1),5.8,1),73.6+k*.12,.2,0,.8)
for a,n,d in((74,4,.5),(74.5,5,.5),(75,7,1),(76,8,.35),(76.35,9,.35),(76.7,11,2)):put(ney(f(n,0),d,.5,.03),a,.3,.15,.7)
for a in(73.6,75,76.7):put(dum(1,50),a,.8,0,.6);put(sis(1,.9),a,.1,.3,.6)
# 6 the scales: a held breath and a heart
for k in range(13):
    a=80.6+k*.93
    put(dum(1,44),a,.42,0,.3);put(dum(1,40),a+.2,.26,0,.3)
for a,n in((80,(0,4)),(84,(1,5)),(88,(0,4,7))):
    for k in n:put(choir(f(k,-1),5.2,1),a,.17,0,.8)
for a,n in((84.2,7),(85.2,8),(86.5,5),(87.9,4),(89.3,2),(90.9,4),(91.1,7),(91.3,11)):put(harp(f(n,1),4,.5),a,.2,.3*(-1)**int(a),.8)
for a in(85.1,86.5,87.9):put(filt(grind(.7,1),500,3000),a,.18,0,.5)
for k in range(26):
    a=81+k*.33+rng.uniform(0,.1);put(filt(rng.standard_normal(int(.09*R)),2500,7000)*np.hanning(int(.09*R)),a,.05,.45,.2)
# 7 the serpent
put(water(14,1),93.5,.2,0,.3)
for k in range(12):put(dum(1,54),94.4+k*.69,.42,0,.4);put(tek(.7),94.75+k*.69,.2,.3,.3)
for k in range(13):put(harp(f([0,1,4,1][k%4],0),2.5,.4),94.4+k*.345,.2,-.3,.5)
x=filt(rng.standard_normal(int(3*R)),3000,9000)*env(3,1.2,.8)*(.7+.3*np.sin(2*np.pi*7*T(3)));put(x,97.3,.1,.5,.5)
put(boom(.5,3),97,.5,.4,.6);put(choir(f(1,-2)*2,4.5,1),97,.3,0,.7);put(choir(f(4,-2)*2,4.5,1),97,.25,0,.7)
put(x[:int(1.2*R)]*1.6,100.8,.17,.3,.5);put(clang(.9),101.8,.45,.1,.6);put(boom(1.2,4),101.85,1,.1,.8);put(boom(.8,3),104,.6,.4,.7);put(water(3,1),103.6,.35,.4,.5)
for a,n,d in((103.2,7,.8),(104,5,.5),(104.5,4,.5),(105,2,.5),(105.5,0,1.8)):put(ney(f(n,0),d,.5,.04),a,.22,-.1,.8)
# 8 morning: everything returns
for k,n in enumerate((0,4,7,9,11,14)):put(choir(f(n,-1),12-k*.3,1),108+k*.3,.2,0,.8)
put(shimmer(9,1),108.6,.07,0,.8)
for k in range(15):put(harp(f(k,0),4,.6),108.4+k*.09,.2,-.6+k*.085,.6)
for a,n,d in((109.6,4,1.2),(110.8,5,.4),(111.2,7,1.4),(112.6,9,.5),(113.1,8,.5),(113.6,7,1),(114.6,5,.5),(115.1,4,.8),(115.9,7,3.3)):put(ney(f(n,0),d,.5,.03),a,.32,.1,.7)
for a in(108.2,110.3,112.5,114.6,115.9):put(dum(1,50),a,.75,0,.6);put(sis(1,.9),a,.1,.35,.6)
for k in range(10):put(harp(f([0,4,7,4,5,9,7,4,2,4][k],0),4,.5),111.2+k*.47,.18,-.25,.6)
put(boom(.9,4.5),115.9,.6,0,.9)
# the room: a stone hall
d=3.6;t=T(d);ir=np.stack([filt(rng.standard_normal(len(t)),120,5200,1)*np.exp(-t*1.75)*np.clip(t/.02,0,1) for _ in(0,1)],1);ir/=np.sqrt((ir**2).sum(0))
rv=np.stack([fftconvolve(wet[:,c],ir[:,c])[:N] for c in(0,1)],1)
m=dry+rv*.85;m=np.stack([filt(m[:,c],28) for c in(0,1)],1)
e=np.sqrt(fftconvolve((m**2).mean(1),np.ones(R//5)/(R//5),'same').clip(1e-9));g=np.minimum(1,(.16/e))**.45;m*=g[:,None]
m/=np.percentile(abs(m),99.95)/.85;m=np.tanh(m*1.05)*.93;q=T(120);m*=np.clip((120-q)/1.6,0,1)[:,None]
wavfile.write('score.wav',R,(m*32767).astype(np.int16))
for i,s in enumerate(S):
    e=S[i+1] if i<8 else 120;z=m[int(s*R):int(e*R)];print(i,'rms dB %.1f peak %.2f'%(20*np.log10(np.sqrt((z**2).mean())),abs(z).max()))
