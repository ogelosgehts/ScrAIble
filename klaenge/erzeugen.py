# Schneidet die Geräusche in diesem Ordner: python3 klaenge/erzeugen.py (braucht numpy und ffmpeg).
# Nur nötig, wenn sie anders klingen sollen. Alles sind echte Aufnahmen von freesound.org, sämtlich CC0 (gemeinfrei).
import os
import subprocess
import tempfile
import numpy as np

ORT = os.path.dirname(os.path.abspath(__file__))
RATE = 44100
AUFNAHMEN = {  # Nummer: (Ordner bei freesound, wer, was)
    555190: ("555/555190_2940947", "taure", "Spielsteine aus Holz, in der Schachtel und auf dem Brett"),
    569788: ("569/569788_2940947", "taure", "mit einem Spielstein aus Holz aufs Brett tippen"),
    570296: ("570/570296_12842882", "merle0092", "Knöchel auf Holz"),
    801350: ("801/801350_17217022", "Alnotreally", "Schachfigur schiebt sich über das Brett"),
    554561: ("554/554561_456862", "dynamique", "Stoff reiben und ziehen"),
    444676: ("444/444676_5357386", "AO-SoundPawz", "Bleistift auf Papier"),
    46631: ("46/46631_326544", "123jorre456", "Papier rutscht über den Tisch"),
}

# Je Klang: Aufnahme, Dauer in s, Bereich in Hz, Stellen in s. "Schläge" behalten ihren harten Anfang, "Flächen" blenden weich ein.
SCHLAEGE = {
    # Ein Stein setzt auf dem Brett auf
    "klack": (555190, 0.17, (110, 9000), [87.106, 91.931, 93.685, 101.847, 104.054, 111.447, 113.267, 116.844, 118.449]),
    # Stein stößt an Stein oder an den Rand seines Felds: kleiner, heller, kürzer
    "klick": (555190, 0.09, (350, 6500), [54.388, 72.906, 85.430, 97.618, 113.861, 115.655, 118.157]),
    # Finger tippt auf einen liegenden Stein
    "tupf": (569788, 0.12, (110, 5000), [2.860, 3.191, 3.510, 16.008, 17.754, 20.324, 23.578]),
    "klopf": (570296, 0.2, (70, 5000), [0.223, 1.814, 3.271, 4.949]),
}
FLAECHEN = {
    # Viele Steine zusammen im Beutel, vom Stoff gedämpft
    "rasseln": (555190, 0.5, (130, 3200), [6.0, 14.6, 15.0, 30.0, 31.5]),
    "gleiten": (801350, 0.24, (200, 4500), [0.97]),
    "rascheln": (554561, 0.42, (180, 3800), [1.15, 3.45, 5.8, 8.35]),
    "graphit": (444676, 1.5, (400, 4200), [6.9, 14.05]),
    "blatt": (46631, 0.36, (300, 4500), [0.28, 1.98, 5.75]),
}


def laden(nr, ordner):
    pfad = os.path.join(ordner, f"{nr}.mp3")
    subprocess.run(["curl", "-sfL", "-m", "60", "-o", pfad, f"https://cdn.freesound.org/previews/{AUFNAHMEN[nr][0]}-hq.mp3"], check=True)
    roh = subprocess.run(["ffmpeg", "-v", "error", "-i", pfad, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(roh, np.float32).astype(float)


def band(x, unten, oben):
    """Bandpass ohne Phasenverschiebung, die Schläge bleiben hart."""
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    f[0] = 1e-3
    return np.fft.irfft(np.fft.rfft(x) / np.sqrt(1 + (unten / f) ** 6) / np.sqrt(1 + (f / oben) ** 8), len(x))


def rand(n, ein, aus):
    h = np.ones(n)
    a, b = int(ein * RATE), int(aus * RATE)
    h[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    h[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return h


def schneiden(x, ab, dauer, grenzen, schlag):
    vor = 0.05
    i = int((ab - vor) * RATE)
    y = band(x[i:i + int((dauer + 2 * vor) * RATE)], *grenzen)
    if schlag:  # genau am Anschlag beginnen, damit Bild und Ton zusammenpassen
        nah = np.abs(y[: int((vor + 0.02) * RATE)])
        start = int(np.argmax(nah > 0.2 * nah.max())) - int(0.001 * RATE)
        y = y[start:start + int(dauer * RATE)] * rand(int(dauer * RATE), 0.0005, dauer * 0.6)
    else:
        start = int(vor * RATE)
        y = y[start:start + int(dauer * RATE)] * rand(int(dauer * RATE), 0.03 if dauer > 1 else dauer * 0.2, 0.03 if dauer > 1 else dauer * 0.45)
    return y / np.abs(y).max() * 0.9


def erzeugen():
    # Am Anfang steht ein einzelner Knacks. An ihm erkennt ton.js, wie viel Stille der Browser beim Entpacken davorsetzt.
    marke = np.zeros(int(0.15 * RATE))
    marke[int(0.05 * RATE):][:22] = 0.95
    teile, liste, t = [marke], {}, len(marke) / RATE
    with tempfile.TemporaryDirectory() as ordner:
        quellen = {nr: laden(nr, ordner) for nr in AUFNAHMEN}
    for gruppe, schlag in ((SCHLAEGE, True), (FLAECHEN, False)):
        for name, (nr, dauer, grenzen, stellen) in gruppe.items():
            liste[name] = []
            for ab in stellen:
                y = schneiden(quellen[nr], ab, dauer, grenzen, schlag)
                liste[name].append([round(t, 4), dauer])
                teile += [y, np.zeros(int(0.04 * RATE))]
                t += (len(y) + int(0.04 * RATE)) / RATE
    alles = np.concatenate(teile)
    ziel = os.path.join(ORT, "klaenge.mp3")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-b:a", "112k", "-map_metadata", "-1", ziel],
                   input=alles.astype(np.float32).tobytes(), check=True)
    with open(os.path.join(ORT, "liste.js"), "w") as f:
        f.write("// Erzeugt von erzeugen.py: wo in klaenge.mp3 welches Geräusch liegt, je [Anfang, Dauer] in Sekunden.\n")
        f.write("export const MARKE = 0.05;\nexport const LISTE = {\n")
        f.write(",\n".join(f"  {name}: {werte}" for name, werte in liste.items()) + "\n};\n")
    print(round(t, 1), "s", os.path.getsize(ziel) // 1024, "KB")


if __name__ == "__main__":
    erzeugen()
