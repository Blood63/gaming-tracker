#!/usr/bin/env python3
"""Durées HowLongToBeat et infos de guides (PCGamingWiki, guides Steam) pour les jeux suivis.

Écrit UNIQUEMENT steam_guides.json (ajout, jamais les autres JSON). Une source qui ne répond pas
laisse l'ancienne fiche de ce jeu en place. Aucune durée ni aucun conseil n'est inventé :
on ne garde que des champs structurés (temps HLTB, cases PCGamingWiki, titres de guides).
Les noms d'auteurs de guides ne sont pas enregistrés.

Dépendance réseau : curl_cffi (empreinte navigateur, exigée par HowLongToBeat).
  python3 -m pip install 'curl_cffi==0.17.1'
"""
import datetime, html, json, os, re, sys, time, unicodedata
from urllib.parse import quote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = "steam_guides.json"
HLTB = "https://howlongtobeat.com"
PCGW = "https://www.pcgamingwiki.com/w/api.php"
UA_SLEEP = float(os.environ.get("GUIDES_SLEEP", "0.6"))
LIMIT_GUIDES = 5
# clés interdites : vie privée (localisation, identifiants, auteurs de guides)
BAN_KEY = re.compile(r"(?i)^(location|city|ville|loccityid|locstatecode|loccountrycode|country|countrycode|author|persona|steamid|steamid64|uid|email|player|nickname|pseudo)$")
ROMAN = {"i": "1", "ii": "2", "iii": "3", "iv": "4", "v": "5", "vi": "6", "vii": "7", "viii": "8", "ix": "9"}
EXTRA_OK = {"remastered", "definitive", "goty", "edition", "complete", "pc", "game", "hd"}
NEXT_DATA = re.compile(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', re.S)
GUIDE_RE = re.compile(r'data-publishedfileid="(\d+)"[\s\S]{0,1500}?class="workshopItemTitle">\s*([^<]+?)\s*</div>', re.I)
# titres trop courts ou explicitement sexuels : on ne les publie pas sur le site public
SKIP_TITLE = re.compile(r"(?i)\b(hentai|porn|nsfw|xxx)\b|変態")
FIELD_RE = re.compile(r"^\|([^|\n=]+?)\s*=\s*(.*)$", re.M)
APPID_RE = re.compile(r"\|\s*steam appid\s*=\s*(\d+)", re.I)
HLTB_ID_RE = re.compile(r"\|\s*hltb\s*=\s*(\d+)", re.I)

# cases PCGamingWiki → phrase française. On ne reprend JAMAIS les notes (elles citent des pseudos).
TIPS = (
    ("Save game cloud syncing", (
        ("steam cloud", "true", "Les sauvegardes sont synchronisées avec Steam Cloud."),
        ("ubisoft connect", "true", "Les sauvegardes sont synchronisées avec Ubisoft Connect."),
    )),
    ("Video", (
        ("ultrawidescreen", "true", "L'ultra-large (21:9 et plus) est pris en charge."),
        ("hdr", "true", "Le HDR est disponible."),
        ("120 fps", "true", "Un mode 120 images/seconde est disponible."),
        ("borderless windowed", "true", "Le mode fenêtré sans bordure est disponible."),
    )),
    ("Input", (
        ("full controller", "true", "Le jeu se joue entièrement à la manette."),
        ("controller support", "true", "Une manette est prise en charge."),
        ("key remap", "true", "Les commandes clavier sont remappables."),
    )),
)


def norm_name(s):
    # ™ se décompose en « TM » avec NFKD : on retire le symbole avant, sinon « Part I » ne colle plus à « Part 1 ».
    s = str(s or "").replace("™", "").replace("®", "").replace("’", "'").replace("–", "-").replace("—", "-")
    s = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = s.lower()
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def fold_num(s):
    return " ".join(ROMAN.get(t, t) for t in s.split())


def same_game(a, b):
    na, nb = norm_name(a), norm_name(b)
    if not na or not nb:
        return False
    return na == nb or fold_num(na) == fold_num(nb)


def close_game(a, b):
    """Même jeu avec un mot d'édition en plus (Remastered, année). Jamais un sous-titre (« True Colors »)."""
    if same_game(a, b):
        return True
    ta, tb = set(norm_name(a).split()), set(norm_name(b).split())
    if len(ta) < 2 or len(tb) < 2:
        return False
    small, big = (ta, tb) if len(ta) <= len(tb) else (tb, ta)
    if not small <= big:
        return False
    extra = big - small
    return all(re.fullmatch(r"(19|20)\d{2}", t) or t in EXTRA_OK for t in extra)


def year_of(s):
    m = re.search(r"(?:19|20)\d{2}", str(s or ""))
    return int(m.group(0)) if m else None


def years_ok(steam_year, hltb_release):
    hy = year_of(hltb_release)
    if steam_year and hy and abs(int(steam_year) - hy) > 1:
        return False
    return True


def positive_seconds(seconds, count):
    try:
        s, n = int(seconds), int(count)
    except (TypeError, ValueError):
        return None
    if s <= 0 or n <= 0:
        return None
    return s, n


def hltb_record(g):
    """Identité HLTB + temps (secondes et nombre de relevés). 0 ou absent : le champ de durée est omis, jamais inventé."""
    if not isinstance(g, dict) or not g.get("game_id") or not g.get("game_name"):
        return None
    out = {
        "id": int(g["game_id"]),
        "name": str(g["game_name"]),
        "url": f"{HLTB}/game/{int(g['game_id'])}",
    }
    if g.get("release_world"):
        out["release"] = str(g["release_world"])[:10]
    for key, sec, cnt in (("main", "comp_main", "comp_main_count"), ("extra", "comp_plus", "comp_plus_count"), ("complete", "comp_100", "comp_100_count")):
        got = positive_seconds(g.get(sec), g.get(cnt))
        if not got:
            continue
        out[key + "_s"], out[key + "_n"] = got
    return out


def year_dist(steam_year, hltb_release):
    hy = year_of(hltb_release)
    if not steam_year or not hy:
        return None
    return abs(int(steam_year) - hy)


def pick_hltb(steam_name, hits, pcgw_id=None, steam_year=None):
    """Un seul homonyme exact est accepté (portage PC plus tardif). Plusieurs homonymes : l'année Steam départage, sinon on ne choisit pas."""
    hits = [h for h in (hits or []) if isinstance(h, dict) and h.get("game_name")]
    if pcgw_id:
        linked = [h for h in hits if str(h.get("game_id")) == str(pcgw_id) and close_game(steam_name, h.get("game_name"))]
        if len(linked) == 1:
            return linked[0]
    exact = [h for h in hits if same_game(steam_name, h.get("game_name"))]
    if len(exact) == 1:
        return exact[0]
    if len(exact) > 1:
        known = [(year_dist(steam_year, h.get("release_world")), h) for h in exact]
        known = [p for p in known if p[0] is not None]
        known.sort(key=lambda p: p[0])
        if known and known[0][0] <= 1 and (len(known) == 1 or known[1][0] > known[0][0]):
            return known[0][1]
        return None
    close = [h for h in hits if close_game(steam_name, h.get("game_name"))]
    if len(close) == 1:
        d = year_dist(steam_year, close[0].get("release_world"))
        if d is None or d <= 3:
            return close[0]
    return None


def parse_hltb_page(html, expect_id=None):
    if not html or "__NEXT_DATA__" not in html:
        return None
    m = NEXT_DATA.search(html)
    if not m:
        return None
    try:
        data = json.loads(m.group(1))
        games = data["props"]["pageProps"]["game"]["data"]["game"]
    except (KeyError, TypeError, json.JSONDecodeError):
        return None
    if not isinstance(games, list):
        return None
    if expect_id:
        games = [g for g in games if str(g.get("game_id")) == str(expect_id)] or games
    return games[0] if games else None


def find_template(wt, name):
    low, key, start = wt.lower(), "{{" + name.lower(), 0
    while True:
        i = low.find(key, start)
        if i < 0:
            return None
        j = i + len(key)
        if j < len(wt) and wt[j].isalnum():
            start = j
            continue
        depth = 0
        k = i
        while k < len(wt) - 1:
            if wt[k:k + 2] == "{{":
                depth += 1
                k += 2
                continue
            if wt[k:k + 2] == "}}":
                depth -= 1
                k += 2
                if depth == 0:
                    return wt[i:k]
                continue
            k += 1
        return None


def template_fields(tmpl):
    out = {}
    for m in FIELD_RE.finditer(tmpl or ""):
        k = re.sub(r"\s+", " ", m.group(1).strip().lower())
        out[k] = m.group(2).strip()
    return out


def pcgw_tips(wt, url):
    """Conseils spoiler-free : uniquement des cases à vrai, jamais le texte des notes."""
    tips, seen = [], set()
    for tname, rows in TIPS:
        fields = template_fields(find_template(wt or "", tname))
        for key, want, text in rows:
            if fields.get(key, "").strip().lower() != want or text in seen:
                continue
            # « manette prise en charge » est déjà couvert par « entièrement à la manette »
            if key == "controller support" and fields.get("full controller", "").strip().lower() == "true":
                continue
            seen.add(text)
            tips.append({"text": text, "source": "PCGamingWiki", "url": url})
    fields = template_fields(find_template(wt or "", "Video"))
    tech = fields.get("upscaling tech", "")
    if fields.get("upscaling", "").strip().lower() == "true" and tech and not re.search(r"[{}\[\]<>]|https?://", tech) and len(tech) <= 80:
        tips.append({"text": "Mise à l'échelle disponible : " + re.sub(r"\s+", " ", tech).strip() + ".", "source": "PCGamingWiki", "url": url})
    return tips[:6]


def parse_pcgw(wt, appid, title):
    """None si la page n'est pas celle de cet AppID (on ne mélange pas deux jeux)."""
    if not wt:
        return None
    m = APPID_RE.search(wt)
    if not m or int(m.group(1)) != int(appid):
        return None
    url = "https://www.pcgamingwiki.com/wiki/" + quote(str(title).replace(" ", "_"), safe="()!*',-._~")
    hid = HLTB_ID_RE.search(wt)
    return {
        "title": str(title),
        "url": url,
        "hltb_id": int(hid.group(1)) if hid else None,
        "tips": pcgw_tips(wt, url),
    }


def parse_steam_guides(page, limit=LIMIT_GUIDES):
    """Titres + liens seulement. None si la page n'est pas une liste de guides (défi, erreur)."""
    if not page or "workshopItemTitle" not in page:
        return None
    out, seen = [], set()
    for gid, title in GUIDE_RE.findall(page):
        if gid in seen:
            continue
        title = re.sub(r"\s+", " ", html.unescape(title)).strip()
        if not title or len(title) < 3 or len(title) > 180 or SKIP_TITLE.search(title):
            continue
        seen.add(gid)
        out.append({
            "id": gid,
            "title": title,
            "url": f"https://steamcommunity.com/sharedfiles/filedetails/?id={gid}",
        })
        if len(out) >= limit:
            break
    return out


def scrub(o):
    if isinstance(o, dict):
        return {k: scrub(v) for k, v in o.items() if not BAN_KEY.match(str(k)) and v is not None}
    if isinstance(o, list):
        return [scrub(x) for x in o]
    return o


def merge_game(old, new):
    """Une source en échec (ok=False) conserve la valeur précédente. Les autres jeux ne sont pas touchés."""
    old = old or {}
    out = {"appid": int(new["appid"]), "name": new.get("name") or old.get("name")}
    for key in ("hltb", "pcgw", "guides"):
        if new.get(key + "_ok"):
            out[key] = new.get(key)
        elif key in old:
            out[key] = old[key]
        else:
            out[key] = [] if key == "guides" else None
    return scrub(out)


def merge_all(previous, updates):
    games = dict((previous or {}).get("games") or {})
    for appid, upd in updates.items():
        games[str(appid)] = merge_game(games.get(str(appid)), upd)
    return games


def search_terms(name):
    name = str(name or "").replace("™", "").replace("®", "").replace("’", "'")
    return [t for t in name.split() if t][:8]


def hltb_payload(name):
    return {
        "searchType": "games",
        "searchTerms": search_terms(name),
        "searchPage": 1,
        "size": 8,
        "searchOptions": {
            "games": {
                "userId": 0,
                "platform": {"mode": "include", "values": []},
                "sortCategory": "popular",
                "rangeCategory": "main",
                "rangeTime": {"min": None, "max": None},
                "gameplay": {"perspective": "", "flow": "", "genre": "", "difficulty": ""},
                "rangeYear": {"min": "", "max": ""},
                "modifier": "",
            },
            "users": {"sortCategory": "postcount"},
            "lists": {"sortCategory": "follows"},
            "filter": "",
            "sort": 0,
            "randomizer": 0,
        },
        "useCache": True,
    }


class GuideFetch:
    """Réseau. Les méthodes renvoient None en cas d'échec (le fichier n'est pas écrasé pour autant)."""

    def __init__(self, session, sleep=time.sleep):
        self.s = session
        self.sleep = sleep
        self.token = None

    def _get(self, url, params=None, headers=None, cookies=None):
        try:
            r = self.s.get(url, params=params, headers=headers or {}, cookies=cookies, timeout=40)
        except Exception as e:
            print("  réseau", type(e).__name__, file=sys.stderr)
            return None
        if r.status_code != 200:
            return None
        text = r.text or ""
        if text.lstrip().lower().startswith("<!doctype") and "Just a moment" in text:
            return None
        return r

    def _hltb_token(self):
        r = self._get(f"{HLTB}/api/search/site/init", params={"t": str(int(time.time() * 1000))}, headers={"Referer": HLTB + "/"})
        if not r:
            return None
        try:
            self.token = r.json().get("token")
        except Exception:
            self.token = None
        return self.token

    def hltb_search(self, name):
        if not self.token and not self._hltb_token():
            return None
        headers = {"Referer": HLTB + "/", "Origin": HLTB, "Content-Type": "application/json", "x-auth-token": self.token}
        try:
            r = self.s.post(f"{HLTB}/api/search/site", json=hltb_payload(name), headers=headers, timeout=40)
        except Exception:
            return None
        if r.status_code == 403:
            self.token = None
            if not self._hltb_token():
                return None
            headers["x-auth-token"] = self.token
            try:
                r = self.s.post(f"{HLTB}/api/search/site", json=hltb_payload(name), headers=headers, timeout=40)
            except Exception:
                return None
        if r.status_code == 429:
            self.sleep(20)
            return None
        if r.status_code != 200:
            return None
        try:
            data = r.json()
        except Exception:
            return None
        hits = data.get("data") if isinstance(data, dict) else None
        return hits if isinstance(hits, list) else None

    def hltb_page(self, game_id):
        r = self._get(f"{HLTB}/game/{int(game_id)}", headers={"Referer": HLTB + "/"})
        if not r:
            return None
        return parse_hltb_page(r.text, game_id)

    def pcgw(self, appid, name):
        r = self._get(PCGW, params={"action": "query", "list": "search", "srsearch": name, "srlimit": 5, "format": "json"})
        if not r:
            return None
        try:
            hits = r.json().get("query", {}).get("search") or []
        except Exception:
            return None
        titles = [h.get("title") for h in hits if h.get("title")]
        titles.sort(key=lambda t: 0 if same_game(name, t) else 1)
        # recherche OK mais aucune page : rien à citer (pas un échec réseau)
        if not titles:
            return {"title": None, "url": None, "hltb_id": None, "tips": []}
        saw = False
        for title in titles[:3]:
            self.sleep(UA_SLEEP)
            p = self._get(PCGW, params={"action": "parse", "page": title, "prop": "wikitext", "format": "json", "formatversion": 2, "redirects": 1})
            if not p:
                continue
            saw = True
            try:
                body = p.json().get("parse") or {}
                wt = body.get("wikitext") or ""
                got = body.get("title") or title
            except Exception:
                continue
            parsed = parse_pcgw(wt, appid, got)
            if parsed:
                return parsed
        if not saw:
            return None
        return {"title": None, "url": None, "hltb_id": None, "tips": []}

    def steam_guides(self, appid):
        # Le hub public demande parfois d'afficher le contenu mature : même geste que le bouton « Voir le hub ».
        r = self._get(
            f"https://steamcommunity.com/app/{int(appid)}/guides/",
            params={"browsefilter": "trend", "l": "french"},
            cookies={"wants_mature_content_apps": str(int(appid))},
        )
        if not r:
            return None
        return parse_steam_guides(r.text)


def build_update(game, hltb_hit, pcgw, guides, hltb_ok, pcgw_ok, guides_ok):
    rec = hltb_record(hltb_hit) if hltb_ok else None
    return {
        "appid": int(game["appid"]),
        "name": game["name"],
        "hltb_ok": hltb_ok,
        "pcgw_ok": pcgw_ok,
        "guides_ok": guides_ok,
        "hltb": rec,
        "pcgw": {"title": pcgw.get("title"), "url": pcgw.get("url"), "tips": pcgw.get("tips") or []} if pcgw_ok and pcgw and pcgw.get("url") else (None if pcgw_ok else None),
        "guides": guides if guides_ok and guides is not None else ([] if guides_ok else None),
    }


def _page_matches(steam_name, page, steam_year):
    """La page HLTB citée par PCGamingWiki : homonyme exact, ou édition proche si l'année n'est pas loin."""
    name = page.get("game_name")
    if same_game(steam_name, name):
        return True
    if not close_game(steam_name, name):
        return False
    d = year_dist(steam_year, page.get("release_world"))
    return d is None or d <= 3


def enrich_game(fetch, game, steam_year=None):
    pcgw_ok, pcgw = True, None
    try:
        pcgw = fetch.pcgw(game["appid"], game["name"])
        pcgw_ok = pcgw is not None
    except Exception as e:
        pcgw_ok = False
        print("  pcgw", e, file=sys.stderr)
    hltb_hit, hltb_ok = None, False
    hid = (pcgw or {}).get("hltb_id") if pcgw_ok else None
    try:
        # l'id HLTB de la page PCGamingWiki (déjà filtrée par AppID) est prioritaire
        if hid:
            page = fetch.hltb_page(hid)
            if page is not None and _page_matches(game["name"], page, steam_year):
                hltb_hit, hltb_ok = page, True
        if not hltb_ok:
            hits = fetch.hltb_search(game["name"])
            if hits is not None:
                hltb_ok = True
                hltb_hit = pick_hltb(game["name"], hits, hid, steam_year)
    except Exception as e:
        hltb_ok = False
        print("  hltb", e, file=sys.stderr)
    guides, guides_ok = None, False
    try:
        guides = fetch.steam_guides(game["appid"])
        guides_ok = guides is not None
    except Exception as e:
        print("  guides", e, file=sys.stderr)
    return build_update(game, hltb_hit, pcgw, guides, hltb_ok, pcgw_ok, guides_ok)


def load_games():
    data = json.load(open(os.path.join(ROOT, "steam_latest.json"), encoding="utf-8"))
    games = []
    for g in data.get("games") or []:
        if g.get("appid") and g.get("name"):
            games.append({"appid": int(g["appid"]), "name": str(g["name"])})
    return games


def load_years():
    path = os.path.join(ROOT, "store.json")
    if not os.path.exists(path):
        return {}
    apps = json.load(open(path, encoding="utf-8")).get("apps") or {}
    return {int(k): year_of((v or {}).get("release_date")) for k, v in apps.items() if str(k).isdigit()}


def load_previous():
    path = os.path.join(ROOT, OUT)
    if not os.path.exists(path):
        return {"games": {}}
    return json.load(open(path, encoding="utf-8"))


def save(games, fetched_at):
    doc = scrub({
        "v": 1,
        "fetched_at": fetched_at,
        "sources": ["HowLongToBeat", "PCGamingWiki", "Steam Community Guides"],
        "games": {k: games[k] for k in sorted(games, key=lambda x: int(x))},
    })
    path = os.path.join(ROOT, OUT)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, path)


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    only = [int(a) for a in argv if a.isdigit()]
    try:
        from curl_cffi import requests as creq
    except ImportError:
        print("curl_cffi manquant : python3 -m pip install 'curl_cffi==0.17.1'", file=sys.stderr)
        return 1
    games = load_games()
    if only:
        games = [g for g in games if g["appid"] in only]
    if not games:
        print("aucun jeu Steam à enrichir", file=sys.stderr)
        return 1
    years = load_years()
    previous = load_previous()
    fetch = GuideFetch(creq.Session(impersonate="chrome131"))
    updates, any_ok = {}, False
    for i, g in enumerate(games, 1):
        print(f"[{i}/{len(games)}] {g['name']}", flush=True)
        upd = enrich_game(fetch, g, years.get(g["appid"]))
        updates[g["appid"]] = upd
        if upd["hltb_ok"] or upd["pcgw_ok"] or upd["guides_ok"]:
            any_ok = True
        bits = []
        if upd.get("hltb"):
            bits.append("HLTB " + upd["hltb"]["name"])
        elif upd["hltb_ok"]:
            bits.append("HLTB —")
        else:
            bits.append("HLTB échec")
        if upd.get("pcgw") and upd["pcgw"].get("tips"):
            bits.append(f"{len(upd['pcgw']['tips'])} conseils")
        elif upd["pcgw_ok"]:
            bits.append("PCGW —")
        else:
            bits.append("PCGW échec")
        if upd["guides_ok"]:
            bits.append(f"{len(upd.get('guides') or [])} guides")
        else:
            bits.append("guides échec")
        print("   ", " · ".join(bits), flush=True)
        fetch.sleep(UA_SLEEP)
    if not any_ok:
        print("aucune source n'a répondu : steam_guides.json inchangé", file=sys.stderr)
        return 1
    merged = merge_all(previous, updates)
    save(merged, datetime.datetime.now().astimezone().isoformat(timespec="seconds"))
    print(f"{OUT} : {len(merged)} jeux")
    return 0


if __name__ == "__main__":
    sys.exit(main())
