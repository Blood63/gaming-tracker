#!/usr/bin/env python3
"""Parsing et fusion des durées / guides Steam. Aucun appel réseau."""
import json, os, unittest
import importlib.util
ROOT = os.path.join(os.path.dirname(__file__), "..")
spec = importlib.util.spec_from_file_location("fetch_steam_guides", os.path.join(ROOT, "tools", "fetch_steam_guides.py"))
fg = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fg)

WT = """{{Infobox game
|steam appid  = 3159330
|hltb         = 145003
}}
==Video==
{{Video
|hdr                        = true
|hdr notes                  = Amélioré par un correctif. {{Refcheck|user=JoueurExemple|date=2025-03-19}}
|ultrawidescreen            = false
|upscaling                  = true
|upscaling tech             = DLSS 3.7, FSR 3.1
|120 fps                    = true
}}
==Input==
{{Input
|full controller            = true
|controller support         = true
|key remap                  = true
}}
{{Save game cloud syncing
|steam cloud               = true
|ubisoft connect           = unknown
}}
"""

OTHER = "{{Infobox game\n|steam appid  = 730\n|hltb = 999\n}}\n{{Video\n|hdr = true\n}}\n"

HTML = """
<a data-publishedfileid="42" href="https://steamcommunity.com/sharedfiles/filedetails/?id=42">
  <div class="workshopItemTitle">
    Parcours 100 %
  </div>
  <div class="workshopItemAuthorLine">par&nbsp;<span class="workshopItemAuthorName">JoueurExemple</span></div>
</a>
<a data-publishedfileid="42" href="https://steamcommunity.com/sharedfiles/filedetails/?id=42">
  <div class="workshopItemTitle">Doublon</div>
</a>
<a data-publishedfileid="7" href="https://steamcommunity.com/sharedfiles/filedetails/?id=7">
  <div class="workshopItemTitle">  Réglages &amp; perf  </div>
  <span class="workshopItemAuthorName">AutreJoueur</span>
</a>
"""

HLTB_PAGE = """<script id="__NEXT_DATA__" type="application/json">{"props":{"pageProps":{"game":{"data":{"game":[{"game_id":145003,"game_name":"Assassin's Creed Shadows","release_world":"2025-03-20","comp_main":131411,"comp_main_count":207,"comp_plus":233828,"comp_plus_count":581,"comp_100":0,"comp_100_count":0}]}}}}}</script>"""


