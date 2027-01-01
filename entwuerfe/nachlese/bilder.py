# Erzeugt die Bilder der Nachlese mit Nano Banana 3 über OpenRouter und stellt sie frei. Braucht numpy, scipy, Pillow.
#   OPENROUTER_API_KEY=… python3 bilder.py malen /tmp/roh heft staunt     kostet ein paar Cent je Bild
#   python3 bilder.py freistellen /tmp/roh heft staunt                    schreibt bilder/otter/heft.webp und so weiter
# Für eine neue Haltung reicht eine Zeile in OTTER oder VERKLEIDET. Nur nötig, wenn Bilder dazukommen oder anders aussehen sollen.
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
    "stupst": ("3:4", "standing on its hind feet, comically impatient, clearly NOT smiling: the mouth is wide open in the middle of a cheeky complaint, one felt eyebrow raised high, the other pulled down, head tilted. Its body leans strongly forward towards the viewer, one arm fully stretched out to the left side of the picture at chest height, poking with one stubby pointing finger as if nudging someone's shoulder. The other arm is raised beside the head and shows a small old-fashioned wristwatch with a brown leather strap and a plain white dial with two hands and no numbers. One hind foot is lifted off the ground, tapping. Lovable and funny, not angry or scary. No pencil."),
    "denker": ("1:1", "thinking extremely hard, brain overheating: sitting facing the viewer, both paws pressed against its temples, eyes squinting upwards, comically strained face with puffed cheeks. The top of its head is cut open in one clean horizontal line above the ears, like the hinged lid of a cookie jar, and the felt lid with the fur on it is flipped open to the back. The inside of the head is a neat hollow lined with cream felt, cute and toy-like, absolutely no brain, nothing gory. Out of the open head burst chunky light maple wooden letter tiles, each with exactly one bold dark capital letter (A, K, U and one with a question mark), flying upwards in a small fountain, together with two small puffs of white felt steam."),
}

