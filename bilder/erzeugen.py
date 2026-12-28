# Erzeugt die Oberflächen in diesem Ordner: python3 bilder/erzeugen.py (braucht numpy und Pillow).
# Nur nötig, wenn sie anders aussehen sollen. Alle Bilder lassen sich nahtlos aneinanderlegen.
import os
import numpy as np
from PIL import Image

ORT = os.path.dirname(os.path.abspath(__file__))
zufall = np.random.default_rng(7)


def rauschen(h, b, weite_y, weite_x):
    """Weiches Rauschen von -1 bis 1, das an allen Rändern zu sich selbst passt."""
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.fftfreq(b)[None, :]
    filter_ = np.exp(-2 * np.pi**2 * ((fy * weite_y) ** 2 + (fx * weite_x) ** 2))
    n = np.real(np.fft.ifft2(np.fft.fft2(zufall.standard_normal((h, b))) * filter_))
    n -= n.mean()
    return np.clip(n / (3 * n.std()), -1, 1)


def maserung(h, b, ringe, wellen, laenge):
    """Dunkle Linien in Faserrichtung (waagerecht), dazwischen feine Poren."""
    y = np.arange(h)[:, None] / h
    phase = ringe * y + wellen * rauschen(h, b, h / 7, b / 5) + 0.35 * rauschen(h, b, h / 40, b / 9)
    t = phase % 1.0  # Jahresring: langsam dunkler, dann ein fast harter Rand
    ring = t**3 * np.clip((1 - t) / 0.06, 0, 1)
    ring = ring * (0.65 + 0.35 * rauschen(h, b, 3, laenge))
    faser = np.maximum(0, rauschen(h, b, 0.8, laenge))
    poren = np.maximum(0, rauschen(h, b, 0.7, laenge / 6) - 0.45) * 1.6
    return ring, faser, poren


def speichern(name, farben, guete):
    pfad = os.path.join(ORT, name)
    Image.fromarray(np.uint8(np.clip(farben, 0, 255))).save(pfad, "WEBP", quality=guete, method=6, alpha_quality=guete)
    print(name, os.path.getsize(pfad) // 1024, "KB")


def ueberzug(deckung, farbe):
    """Durchsichtige Schicht in einer Farbe. So passt eine Maserung auf helles wie auf dunkles Holz."""
    bild = np.empty((*deckung.shape, 4))
    bild[..., :3] = farbe
    bild[..., 3] = 255 * np.clip(deckung, 0, 1)
    return bild


# Große Flächen: Tisch, Rahmen, Bänkchen
ring, faser, poren = maserung(768, 1024, 9, 1.5, 70)
speichern("holz.webp", ueberzug(0.30 * ring + 0.22 * faser + 0.35 * poren, (24, 12, 2)), 45)

# Steine: heller Ahorn. Jeder Stein zeigt einen anderen Ausschnitt.
ring, faser, poren = maserung(640, 640, 17, 1.8, 36)
ton = rauschen(640, 640, 45, 60)[..., None]
hell, dunkel = np.array([241, 222, 183]), np.array([205, 172, 118])
menge = np.clip(0.28 + 0.40 * ring + 0.34 * faser + 0.35 * poren, 0, 1)[..., None]
speichern("stein.webp", hell * (1 - menge) + dunkel * menge + ton * 9, 76)

# Papier und Pappe: kaum sichtbare Fasern
fein, grob = rauschen(256, 256, 0.7, 1.1), rauschen(256, 256, 5, 5)
speichern("papier.webp", ueberzug(0.035 + 0.05 * fein + 0.035 * grob, (70, 45, 10)), 30)
speichern("pappe.webp", ueberzug(0.02 + 0.03 * fein + 0.014 * grob, (70, 45, 10)), 30)

# Graphit: deckt gut, nur die Vertiefungen im Papier bleiben hell
korn = rauschen(128, 128, 0.8, 1.2)
speichern("graphit.webp", ueberzug(0.9 - 0.75 * np.maximum(0, korn - 0.05), (52, 50, 50)), 55)

# Leinen: Kette und Schuss im Wechsel, mit dicken und dünnen Fäden
n, faden = 192, 6
y, x = np.mgrid[0:n, 0:n]
oben = ((x // faden + y // faden) % 2).astype(float)
rund = lambda t: np.sin(np.pi * ((t % faden) + 0.5) / faden)
licht = oben * rund(y) + (1 - oben) * rund(x)
dicke = 0.16 * rauschen(n, n, 0.6, 30) + 0.16 * rauschen(n, n, 30, 0.6)
speichern("leinen.webp", ueberzug(0.36 * (1 - licht) + dicke, (40, 26, 8)), 45)
