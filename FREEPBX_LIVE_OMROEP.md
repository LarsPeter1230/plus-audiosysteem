# Live omroep met minimale latency — FreePBX (lokaal op de LAN)

_Laatst bijgewerkt: 2026-12-01 · hoort bij app-versie **v7.21.0**._

Doel: iemand belt vanaf een winkeltoestel een extensie → spreekt live over de speakers,
met zo min mogelijk vertraging. Dit document beschrijft (A) hoe het werkt, (B) wat je in de
**app** instelt en (C) wat je in **FreePBX** instelt.

---

## A. Hoe het loopt (lokale PBX)

```
winkeltoestel ──SIP/RTP──> FreePBX (LAN) ──SIP/RTP──> baresip op de VM (10.0.12.70:5062/UDP)
                                                         └─> ALSA pst-softvol ─> versterker ─> speakers
```

- De VM draait **baresip** (gestart/gestopt door de app). baresip **registreert zich als een
  gewoon toestel** bij FreePBX. Staf belt dat toestelnummer → de app dempt de muziek, speelt de
  intro en **neemt dan automatisch op** (`answermode=manual` + de app stuurt `accept`). Spreken →
  ophangen = klaar.
- Het is **eenrichtingsverkeer**: de VM stuurt stilte terug, ontvangt alleen de stem van de beller.
  Daardoor is latency perceptueel veel minder kritisch dan bij een gesprek (de omroeper hoort
  zichzelf niet terug).

### Waar de latency vandaan kwam (en de winst)
| Bron | Cloud-3CX (oud) | FreePBX LAN (nieuw) |
|---|---|---|
| Media-pad PBX | hairpin via de cloud (tientallen ms WAN) | **~1 ms** op de LAN, of 0 hops met Direct Media |
| Transcoding | mogelijk | **geen** (codec-passthrough afdwingen) |
| baresip jitterbuffer | 80–160 ms (veilig) | **40–100 ms** (LAN lage-latency modus) |
| baresip audio_buffer | 60–120 ms | **40–80 ms** (idem) |
| Pakketisatie (ptime 20) | 20 ms | 20 ms (niet weg te krijgen) |

**Praktische ondergrens ≈ 80–100 ms** mond-tot-speaker. Echt "0 ms" bestaat niet: pakketisatie +
een minimale jitterbuffer + de ALSA/USB-audiobuffer vormen een harde vloer.

### Resultaat na tuning (2026-12-01, v7.22.0)
Gemeten/ingesteld op de live VM:
| Onderdeel | Latency | Bron |
|---|---|---|
| Pakketisatie (G.722, ptime 20) | ~20 ms | vast |
| Netwerk (enkele richting) | ~1,3 ms | gemeten RTT 2,6 ms |
| baresip jitterbuffer (`1-3`) | ~20–40 ms | config |
| baresip→ALSA **dmix** (`buffer_size 2048`) | **~43 ms** (was ~170) | `hw_params` bevestigd |
| DAC + versterker + lucht | <5 ms | verwaarloosbaar |
| **Totaal** | **~90–110 ms** (was ~230–280) | — |

**Stabiliteit:** de 43 ms-dmix is getest met 60 s pink noise op volle doorvoer → **0 xruns** (geen
gekraak) op de USB-codec. Hoor je ooit tóch klikjes op álle winkelaudio → dmix `buffer_size` terug
naar 4096 (period 1024) = ~85 ms (nog altijd veel beter dan 170). Staat in `_render_asound` (app.py).

**Let op — meten kan niet volautomatisch akoestisch:** de USB-codec heeft **geen loopback/monitor van
de uitgang** (enige capture = de Lisa line-in). De speaker-uitgang is dus niet digitaal terug te
lezen op de VM. Voor één exact akoestisch getal: bel 321 met een telefoon en neem met een **tweede
telefoon** tegelijk je eigen stem + de speaker op; het gat ertussen = de echte latency.

---

## B. In de app (Beheer → Live omroep)

1. **Live omroep inschakelen**: aan.
2. **Extensienummer om te bellen**: het toestelnummer dat je in FreePBX aanmaakt, bijv. `321`.
3. **Authentication ID** + **wachtwoord**: de username/secret van die FreePBX-extensie.
4. **Registrar hostname/IP**: het **LAN-IP van FreePBX** (bijv. `10.0.12.x`), poort `5060`.
5. **Outbound Proxy (SBC)**: er is op de LAN **geen aparte SBC** → vul hier **hetzelfde FreePBX-IP**
   in, poort `5060`. (De app vereist dit veld; baresip gebruikt het als outbound proxy, dat mag de
   PBX zelf zijn.)
6. **LAN lage-latency modus**: **AAN** (nieuw in v7.21.0). Dit zet de jitter-/audiobuffer strak
   (jitter 2–5 pakketten, audio 40–80 ms). **Alleen aanzetten nu de PBX lokaal staat.**
