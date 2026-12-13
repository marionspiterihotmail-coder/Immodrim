"""Bloc « Avis Google » : génère et place le bloc d'avis réels sur les pages.

Source unique : outils/avis-google.json (avis copiés mot pour mot depuis la fiche Google).
Style : assets/avis.css (+ styles .review* existants de style.css/refonte.css).
Carrousel : assets/main.js (#review-track, #review-prev/next, #review-dots) : un seul bloc par page.

Usage :
  python outils/build_avis.py            # met à jour toutes les pages listées dans PAGES
  python outils/build_avis.py --print acheter   # affiche le fragment HTML d'un jeu d'avis (pour l'insérer à la main)

Le bloc est encadré par <!-- avis-google:start --> / <!-- avis-google:end --> : relancer le script
remplace le bloc existant (idempotent). Sur une nouvelle page, il est inséré avant l'ancre indiquée.
Ne pas ajouter d'AggregateRating en données structurées (auto-notation ignorée/pénalisée par Google).
"""
import glob
import html
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = json.load(open(os.path.join(ROOT, "outils", "avis-google.json"), encoding="utf-8"))
START, END = "<!-- avis-google:start -->", "<!-- avis-google:end -->"

G_LOGO = ('<svg class="gr-g" viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">'
          '<path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.5z"/>'
          '<path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>'
          '<path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>'
          '<path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.5z"/></svg>')

# page -> (jeu d'avis, titre, regex de l'ancre avant laquelle insérer la 1re fois)
CITY_PAGES = sorted(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(ROOT, "acheter-neuf-*.html")))
PAGES = {
    "index": ("home", "Ce sont nos clients qui en parlent le mieux", None),  # remplace l'ancienne section #avis
    "acheter-neuf": ("acheter", "Ils ont acheté avec Cédric", r'\n    <section id="contact"'),
    "investir": ("investir", "Ils investissent avec Cédric", r'\n    <section id="contact"'),
    "vendre": ("vendre", "Ce que nos clients disent de Cédric", r'\n    <section id="contact"'),
    "estimation": ("vendre", "Ce que nos clients disent de Cédric", r'\n    <section class="guides-band"'),
    "a-propos": ("apropos", "Ce que ses clients disent de Cédric", r'\n  </main>'),
}
for c in CITY_PAGES:
    PAGES[c] = ("acheter", "Ils ont acheté avec Cédric", r'\n    <section id="contact"')
# Simulateur : bloc d'avis après le résultat (la page pub) ou avant « Pourquoi le neuf » ; plus une pastille en haut de page
PAGES["capacite-emprunt"] = ("acheter", "Ils ont acheté avec Cédric", r'\n    <section class="cap-why-section"')
PAGES["simulation-emprunt"] = ("acheter", "Ils ont acheté avec Cédric", r'\n  </main>')
P_START, P_END = "<!-- avis-pastille:start -->", "<!-- avis-pastille:end -->"


def pill():
    return (f'{P_START}<a class="gr-summary gr-pill" href="#avis">{G_LOGO}<strong class="gr-score">{DATA["rating"]}</strong>'
            f'<span class="gr-stars" role="img" aria-label="Note de {DATA["rating"]} sur 5">★★★★★</span>'
            f'<span class="gr-count">{DATA["count"]} avis Google</span></a>{P_END}')


def esc(s):
    return html.escape(s, quote=False)


def card(r):
    text = "<br>".join(esc(p) for p in re.split(r"\n+", r["text"].strip()))
    stars = "★" * r["stars"]
    return f"""          <article class="review" tabindex="0" aria-label="Avis Google de {esc(r['name'])}">
            <p class="review-stars" role="img" aria-label="{r['stars']} étoiles sur 5">{stars}</p>
            <p class="review-text">{text}</p>
            <button class="review-more" type="button" hidden aria-expanded="false">Lire la suite</button>
            <footer><span class="review-avatar" aria-hidden="true">{esc(r['name'][0])}</span><span><strong>{esc(r['name'])}</strong><br>Avis Google · {DATA['date_label']}</span></footer>
          </article>"""


