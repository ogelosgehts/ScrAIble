# Erzeugt die Bilder der Nachlese mit Nano Banana Pro über OpenRouter und stellt sie frei. Braucht numpy, scipy, Pillow.
#   OPENROUTER_API_KEY=… python3 bilder.py malen /tmp/roh heft staunt     kostet etwa 0,14 $ je Bild
#   python3 bilder.py freistellen /tmp/roh heft staunt                    schreibt bilder/otter/heft.webp und so weiter
# Für eine neue Haltung reicht eine Zeile in OTTER. Nur nötig, wenn Bilder dazukommen oder anders aussehen sollen.
import base64, concurrent.futures, io, json, os, sys, urllib.request

ORT = os.path.dirname(os.path.abspath(__file__))
FILZ = [f"{ORT}/../../bilder/otter/{n}.webp" for n in ("winkt", "stein")]
VORLAGE = f"{ORT}/vorlage.webp"  # der Otter mit Stift auf Magenta. Mit ihm als Vorbild wird der Hintergrund gleichmäßig.

GLEICH = """Use the attached reference photos: this is the exact character. Same needle-felted wool river otter toy: same warm brown wool fibres, cream-white muzzle and belly, same head shape, small round ears, glossy black bead eyes, brown felt nose, stitched smile, same proportions, same soft neutral studio light from the upper left, same macro photo realism. Exactly one otter, whole body visible with a generous empty margin on all four sides, nothing cropped. Background exactly like in the last reference photo: one completely flat, evenly saturated pure magenta #FF00FF, like a digital cut-out, no gradient, no vignette, no floor, no shadow, no pink light on the wool. No text except what the pose describes. New pose: """
OTTER = {  # Name: (Format, Haltung)
    "stift": ("3:4", "sitting upright facing the viewer, proudly hugging one oversized classic hexagonal wooden pencil (natural cedar tip, graphite lead, mustard yellow lacquer, small brass ferrule and pink eraser) diagonally in front of its belly with both paws, like a tour guide with a staff. Friendly open smile."),
    "zeigt": ("1:1", "sitting, body turned three-quarter to the viewer's right, stretching one arm out to the right and pointing to the right with a short wooden pencil stub held in the paw, the other paw resting on its belly. It looks towards where it points, curious cheerful face."),
    "gruebelt": ("3:4", "sitting facing the viewer, thinking hard: one paw on its chin, head tilted to the side, looking up to the upper right, comic skewed mouth. A small yellow wooden pencil is tucked behind one ear and lies clearly visible along the side of the head, like a carpenter wears it."),
    "staunt": ("3:4", "sitting facing the viewer, amazed: both paws pressed against its cheeks, mouth open in a small round 'oh', leaning back slightly. No pencil. Leave at least ten percent empty margin above the head and below the feet."),
    "kopfstand": ("3:4", "doing a clumsy headstand: upside down, balancing on the top of its head, both front paws on the ground beside the head, both hind feet and the tail up in the air, body slightly bent, cheerful grin, looking at the viewer. No pencil."),
    "muschel": ("4:3", "floating on its back like a real sea otter, lying horizontally, head on the left and slightly raised, holding one half-open dark blue felt mussel shell on its belly with both paws, delighted greedy face looking at the mussel. No pencil."),
    "heft": ("3:4", "sitting facing the viewer, holding a small open exercise book with both paws in front of the belly and reading in it, eyes looking down into the book, wearing tiny round wire reading glasses. The cover of the book is plain blue cardboard without any writing. No pencil."),
    "denker": ("1:1", "thinking extremely hard, brain overheating: sitting facing the viewer, both paws pressed against its temples, eyes squinting upwards, comically strained face with puffed cheeks. The top of its head is cut open in one clean horizontal line above the ears, like the hinged lid of a cookie jar, and the felt lid with the fur on it is flipped open to the back. The inside of the head is a neat hollow lined with cream felt, cute and toy-like, absolutely no brain, nothing gory. Out of the open head burst chunky light maple wooden letter tiles, each with exactly one bold dark capital letter (A, K, U and one with a question mark), flying upwards in a small fountain, together with two small puffs of white felt steam."),
}

