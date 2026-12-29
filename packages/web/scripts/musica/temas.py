# Os dois temas originais do jogo: o Baião do Coringa (as telas fora da partida) e a Jiga do Bobo (a partida, da metade da vida em diante).
# A partitura está no código; o FluidSynth toca cada instrumento com a FluidR3_GM, e o resto (peso, sala, mistura) é daqui. O loop sai sem
# emenda: a cauda do fim entra no começo.
#
# Uso: apt install fluidsynth fluid-soundfont-gm; pip install numpy mido
#      python3 temas.py <pasta de saída>   (gera baiao.wav e jiga.wav; a conversão está em src/sound/music/LEIAME.md)
import sys, re, random, subprocess, tempfile, wave
import numpy as np, mido
from concurrent.futures import ThreadPoolExecutor
OUT=sys.argv[1] if len(sys.argv)>1 else '.'; TMP=tempfile.mkdtemp()
SR=44100; SF='/usr/share/sounds/sf2/FluidR3_GM.sf2'
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def pitch(s):
    m=re.match(r'([A-G])([#b]?)(\d)$',s); return 12*(int(m[3])+1)+N[m[1]]+{'':0,'#':1,'b':-1}[m[2]]
CH={'D':(2,[0,4,7]),'Dm':(2,[0,3,7]),'C':(0,[0,4,7]),'G':(7,[0,4,7]),'E':(4,[0,4,7]),'Bm':(11,[0,3,7]),'Am':(9,[0,3,7]),'A':(9,[0,4,7]),'A7':(9,[0,4,7,10]),'F':(5,[0,4,7]),'Bb':(10,[0,4,7]),'Gm':(7,[0,3,7]),'C7':(0,[0,4,7,10]),'E7':(4,[0,4,7,10])}
class Song:
    def __init__(s,bpm,beats,seed=7): s.bpm,s.beats,s.t,s.r=bpm,beats,{},random.Random(seed)
    def tr(s,name,prog,pan=0,db=0,send=.15,drum=False): s.t[name]=dict(prog=prog,pan=pan,db=db,send=send,drum=drum,n=[])
    def n(s,name,at,p,d,v): s.t[name]['n'].append((at,p,d,v))
    def mel(s,names,start,text,oct=0,v=92,leg=.92,orn=0,step=1.0):
        """'D5:1 r:.5 ...' na duração `step`; `|` só separa. orn: chance de apojatura nas notas longas."""
        t=start
        for tok in text.replace('|',' ').split():
            nm,d=tok.split(':'); d=float(d)*step
            if nm!='r':
                p=pitch(nm.rstrip("'"))+12*oct; acc=10 if (t-start)%s.beats<.01 else 5 if abs((t-start)%1)<.01 else 0
                for name in names:
                    if orn and d>=.5*step and s.r.random()<orn:
                        s.n(name,t-.07,p+2,.07,v-18)
                    s.n(name,t,p,d*leg,min(120,v+acc+(6 if nm.endswith("'") else 0)))
            t+=d
        return t
    def render(s,out):
        total=s.beats_total*60/s.bpm; L=int(round(total*SR))
        def one(item):
            name,t=item; mid=mido.MidiFile(ticks_per_beat=960); tk=mido.MidiTrack(); mid.tracks.append(tk)
            tk.append(mido.MetaMessage('set_tempo',tempo=int(6e7/s.bpm))); ch=9 if t['drum'] else 0
            tk.append(mido.Message('program_change',channel=ch,program=t['prog'])); rr=random.Random(name)
            ev=[]
            for at,p,d,v in t['n']:
                j=rr.gauss(0,.006); a=max(0,at+1+j); vv=int(max(20,min(125,v+rr.gauss(0,4))))
                ev+= [(a,1,p,vv),(a+max(.05,d),0,p,0)]
            ev.sort(key=lambda e:(e[0],e[1])); last=0
            for a,on,p,v in ev:
                k=int(round(a*960)); tk.append(mido.Message('note_on' if on else 'note_off',channel=ch,note=p,velocity=v,time=k-last)); last=k
            f=f'{TMP}/{out}-{name}'; mid.save(f+'.mid')
            subprocess.run(['fluidsynth','-ni','-q','-R','0','-C','0','-g','0.6','-r',str(SR),'-F',f+'.wav',SF,f+'.mid'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            w=wave.open(f+'.wav'); x=np.frombuffer(w.readframes(w.getnframes()),np.int16).reshape(-1,2).astype(np.float64)/32768
            x=x[int(60/s.bpm*SR):]            # a pausa de 1 tempo do começo
            return name,x
        with ThreadPoolExecutor(4) as ex: st=dict(ex.map(one,s.t.items()))
        size=L+4*SR; dry=np.zeros((size,2)); wet=np.zeros((size,2)); s.stems={}
        for name,x in st.items():
            t=s.t[name]; x=x[:size]; m=x.mean(1); th=(t['pan']+1)*np.pi/4
            y=np.stack([m*np.cos(th),m*np.sin(th)],1)*1.41*.6+x*.4
            nn=1<<22; Y=np.fft.rfft(y.mean(1),nn); kk=np.fft.rfftfreq(nn,1/SR); wt=np.fft.irfft(Y*(kk**2/(kk**2+90**2))*(1+.58*kk**2/(kk**2+1500**2)),nn)[:len(y)]
            fr=wt[:len(wt)//4410*4410].reshape(-1,4410); e=np.sqrt((fr**2).mean(1)); act=e[e>e.max()*.12]; y=y*(10**(t['db']/20)*.1/np.sqrt((act**2).mean())); dry[:len(y)]+=y; wet[:len(y)]+=y*t['send']; s.stems[name]=20*np.log10(np.sqrt((y**2).mean())+1e-9)
        rng=np.random.default_rng(3); tl=np.arange(int(1.6*SR))/SR   # sala de madeira: clara e curta
        ir=rng.normal(size=(len(tl),2))*np.exp(-tl/.32)[:,None]; k=np.fft.rfftfreq(len(tl),1/SR)
        ir=np.fft.irfft(np.fft.rfft(ir,axis=0)*(1/(1+(k/4500)**2)*(k/(k+180)))[:,None],len(tl),axis=0); ir/=np.sqrt((ir**2).sum(0)); ir=np.roll(ir,int(.014*SR),0)
        nf=1<<int(np.ceil(np.log2(size+len(tl)))); rev=np.fft.irfft(np.fft.rfft(wet,nf,axis=0)*np.fft.rfft(ir,nf,axis=0),nf,axis=0)[:size]
        mix=dry+rev; mix[:size-L]+=mix[L:size]; mix=np.roll(mix[:L],-int(s.first*60/s.bpm*SR),0)      # a cauda do fim entra no começo: a volta não tem emenda
        k=np.fft.rfftfreq(L,1/SR); eq=(k/(k+35))*(1+.18/(1+((k-3000)/1500)**2))*(1+.25*(k>7000)*np.minimum((k-7000)/4000,1))
        mix=np.fft.irfft(np.fft.rfft(mix,axis=0)*eq[:,None],L,axis=0)
        mix/=np.sqrt((mix**2).mean()); mix=np.tanh(mix*.115/.8)*.8     # cola suave
        mix=mix/np.abs(mix).max()*.89
        w=wave.open(f'{OUT}/{out}.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype(np.int16).tobytes()); w.close()
        print(out,f'{total:.1f}s',{k:round(v) for k,v in s.stems.items()})
def voic(ch,low):
    r,iv=CH[ch]; b=low+((r-low)%12); return [b+i for i in iv]
def bass(ch,low): return low+((CH[ch][0]-low)%12)

def baiao():
    s=Song(112,2)
    s.tr('pifano',72,-.15,-2,.3); s.tr('flauta',73,.1,-3,.3); s.tr('rabeca',110,.3,-1,.25); s.tr('sanfona',21,-.45,-12,.15); s.tr('solo',25,-.1,0,.2)
    s.tr('viola',25,.5,-8,.15); s.tr('viola2',25,-.55,-12,.15); s.tr('baixo',32,0,-6,.05); s.tr('zabumba',116,0,-9,.12); s.tr('perc',0,.1,-9,.12,True); s.tr('acord',21,.25,-5,.2)
    A="A4:.5 D5:.25 D5:.25 F#5:.5 D5:.5 | A5:.5' F#5:.25 A5:.25 G5:.5 F#5:.5 | E5:.5 C5:.25 C5:.25 E5:.5 C5:.5 | G5:.5' E5:.25 G5:.25 F#5:1 | A4:.5 D5:.25 D5:.25 F#5:.5 D5:.5 | A5:.5' F#5:.25 A5:.25 C6:.5 B5:.5 | A5:.25 G5:.25 F#5:.25 G5:.25 E5:.25 F#5:.25 E5:.25 C5:.25 | D5:.5 D5:.25 D5:.25 D5:.5' r:.5".replace("5:.5'","5':.5").replace("D5:.5'","D5':.5")
    Ac=['D','D','C','D','D','D','Am','D']
    B="F#5:.75 G#5:.25 A5':1 | F#5:.25 A5:.25 G#5:.25 F#5:.25 E5:1 | E5:.75 F#5:.25 G5':1 | E5:.25 G5:.25 F#5:.25 E5:.25 D5:1 | B5:.75 A5:.25 B5:.5 D6':.5 | A5:.5 F#5:.5 D5:.5 F#5:.5 | G5:.25 F#5:.25 E5:.25 G5:.25 E5:.25 D5:.25 C5:.25 B4:.25 | D5:.5 A4:.5 D5':.5 r:.5"
    Bc=['D','E','C','D','G','D','C','D']
    def groove(b0,chords,lvl):
        for i,c in enumerate(chords):
            t=(b0+i)*2
            if lvl>=1:
                lo=bass(c,38); s.n('baixo',t,lo,.7,100); s.n('baixo',t+.75,lo+(7 if i%2 else 0),.6,92); s.n('baixo',t+1.5,lo+7 if i%2==0 else lo+12,.4,84)
                for a,v in((0,112),(.75,100)): s.n('zabumba',t+a,38,.5,v); s.n('perc',t+a,41,.3,v-25)
                s.n('perc',t+1.5,37,.1,70); s.n('perc',t+1,62,.1,58)
                for k in range(8): op=k%4==2; s.n('perc',t+k*.25,81 if op else 80,.2,74 if op else 50)
            V=voic(c,57)
            for k,a in enumerate((0,.5,.75,1.25,1.5) if lvl else (0,.75,1.5)):
                for q,p in enumerate(V): s.n('viola',t+a+q*.012,p,.22,(82 if k==0 else 66)-(0 if lvl else 8))
            arp=[V[0]+12,V[2],V[1]+12,V[2],V[0]+12,V[1]+12,V[2],V[1]+12]
            if lvl>=2:
                for k in range(8): s.n('viola2',t+k*.25,arp[k],.22,64+(10 if k%4==0 else 0))
            if lvl>=2:
                for a in(.5,1.5):
                    for p in voic(c,62): s.n('sanfona',t+a,p,.2,78)
    def fim(b):  # as palmas e o "hey" da virada
        for a in(.0,.25,.5): s.n('perc',b*2+a,39,.1,92)
        for k in range(4): s.n('perc',b*2+1+k*.25,47-2*k,.2,84+5*k)
    groove(0,Ac,1); s.mel(['solo'],0,A,0,100,.95); fim(7)
    groove(8,Ac,2); s.mel(['pifano'],16,A,1,88,.8,.35); s.mel(['flauta'],16,A,0,96,.85,.2); fim(15)
    groove(16,Bc,2); s.mel(['rabeca'],32,B,0,100,.95,.3); s.mel(['acord'],32,B,-1,80,.9); fim(23)
    groove(24,Ac,2); s.mel(['pifano'],48,A,1,90,.8,.35); s.mel(['rabeca'],48,A,0,96,.9,.2); s.mel(['acord'],48,A,-1,84,.85); fim(31)
    # o repente: a pergunta da rabeca e a resposta de todos, só com a percussão
    Q=["D5:.25 D5:.25 E5:.25 F#5:.25 A5':.5 r:.5","C5:.25 C5:.25 D5:.25 E5:.25 G5':.5 r:.5","D5:.25 D5:.25 E5:.25 F#5:.25 A5:.25 B5:.25 C6':.5","B5:.25 A5:.25 G5:.25 F#5:.25 E5:.25 C5:.25 D5':.5"]
    for i,q in enumerate(Q):
        b=32+i*2; groove(b,[['D','C','D','C'][i]],1); s.mel(['rabeca'],b*2,q,0,102,.85); s.mel(['pifano','flauta','acord'],b*2+2,q,0,94,.8)
        groove(b+1,[['D','C','D','D'][i]],2)
        for a in(.5,1.5): s.n('perc',b*2+2+a,39,.1,96)
    fim(39)
    groove(40,Ac,2); s.mel(['pifano'],80,A,1,94,.8,.4); s.mel(['flauta','rabeca'],80,A,0,98,.88,.25); s.mel(['acord'],80,A,-1,90,.85); fim(47)
    s.first=46; s.beats_total=96; return s

def jiga():
    s=Song(118,2)
    s.tr('flautim',74,-.2,-1,.3); s.tr('rabeca',110,.3,-1,.25); s.tr('bombarda',111,.15,-9,.3); s.tr('alaude',24,.45,-9,.15); s.tr('cravo',6,-.5,-9,.15); s.tr('solo',24,.05,0,.2)
    s.tr('baixo',45,0,-5,.12); s.tr('fagote',70,-.1,-7,.15); s.tr('tambor',116,0,-9,.15); s.tr('perc',0,.15,-11,.15,True); s.tr('sino',9,-.3,-9,.3)
    e=1/3
    A="D5:1 F5:1 A5:1 D6':2 A5:1 | G5:1 A5:1 G5:1 F5:2 D5:1 | E5:1 F5:1 G5:1 C5:2 E5:1 | D5:1 C#5:1 D5:1 A4:3 | D5:1 F5:1 A5:1 D6':2 A5:1 | C6:1 B5:1 A5:1 G5:2 F5:1 | E5:1 G5:1 F5:1 E5:1 D5:1 C#5:1 | D5:2 D5:1 D5':3"
    Ac=['Dm','G','C','Dm','Dm','C','A','Dm']
    B="A5:2 F5:1 A5:2 F5:1 | C6':2 A5:1 G5:3 | Bb5:2 G5:1 Bb5:2 G5:1 | C6:1 Bb5:1 G5:1 A5':3 | A5:2 F5:1 A5:2 C6:1 | D6':2 C6:1 Bb5:2 G5:1 | G5:1 F5:1 E5:1 E5:1 D5:1 C#5:1 | D5:2 A4:1 D5':3"
    Bc=['F','C','Gm','F','F','Bb','A','Dm']
    def groove(b0,ch,l):
        for i,c in enumerate(ch):
            t=(b0+i)*2; lo=bass(c,38); V=voic(c,55)
            s.n('baixo',t,lo,.5,108); s.n('baixo',t+1,lo+7 if i%2==0 else lo-5,.5,98)
            if l>=2: s.n('fagote',t,lo,.28,88); s.n('fagote',t+1,lo+7,.28,80)
            for a,v in((0,84),(2*e,64),(1,78),(1+2*e,66)):
                for q,p in enumerate(V): s.n('alaude',t+a+q*.014,p,.3,v)
            if l>=1:
                s.n('tambor',t,41,.5,108); s.n('tambor',t+2*e,48,.3,74); s.n('tambor',t+1,43,.5,92); s.n('tambor',t+1+2*e,48,.3,78)
                for k in range(6): s.n('perc',t+k*e,54,.1,78 if k%3==0 else 48)
            if l>=2:
                for k,p in enumerate([V[0]+12,V[1]+12,V[2]+12,V[2]+12,V[1]+12,V[0]+12]): s.n('cravo',t+k*e,p,.28,66)
                for a in(1,): s.n('perc',t+a,39,.1,72)
    def fill(b):
        for k in range(6): s.n('tambor',b*2+k*e,50-k,.2,80+6*k)
        s.n('sino',b*2+1,pitch('D6'),.8,80); s.n('sino',b*2+1,pitch('A6'),.8,70)
    groove(0,Ac,1); s.mel(['solo'],0,A,0,108,.95,0,e); fill(7)
    groove(8,Ac,2); s.mel(['flautim'],16,A,0,100,.8,.3,e); fill(15)
    groove(16,Bc,2); s.mel(['rabeca'],32,B,0,104,.92,.25,e); s.mel(['cravo'],32,B,0,92,.9,0,e); fill(23)
    groove(24,Bc,2); s.mel(['rabeca'],48,B,0,104,.92,.3,e); s.mel(['flautim'],48,B,1,84,.8,.2,e); fill(31)
    groove(32,Ac,2); s.mel(['flautim'],64,A,1,92,.75,.3,e); s.mel(['rabeca'],64,A,0,104,.9,.2,e); s.mel(['bombarda'],64,A,0,88,.85,0,e); fill(39)
    # o tropeço do bobo: a melodia para, um silêncio, e volta
    s.mel(['fagote','baixo'],80,"D4:1 r:2 F4:1 r:2 | A4:1 r:2 D5':1 r:2 | C5:1 r:2 B4:1 r:2 | Bb4:1 A4:1 G#4:1 A4':3",-1,112,.6,0,e)
    s.mel(['flautim'],80,"r:1 A5:1 D6':1 r:1 A5:1 D6':1 | r:1 D6:1 F6':1 r:3 | r:1 G5:1 C6':1 r:1 G5:1 B5':1 | r:3 r:3",0,100,.55,0,e)
    for k in range(3): s.n('perc',80+k*2,37,.1,90); s.n('perc',81+k*2,37,.1,80)
    fill(43)
    groove(44,Ac[4:],2); s.mel(['flautim'],88,'|'.join(A.split('|')[4:]),1,94,.75,.3,e); s.mel(['rabeca','bombarda'],88,'|'.join(A.split('|')[4:]),0,102,.9,.2,e); fill(47)
    s.first=62; s.beats_total=96; return s

if __name__=='__main__':
    baiao().render('baiao'); jiga().render('jiga')
