"""Met à jour veille.json avec les dernières actus Wi-Fi 7.

Lancé automatiquement chaque jour par GitHub Actions
(.github/workflows/veille.yml). Aucune dépendance à installer.
"""
import json
import re
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

# Flux à lire : l'adresse RSS de l'alerte Google Alerts (icône orange).
# Doit être la même que GOOGLE_ALERTS_RSS dans script.js.
FLUX = [
    "https://www.google.com/alerts/feeds/01545327521995142841/13883230391714116842",
]
NB_ARTICLES = 8
SORTIE = Path(__file__).resolve().parent.parent / "veille.json"


def nettoyer(texte):
    texte = re.sub(r"<[^>]+>", " ", texte or "")
    return re.sub(r"\s+", " ", texte).strip()


ATOM = "{http://www.w3.org/2005/Atom}"


def vrai_lien(lien):
    """Google Alerts emballe les liens dans google.com/url?...&url=VRAI_LIEN."""
    q = urllib.parse.parse_qs(urllib.parse.urlparse(lien).query)
    return q.get("url", [lien])[0]


def date_iso(texte):
    if not texte:
        return ""
    try:
        return parsedate_to_datetime(texte).astimezone(timezone.utc).isoformat()
    except (TypeError, ValueError):
        pass
    try:
        return datetime.fromisoformat(texte.replace("Z", "+00:00")).astimezone(timezone.utc).isoformat()
    except ValueError:
        return ""


def lire_flux(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (veille portfolio)"})
    with urllib.request.urlopen(req, timeout=30) as rep:
        racine = ET.fromstring(rep.read())
    articles = []
    # Flux RSS classique (<item>)
    for item in racine.iter("item"):
        articles.append({
            "titre": nettoyer(item.findtext("title")),
            "lien": vrai_lien((item.findtext("link") or "").strip()),
            "source": nettoyer(item.findtext("source")),
            "date": date_iso(item.findtext("pubDate")),
            "resume": nettoyer(item.findtext("description"))[:200],
        })
    # Flux Atom (<entry>), le format de Google Alerts
    for entry in racine.iter(ATOM + "entry"):
        lien = entry.find(ATOM + "link")
        articles.append({
            "titre": nettoyer(entry.findtext(ATOM + "title")),
            "lien": vrai_lien((lien.get("href") if lien is not None else "") or ""),
            "source": "",
            "date": date_iso(entry.findtext(ATOM + "published") or entry.findtext(ATOM + "updated")),
            "resume": nettoyer(entry.findtext(ATOM + "content"))[:200],
        })
    return [a for a in articles if a["titre"] and a["lien"].startswith("http")]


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
