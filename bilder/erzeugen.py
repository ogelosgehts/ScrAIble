# Erzeugt Papier, Pappe, Graphit und Leinen in diesem Ordner: python3 bilder/erzeugen.py (braucht numpy und Pillow).
# Die Hölzer (tisch, birke, nuss, stein) und die Otter stammen aus einem Bildgenerator, siehe README.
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
