"""Met à jour veille.json avec les dernières actus Wi-Fi 7.

Lancé automatiquement chaque jour par GitHub Actions
(.github/workflows/veille.yml). Aucune dépendance à installer.
"""
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

# Flux RSS à lire. Google News fait la recherche à notre place.
FLUX = [
    "https://news.google.com/rss/search?q=%22Wi-Fi+7%22+OR+802.11be&hl=fr&gl=FR&ceid=FR:fr",
]
NB_ARTICLES = 8
SORTIE = Path(__file__).resolve().parent.parent / "veille.json"


def nettoyer(texte):
    texte = re.sub(r"<[^>]+>", " ", texte or "")
    return re.sub(r"\s+", " ", texte).strip()


def lire_flux(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (veille portfolio)"})
    with urllib.request.urlopen(req, timeout=30) as rep:
        racine = ET.fromstring(rep.read())
    articles = []
    for item in racine.iter("item"):
        titre = nettoyer(item.findtext("title"))
        lien = (item.findtext("link") or "").strip()
        if not titre or not lien.startswith("http"):
            continue
        date = item.findtext("pubDate")
        try:
            date_iso = parsedate_to_datetime(date).astimezone(timezone.utc).isoformat()
        except (TypeError, ValueError):
            date_iso = ""
        articles.append({
            "titre": titre,
            "lien": lien,
            "source": nettoyer(item.findtext("source")),
            "date": date_iso,
            "resume": nettoyer(item.findtext("description"))[:200],
        })
    return articles


def main():
    articles, vus = [], set()
    for url in FLUX:
        try:
            for a in lire_flux(url):
                if a["lien"] not in vus:
                    vus.add(a["lien"])
                    articles.append(a)
        except Exception as e:  # un flux en panne ne doit pas tout bloquer
            print(f"Flux ignoré ({url}) : {e}")
    articles.sort(key=lambda a: a["date"], reverse=True)
    if not articles and SORTIE.exists():
        print("Aucun article récupéré, on garde l'ancien fichier.")
        return
    SORTIE.write_text(json.dumps({
        "mis_a_jour": datetime.now(timezone.utc).isoformat(),
        "articles": articles[:NB_ARTICLES],
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(articles[:NB_ARTICLES])} articles écrits dans {SORTIE.name}")


if __name__ == "__main__":
    main()
