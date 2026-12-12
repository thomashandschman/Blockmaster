#!/usr/bin/env python3
"""BLOCKMASTER Soundpaket "Wolkenland" – alle Klänge werden hier von Grund auf synthetisiert
(Modalsynthese + gefiltertes Rauschen + Granulat), keine Samples, keine Fremdaufnahmen.

Aufruf:  python3 tools/make_sounds.py   (braucht numpy und ffmpeg mit libmp3lame)
Ausgabe: assets/sfx/*.mp3 und assets/music/ambient.mp3
"""
import os, subprocess, tempfile, wave
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rng = np.random.default_rng(20261212)


def t(d):
    return np.arange(int(SR * d)) / SR


def band(x, lo, hi, soft=0.15):
    """Bandpass im Frequenzbereich mit weichen Flanken."""
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    m = np.ones_like(f)
    if lo:
        m *= 1 / (1 + np.exp(-(f - lo) / (lo * soft)))
    if hi:
        m *= 1 / (1 + np.exp((f - hi) / (hi * soft)))
    return np.fft.irfft(X * m, n)


def env(n, a=0.002, d=0.1, curve=1.0):
    tt = np.arange(n) / SR
    e = np.minimum(1, tt / max(a, 1e-4)) * np.exp(-np.maximum(0, tt - a) / d) ** curve
    return e


def noise(d):
    return rng.uniform(-1, 1, int(SR * d))


def modal(d, modes, strike=0.0005):
    """Summe gedämpfter Sinusmoden: (freq, amp, decay)."""
    tt = t(d)
    y = np.zeros_like(tt)
    for f, a, dec in modes:
        f = f * (1 + rng.uniform(-0.02, 0.02))
        y += a * np.sin(2 * np.pi * f * tt + rng.uniform(0, 6.28)) * np.exp(-tt / dec)
    return y * np.minimum(1, tt / strike)


def grains(d, count, grain_d, lo, hi, spread=1.0, decay=None):
    out = np.zeros(int(SR * d))
    for i in range(count):
        g = band(noise(grain_d), lo, hi) * env(int(SR * grain_d), 0.001, grain_d / 3)
        pos = int(rng.uniform(0, 1) ** spread * (len(out) - len(g)))
        amp = rng.uniform(0.4, 1.0) * (np.exp(-pos / SR / decay) if decay else 1)
        out[pos:pos + len(g)] += g * amp
    return out


def reverb(x, size=0.25, mix=0.15, lo=200, hi=6000):
    ir = band(noise(size), lo, hi) * np.exp(-t(size) / (size / 5))
    y = np.convolve(x, ir)
    y = y / (np.max(np.abs(y)) + 1e-9) * np.max(np.abs(x))
    x2 = np.concatenate([x, np.zeros(len(y) - len(x))])
    return (1 - mix) * x2 + mix * y


def finish(x, peak=0.85, fade=0.01):
    x = x - np.mean(x)
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    n = int(SR * fade)
    if len(x) > n:
        x[-n:] *= np.linspace(1, 0, n)
    # Stille am Ende abschneiden
    nz = np.where(np.abs(x) > 0.002)[0]
    return x[: nz[-1] + 1] if len(nz) else x


def write_audio(path, x, q=5, loop=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        with wave.open(tmp.name, "wb") as w:
            w.setnchannels(1 if pcm.ndim == 1 else pcm.shape[1])
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp.name, "-c:a", "libmp3lame", "-q:a", str(q), path], check=True)
        os.unlink(tmp.name)


# ---------- Materialklänge ----------
def dig_soft():
    x = grains(0.16, 22, 0.012, 250, 2200, 1.6, 0.06)
    x += 0.5 * band(noise(0.16), 120, 600) * env(int(SR * 0.16), 0.003, 0.04)
    return finish(reverb(x, 0.12, 0.08))


