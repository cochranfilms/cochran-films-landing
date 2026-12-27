"""The music and every sound in the branding film. All of it is made here, from nothing, except for a few real
instruments (piano, guitar, brass, strings), which are played by FluidSynth from GeneralUser GS, free for any music.
120 beats a minute, so a beat is half a second and a bar is two. Times below are seconds in the film.

  python3 score.py <folder of sf3 files, one per instrument: p000.sf3 ...> <out.wav>
"""
import struct, subprocess, sys, tempfile, os, warnings
warnings.filterwarnings('ignore', message='Chunk')
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, resample_poly
from scipy.io import wavfile

FONTS, OUT = sys.argv[1], sys.argv[2]
SR = 48000; LONG = 56.0; N = int(SR * (LONG + 4)); TAU = 2 * np.pi
rng = np.random.default_rng(7)
def buf(): return np.zeros((N, 2), np.float32)
def put(b, x, t, g=1.0, pan=0.0):
    """Lays a sound into a track at t seconds. pan: -1 left to 1 right."""
    i = int(round(t * SR)); x = np.asarray(x, np.float32)
    if x.ndim == 1: a = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.414
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), N - i)
    if n > 0: b[i:i + n] += x[:n] * g
def T(d): return np.arange(int(d * SR)) / SR
def filt(x, kind, f, order=2):
    return sosfilt(butter(order, np.array(f) / (SR / 2), kind, output='sos'), x, axis=0).astype(np.float32)