FLACH = """Product photo seen straight from above, soft neutral light. The background must be exactly like in the first reference photo: one completely flat, evenly saturated pure magenta #FF00FF like a digital cut-out, no gradient, no vignette, no shadow at all, no pink reflections on the objects. No text. Ignore the otter in the reference, it only shows the background and the material. """
DINGE = {  # Name: (Format, Auftrag, Vorlagen)
    "stifte": ("4:3", FLACH + "Five short, stubby, very thick jumbo pencils, worn down to stubs, chunky proportions (each about five times as long as thick), lying exactly horizontally, parallel, one below the other with wide equal gaps, sharpened tips pointing to the right, aligned. From top to bottom: 1. graphite pencil with mustard yellow lacquer and dark grey tip, 2. colouring pencil with tomato red lacquer and thick red tip, 3. colouring pencil with deep blue lacquer and thick blue tip, 4. colouring pencil with leaf green lacquer and thick green tip, 5. colouring pencil with dark violet lacquer and thick violet tip. Hexagonal, natural light cedar wood at the sharpened part, matte lacquer with a few tiny scratches, no erasers, no printing.", [VORLAGE]),
    "spaene": ("4:3", FLACH + "A small loose heap of pencil shavings: three curled light cedar wood pencil shavings with thin mustard yellow lacquer edges, a few tiny dark graphite crumbs around them.", [VORLAGE]),
    "klebeband": ("16:9", FLACH + "One short strip of beige paper masking tape, lying exactly horizontally, about four times as long as high, both short ends torn by hand, slightly wrinkled, matte, opaque.", [VORLAGE]),
    "muschel-klein": ("1:1", FLACH + "One single small half-open mussel shell made of needle-felted wool, dark blue outside, light grey blue inside with a small cream felt pearl, cute, chunky, same handcraft style as the mussel in the last reference photo.", [VORLAGE, f"{ORT}/../../bilder/otter/muschel.webp"]),
    "pfote": ("1:1", "A single wet otter paw print, as a soft watercolour stamp: five separate round toe pads with thin webbing hinted between them and one rounded triangular main pad. Pure black and grey ink on a pure white background, slightly uneven like a damp print on paper, centred, wide margin, no text.", []),
    "schraffur": ("1:1", "Dense even hatching drawn with a soft black colouring pencil on white paper with fine paper grain: parallel diagonal strokes from lower left to upper right, slightly irregular, filling the entire image edge to edge with uniform density, some white paper grain shining through. No border, no objects, no text, high contrast scan.", []),
}
SZENE = {  # Bilder mit Hintergrund, nichts wird freigestellt. Der Otter auf der Über-Seite.
    "laptop": ("4:3", """The attached reference photos show the exact character: a needle-felted wool river otter toy with warm brown wool fibres, cream-white muzzle and belly, small round ears, glossy black bead eyes, brown felt nose, stitched smile. Keep it identical. Scene, macro photo realism, everything handmade from felt: the otter floats on calm water made of layered teal and blue needle-felted wool waves, lying on its back like a sea otter, and works on a small laptop resting on its belly. The camera is slightly above and beside its shoulder in a three-quarter view from behind, so that BOTH the otter's face (turned in profile, concentrating happily, with tiny round wire glasses) AND the entire laptop screen are clearly visible. Both wet front paws type on the keyboard, a few glass-like water drops on the paws. The laptop is large relative to the otter and its screen faces the camera, crisp, bright and undistorted. On the screen: charming chunky 16-bit pixel art, big clearly visible square pixels, blue pixel sea, a raft made of five cream wooden letter tiles in one row, each with exactly one dark capital letter, spelling exactly W O R T E, and three little brown pixel otters floating in the water, holding on to the edge of the raft with their paws. No other text anywhere, no user interface, no logo on the laptop. Soft warm studio light from the upper left. The water fills the whole picture edge to edge, otter and laptop completely in frame with some margin.""", FILZ),
}
MASSE = {"zeigt": (None, 600), "muschel": (640, None), "muschel-klein": (200, None), "klebeband": (420, None), "spaene": (320, None)}  # Breite, Höhe