7. **Toegestane extensies**: vul de toestellen in die mogen omroepen (bijv. `301-309, 101`); leeg =
   alle interne toestellen. Een buitenlijn (>3 cijfers) wordt altijd geweigerd.
8. Opslaan → gebruik de knop **Test verbinding** tot de status **groen (geregistreerd)** is.

---

## C. In FreePBX

### 1. Een PJSIP-extensie voor de VM/baresip
*Applications → Extensions → Add Extension → Add New **PJSIP** Extension.*

- **User Extension**: `321` (= wat staf belt, en wat in de app staat).
- **Secret**: kies een sterk wachtwoord → dit is het **wachtwoord** in de app.
- **Display Name**: bijv. `Live omroep speakers`.

**Tab Advanced** (de latency-/passthrough-instellingen):
- **Transport**: `0.0.0.0-udp` (baresip gebruikt **UDP**).
- **Direct Media**: **Yes** — dan loopt de RTP **rechtstreeks toestel ↔ VM**, Asterisk valt uit het
  mediapad (laagste latency). *Werkt niet goed? Zet op **No**: media loopt dan via Asterisk, nog
  steeds ~1 ms op de LAN.*
- **DTMF Mode**: `RFC 4733` (standaard).
- **Qualify Frequency**: `60` (keepalive; mag ook `0`).
- **Max Contacts**: `1`.
- **Rewrite Contact / NAT**: **No/uit** (zelfde LAN, geen NAT).

### 2. Codecs — géén transcoding (= geen extra latency)
Op de extensie (**tab Codecs**, of Advanced → *Allow/Disallow*):
- **Alleen** aanzetten: `ulaw`, `alaw`, `g722` — in die volgorde (`ulaw` eerst).
- **Uit**: `opus`, `g729`, `gsm`, `speex`, enz. (die forceren transcoding + vertraging).
- baresip biedt G.711 (ulaw/alaw) en G.722 aan, ptime 20. Zorg dat de **winkeltoestellen dezelfde
  codec** gebruiken (`ulaw` is universeel) → dan transcodeert Asterisk niets.
- Wil je bredere/mooiere spraak: gebruik overal `g722` (wideband, ook ~0 ms). Maar als één toestel
  alleen `ulaw` kan, transcodeert de PBX → kies dan `ulaw` overal voor de laagste latency.

### 3. Jitterbuffer bij Asterisk UIT laten
*Settings → Asterisk SIP Settings* en de extensie: **géén** jitterbuffer richting deze extensie
(`jbenable=no`). Het is eenrichtingsverkeer en baresip heeft zijn eigen (afgestelde) jitterbuffer —
een dubbele buffer stapelt alleen maar vertraging op. In FreePBX staat de endpoint-jitterbuffer
standaard uit; laat dat zo.

### 4. Firewall: de VM als vertrouwd/lokaal netwerk
*Connectivity → Firewall → Networks*:
- Voeg de **VM** toe (`10.0.12.70/32` of het hele winkel-subnet) als **Local / Trusted**.
- Zorg dat **5060/UDP** (SIP) en de **RTP-range** (standaard `10000–20000/UDP`) open zijn naar de VM.
- Zonder dit blokkeert fail2ban/firewall de registratie van baresip (symptoom in de app:
  "SBC onbereikbaar — geen antwoord").

### 5. Bellen = omroepen
Geen Paging-/Intercom-module nodig: de app neemt zelf op en speelt de intro. Staf **belt gewoon
`321`**, wacht op de intro en spreekt. Ophangen beëindigt de omroep (of de max-duur uit de app).

*(Optioneel, als je per se auto-pickup zonder intro wilt: maak een Paging Group of stuur
`Alert-Info: Auto Answer`. Niet nodig/aanbevolen — de huidige flow met intro is bewust.)*

---

## D. Testen & meten
1. App → **Test verbinding** → moet **groen (geregistreerd)** zijn.
2. Bel `321` vanaf een toestel, spreek → komt het live over de speakers?
3. Latency grof meten: tik op de microfoon en kijk/luister hoeveel later het uit de speaker komt
   (~100–150 ms = goed). Voor exact: neem line-in + beller gelijktijdig op en vergelijk.
4. Hoor je **kraak/haperingen** met de lage-latency modus aan? → modus **uit** zetten in de app
   (dan weer de veilige 60–120 / 4–8 buffers). De USB-audiobuffer is de beperkende factor.

## E. Terugval
- **FreePBX-migratie uitstellen / terug naar cloud**: zet in de app de **LAN lage-latency modus uit**
  en vul weer de cloud-registrar/SBC in. De rest van de live-omroepfunctie blijft gelijk.