def noise(d): return rng.standard_normal(int(d * SR)).astype(np.float32)
def env(d, a=0.002, k=8.0): t = T(d); return (1 - np.exp(-t / a)) * np.exp(-t * k)
def ease(n, a=0.005):
    w = np.ones(n); m = min(n // 2, int(a * SR)); r = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, m)); w[:m] = r; w[n - m:] = r[::-1]; return w
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def soft(x, k=1.0): return np.tanh(x * k) / np.tanh(k)
def sweep(f0, f1, d, curve=20.0): t = T(d); f = f1 + (f0 - f1) * np.exp(-t * curve); return np.sin(TAU * np.cumsum(f) / SR)

# ——— Rooms ———
def room(sec, dark=5000, seed=1, pre=0.012):
    r = np.random.default_rng(seed); n = int(sec * SR); t = np.arange(n) / SR; x = r.standard_normal((n, 2)) * np.exp(-t * 6.9 / sec)[:, None]
    x = filt(x, 'low', dark, 1); x = filt(x, 'high', 220, 1); x = np.concatenate([np.zeros((int(pre * SR), 2)), x]); return (x / np.sqrt((x ** 2).sum(0))).astype(np.float32)
HALL = room(2.6, 5200, 1, 0.022); PLATE = room(1.0, 8000, 2, 0.006); SMALL = room(0.35, 4500, 3, 0.002)
def wet(x, ir): return np.stack([fftconvolve(x[:, c], ir[:, c])[:N] for c in (0, 1)], 1).astype(np.float32)

# ——— A bright synth, one harmonic at a time, so nothing buzzes that should not ———
_made = {}
def saws(m, d, cut=2400, close=6.0, floor=300, wide=0.012, voices=7, a=0.004, rel=0.05, reso=0.0):
    key = (m, round(d, 4), cut, close, floor, wide, voices, a, rel, reso)
    if key in _made: return _made[key]
    t = T(d + rel); f = hz(m); fc = floor + (cut - floor) * np.exp(-t * close); out = np.zeros((len(t), 2)); r = np.random.default_rng(m * 7 + voices)
    for v in range(voices):
        off = 0 if voices == 1 else (v / (voices - 1) * 2 - 1); fv = f * (1 + off * wide); ph = r.random() * TAU; s = np.zeros(len(t)); k = 1
        while k * fv < 15000 and k <= 64:
            x = k * fv / fc; g = 1 / (k * np.sqrt(1 + x ** 4)); g = g * (1 + reso * np.exp(-((x - 1) * 2.4) ** 2)); s += g * np.sin(k * (TAU * fv * t + ph)); k += 1
        p = off * 0.8; out[:, 0] += s * np.cos((p + 1) * np.pi / 4); out[:, 1] += s * np.sin((p + 1) * np.pi / 4)
    e = (1 - np.exp(-t / a)); n = int(rel * SR); e[-n:] *= np.linspace(1, 0, n) ** 2
    _made[key] = (out * e[:, None] / np.sqrt(voices)).astype(np.float32); return _made[key]
def bell(m, d=1.2, bright=2.2, ratio=3.5):
    t = T(d); f = hz(m); return np.sin(TAU * f * t + bright * np.exp(-t * 9) * np.sin(TAU * f * ratio * t)) * np.exp(-t * 4.2) * (1 - np.exp(-t / 0.0015)) + 0.28 * np.sin(TAU * f * 2 * t) * np.exp(-t * 7)
def pluck(m, d=0.3): return saws(m, d, 5200, 17, 500, 0.006, 3, 0.002, 0.04)[:, 0] * 0.7 + bell(m, d + 0.04, 1.4, 2)[:int((d + 0.04) * SR)] * 0.5

# ——— Drums ———
def kick(d=0.34, low=47): t = T(d); return soft((sweep(190, low, d, 34) * np.exp(-t * 7.5) + 0.5 * sweep(2200, 90, d, 210) * np.exp(-t * 70)) * 1.9, 1.3) * ease(len(t), 0.0015)
def clap():
    d = 0.32; x = filt(noise(d), 'band', [850, 5200]); t = T(d); e = sum(np.where(t >= s, np.exp(-(t - s) * 210), 0) for s in (0, 0.0105, 0.021)) * 0.6 + np.where(t >= 0.03, np.exp(-(t - 0.03) * 21), 0); return x * e * 0.9
def hat(d=0.05, k=75): return filt(noise(d + 0.02), 'high', 7600, 4) * env(d + 0.02, 0.0006, k)
def openhat(): return filt(noise(0.24), 'high', 6800, 4) * env(0.24, 0.001, 15)
def shaker(): t = T(0.09); return filt(noise(0.09), 'band', [5200, 11000]) * np.sin(np.clip(t / 0.085, 0, 1) * np.pi) ** 2
def snare(): t = T(0.26); return filt(noise(0.26), 'band', [1100, 8000]) * np.exp(-t * 19) * 0.8 + np.sin(TAU * 188 * t) * np.exp(-t * 26) * 0.7
def tom(m): d = 0.45; return soft(sweep(hz(m) * 1.9, hz(m), d, 26) * np.exp(-T(d) * 8) * 1.4)
def crash(d=2.6): x = noise(d) * 0.8; t = T(d); m = sum(np.sign(np.sin(TAU * f * t)) for f in (3150, 4270, 5330, 6410, 7730)) * 0.13; return filt(x + m, 'high', 4200, 3) * np.exp(-t * 2.3) * (1 - np.exp(-t / 0.001))
def boom(d=2.2): t = T(d); return soft((sweep(120, 34, d, 7) * np.exp(-t * 2.2) + filt(noise(d), 'low', 260) * np.exp(-t * 9) * 2.0) * 1.6, 1.4)

# ——— Real instruments ———
def vlq(n):
    o = [n & 127]; n >>= 7
    while n: o.append((n & 127) | 128); n >>= 7
    return bytes(reversed(o))
def play(program, notes, gain=0.6, bank=0):
    """notes: (start, midi note, how long, how hard 0..1)."""
    if not notes: return buf()
    ev = []
    for s, m, d, v in notes: ev += [(s, 1, m, int(np.clip(v, 0.02, 1) * 127)), (s + d, 0, m, 0)]
    ev.sort(key=lambda e: (e[0], e[1])); ch = 9 if bank == 128 else 0; body = b'\x00' + bytes([0xC0 | ch, program]); last = 0
    for s, on, m, v in ev: k = int(round(s * 960)); body += vlq(k - last) + bytes([(0x90 if on else 0x80) | ch, m, v]); last = k
    body += vlq(3000) + b'\xff\x2f\x00'; mid = b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(body) + 7) + b'\x00\xff\x51\x03' + (500000).to_bytes(3, 'big') + body
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'a.mid'); w = os.path.join(d, 'a.wav'); open(p, 'wb').write(mid); font = os.path.join(FONTS, 'drums.sf3' if bank == 128 else f'p{program:03d}.sf3')
        subprocess.run(['fluidsynth', '-ni', '-q', '-F', w, '-r', str(SR), '-g', str(gain), '-R', '0', '-C', '0', '-O', 'float', '-T', 'wav', font, p], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        _, x = wavfile.read(w)
    x = np.nan_to_num(x.astype(np.float32)); x = x / (32768 if np.abs(x).max() > 4 else 1); o = buf(); n = min(len(x), N); o[:n] = x[:n]; return o

BEAT = 0.5; S = BEAT / 4   # a sixteenth
# Four chords, a bar each. The same four carry the whole film, up from the fourth so it always feels like it is climbing.
AB = (44, [60, 63, 67, 70]); BB = (46, [62, 65, 67, 72]); CM = (48, [63, 67, 70, 74]); EB = (43, [63, 67, 70, 77]); FM = (41, [63, 68, 72, 79]); GM = (43, [62, 65, 70, 74])
BARS = {4: AB, 5: BB, 6: CM, 7: EB, 8: AB, 9: FM, 10: GM, 11: AB, 12: CM, 13: EB, 14: CM, 15: AB, 16: BB, 17: EB, 18: AB, 19: BB, 20: CM, 22: AB, 23: BB, 24: CM, 25: AB, 26: BB, 27: (51, [58, 63, 67, 70])}
FULL = {4, 5, 6, 7, 8, 12, 13, 18, 19, 20, 22, 23}   # bars with the whole band
# The tune: three, three, two. (sixteenth, note, how long)
HOOK = [[(0, 67, 2), (3, 67, 2), (6, 70, 2), (8, 72, 3), (11, 70, 2), (14, 67, 2)], [(0, 65, 2), (3, 65, 2), (6, 67, 2), (8, 70, 6)], [(0, 67, 2), (3, 67, 2), (6, 70, 2), (8, 72, 2), (11, 75, 2), (14, 72, 2)], [(0, 70, 5), (6, 67, 2), (8, 65, 2), (11, 63, 4)]]

drums, kicks, bass, sub, stabs, lead, pads, small, fx, big = (buf() for _ in range(10))
K, C, H, O, SH, SN = kick(), clap(), hat(), openhat(), shaker(), snare()
kick_at = []
def hit(t, g=1.0): put(kicks, K, t, 0.86 * g); kick_at.append((t, g))

for bar, (root, chord) in BARS.items():
    t0 = bar * 2.0
    if bar in FULL:
        for b in range(4): hit(t0 + b * BEAT)
        for b in (1, 3): put(drums, C, t0 + b * BEAT, 0.5); put(drums, SN, t0 + b * BEAT, 0.16)
        for b in range(4): put(drums, O, t0 + b * BEAT + BEAT / 2, 0.2, 0.15)
        for i in range(16): put(drums, H, t0 + i * S + (0.011 if i % 2 else 0), (0.15, 0.07, 0.11, 0.085)[i % 4], -0.25); put(drums, SH, t0 + i * S + (0.011 if i % 2 else 0), 0.10 if i % 4 == 2 else 0.055, 0.4)
        if bar in (7, 13, 20, 23):   # a fill into the next bar
            for i, m in ((12, 50), (13, 50), (14, 45), (15, 41)): put(drums, tom(m), t0 + i * S, 0.4, (i - 13.5) * 0.3)
        # A bass line that jumps up an octave between the kicks
        for i, up, d, g in ((0, 0, 1.6, 1), (3, 0, 1, .8), (4, 12, 1, .7), (6, 0, 1.4, .95), (8, 0, 1, .7), (10, 12, 1, .85), (11, 7, 1, .7), (13, 0, 1, .8), (14, 12, 1.4, .8)):
            put(bass, saws(root - 12 + up, d * S, 1500, 13, 170, 0.004, 3, 0.002, 0.03, 0.8), t0 + i * S, 0.42 * g); put(sub, np.sin(TAU * hz(root - 12 + (up if up == 0 else 0)) * T(d * S + 0.03)) * ease(int((d * S + 0.03) * SR), 0.008), t0 + i * S, 0.36 * g)
        # Chords, pushed ahead of the beat
        for i, d, g in ((0, 2.2, 1), (3, 1.6, .8), (6, 2.4, .95), (11, 1.6, .75), (14, 1.8, .85)):
            for m in chord: put(stabs, saws(m, d * S, 5200, 8.5, 700, 0.013, 7, 0.003, 0.09), t0 + i * S, 0.062 * g)
        for i, m, d in HOOK[(bar - 4) % 4 if bar < 9 else {12: 2, 13: 3, 18: 0, 19: 1, 20: 2, 22: 0, 23: 1}[bar]]:
            put(lead, pluck(m + 12, d * S), t0 + i * S, 0.19, 0.1); put(lead, bell(m + 24, 0.5, 1.6), t0 + i * S, 0.05, -0.3)
    elif bar in (9, 10):   # the drawing and the sculpture: just fingers, a clock and a heartbeat
        for b in (0, 2): hit(t0 + b * BEAT, 0.6)
        for i in range(8): put(drums, SH, t0 + i * S * 2, 0.10, 0.3 if i % 2 else -0.3)
        for i, m in enumerate([0, 2, 1, 3, 0, 2, 1, 3]): put(lead, pluck(chord[m] + 12, S * 1.6), t0 + i * S * 2, 0.13, (-1) ** i * 0.35)
        put(sub, np.sin(TAU * hz(root - 12) * T(1.9)) * ease(int(1.9 * SR), 0.05), t0, 0.26)
    elif bar == 11:   # somebody is waking up
        for i in range(16): put(drums, SN, t0 + i * S, 0.05 + 0.17 * (i / 15) ** 2, 0) if i >= 8 else None
        for b in range(4): hit(t0 + b * BEAT, 0.7)
        for i in range(8): put(lead, pluck([60, 63, 67, 70, 62, 65, 70, 74][i] + 12, S * 1.7), t0 + i * S * 2, 0.10 + 0.008 * i, (-1) ** i * 0.3)
        for a, r in ((0, 44), (1, 46)): put(sub, np.sin(TAU * hz(r - 12) * T(0.95)) * ease(int(0.95 * SR), 0.03), t0 + a, 0.3)
    elif bar in (14, 15, 16, 17):   # the job: a clean, busy machine
        for b in range(4):
            if bar > 14 or b in (0, 2): hit(t0 + b * BEAT, 0.72 if bar < 17 else 0.95)
        for b in (1, 3):
            if bar >= 15: put(drums, C, t0 + b * BEAT, 0.26 if bar < 17 else 0.45)
        for i in range(16): put(drums, H, t0 + i * S, 0.035 + 0.02 * (bar - 14) * (1.4 if i % 4 == 2 else 0.8), 0.25)
        arp = [chord[0], chord[2], chord[3], chord[2], chord[1], chord[3], chord[2], chord[3]]
        for i in range(16): put(lead, pluck(arp[i % 8] + 12, S * 0.95), t0 + i * S, 0.085 + 0.012 * (bar - 14), np.sin(i * 0.9) * 0.6)
        for i, d in ((0, 3), (6, 2), (10, 3)): put(bass, saws(root - 12, d * S, 700 + 260 * (bar - 14), 7, 120, 0.004, 3, 0.004, 0.04, 0.4), t0 + i * S, 0.34); put(sub, np.sin(TAU * hz(root - 12) * T(d * S)) * ease(int(d * S * SR), 0.01), t0 + i * S, 0.34)
        if bar == 17:   # "You say yes", and the whole band comes in on the half beat
            for i, d in ((4, 2.2), (7, 1.6), (10, 2.4), (14, 1.8)):
                for m in chord: put(stabs, saws(m, d * S, 5200, 8.5, 700, 0.013, 7, 0.003, 0.09), t0 + i * S, 0.06)
            for i, m, d in ((4, 75, 2), (7, 75, 2), (10, 77, 2), (12, 79, 4)): put(lead, pluck(m, d * S), t0 + i * S, 0.2); put(lead, bell(m + 12, 0.6, 1.6), t0 + i * S, 0.06)
    elif bar == 24:   # stop and go
        for i in (0, 3, 6): hit(t0 + i * S, 0.95); put(drums, C, t0 + i * S, 0.34)
        for i, d in ((0, 1.7), (3, 1.7), (6, 1.4)):
            for m in chord: put(stabs, saws(m, d * S, 6000, 9, 700, 0.013, 7, 0.003, 0.07), t0 + i * S, 0.075)
            put(bass, saws(root - 12, d * S, 1700, 12, 170, 0.004, 3, 0.002, 0.03, 0.8), t0 + i * S, 0.45); put(sub, np.sin(TAU * hz(root - 12) * T(d * S)) * ease(int(d * S * SR), 0.01), t0 + i * S, 0.36)
        for b in (2, 3): hit(t0 + b * BEAT, 1)
        put(drums, C, t0 + 1.5, 0.5)
        for i, d, r in ((8, 3, 48), (12, 1.5, 46), (14, 1.5, 46)):
            for m in (chord if r == 48 else BB[1]): put(stabs, saws(m, d * S, 6000, 7, 700, 0.013, 7, 0.003, 0.07), t0 + i * S, 0.075)
            put(bass, saws(r - 12, d * S, 1700, 12, 170, 0.004, 3, 0.002, 0.03, 0.8), t0 + i * S, 0.45); put(sub, np.sin(TAU * hz(r - 12) * T(d * S)) * ease(int(d * S * SR), 0.01), t0 + i * S, 0.36)
        for i, m in ((8, 79), (11, 79), (14, 82)): put(lead, pluck(m, S * 2), t0 + i * S, 0.2)
    elif bar in (25, 26, 27):   # the way out: half as busy, twice as wide
        if bar < 27: hit(t0, 0.9); hit(t0 + 5 * S, 0.7); put(drums, C, t0 + 1.0, 0.42); put(drums, SN, t0 + 1.0, 0.2)
        else: hit(t0, 1)
        long = 1.96 if bar < 27 else 1.5
        put(sub, np.sin(TAU * hz(root - 12) * T(long)) * ease(int(long * SR), 0.03) * (np.exp(-T(long) * (1.6 if bar == 27 else 0.5))), t0, 0.42)
        put(bass, saws(root - 12, long, 900, 2.6, 120, 0.004, 3, 0.004, 0.1, 0.3), t0, 0.3)
        for m in chord: put(stabs, saws(m, long, 3600, 2.2, 420, 0.014, 7, 0.006, 0.3), t0, 0.06)
        for i in range(8 if bar < 27 else 0): put(drums, SH, t0 + i * S * 2, 0.08, 0.3 if i % 2 else -0.3)
        for i, m, d in ({25: [(0, 67, 2), (3, 67, 2), (6, 70, 2), (8, 72, 6)], 26: [(4, 70, 2), (6, 72, 2), (8, 74, 2), (10, 77, 4)], 27: [(0, 79, 8)]}[bar]): put(lead, pluck(m, d * S), t0 + i * S, 0.16); put(lead, bell(m + 12, 1.6, 1.8), t0 + i * S, 0.09, 0.2)

# A few bars get people playing along: piano, brass and strings
def spread(bars, rows, up=0, v=0.7): return [(b * 2 + i * S, m + up, d * S, v * g) for b in bars for i, d, g in rows for m in BARS[b][1]]
PUSH = ((0, 2.2, 1), (3, 1.6, .8), (6, 2.4, .95), (11, 1.6, .75), (14, 1.8, .85))
piano = play(1, spread(sorted(FULL | {12, 13}), PUSH, 0, 0.82) + spread(sorted(FULL), PUSH, 12, 0.55) + [(50 + 0 * S, m, 1.9, .6) for m in AB[1]] + [(52, m, 1.9, .65) for m in BB[1]] + [(54, m, 1.6, .7) for m in BARS[27][1] + [39, 51]], 0.55)
tune = [(b * 2 + i * S, m, d * S * 0.95, 0.85) for b, h in ((8, 0), (12, 2), (13, 3), (20, 2), (22, 0), (23, 1)) for i, m, d in HOOK[h]]
brass = play(61, tune + [(s, m - 12, d, v * 0.8) for s, m, d, v in tune] + [(48 + i * S, m, 1.5 * S, 0.95) for i in (0, 3, 6, 8, 12, 14) for m in (60, 63, 67)] + [(34.5 + i * S, m, 2 * S, 0.8) for i in (0, 3, 6) for m in (63, 67, 70)], 0.6)
swell = [(44, m, 1.95, .8) for m in (56, 63, 67, 72, 75)] + [(46, m, 1.95, .85) for m in (58, 65, 70, 74, 77)] + [(48, m, .9, .9) for m in (60, 67, 72, 75, 79)] + [(50, m, 1.95, .55) for m in (56, 63, 67, 72)] + [(52, m, 1.95, .6) for m in (58, 65, 70, 74)] + [(54, m, 1.4, .65) for m in (51, 58, 63, 67, 70, 75)] + [(22, m, 1, .5) for m in (56, 63, 67)] + [(23, m, 1, .62) for m in (58, 65, 70)] + [(28, m, 1.95, .42) for m in (48, 55, 63)] + [(30, m, 1.95, .42) for m in (44, 56, 63)] + [(32, m, 1.95, .5) for m in (46, 58, 65)]
strings = play(48, swell, 0.5); choir = play(52, [n for n in swell if 43 < n[0] < 49], 0.55)
put(stabs, piano, 0, 0.62); put(pads, brass, 0, 0.42); put(pads, strings, 0, 0.6); put(pads, choir, 0, 0.55)

# ——— The little speaker: the most ordinary music there is ———
def dull(t0, bars):
    CH = [(36, [55, 59, 64]), (45, [55, 60, 64]), (38, [53, 57, 60]), (43, [53, 59, 65])]; TUNE = [[(0, 76, 3), (4, 74, 2), (6, 72, 2), (8, 71, 6)], [(0, 72, 3), (4, 71, 2), (6, 69, 2), (8, 67, 6)], [(0, 69, 3), (4, 72, 2), (6, 77, 2), (8, 76, 4), (12, 74, 4)], [(0, 74, 6), (8, 71, 4)]]
    g, b, f = [], [], []
    for k in range(bars):
        s = t0 + k * 2; root, ch = CH[k % 4]; g += [(s + i * S, m, 1.4 * S, .6) for i in (2, 6, 7, 11, 14) for m in ch]; b += [(s, root, .6, .8), (s + 6 * S, root + 7, .2, .6), (s + 8 * S, root + 7, .6, .7), (s + 14 * S, root, .2, .6)]; f += [(s + i * S, m, d * S, .7) for i, m, d in TUNE[k % 4]]
    x = play(24, g, 0.9) + play(33, b, 0.9) + play(73, f, 0.45) + play(4, [(s, m, d * 3, v * .5) for s, m, d, v in g], 0.3)
    for k in range(bars):
        for i in range(16): put(x, SH, t0 + k * 2 + i * S, 0.05)
        for i in (0, 6, 12, 16 + 4, 16 + 10): put(x, np.sin(TAU * 1700 * T(0.03)) * env(0.03, 0.0005, 120), t0 + k * 2 + (i % 16) * S, 0.12)
    m = x.mean(1); m = filt(m, 'high', 420, 2); m = filt(m, 'low', 2900, 2); m = soft(m * 2.6) * 0.42; m += 0.0016 * filt(noise(len(m) / SR), 'band', [900, 5000]); return m
def bent(x, points):
    """Plays it back at a speed that wanders, like a tape with a thumb on it."""
    t = np.arange(len(x)) / SR; speed = np.interp(t, [p[0] for p in points], [p[1] for p in points]); pos = np.cumsum(speed); return np.interp(pos, np.arange(len(x)), x).astype(np.float32)
d1 = dull(0.5, 4); d1 = bent(d1, [(0, 1), (2.5, 1), (2.62, .86), (2.95, 1), (6.72, 1), (7.08, 0.02), (60, 0.02)]); d1 *= np.interp(np.arange(len(d1)) / SR, [0, .5, .56, 5.3, 5.6, 6.9, 7.06], [0, 0, 1, 1, .8, .8, 0]); put(small, d1, 0, 1.75)
d2 = dull(42.08, 1); d2 = bent(d2, [(0, 1), (43.4, 1), (43.78, 0.02), (60, 0.02)]); d2 *= np.interp(np.arange(len(d2)) / SR, [0, 42.06, 42.1, 43.5, 43.74], [0, 0, 1, 1, 0]); put(small, d2, 0, 1.75)

# ——— Every sound you see ———
def whoosh(d=0.5, lo=300, hi=5200, peak=0.6):
    n = noise(d); t = T(d) / d; e = np.where(t < peak, (t / peak) ** 2.2, ((1 - t) / (1 - peak)) ** 1.6); out = np.zeros(len(n)); c = np.interp(t, [0, peak, 1], [0, 1, 0.35]); bands = np.geomspace(lo, hi, 7)
    for i, f in enumerate(bands): out += filt(n, 'band', [f * 0.8, min(f * 1.25, 20000)]) * np.exp(-((c * 6 - i) / 1.3) ** 2)
    return out * e
def pop(f=420, up=2.4, d=0.085): t = T(d); return np.sin(TAU * np.cumsum(f * (1 + (up - 1) * (t / d) ** 0.7)) / SR) * np.exp(-t * 26) * ease(len(t), 0.0015)
def thud(g=1.0, f=62): d = 0.3; t = T(d); return soft((sweep(f * 2.4, f, d, 30) * np.exp(-t * 13) + filt(noise(d), 'low', 900) * np.exp(-t * 38) * 1.5) * 1.5 * g)
def clunk(): d = 0.42; t = T(d); a = filt(noise(d), 'band', [1500, 6500]) * np.exp(-t * 260) * 1.2; b = np.roll(a, int(0.034 * SR)) * 0.8; m = sum(np.sin(TAU * f * t) * np.exp(-t * k) * g for f, k, g in ((172, 20, .7), (431, 34, .35), (905, 46, .2))); return a + b + np.roll(m, int(0.034 * SR)) * 0.8
def ding(m, d=1.4): return bell(m, d, 1.1, 2.76) * 0.8 + bell(m + 12, d, 0.5, 2) * 0.25
def tick(f=2600, d=0.02): return filt(noise(d), 'band', [f * 0.7, f * 1.5]) * env(d, 0.0004, 230)
def boing(f=170, d=0.32): t = T(d); return np.sin(TAU * np.cumsum(f * (1 + 1.5 * (t / d)) * (1 + 0.10 * np.sin(TAU * 17 * t))) / SR) * np.exp(-t * 7.5) * ease(len(t), 0.004)
def snap_(): d = 0.16; t = T(d); return (filt(noise(d), 'band', [1500, 3400], 3) * np.exp(-t * 85) * 2.6 + np.sin(TAU * 1850 * t) * np.exp(-t * 120) * 0.8 + filt(noise(d), 'high', 5000) * np.exp(-t * 260) * 0.8)
def riser(d): t = T(d); u = t / d; n = noise(d); return (filt(n, 'band', [700, 2600]) * (1 - u) + filt(n, 'high', 3200) * u) * u ** 2.4 + 0.22 * np.sin(TAU * np.cumsum(180 * 2 ** (u * 2.6)) / SR) * u ** 2
def cloth(d=0.5): t = T(d); m = filt(noise(d), 'low', 14); m = np.abs(m) / np.abs(m).max(); return filt(noise(d), 'band', [500, 4200]) * m * np.sin(np.clip(t / d, 0, 1) * np.pi)
def shimmer(d=0.7, seed=3): r = np.random.default_rng(seed); o = np.zeros(int((d + 0.8) * SR)); [o.__iadd__(np.pad(bell(int(m), 0.6, 0.6, 2) * 0.13, (int(s * SR), 0))[:len(o)] if int(s * SR) + int(0.6 * SR) >= len(o) else np.pad(bell(int(m), 0.6, 0.6, 2) * 0.13, (int(s * SR), len(o) - int(s * SR) - int(0.6 * SR)))) for s, m in zip(np.sort(r.random(12)) * d, r.choice([87, 91, 94, 96, 99, 103], 12))]; return o

W = whoosh; P = lambda t, x, g=0.4, p=0.0: put(fx, x, t, g, p)
P(0.5, clunk(), 0.62); P(2.5, tick(1900, .03), .5); P(2.5, sweep(980, 620, .12, 14) * env(.12, .01, 22), .09); P(2.78, tick(1200, .03), .35)
P(3.92, W(1.15, 160, 2600, .55), .5); P(5.36, W(.3), .3, .5); P(5.5, pop(230, 2.8, .12), .5, .4); P(6.62, sweep(190, 110, .3, 5) * env(.3, .02, 9), .22, .4)
P(7.0, riser(.94), .55); P(7.9, snap_(), .95); put(big, snap_(), 7.9, .5); P(8.0, boom(1.8), .62); P(8.0, crash(), .34); P(8.0, W(.4, 900, 9000, .05), .4)
P(8.5, pop(380), .5, -.2); P(8.64, pop(520), .5, .2); P(8.86, tick(3000), .2); P(9.0, thud(1, 70), .5); P(8.95, W(.45, 500, 7000, .3), .42); P(9.0, boing(210, .4), .3); P(9.1, shimmer(.3, 5), .5); P(9.42, tick(1400, .03), .3)
P(9.98, W(.35), .28, -.3); [P(10.04 + i * .06, tick(3800), .13, -.6 + i * .2) for i in range(8)]; [P(10.5 + i * .125 + .07, thud(.9, 74 + i * 9), .42, .1 + i * .12) for i in range(4)]; [P(10.5 + i * .125 + .07, pop(300 + i * 70, 1.7, .06), .28, .1 + i * .12) for i in range(4)]; P(11.25, boing(300, .25), .2, -.4)
[(P(12 + i * .125 - .05, W(.24, 500, 6000, .5), .36, (-1) ** (i + 1) * .7), P(12.1 + i * .125, thud(.8, 80), .32)) for i in range(4)]
P(13.96, W(.3), .4); P(14.04, thud(1.1, 58), .55); P(14.96, W(.36, 600, 8000, .3), .42); P(15.0, thud(1.1, 66), .5); P(15.02, pop(260, 2.2, .1), .4)
[(P(16 + i * .25, thud(1, 60 + i * 6), .5, x), P(16 + i * .25 - .16, W(.2, 700, 5000, .8), .22, x)) for i, x in enumerate((-.4, 0, .35, .6))]; P(16.78, W(.3), .3); P(17.02, ding(87, 1), .16)
_p = T(1.36); _w = 10.5 * _p; P(18.02, filt(noise(1.36), 'band', [1700, 5600]) * (0.25 + np.abs(np.cos(_w)) ** 0.7) * (0.6 + 0.4 * np.abs(filt(noise(1.36), 'low', 60)) * 9) * ease(len(_p), .03), .22, .2); P(19.3, W(.34), .24, .5)
P(19.74, W(.42, 700, 9000, .5), .36); P(19.82, shimmer(.3, 6), .42); P(20.1, filt(noise(1.7), 'band', [90, 420]) * ease(int(1.7 * SR), .25), .16)
P(21.74, W(.42, 700, 9000, .5), .4); P(21.82, shimmer(.35, 7), .5); P(22.36, ding(91, 1.2), .2); P(22.4, pop(600, 1.8), .24); P(22.55, boing(240, .36), .3); P(22.78, pop(330, 2.6, .1), .52, -.4); P(23.4, riser(.6), .28)
P(24.0, crash(1.6), .2); [(P(24 + i * .25, pop(300 + 46 * i, 2.1, .075), .42, (-1) ** i * .25), P(24 + i * .25, tick(2400), .28)) for i in range(8)]
[P(26 + i * .07, boing(200 + i * 34, .24), .22, -.7 + i * .28) for i in range(6)]; P(27.5, W(.4), .25); [P(27.5 + i * .02, boing(260 + i * 40, .3), .13, -.6 + i * .24) for i in range(6)]
P(28.0, boom(1.6), .4); P(28.24, thud(1.3, 50), .7); [(P(28.75 + k * .25 - .22, W(.26), .26, 0), P(28.75 + k * .25, tick(1500, .035), .5, -.6), P(28.75 + k * .25 + .02, tick(1500, .035), .5, .6), P(28.75 + k * .25, ding(75 + k * 4, .7), .1)) for k in range(3)]
P(30.1, ding(84, .9), .3, -.5); P(30.22, ding(91, 1.1), .3, -.5); P(30.55, shimmer(.35, 8), .24); P(31.0, boing(230, .3), .2); P(31.5, tick(2200), .3); P(31.62, tick(2600), .25)
P(32.05, shimmer(.35, 9), .2, -.4); P(32.52, pop(360, 2.4), .48, -.5); P(32.6, ding(86, .8), .2, -.5); P(32.55, shimmer(.35, 10), .2, .4); P(33.02, pop(430, 2.4), .48, .5); [P(33.06 + i * .035, tick(3400), .2, .5) for i in range(7)]; P(33.6, pop(300, 2.2), .36, .4); P(33.75, riser(.7), .3)
P(34.46, tick(1700, .03), .85); P(34.5, thud(1.1, 56), .55); [P(34.52 + d, ding(m, 1.3), g, .3) for d, m, g in ((0, 96, .24), (.07, 100, .24), (.09, 103, .16))]; P(34.52, filt(noise(.5), 'band', [3000, 9000]) * env(.5, .001, 9) * (.5 + .5 * np.sign(np.sin(TAU * 34 * T(.5)))), .16, .3); P(34.5, crash(1.6), .24); P(34.5, pop(150, 3.4, .16), .5)
[(P(35 + i * .25, ding(m, .8), .2, x), P(35 + i * .25, pop(420 + 60 * i), .26, x)) for i, (m, x) in enumerate(((87, .6), (91, -.6), (94, .4)))]
P(35.86, W(.36), .34, .4); P(37.8, W(.44, 400, 6000, .5), .42, .3); P(39.8, W(.44, 400, 6000, .5), .42, .3); P(36.1, tick(2800), .2); P(41.0, boing(190, .34), .24, .4)
P(41.97, filt(noise(.1), 'low', 1500) * env(.1, .001, 40), .3); P(42.05, clunk(), .62); P(43.42, sweep(900, 500, .14, 12) * env(.14, .01, 18), .1); P(43.42, tick(1300, .03), .5); P(43.55, W(.3, 200, 1800, .7), .3); P(43.9, thud(.8, 90), .5); P(43.93, tick(900, .05), .5)
P(43.72, riser(.28), .3); P(44.0, boom(2.4), .85); P(44.0, crash(3), .46); P(44.0, W(.5, 900, 9000, .05), .4); P(44.22, thud(1, 64), .4); [P(44.12 + i * .09, pop(280 + 60 * i), .28, x) for i, x in enumerate((-.4, -.6, .4, .6))]; P(44.05, shimmer(1.1, 11), .4); P(46.0, crash(1.6), .16)
[P(47 + i * .05, pop(320 + 60 * i, 2, .07), .32, -.7 + i * .28) for i in range(6)]; P(47.12, ding(91, 1), .16); P(47.7, W(.34), .3)
P(48.92, W(.45, 500, 7000, .35), .44); P(49.0, thud(1.1, 56), .5); P(49.86, W(.24), .25)
P(50.06, clunk(), .6); P(50.0, crash(2.4), .2); P(50.5, cloth(.6), .55, .4); P(52.0, cloth(.6), .55, .4); P(52.5, thud(.8, 60), .4, -.3); [P(52.5 + i * .09, ding(m, 1.5), .2, -.4 + i * .15) for i, m in enumerate((75, 79, 82, 87))]; P(52.5, shimmer(.6, 12), .34, -.3); P(53.5, cloth(.6), .5, .4); P(54.72, cloth(.5), .42, .4)
P(55.5, clunk(), .62)

# ——— Mix ———
duck = np.ones(N, np.float32); td = T(0.36); shape = 1 - np.exp(-((td / 0.17) ** 2.0)); shape = shape / shape[-1]
for t, g in kick_at: i = int(t * SR); n = min(len(shape), N - i); duck[i:i + n] = np.minimum(duck[i:i + n], 1 - (1 - shape[:n]) * 0.72 * g)
D = duck[:, None]; D2 = (0.45 + 0.55 * duck)[:, None]
bass = filt(bass, 'high', 70, 2) * D; sub = filt(sub, 'low', 180, 2) * D
stabs = filt(stabs, 'high', 170, 2) * D; lead = filt(lead, 'high', 260, 2) * D2; pads = filt(pads, 'high', 180, 2) * D2; drums = filt(drums, 'high', 140, 2)
# The tune gets a dotted echo
echo = buf()
for k in range(1, 5): n = int(k * 3 * S * SR); echo[n:] += lead[:-n][:, ::(-1 if k % 2 else 1)] * 0.34 ** k
echo = filt(echo, 'high', 500, 1)
mix = kicks * .56 + drums * 1.25 + bass * 1.0 + sub * .5 + stabs * 2.1 + lead * 1.75 + echo * 1.3 + pads * 2.2
mix += wet(stabs, PLATE) * .42 + wet(lead, HALL) * .42 + wet(pads, HALL) * .6 + wet(drums, PLATE) * .13
# Nothing plays over the plain card, and the band stops dead before it
gate = np.interp(np.arange(N) / SR, [0, 7.95, 7.96, 41.97, 42.0, 43.985, 43.99, 54.4, 55.5, 55.62], [0, 0, 1, 1, 0, 0, 1, 1, .5, 0])[:, None].astype(np.float32)
mix = mix * gate; mix += filt(mix, 'high', 1900, 1) * .5   # a little air
fxw = wet(fx, SMALL) * .16 + wet(fx, HALL) * .10; total = mix + small + fx * .92 + fxw + wet(big, HALL) * .5
total = filt(total, 'high', 28, 2)
# A little glue, then a ceiling it can not go over
p = np.sqrt(sosfiltfilt(butter(1, 9 / (SR / 2), output='sos'), (total ** 2).mean(1)).clip(1e-9)); thr = 0.17; comp = np.where(p > thr, (p / thr) ** -0.34, 1.0); total = total * comp[:, None].astype(np.float32)
total = total[:int(LONG * SR)]; total[-int(.05 * SR):] *= np.linspace(1, 0, int(.05 * SR))[:, None]; total[:200] *= np.linspace(0, 1, 200)[:, None]
def limit(x, ceil=0.84, look=0.004):
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    n = int(look * SR); k = maximum_filter1d(np.abs(resample_poly(x, 2, 1, axis=0)).max(1).reshape(-1, 2).max(1)[:len(x)], 2 * n + 1); g = np.minimum(1, ceil / np.maximum(k, 1e-6)); r = g.copy(); a = np.exp(-1 / (0.09 * SR)); cur = 1.0
    for i in range(len(r)): cur = min(g[i], cur * a + g[i] * (1 - a)); r[i] = cur
    return (x * uniform_filter1d(r, n)[:, None]).astype(np.float32)
gain = float(os.environ.get('GAIN', '0.6')); total = limit(soft(total * gain, 0.55))
wavfile.write(OUT, SR, (total * 32767).astype(np.int16)); print('peak', float(np.abs(total).max()))
if os.environ.get('STEMS'):
    for k, v in dict(kicks=kicks, drums=drums, bass=bass, sub=sub, stabs=stabs, lead=lead, pads=pads, small=small, fx=fx).items(): print(k, *(f'{20 * np.log10(np.sqrt((v[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-6):.0f}' for a, b in ((1, 6), (8, 16), (18, 22), (24, 28), (28, 34), (36, 42), (44, 48), (50, 55))))