def malen(ordner, name):
    from PIL import Image

    def als_url(pfad):
        im = Image.open(pfad).convert("RGBA")
        weiss, puffer = Image.new("RGBA", im.size, "white"), io.BytesIO()
        weiss.alpha_composite(im)
        weiss.convert("RGB").save(puffer, "PNG")
        return "data:image/png;base64," + base64.b64encode(puffer.getvalue()).decode()

    form, text, vorlagen = (OTTER[name][0], GLEICH + OTTER[name][1], [*FILZ, VORLAGE]) if name in OTTER else (DINGE | SZENE)[name]
    inhalt = [{"type": "text", "text": text}] + [{"type": "image_url", "image_url": {"url": als_url(v)}} for v in vorlagen]
    auftrag = {"model": os.environ.get("MODELL", "google/gemini-3-pro-image"), "messages": [{"role": "user", "content": inhalt}], "modalities": ["image", "text"], "image_config": {"aspect_ratio": form}}
    kopf = {"Content-Type": "application/json", "Authorization": f"Bearer {os.environ.get('OPENROUTER_API_KEY', 'platzhalter')}"}
    try:
        antwort = json.load(urllib.request.urlopen(urllib.request.Request("https://openrouter.ai/api/v1/chat/completions", json.dumps(auftrag).encode(), kopf), timeout=170))
        bild = antwort["choices"][0]["message"]["images"][0]["image_url"]["url"]
    except Exception as e:  # 402 heißt meist nur: zu viele Bilder gleichzeitig. Dann einzeln noch einmal.
        return f"{name}: {e!r} {e.read().decode()[:300] if hasattr(e, 'read') else ''}"
    with open(f"{ordner}/{name}.png", "wb") as f:
        f.write(base64.b64decode(bild.split(",", 1)[1]))
    return f"{name}: fertig, {antwort.get('usage', {}).get('cost')} $"


def frei(pfad, lo=.45, hi=.8, entfaerben=True, kleinteile=.002, dunkles=False):
    """Magenta wird durchsichtig, der rosa Schimmer am Rand verschwindet, lose Krümel fallen weg.
    dunkles: Sehr Dunkles bleibt stehen. Sonst bekommen zugekniffene Augen Löcher, weil sich in ihnen das Magenta spiegelt."""
    import numpy as np
    from PIL import Image
    from scipy import ndimage as nd
    r, g, b = np.moveaxis(np.asarray(Image.open(pfad).convert("RGB")).astype(float), -1, 0)
    lila = np.clip(np.minimum(r, b) - g, 0, None)
    s = lila / np.maximum(np.maximum(r, b), 1)
    rand = np.concatenate([s[:12].ravel(), s[-12:].ravel(), s[:, :12].ravel(), s[:, -12:].ravel()])
    t = np.clip((s / np.median(rand) - lo) / (hi - lo), 0, 1)
    if dunkles:
        hell = np.maximum(r, b)
        t *= np.clip((hell / np.median(hell[:12]) - .25) / .1, 0, 1)
    alpha = 1 - t * t * (3 - 2 * t)
    marken, n = nd.label(alpha > .5)
    gross = [i + 1 for i, w in enumerate(nd.sum(alpha > .5, marken, range(1, n + 1))) if w > kleinteile * alpha.size]
    alpha *= nd.binary_dilation(np.isin(marken, gross), iterations=5)
    if entfaerben:
        r, b = r - lila, b - lila
    # Farbe am Rand von innen nach außen ziehen, sonst schimmert der Hintergrund durch
    fest = alpha > .97
    y, x = nd.distance_transform_edt(~fest, return_distances=False, return_indices=True)
    rgb = np.stack([r, g, b], -1)
    rgb = np.where(fest[..., None], rgb, rgb[y, x] * .7 + rgb * .3)
    return Image.fromarray(np.uint8(np.clip(np.dstack([rgb, alpha * 255]), 0, 255)), "RGBA")