# Der verkleidete Otter zu den Themen in daten/lieblinge.js. Nichts Rosa oder Lila, das verschwindet beim Freistellen.
VERKLEIDET = {
    "schwips": ("3:4", "sitting lopsided and a little wobbly, giddy and silly like after a long summer party: head tilted far to one side, dreamy half-closed eyes looking in slightly different directions, goofy blissful crooked grin, one paw holding a small coconut shell drink with a straw and a tiny teal and yellow paper umbrella, the other paw raised in a vague greeting. A slightly crooked garland of green felt seaweed around its neck. Three little clear glass-like bubbles rise from its mouth as if it just hiccuped. No pencil."),
    "gespenst": ("3:4", "dressed up as a ghost: a white felt bed sheet is draped over the whole otter with two round holes cut out, through which its black bead eyes look, both arms raised under the sheet to scare someone, the brown feet and the tip of the tail peek out at the bottom. Very cute, not scary. No pencil."),
    "koenig": ("3:4", "as a king: wearing a slightly too large golden felt crown that sits crooked, and a red felt cape with a white fur trim, chest out, chin raised, eyes proudly half closed, holding a sceptre made of a wooden stick with a small dark blue mussel shell on top. No pencil."),
    "detektiv": ("3:4", "as a detective: wearing a beige felt trench coat with the collar turned up and a small brown checked deerstalker hat, holding a round magnifying glass in front of one eye so that the eye looks comically large, the other eye suspiciously narrowed. No pencil."),
    "pirat": ("3:4", "as a pirate: wearing a black felt pirate hat with a small white fish skeleton on it and a black eye patch over one eye, a red and white striped scarf around its neck, holding up a small wooden toy sword, cheeky bold grin. No pencil."),
    "rocker": ("3:4", "as a rock star: standing with legs apart, wearing black sunglasses and a small black studded leather vest, playing a tiny teal electric guitar with both paws, head thrown back, mouth wide open singing loudly, a short thick mohawk made of solid dark brown felt with a clean outline on its head, all other fur short and dense. No pencil."),
    "kaffee": ("3:4", "after far too much coffee: sitting bolt upright, clutching a huge cream-coloured ceramic coffee mug with both paws, eyes extremely wide open and round with a lot of white around tiny black pupils, stiff jittery grin with a few teeth showing, one thick solid felt tuft of fur standing straight up on its head like a paintbrush, all other fur short, dense and smooth with a clean outline. Two small puffs of white felt steam above the mug. No writing on the mug. No pencil."),
    "koch": ("3:4", "as a cook: wearing a tall white felt chef's hat that is slightly crooked and a small white apron, licking its lips with closed happy eyes, cream smeared around its mouth, holding a big wooden spoon in one paw and a small blue bowl in the other. No pencil."),
    "friert": ("3:4", "freezing: wrapped in a much too long thick knitted scarf in red and cream stripes and a knitted bobble hat in the same pattern pulled down to the eyes, arms tightly wrapped around itself, teeth chattering, a small clear icicle hanging from its nose, a few white felt snowflakes on hat and shoulders. No pencil."),
    "urlaub": ("3:4", "on holiday: leaning back completely relaxed in a small wooden deck chair with yellow and white striped fabric, seen from a three-quarter front view, wearing orange sunglasses and a small straw hat, paws folded behind its head, feet crossed, content smile. No pencil."),
    "schlaeft": ("3:4", "fast asleep while sitting: wearing a long blue felt nightcap with a white pompom hanging down to the side, eyes closed, head resting on a big cream pillow which it hugs with both arms, mouth slightly open, one little clear bubble at its nose. No pencil."),
    "astronaut": ("3:4", "as an astronaut: wearing a white felt space suit with small orange and blue buttons and a round clear glass helmet through which its amazed happy face is clearly visible, floating weightlessly slightly tilted with arms and legs spread. No text, no flags. No pencil."),
    "sport": ("3:4", "doing sports: wearing a red terry cloth headband and red wristbands, lifting a small dumbbell made of a wooden stick with a round grey pebble on each end above its head with both arms trembling, face comically strained, puffed cheeks, clear sweat drops flying off. No pencil."),
    "reich": ("3:4", "filthy rich: sitting on a heap of shiny golden coins, wearing a small black top hat and a golden monocle, a few golden coins in its paws which it lets trickle down, smug satisfied smile. No symbols or writing on the coins. No pencil."),
    "buero": ("3:4", "as a tired office clerk: wearing a white shirt collar and a loosened blue tie, tiny rectangular glasses that slipped down its nose, one elbow resting on a tall crooked stack of white paper sheets beside it, holding a wooden rubber stamp in the other paw, exhausted dry look directly at the viewer. No writing on the paper. No pencil."),
    "zauberer": ("3:4", "as a magician: wearing a small dark blue felt cape with yellow stars, holding a black magic wand with white tips in one paw, with the other paw pulling a light maple wooden letter tile with the single bold dark capital letter Z out of a black top hat that stands in front of it, eyes wide with surprise at its own trick, a few yellow felt stars flying out of the hat. No pencil."),
    "kichert": ("3:4", "giggling at something silly and a bit embarrassing: a wooden clothes peg is clipped on its nose, eyes squeezed shut with laughter, cheeks puffed, one paw pressed on its belly, the other paw waving away a small light green felt cloud floating next to it. No pencil."),
    "schreck": ("3:4", "terrified and hiding: cowering behind one oversized light maple wooden letter tile that stands upright in front of it, showing exactly one bold dark capital letter H. Both paws clutch the upper edge of the tile. Above it only the upper half of the head is visible: eyebrows raised high, extremely wide open round eyes showing a lot of white around small black pupils, staring in panic to the side, ears laid flat, mouth hidden behind the tile. The tail and the feet peek out at the sides. Comic, not sad. No pencil."),
    "drama": ("3:4", "as an overacting stage diva: sitting on the ground, leaning far back, the back of one paw pressed against its forehead, eyes closed, mouth open in a theatrical sob, two big shiny blue felt teardrops flying off, a long dark green silk scarf draped around its neck and over its shoulder, the other arm stretched out dramatically. No pencil."),
    "roboter": ("3:4", "in a homemade robot costume: a brown cardboard box around its belly with big colourful bottle caps glued on as buttons, a smaller open cardboard box on its head as a helmet with a bent wire antenna and a small yellow ball on top, its face clearly visible in the opening, arms held stiffly at right angles, very serious face. No writing. No pencil."),
    "verliebt": ("3:4", "head over heels in love: hugging a large bright red felt heart with both arms, cheek pressed against it, dreamy eyes looking up, blissful smile, three small bright red felt hearts floating above its head. No pencil."),
    "regen": ("3:4", "in the rain and loving it: wearing a bright yellow felt raincoat with the hood up and small yellow rubber boots, one arm stretched out to catch the rain, face turned up with an open happy smile, a small teal umbrella held upside down in the other paw like a bowl to collect water, several blue felt raindrops around it. No pencil."),
    "tanzt": ("3:4", "dancing disco: standing on its hind feet, one arm pointing diagonally up to the sky, the other paw on its hip, hip pushed out to the side, wearing a small white disco suit vest with a big collar, cool confident look, one small shiny silver mirror ball hanging above on a thin string. No pencil."),
    "gaertner": ("3:4", "in the garden: wearing a wreath of yellow and white felt daisies and green leaves on its head, holding a small green metal watering can in one paw, squinting cross-eyed at a small round felt bumblebee which sits on the tip of its nose, careful smile. No pencil."),
}
OTTER |= VERKLEIDET

