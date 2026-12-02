"""Render a short original Veloburo cue. Requires Python and ffmpeg."""
import math
import struct
import subprocess
import tempfile
import wave
from pathlib import Path

OUT=Path(__file__).resolve().parents[1]/'data/audio/veloburo-intro.ogg'
RATE=24000
LENGTH=14
CHORDS=((50,57,62,65),(46,53,60,65),(53,60,65,69),(48,55,60,64))
NOTES=[(i*3+j*.24,n) for i,chord in enumerate(CHORDS) for j,n in enumerate(chord)]
NOTES.extend((i*3+.6+j*.4,n+12) for i,chord in enumerate(CHORDS) for j,n in enumerate(chord[1:]))
SAMPLES=[0.0]*(RATE*LENGTH)
for start,note in NOTES:
    freq=440*2**((note-69)/12)
    high=note>=70
    offset=int(start*RATE)
    for i in range(min(round((2.3 if high else 4.1)*RATE),len(SAMPLES)-offset)):
        dt=i/RATE
        attack=min(1,dt/(.025 if high else .24))
        env=attack*math.exp(-dt/(.55 if high else 1.65))
        fundamental=math.sin(2*math.pi*freq*dt)
        harmonic=math.sin(2*math.pi*freq*2.002*dt)
        SAMPLES[offset+i]+=(fundamental+.18*harmonic)*env*(.042 if high else .073)
raw=bytearray()
for i,value in enumerate(SAMPLES):
    echo=SAMPLES[i-4600]*.15 if i>=4600 else 0
    fade=min(1,i/(.25*RATE),(len(SAMPLES)-i)/(.75*RATE))
    raw+=struct.pack('<h',round(32767*fade*(value+echo)))
OUT.parent.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    wav=Path(tmp)/'intro.wav'
    with wave.open(str(wav),'wb') as f:
        f.setnchannels(1);f.setsampwidth(2);f.setframerate(RATE);f.writeframes(raw)
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),
                    '-c:a','libopus','-b:a','28k','-map_metadata','-1',str(OUT)],check=True)