def ablegen(im, name, breite=None, hoehe=None, guete=82, schneiden=True):
    from PIL import Image
    if schneiden:
        im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 20 else 0).getbbox())
    f = breite / im.width if breite else hoehe / im.height
    ziel = f"{ORT}/../../bilder/{'otter' if name in OTTER else 'nachlese'}/{name}.webp"
    im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS).save(ziel, "WEBP", quality=guete, method=6, alpha_quality=min(90, guete + 8))
    return f"{name}: {os.path.getsize(ziel) // 1024} KB"


def freistellen(ordner, name):
    import numpy as np
    from PIL import Image
    from scipy import ndimage as nd
    pfad = f"{ordner}/{name}.png"
    if name in SZENE:
        ziel, im = f"{ORT}/../../bilder/otter/{name}.webp", Image.open(pfad).convert("RGB")
        im.resize((1000, round(im.height * 1000 / im.width)), Image.LANCZOS).save(ziel, "WEBP", quality=80, method=6)
        return f"{name}: {os.path.getsize(ziel) // 1024} KB"
    if name == "stifte":  # Ein Bild, vier Stifte. Der violette darunter wird nicht gebraucht: Er ist vom blauen kaum zu unterscheiden.
        flaeche = np.asarray(frei(pfad, .62, .85, False).getchannel("A")) > 128
        marken, _ = nd.label(flaeche)
        orte = sorted((o for i, o in enumerate(nd.find_objects(marken)) if (marken[o] == i + 1).sum() > 5000), key=lambda o: o[0].start)
        sauber = frei(pfad, .2, .45)
        return "\n".join(ablegen(sauber.crop((x.start - 4, y.start - 4, x.stop + 4, y.stop + 4)), f"stift-{f}", 480) for f, (y, x) in zip(("grau", "rot", "blau", "gruen"), orte))
    if name in ("pfote", "schraffur"):  # Masken: Dunkel wird deckend, die Farbe kommt aus CSS (mask-image) oder bleibt schwarz
        g = np.asarray(Image.open(pfad).convert("L")).astype(float)
        hell = np.percentile(g, 90)
        d = np.clip((hell - 8 - g) / (hell - np.percentile(g, 1)), 0, 1)
        if name == "schraffur":  # nahtlos: die Ränder weich ineinander blenden
            n, u = 640, 160
            d = d[100:900, 100:900]
            w = np.linspace(0, 1, u)[:, None]
            e = d[:n].copy()
            e[:u] = d[:u] * np.sqrt(w) + d[n:] * np.sqrt(1 - w)
            d = e[:, :n].copy()
            d[:, :u] = e[:, :u] * np.sqrt(w.T) + e[:, n:] * np.sqrt(1 - w.T)
        im = Image.fromarray(np.uint8(np.dstack([np.zeros((*d.shape, 3)), np.clip(d, 0, 1) * 255])), "RGBA")
        return ablegen(im, name, 160 if name == "pfote" else 320, guete=55, schneiden=name == "pfote")
    breite, hoehe = MASSE.get(name, (None, 640))
    return ablegen(frei(pfad, kleinteile=.00002 if name == "spaene" else .002, dunkles=name == "denker"), name, breite, hoehe, 82 if name in OTTER else 75)


if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("malen", "freistellen"):
        sys.exit("Aufruf: python3 bilder.py malen|freistellen <Ordner für die Rohbilder> [Name …]\nNamen: " + ", ".join([*OTTER, *DINGE, *SZENE]))
    tun, ordner, namen = {"malen": malen, "freistellen": freistellen}[sys.argv[1]], sys.argv[2], sys.argv[3:] or [*OTTER, *DINGE, *SZENE]
    os.makedirs(ordner, exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(4) as p:
        for zeile in p.map(lambda n: tun(ordner, n), namen):
            print(zeile, flush=True)