# Umgezogen: dieselbe Haltung wie das Bild daneben, nur andere Kleidung. Welcher Otter wann was trägt, steht in garderobe.js.
UMZIEHEN = """The FIRST attached photo shows a needle-felted wool river otter toy. Make the same photo again: identical otter, identical pose, identical head tilt, identical face, eyes, mouth and glasses, identical size and proportions, same soft light, same macro photo realism. The LAST reference photo shows the background: one completely flat, evenly saturated pure magenta #FF00FF like a digital cut-out, no gradient, no floor, no shadow, no pink light on the wool. Whole body visible with an empty margin on all four sides, nothing cropped. No magenta, pink or purple in the clothes. The only change: """
TASSE = "it holds a chunky cream-white ceramic coffee mug in front of its belly with the paw that is NOT raised to the finger gesture or the chin. The mug faces the viewer and carries the single word OTTER in crisp dark brown capital letters. Black coffee inside, no steam."
SCHLAFANZUG = "it wears a cosy buttoned flannel pyjama (long sleeves, trousers, small collar) in soft night blue with small cream stars, and a matching long floppy night cap with a cream felt bobble hanging down to the side. Ears stay visible, paws and feet stick out."
UMGEZOGEN = {  # Name: (Format, Vorbild, was anders ist)
    "erklaert-tag": ("3:4", "erklaert", TASSE),
    "sinnt-tag": ("3:4", "sinnt", TASSE),
    "erklaert-abend": ("3:4", "erklaert", SCHLAFANZUG),
    "sinnt-abend": ("3:4", "sinnt", SCHLAFANZUG),
    "tang-abend": ("4:3", "tang", "it wears a long floppy night cap in soft night blue with small cream stars and a cream felt bobble. The green felt seaweed stays as its blanket. It keeps sleeping with closed eyes."),
}