def dig_stone():
    x = modal(0.18, [(1180, 1, 0.03), (2730, 0.6, 0.02), (4150, 0.4, 0.012), (610, 0.5, 0.04)])
    x += 0.8 * band(noise(0.18), 1500, 7000) * env(int(SR * 0.18), 0.0005, 0.015)
    x += 0.4 * grains(0.18, 8, 0.006, 2000, 6000, 1.5, 0.05)
    return finish(reverb(x, 0.2, 0.12))


def dig_wood():
    x = modal(0.2, [(190, 1, 0.05), (430, 0.7, 0.035), (770, 0.45, 0.025), (1310, 0.25, 0.015)])
    x += 0.5 * band(noise(0.2), 300, 2500) * env(int(SR * 0.2), 0.001, 0.02)
    return finish(reverb(x, 0.15, 0.1))


def dig_glass():
    x = modal(0.3, [(2630, 1, 0.08), (3910, 0.7, 0.06), (5480, 0.5, 0.04), (7020, 0.3, 0.03)])
    x += 0.3 * band(noise(0.3), 4000, 12000) * env(int(SR * 0.3), 0.0005, 0.01)
    return finish(reverb(x, 0.3, 0.15, 1000, 10000), 0.7)


def dig_plant():
    x = band(noise(0.22), 1200, 7000) * env(int(SR * 0.22), 0.02, 0.06)
    am = 0.6 + 0.4 * np.sin(2 * np.pi * 37 * t(0.22) + rng.uniform(0, 6))
    x = x * am + 0.5 * grains(0.22, 10, 0.008, 1500, 6000, 1.2, 0.1)
    return finish(x, 0.7)


def brk(kind):
    if kind == "soft":
        x = grains(0.4, 60, 0.015, 180, 2000, 2.0, 0.12)
        x += 0.7 * band(noise(0.4), 80, 500) * env(int(SR * 0.4), 0.003, 0.08)
    elif kind == "stone":
        x = grains(0.45, 30, 0.02, 800, 6000, 1.8, 0.12)
        for k in range(5):
            o = int(SR * rng.uniform(0, 0.25))
            m = modal(0.15, [(rng.uniform(900, 2400), 1, 0.02), (rng.uniform(2500, 4500), 0.5, 0.012)])
            x[o:o + len(m)] += m * rng.uniform(0.3, 0.8)
        x += 0.6 * band(noise(0.45), 60, 300) * env(int(SR * 0.45), 0.002, 0.07)
    elif kind == "wood":
        x = np.zeros(int(SR * 0.45))
        for k in range(4):
            o = int(SR * k * rng.uniform(0.05, 0.09))
            m = modal(0.2, [(rng.uniform(160, 260), 1, 0.05), (rng.uniform(380, 520), 0.6, 0.03), (rng.uniform(800, 1100), 0.3, 0.02)])
            x[o:o + len(m)] += m * (1 - k * 0.2)
        x += 0.4 * grains(0.45, 20, 0.01, 600, 4000, 1.6, 0.1)
    elif kind == "glass":
        x = band(noise(0.6), 3000, 14000) * env(int(SR * 0.6), 0.001, 0.05)
        for k in range(9):
            o = int(SR * rng.uniform(0, 0.35))
            m = modal(0.2, [(rng.uniform(2500, 7000), 1, 0.05), (rng.uniform(5000, 10000), 0.5, 0.03)])
            x[o:o + len(m)] += m * rng.uniform(0.2, 0.6)
    else:  # plant
        x = band(noise(0.35), 1000, 8000) * env(int(SR * 0.35), 0.005, 0.08)
        x += 0.6 * grains(0.35, 25, 0.008, 1500, 6000, 1.4, 0.12)
    return finish(reverb(x, 0.25, 0.12))


def place():
    tt = t(0.16)
    f = 140 * np.exp(-tt / 0.03) + 70
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(tt), 0.001, 0.05)
    x += 0.5 * band(noise(0.16), 200, 1800) * env(len(tt), 0.0005, 0.012)
    x += 0.3 * modal(0.16, [(520, 1, 0.025), (1240, 0.5, 0.015)])
    return finish(reverb(x, 0.12, 0.1))


