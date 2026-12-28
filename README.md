# IKEA o Death Metal (Offline Live Edition)

Ricreazione in italiano del celebre quiz **IKEA or Death**, progettata per essere giocata **dal vivo per alzata di mano** su proiettore, TV, laptop o telefono — **totalmente offline** e senza alcuna dipendenza esterna.

## Gioca online (e installala offline)

- **URL GitHub Pages:** `https://clashofapps.github.io/IkeaOrDeathMetal/`
- Una volta aperta la pagina una prima volta, il **Service Worker** (`sw.js`) salva tutto in cache locale: funziona anche in modalità aereo o senza Wi-Fi.
- Su Chrome, Edge o Safari puoi anche installarla come **app PWA** nella schermata home.

## Uso 100% locale senza server

Scarica i file del repository e apri direttamente [`index.html`](./index.html) con qualsiasi browser moderno: non serve Node.js, non serve un server locale, non serve connessione a Internet.

- Zero font esterni o CDN
- Zero immagini esterne (solo SVG inline)
- Effetti sonori e **IKEA Relaxing Café Jazz** sintetizzati al volo via **Web Audio API** (smooth jazz 82 BPM in 16 battute con pianoforte morbido, contrabbasso walking, spazzole, riverbero sala caldo, lieve ambience da caffetteria e tintinnii lontani di tazzina; **intrusioni casuali di death/thrash metal ogni 45–120 secondi** per 2–3s — blast beat, assoli shred con dive-bomb e ruggito gutturale sintetizzato — con taglio netto e ritorno impassibile al caffè jazz; jingle svedese sul reveal IKEA, taglio netto + power chord sul reveal Metal)
- Database verificato con **30 prodotti IKEA reali** e **30 band Death/Black/Extreme Metal reali** (divisi in livello *Classica* e *Difficile*)

## Modalità "Alzata di mano"

1. Scegli numero di parole (`10`, `16`, `20`, `30`, `60`), difficoltà (`Mista`, `Classica`, `Difficile`), modalità (`Alzata di mano` o `Quiz rapido`) e stile tipografico (`Pulito` o `Brutal SVG` per rendere tutte le parole altrettanto minacciose).
2. Proietta la parola e chiedi al pubblico di alzare la mano.
3. Puoi:
   - Cliccare **IKEA** / **DEATH METAL** (o premere `←` / `→`) in base alla maggioranza della sala;
   - Aprire il **Contatore mani** (`M`) per segnare le alzate esatte (es. `14 vs 10`) e mostrare le percentuali nella rivelazione;
   - Premere `Spazio` (**Rivela senza voto**) per la rivelazione pura da show, e segnare poi rapidamente se la sala ha indovinato (`C`) o sbagliato (`X`).

## Scorciatoie da tastiera

| Tasto | Azione |
| --- | --- |
| `←` / `A` / `1` | Voto maggioranza **IKEA** |
| `→` / `D` / `2` | Voto maggioranza **Death Metal** |
| `Spazio` / `Invio` | Rivela senza voto / Prossima parola |
| `C` / `X` | Segna la sala OK / KO dopo la rivelazione neutra |
| `M` | Mostra o nascondi il contatore mani |
| `T` | Avvia o ferma il timer da 10 secondi |
| `G` | Alterna font **Pulito** e **Brutal SVG** |
| `B` | Schermo nero suspense |
| `R` | Riascolta il jingle IKEA o il riff Death Metal |
| `L` | IKEA Café Jazz & ambience ON / OFF |
| `J` | Testa subito un'intrusione death/thrash a sorpresa |
| `S` | Audio generale ON / OFF |
| `F` | Schermo intero |
| `?` | Apri la legenda scorciatoie |