# Wer mitspielt: sechs Otter, jeder mit eigener Farbe, am Tag und am Abend. Die Arme sind zur Seite gestreckt,
# damit sie sich nebeneinander an der Pfote halten können.
REIHE = GLEICH + "sitting upright, facing the viewer straight on, perfectly symmetrical, both arms stretched out sideways and slightly down, paws at belly height, open and relaxed, as if holding hands with a friend on either side. Hind feet in front, short tail hanging down in the middle. Friendly smile. No glasses, nothing in its paws. No magenta, pink or purple anywhere. "
KLEIDER = {
    "tag": ["It wears a navy and cream striped knitted sailor jumper with long sleeves, and a small navy knitted beanie.", "It wears a bright yellow felt raincoat with wooden toggles and a matching yellow sou'wester rain hat.", "It wears a chunky tomato red knitted scarf around its neck and a red felt beret.", "It is fully dressed in leaf green felt dungarees: a green bib covers its whole belly, two green shoulder straps with big wooden buttons, green trouser legs. On its head sits a small woven straw sun hat with a green ribbon.", "It wears a bright turquoise knitted poncho with a cream zigzag pattern that covers its chest and belly, and a small flat turquoise knitted beanie with a cream zigzag rim, no bobble.", "It wears a bright orange felt life jacket with cream straps and two wooden buckles over its belly, and a small orange felt baseball cap with a plain front, no text."],
    "abend": ["It wears a night blue flannel pyjama with small cream stars and a matching floppy night cap with a cream bobble.", "It wears a fluffy yellow terry cloth bathrobe with a belt and a yellow towel wrapped around its head like a turban.", "It wears a red and cream striped long nightshirt and a matching red and cream striped floppy night cap with a bobble.", "It wears a leaf green flannel pyjama with small cream moons, the jacket fully buttoned up so that no belly fur is visible, and a green felt sleep mask pushed up on its forehead.", "It wears a turquoise fleece one-piece pyjama with small cream clouds, fully buttoned up so that no belly fur is visible, with the hood pulled up over its head and two little round ears on the hood.", "It wears an orange and cream checked flannel nightshirt with long sleeves, and an old-fashioned ruffled orange night bonnet tied under its chin with a cream ribbon."],
}
SPIELER = {f"spieler{i + 1}-{zeit}": ("1:1", REIHE + was) for zeit, alle in KLEIDER.items() for i, was in enumerate(alle)}
OTTER |= SPIELER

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
MASSE = {"zeigt": (None, 600), "muschel": (640, None), "tang-abend": (640, None), "muschel-klein": (200, None), "klebeband": (420, None), "spaene": (320, None)}  # Breite, Höhe


def malen(ordner, name):
    from PIL import Image

    def als_url(pfad):
        im = Image.open(pfad).convert("RGBA")
        weiss, puffer = Image.new("RGBA", im.size, "white"), io.BytesIO()
        weiss.alpha_composite(im)
        weiss.convert("RGB").save(puffer, "PNG")
        return "data:image/png;base64," + base64.b64encode(puffer.getvalue()).decode()

    if name in UMGEZOGEN:
        form, vorbild, anders = UMGEZOGEN[name]
        text, vorlagen = UMZIEHEN + anders, [f"{ORT}/../../bilder/otter/{vorbild}.webp", VORLAGE]
    else:
        form, text, vorlagen = (OTTER[name][0], GLEICH + OTTER[name][1], [*FILZ, VORLAGE]) if name in OTTER else (DINGE | SZENE)[name]
    inhalt = [{"type": "text", "text": text}] + [{"type": "image_url", "image_url": {"url": als_url(v)}} for v in vorlagen]
    auftrag = {"model": os.environ.get("MODELL", "google/gemini-nano-banana-3"), "messages": [{"role": "user", "content": inhalt}], "modalities": ["image", "text"], "image_config": {"aspect_ratio": form}}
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
    ziel = f"{ORT}/../../bilder/{'otter' if name in OTTER | UMGEZOGEN else 'nachlese'}/{name}.webp"
    im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS).save(ziel, "WEBP", quality=guete, method=6, alpha_quality=min(90, guete + 8))
    return f"{name}: {os.path.getsize(ziel) // 1024} KB"