def step(kind, seed):
    global rng
    rng = np.random.default_rng(seed)
    if kind == "grass":
        x = band(noise(0.16), 900, 6000) * env(int(SR * 0.16), 0.012, 0.04)
        x += 0.5 * grains(0.16, 12, 0.006, 1200, 5000, 1.3, 0.06)
        x += 0.4 * band(noise(0.16), 80, 300) * env(int(SR * 0.16), 0.002, 0.02)
    elif kind == "stone":
        x = band(noise(0.12), 1500, 6000) * env(int(SR * 0.12), 0.0005, 0.008)
        x += 0.6 * modal(0.12, [(rng.uniform(320, 420), 1, 0.015), (rng.uniform(900, 1100), 0.4, 0.01)])
        x += 0.6 * band(noise(0.12), 60, 250) * env(int(SR * 0.12), 0.001, 0.02)
    elif kind == "wood":
        x = modal(0.18, [(rng.uniform(140, 180), 1, 0.04), (rng.uniform(330, 400), 0.6, 0.025), (rng.uniform(700, 820), 0.3, 0.015)])
        x += 0.3 * band(noise(0.18), 800, 4000) * env(int(SR * 0.18), 0.0005, 0.008)
    elif kind == "snow":
        x = grains(0.2, 40, 0.004, 700, 5000, 0.8, 0.12) * env(int(SR * 0.2), 0.03, 0.08)
        x += 0.4 * band(noise(0.2), 100, 500) * env(int(SR * 0.2), 0.02, 0.05)
    else:  # sand
        x = band(noise(0.18), 2000, 9000) * env(int(SR * 0.18), 0.02, 0.05)
        x += 0.3 * grains(0.18, 25, 0.003, 3000, 8000, 1.0, 0.1)
    return finish(reverb(x, 0.1, 0.06), 0.6)


def ui_click():
    tt = t(0.07)
    f = 1100 * np.exp(-tt / 0.02) + 650
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(tt), 0.0008, 0.018)
    x += 0.25 * band(noise(0.07), 2000, 8000) * env(len(tt), 0.0003, 0.003)
    return finish(x, 0.6)


def pluck(freq, d=0.6, bright=1.0):
    # weicher Holz-Marimba-Ton (eigenes Modalspektrum 1 : 3.93 : 9.2)
    return modal(d, [(freq, 1, 0.35 * bright), (freq * 3.93, 0.35 * bright, 0.08), (freq * 9.2, 0.1 * bright, 0.03)], 0.002)


def ui_open():
    x = np.zeros(int(SR * 0.6))
    for i, f in enumerate([523.25, 783.99]):
        p = pluck(f, 0.5)
        o = int(SR * 0.07 * i)
        x[o:o + len(p)] += p
    return finish(reverb(x, 0.4, 0.2), 0.6)


def ui_close():
    x = np.zeros(int(SR * 0.6))
    for i, f in enumerate([783.99, 523.25]):
        p = pluck(f, 0.5)
        o = int(SR * 0.07 * i)
        x[o:o + len(p)] += p
    return finish(reverb(x, 0.4, 0.2), 0.5)


def splash():
    x = band(noise(0.7), 300, 5000) * env(int(SR * 0.7), 0.01, 0.15)
    x += 0.5 * grains(0.7, 40, 0.02, 600, 3000, 1.5, 0.25)
    for k in range(6):  # Bläschen
        o = int(SR * rng.uniform(0.1, 0.5))
        tt = t(0.05)
        f = rng.uniform(500, 1100) * (1 + tt * 18)
        b = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(tt), 0.002, 0.015)
        x[o:o + len(b)] += 0.3 * b
    return finish(reverb(x, 0.3, 0.15))