class Parse(unittest.TestCase):
    def test_nom_strict_et_edition(self):
        self.assertTrue(fg.same_game("The Last of Us™ Part I", "The Last of Us Part 1"))
        self.assertFalse(fg.same_game("Life is Strange", "Life is Strange: True Colors"))
        self.assertFalse(fg.close_game("Life is Strange", "Life is Strange: True Colors"))
        self.assertTrue(fg.close_game("The Quarry", "The Quarry Remastered"))
        self.assertFalse(fg.years_ok(2024, "2003-10-29"))
        self.assertTrue(fg.years_ok(2025, "2025-03-20"))
        self.assertTrue(fg.years_ok(None, "2003-01-01"))

    def test_durees_zero_ignorees(self):
        rec = fg.hltb_record({"game_id": 1, "game_name": "Jeu", "comp_main": 3600, "comp_main_count": 4, "comp_100": 0, "comp_100_count": 12, "comp_plus": 7200, "comp_plus_count": 0})
        self.assertEqual(rec["main_s"], 3600)
        self.assertNotIn("complete_s", rec)
        self.assertNotIn("extra_s", rec)
        self.assertEqual(rec["url"], "https://howlongtobeat.com/game/1")
        self.assertIsNone(fg.hltb_record({"game_id": 1, "comp_main": 10, "comp_main_count": 1}))

    def test_choix_hltb_refuse_un_homonyme(self):
        hits = [
            {"game_id": 1, "game_name": "Call of Duty", "release_world": "2003-10-29", "profile_platform": "PC", "game_type": "game", "comp_main": 100, "comp_main_count": 50},
            {"game_id": 2, "game_name": "Call of Duty", "release_world": "2024-10-25", "profile_platform": "PC", "game_type": "game", "comp_main": 100, "comp_main_count": 5},
        ]
        got = fg.pick_hltb("Call of Duty®", hits, steam_year=2024)
        self.assertEqual(got["game_id"], 2)
        # portage PC : un seul homonyme exact, même si HowLongToBeat date la sortie console
        self.assertEqual(fg.pick_hltb("Detroit: Become Human", [{"game_id": 31388, "game_name": "Detroit: Become Human", "release_world": "2018"}], steam_year=2020)["game_id"], 31388)
        # deux « Call of Duty » et aucune année assez proche : on n'attache pas le mauvais jeu
        self.assertIsNone(fg.pick_hltb("Call of Duty", hits, steam_year=2022))
        self.assertIsNone(fg.pick_hltb("Life is Strange: True Colors", [{"game_id": 3, "game_name": "Life is Strange", "release_world": "2015-01-01", "comp_main_count": 9}]))
        linked = fg.pick_hltb("Assassin's Creed Shadows", [{"game_id": 145003, "game_name": "Assassin's Creed Shadows", "release_world": "2025-03-20"}], pcgw_id=145003, steam_year=2025)
        self.assertEqual(linked["game_id"], 145003)

    def test_page_hltb(self):
        g = fg.parse_hltb_page(HLTB_PAGE, 145003)
        rec = fg.hltb_record(g)
        self.assertEqual(rec["main_s"], 131411)
        self.assertEqual(rec["extra_n"], 581)
        self.assertNotIn("complete_s", rec)
        self.assertIsNone(fg.parse_hltb_page("<html>Just a moment</html>"))

    def test_pcgw_appid_et_conseils_sans_pseudo(self):
        page = fg.parse_pcgw(WT, 3159330, "Assassin's Creed Shadows")
        self.assertEqual(page["hltb_id"], 145003)
        texts = [t["text"] for t in page["tips"]]
        self.assertIn("Le HDR est disponible.", texts)
        self.assertIn("Les sauvegardes sont synchronisées avec Steam Cloud.", texts)
        self.assertIn("Le jeu se joue entièrement à la manette.", texts)
        self.assertNotIn("Une manette est prise en charge.", texts)  # déjà couvert
        self.assertTrue(any(t.startswith("Mise à l'échelle disponible : DLSS") for t in texts))
        self.assertFalse(any("JoueurExemple" in t for t in texts))
        blob = json.dumps(page)
        self.assertNotIn("JoueurExemple", blob)
        self.assertNotIn("author", blob)
        self.assertIsNone(fg.parse_pcgw(OTHER, 3159330, "Counter-Strike 2"))
        self.assertIsNone(fg.parse_pcgw("", 1, "X"))

    def test_guides_steam_sans_auteur(self):
        guides = fg.parse_steam_guides(HTML)
        self.assertEqual([g["id"] for g in guides], ["42", "7"])
        self.assertEqual(guides[0]["title"], "Parcours 100 %")
        self.assertEqual(guides[1]["title"], "Réglages & perf")
        blob = json.dumps(guides)
        self.assertNotIn("JoueurExemple", blob)
        self.assertNotIn("AutreJoueur", blob)
        self.assertNotIn("author", blob)
        self.assertIsNone(fg.parse_steam_guides("<html>Just a moment...</html>"))
        self.assertEqual(fg.parse_steam_guides("<div class='workshopItemTitle'></div>"), [])
        adult = '<a data-publishedfileid="9"><div class="workshopItemTitle">HENTAI! Not there</div></a><a data-publishedfileid="8"><div class="workshopItemTitle">⸸</div></a>'
        self.assertEqual(fg.parse_steam_guides(adult), [])

    def test_fusion_ne_perd_pas_une_fiche(self):
        prev = {"games": {"1": {"appid": 1, "name": "Ancien", "hltb": {"id": 9, "name": "Ancien", "url": "https://howlongtobeat.com/game/9", "main_s": 100, "main_n": 2}, "guides": [{"id": "3", "title": "Déjà là", "url": "https://steamcommunity.com/sharedfiles/filedetails/?id=3"}]}}}
        upd = fg.build_update({"appid": 1, "name": "Ancien"}, None, None, None, False, False, False)
        merged = fg.merge_all(prev, {1: upd})
        self.assertEqual(merged["1"]["hltb"]["main_s"], 100)
        self.assertEqual(merged["1"]["guides"][0]["title"], "Déjà là")
        # un autre jeu déjà en cache reste, même s'il n'est pas dans cette passe
        merged = fg.merge_all(prev, {2: fg.build_update({"appid": 2, "name": "Nouveau"}, {"game_id": 4, "game_name": "Nouveau", "comp_main": 7200, "comp_main_count": 3}, {"title": "Nouveau", "url": "https://www.pcgamingwiki.com/wiki/Nouveau", "tips": []}, [], True, True, True)})
        self.assertEqual(merged["1"]["hltb"]["id"], 9)
        self.assertEqual(merged["2"]["hltb"]["main_s"], 7200)
        self.assertNotIn("location", json.dumps(merged))
        self.assertNotIn("country", json.dumps(merged))


if __name__ == "__main__":
    unittest.main()