def augen(im):
    """Mitte zwischen den Augen und ihr Abstand. Sie sind die zwei größten runden dunklen Flecken. Nachtblaue Kleider zählen nicht mit."""
    import numpy as np
    from scipy import ndimage as nd
    a = np.asarray(im).astype(int)
    r, g, b, deckt = np.moveaxis(a, -1, 0)
    dunkel = (np.maximum(np.maximum(r, g), b) < 50) & (b - r < 9) & (deckt > 200)
    dunkel[int(len(a) * .5):] = False
    marken, n = nd.label(nd.binary_opening(dunkel, iterations=2))
    kaesten = nd.find_objects(marken)
    rund = [i + 1 for i, k in enumerate(kaesten) if (marken[k] == i + 1).mean() > .56 and .9 < marken[k].shape[0] / marken[k].shape[1] < 1.35]
    orte = sorted(rund, key=lambda i: -(marken == i).sum())[:2]
    mitten = [nd.center_of_mass(marken == i) for i in orte]
    (y1, x1), (y2, x2) = sorted(mitten, key=lambda m: m[1])
    return (x1 + x2) / 2, ((x1 - x2) ** 2 + (y1 - y2) ** 2) ** .5


def einpassen(im, name):
    """Setzt Otter, die sich ein Bild teilen oder nebeneinander sitzen, im selben Maßstab auf dieselbe Fläche, mit Platz für Hüte."""
    import numpy as np
    from PIL import Image
    links, oben, rechts, unten = im.getchannel("A").point(lambda a: 255 if a > 20 else 0).getbbox()
    if name in SPIELER:  # Pfote an Pfote: 440 breit, die Pfoten auf Höhe 350
        deckt = np.asarray(im.getchannel("A")) > 128
        pfoten = np.mean([np.nonzero(deckt[:, spalten].any(1))[0].mean() for spalten in (slice(links, links + 25), slice(rechts - 25, rechts))])
        f, masse = 440 / (rechts - links), (440, 620)
        x, y = -links * f, 350 - pfoten * f
    else:  # Augen und Füße genau da, wo sie im Bild ohne Kleidung sind. Der grübelnde sitzt 44 Punkte weiter rechts.
        vorbild = Image.open(f"{ORT}/../../bilder/otter/{UMGEZOGEN[name][1]}.webp").convert("RGBA")
        (soll, weit), (ist, breit) = augen(vorbild), augen(im)
        f, masse = weit / breit, (500, 740)
        x, y = 10 + (44 if name.startswith("sinnt") else 0) + soll - ist * f, 740 - unten * f
    print(name, "Maßstab", round(f, 3), "Kasten", [round(v) for v in (links * f + x, oben * f + y, rechts * f + x, unten * f + y)], "auf", masse)
    flaeche = Image.new("RGBA", masse)
    flaeche.paste(im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS), (round(x), round(y)))
    return flaeche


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
    if name in SPIELER or name in ("erklaert-tag", "erklaert-abend", "sinnt-tag", "sinnt-abend"):
        im = einpassen(frei(pfad), name)
        return ablegen(im, name, im.width, schneiden=False)
    breite, hoehe = MASSE.get(name, (None, 480 if name in VERKLEIDET else 640))
    return ablegen(frei(pfad, kleinteile=.00002 if name == "spaene" else .002, dunkles=name == "denker"), name, breite, hoehe, 82 if name in OTTER | UMGEZOGEN else 75)


if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("malen", "freistellen"):
        sys.exit("Aufruf: python3 bilder.py malen|freistellen <Ordner für die Rohbilder> [Name …]\nNamen: " + ", ".join([*OTTER, *UMGEZOGEN, *DINGE, *SZENE]))
    tun, ordner, namen = {"malen": malen, "freistellen": freistellen}[sys.argv[1]], sys.argv[2], sys.argv[3:] or [*OTTER, *UMGEZOGEN, *DINGE, *SZENE]
    os.makedirs(ordner, exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(4) as p:
        for zeile in p.map(lambda n: tun(ordner, n), namen):
            print(zeile, flush=True)