# ---------- Ambient-Musik: generative, nahtlos loopende Komposition ----------
def ambient(seconds=64.0):
    n = int(SR * seconds)
    tt = np.arange(n) / SR
    L = np.zeros(n)
    R = np.zeros(n)
    # Akkordfolge in D-Dur-Pentatonik-Farben, je 16 s: Dmaj9, Bm11, Gmaj7(#11), Asus2
    chords = [[146.83, 220.0, 277.18, 329.63, 440.0], [123.47, 185.0, 246.94, 293.66, 369.99],
              [98.0, 146.83, 246.94, 277.18, 369.99], [110.0, 164.81, 246.94, 329.63, 493.88]]
    seg = seconds / len(chords)
    for ci, ch in enumerate(chords):
        # Hüllkurve über das Segment, zirkulär (Loop-sicher) mit Überblendung
        c = (ci + 0.5) * seg
        dist = np.minimum(np.abs(tt - c), seconds - np.abs(tt - c))
        e = np.clip(1.15 - dist / (seg * 0.75), 0, 1) ** 1.5
        for k, f in enumerate(ch):
            # Frequenzen auf ganze Zyklen pro Loop runden → nahtlos
            for det, pan in ((-0.9, 0.3), (0.9, 0.7)):
                fr = round((f + det * 0.15) * seconds) / seconds
                lfo = 0.75 + 0.25 * np.sin(2 * np.pi * (k + 1) / seconds * tt * 2 + k)
                s = (np.sin(2 * np.pi * fr * tt) + 0.18 * np.sin(4 * np.pi * fr * tt)) * e * lfo * (0.11 if k == 0 else 0.07)
                L += s * (1 - pan)
                R += s * pan
    # Marimba-Melodie aus der Pentatonik, zufällig aber reproduzierbar
    scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99]
    beat = 60 / 72
    pos = 0.0
    idx = 3
    melody_rng = np.random.default_rng(7)
    while pos < seconds - 1.5:
        if melody_rng.random() < 0.62:
            idx = int(np.clip(idx + melody_rng.choice([-2, -1, 1, 2, 0]), 0, len(scale) - 1))
            p = pluck(scale[idx], 2.4, 0.7) * melody_rng.uniform(0.18, 0.3)
            o = int(SR * pos)
            pan = melody_rng.uniform(0.3, 0.7)
            end = min(n, o + len(p))
            L[o:end] += p[: end - o] * (1 - pan)
            R[o:end] += p[: end - o] * pan
        pos += beat * melody_rng.choice([1, 1, 2, 0.5])

    # zirkulärer Hall (Loop-sicher): FFT-Faltung mit Umlauf
    def circ_reverb(x, size=3.5):
        ir = np.zeros(n)
        m = int(SR * size)
        ir[:m] = band(noise(size), 200, 5000) * np.exp(-t(size) / (size / 6))
        ir[0] = 0
        y = np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(ir), n)
        return x + 0.35 * y / (np.max(np.abs(y)) + 1e-9) * np.max(np.abs(x))

    L, R = circ_reverb(L), circ_reverb(R)
    st = np.stack([L, R], 1)
    st = st / np.max(np.abs(st)) * 0.6
    return st


def main():
    sfx = os.path.join(ROOT, "assets", "sfx")
    out = {
        "dig_soft": dig_soft(), "dig_stone": dig_stone(), "dig_wood": dig_wood(), "dig_glass": dig_glass(), "dig_plant": dig_plant(),
        "break_soft": brk("soft"), "break_stone": brk("stone"), "break_wood": brk("wood"), "break_glass": brk("glass"), "break_plant": brk("plant"),
        "place": place(), "ui_click": ui_click(), "ui_open": ui_open(), "ui_close": ui_close(), "splash": splash(),
    }
    for kind in ["grass", "stone", "wood", "snow", "sand"]:
        for v in range(3):
            out[f"step_{kind}_{v + 1}"] = step(kind, 1000 + v * 17 + len(kind))
    for name, x in out.items():
        write_audio(os.path.join(sfx, name + ".mp3"), x)
    write_audio(os.path.join(ROOT, "assets", "music", "ambient.mp3"), ambient(), q=6)
    print("ok:", len(out), "Effekte + 1 Musikloop")


if __name__ == "__main__":
    main()