def fragment(set_name, title):
    cards = "\n".join(card(DATA["reviews"][k]) for k in DATA["sets"][set_name])
    n = len(DATA["sets"][set_name])
    return f"""{START}
    <section id="avis" class="reviews gr-block" aria-labelledby="titre-avis">
      <div class="container">
        <div class="section-head reviews-head">
          <div>
            <h2 id="titre-avis">{esc(title)}</h2>
            <a class="gr-summary" href="{DATA['all_reviews_url']}" target="_blank" rel="noopener">{G_LOGO}<strong class="gr-score">{DATA['rating']}</strong><span class="gr-stars" role="img" aria-label="Note de {DATA['rating']} sur 5">★★★★★</span><span class="gr-count">{DATA['count']} avis Google</span><span class="sr-only"> (nouvel onglet)</span></a>
          </div>
          <p class="review-hint">Faites défiler <span aria-hidden="true">→</span></p>
        </div>
        <div class="review-wrap">
        <button class="review-btn review-side review-side-prev" id="review-prev" type="button" aria-label="Avis précédent"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
        <button class="review-btn review-side review-side-next" id="review-next" type="button" aria-label="Avis suivant"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
        <div class="review-track" id="review-track" role="region" aria-label="Avis clients Google" aria-roledescription="carrousel">
{cards}
        </div>
        </div>
        <div class="review-dots" id="review-dots" aria-hidden="true"></div>
        <p class="gr-links"><a class="btn btn-ghost" href="{DATA['all_reviews_url']}" target="_blank" rel="noopener">Voir tous les avis sur Google<span class="sr-only"> (nouvel onglet)</span></a><a class="gr-write" href="{DATA['write_review_url']}" target="_blank" rel="noopener">Vous êtes client ? Laissez un avis<span class="sr-only"> (nouvel onglet)</span></a></p>
      </div>
    </section>
    {END}"""


CSS_LINK = '  <link rel="stylesheet" href="/assets/avis.css?v=1">\n'


def apply(page, set_name, title, anchor):
    path = os.path.join(ROOT, page + ".html")
    crlf = b"\r\n" in open(path, "rb").read()
    src = open(path, encoding="utf-8").read()
    block = fragment(set_name, title)
    if START in src:
        out = re.sub(re.escape(START) + r".*?" + re.escape(END), lambda m: block, src, flags=re.S)
    elif page == "index":
        out, n = re.subn(r'    <section id="avis" class="reviews".*?</section>', lambda m: "    " + block, src, count=1, flags=re.S)
        assert n == 1, "index: ancienne section avis introuvable"
    else:
        m = re.search(anchor, src)
        assert m, f"{page}: ancre introuvable"
        out = src[:m.start()] + "\n\n    " + block + src[m.start():]
    if "/assets/avis.css" not in out:
        out = re.sub(r'(  <link rel="stylesheet" href="/assets/guides\.css[^"]*">\n)', lambda m: m.group(1) + CSS_LINK, out, count=1)
        assert "/assets/avis.css" in out, f"{page}: lien CSS non ajouté"
    else:
        out = re.sub(r'/assets/avis\.css\?v=\d+', CSS_LINK.split('href="')[1].split('"')[0], out)
    if P_START in out:
        out = re.sub(re.escape(P_START) + r".*?" + re.escape(P_END), lambda m: pill(), out, flags=re.S)
    if out != src:
        open(path, "w", encoding="utf-8", newline="\r\n" if crlf else "\n").write(out)
        print("mis à jour :", page)


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--print":
        print(fragment(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else "Ce que nos clients disent de Cédric"))
    else:
        for p, (s, t, a) in PAGES.items():
            apply(p, s, t, a)
