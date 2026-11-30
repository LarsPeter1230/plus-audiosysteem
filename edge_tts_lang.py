#!/usr/bin/env python3
"""edge-tts met een GEFORCEERDE taal (locale) voor de omroep.

Emma (en-US-EmmaMultilingualNeural) is een *meertalige* en-US-stem. De
edge-tts-bibliotheek zet de SSML-basistaal hard op ``xml:lang='en-US'``,
waardoor Emma Nederlandse omroepen deels in het Engels uitspreekt (namen,
cijfers, losse woorden). Door zowel de basis-taal als een expliciete
``<lang>``-wrapper op de gewenste locale te zetten, spreekt Emma de hele
zin in die taal uit. Zonder ``--lang`` gedraagt dit zich als gewone
edge-tts (auto-detectie).

Zelfde aanroep-vorm als de edge-tts CLI (``--voice/--rate/--text/--write-media``)
zodat app.py 'm als drop-in kan gebruiken, plus ``--lang nl-NL``.
"""
import argparse
import asyncio
import sys

import edge_tts
from edge_tts import communicate as _c


def _install_lang(locale):
    """Vervang edge-tts' SSML-opbouw zodat de taal wordt afgedwongen."""
    def mkssml(tc, escaped_text):
        if isinstance(escaped_text, bytes):
            escaped_text = escaped_text.decode("utf-8")
        # De basis-taal (<speak xml:lang>) stuurt bij een meertalige stem de
        # spraaktaal. Een losse <lang>-wrapper wordt door het Edge-eindpunt
        # geweigerd (NoAudioReceived), dus zetten we uitsluitend de basis-taal.
        return (
            "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' "
            f"xml:lang='{locale}'>"
            f"<voice name='{tc.voice}'>"
            f"<prosody pitch='{tc.pitch}' rate='{tc.rate}' volume='{tc.volume}'>"
            f"{escaped_text}"
            "</prosody></voice></speak>"
        )
    _c.mkssml = mkssml


async def _run(a):
    com = edge_tts.Communicate(a.text, a.voice, rate=a.rate)
    await com.save(a.write_media)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", required=True)
    ap.add_argument("--rate", default="+0%")
    ap.add_argument("--text", required=True)
    ap.add_argument("--write-media", required=True)
    ap.add_argument("--lang", default="")
    a = ap.parse_args()
    if a.lang:
        _install_lang(a.lang)
    asyncio.run(_run(a))


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # noqa: BLE001 — korte foutmelding naar stderr, zoals de CLI
        sys.stderr.write(f"{type(e).__name__}: {e}\n")
        sys.exit(1)
