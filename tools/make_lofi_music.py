# Original generated lo-fi backing track (no samples, no third-party music).
import numpy as np, sys, wave
dur=float(sys.argv[1]); out=sys.argv[2]; seed=int(sys.argv[3]) if len(sys.argv)>3 else 7
SR=44100; N=int(dur*SR); rng=np.random.default_rng(seed)
L=np.zeros(N); R=np.zeros(N)
bpm=86; beat=60/bpm; bar=4*beat
hz=lambda m:440*2**((m-69)/12)
def add(sig,t,pan=0.0,g=1.0):
    i=int(t*SR)
    if i>=N: return
    s=sig[:N-i]*g
    L[i:i+len(s)]+=s*(1-pan)*.5*2**.5*.7071*1.0; R[i:i+len(s)]+=s*(1+pan)*.5
def ep(m,d=1.8,v=.18):
    n=int(d*SR); t=np.arange(n)/SR; f=hz(m)
    e=np.exp(-t*2.2)*(1-np.exp(-t*300))
    s=(np.sin(2*np.pi*f*t)+.35*np.sin(2*np.pi*2*f*t+.3)*np.exp(-t*4)+.5*np.sin(2*np.pi*f*1.003*t))*e
    return s*v
def bass(m,d,v=.32):
    n=int(d*SR); t=np.arange(n)/SR; f=hz(m)
    e=np.minimum(1,t*80)*np.exp(-t*1.2)*np.clip((d-t)*30,0,1)
    return (np.sin(2*np.pi*f*t)+.15*np.sin(2*np.pi*2*f*t))*e*v
def kick(v=.55):
    n=int(.35*SR); t=np.arange(n)/SR
    ph=2*np.pi*np.cumsum(45+70*np.exp(-t*30))/SR
    return np.sin(ph)*np.exp(-t*9)*v
def hp(x,a=.9):
    y=np.zeros_like(x); p=0; q=0
    y=x-np.concatenate([[0],x[:-1]])*a
    return y
def lp(x,a):
    y=np.zeros_like(x); s=0.
    for i in range(len(x)): s+=a*(x[i]-s); y[i]=s
    return y
def snare(v=.16):
    n=int(.22*SR); t=np.arange(n)/SR; x=rng.standard_normal(n)
    x=lp(x,.35); return x*np.exp(-t*18)*v
def hat(v=.05):
    n=int(.05*SR); t=np.arange(n)/SR; x=hp(hp(rng.standard_normal(n)))
    return x*np.exp(-t*90)*v
def bell(m,v=.07):
    n=int(1.4*SR); t=np.arange(n)/SR; f=hz(m)
    return (np.sin(2*np.pi*f*t)+.3*np.sin(2*np.pi*3.01*f*t)*np.exp(-t*6))*np.exp(-t*3)*v
chords=[[53,57,60,64],[52,55,59,62],[50,53,57,60],[48,52,55,59]]  # Fmaj7 Em7 Dm7 Cmaj7
roots=[41,40,38,36]
mel=[72,74,76,79,81]  # C pentatonic
nb=int(dur/bar)+1
for b in range(nb):
    t0=b*bar; ch=chords[b%4]
    for k,m in enumerate(ch):
        add(ep(m),t0+k*.012,pan=(k-1.5)*.25)
        add(ep(m+0,1.0,.09),t0+2.5*beat+k*.01,pan=(k-1.5)*.25)
    add(bass(roots[b%4],1.4*beat),t0); add(bass(roots[b%4],.9*beat,.25),t0+2*beat); add(bass(roots[b%4]+7,.5*beat,.2),t0+3.5*beat)
    drums = b>=1 or True
    for q in range(4):
        tb=t0+q*beat
        if q in(0,2): add(kick(),tb)
        if q==2 and b%2: add(kick(.35),tb+beat*.75)
        if q in(1,3): add(snare(),tb+.01,pan=.1)
        for e in range(2):
            add(hat(.05 if e else .03),tb+e*beat*.56,pan=-.3)
    if b>=1:
        for j in range(3):
            if rng.random()<.6: add(bell(int(rng.choice(mel))),t0+beat*(.5+j*1.25),pan=.35)
# vinyl crackle
cr=np.zeros(N); idx=rng.integers(0,N,int(dur*9)); cr[idx]=rng.standard_normal(len(idx))*.08
hiss=lp(rng.standard_normal(N),.08)*.004
L+=cr+hiss; R+=np.roll(cr,7)+hiss
# warm lowpass + fades
L=lp(L,.32); R=lp(R,.32)
env=np.ones(N); fi=int(1.0*SR); fo=int(2.2*SR)
env[:fi]=np.linspace(0,1,fi); env[-fo:]=np.linspace(1,0,fo)**1.5
L*=env; R*=env
m=max(np.abs(L).max(),np.abs(R).max()); L*=.7/m; R*=.7/m
st=(np.stack([L,R],1)*32767).astype('<i2')
w=wave.open(out,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes()); w.close()
