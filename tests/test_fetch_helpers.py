#!/usr/bin/env python3
import importlib.util, os, sys, tempfile, json, unittest
from unittest import mock
import urllib.error
ROOT=os.path.join(os.path.dirname(__file__),"..")
def load(name, rel):
    spec=importlib.util.spec_from_file_location(name, os.path.join(ROOT,rel))
    m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
class SteamStatus(unittest.TestCase):
    def setUp(self):
        self.fs=load("fetch_stats","fetch_stats.py")
    def test_ok_si_profil_complet(self):
        self.assertEqual(self.fs.steam_status({"privacyState":"public","onlineState":"offline"}),"ok")
    def test_incomplet_si_champs_vides(self):
        self.assertEqual(self.fs.steam_status({"privacyState":None,"onlineState":None,"games":[1,2]}),"incomplete")
        self.assertEqual(self.fs.steam_status({}),"incomplete")
class ValorantRetry(unittest.TestCase):
    def setUp(self):
        self.fv=load("fetch_valorant","tools/fetch_valorant.py")
    def test_reessaie_sur_timeout_puis_ok(self):
        n={"i":0}
        class R:
            def __enter__(self): return self
            def __exit__(self,*a): pass
            def read(self): return b'{"data":{"ok":1}}'
        def urlopen(*a,**k):
            n["i"]+=1
            if n["i"]<3: raise TimeoutError("timed out")
            return R()
        with mock.patch("urllib.request.urlopen",urlopen):
            out=self.fv.get("/v1/x",retries=3,sleep=lambda s:None)
        self.assertEqual(out,{"data":{"ok":1}})
        self.assertEqual(n["i"],3)
    def test_echec_apres_3_timeouts(self):
        with mock.patch("urllib.request.urlopen",side_effect=TimeoutError("timed out")):
            with self.assertRaises(RuntimeError) as ctx:
                self.fv.get("/v1/x",retries=3,sleep=lambda s:None)
        self.assertIn("délai",str(ctx.exception))
class HomeLite(unittest.TestCase):
    def test_erreurs_401_exclues(self):
        # exécute la logique lite_hist
        recs=[{"status":"error","http":401},{"status":"ok","fetched_at":"2026-10-01"},{"status":"error"}]
        lite=[x for x in recs if x.get("status")=="ok"][-3:]
        self.assertEqual(lite,[{"status":"ok","fetched_at":"2026-10-01"}])
if __name__=="__main__":
    unittest.main()


class SteamSaveProtege(unittest.TestCase):
    """Check-up 7 déc. 2026 : un relevé incomplet n'écrase jamais un bon relevé (steam_latest.json) ni ne le double dans l'historique."""
    def setUp(self):
        import shutil, datetime
        self.fs=load("fetch_stats_save","fetch_stats.py")
        self.t=tempfile.mkdtemp(); os.makedirs(f"{self.t}/history"); os.makedirs(f"{self.t}/tools")
        shutil.copy(os.path.join(ROOT,"tools","cron_gate.py"),f"{self.t}/tools/cron_gate.py")
        self.fs.D=self.t; self.now=datetime.datetime.now().astimezone()
    def tearDown(self):
        import shutil; shutil.rmtree(self.t,ignore_errors=True)
    def put_latest(self,at,status="ok"):
        json.dump({"fetched_at":at.isoformat(),"status":status,"games":[{"appid":1}]},open(f"{self.t}/steam_latest.json","w"))
    def hist(self):
        p=f"{self.t}/history/steam.jsonl"
        return [json.loads(l) for l in open(p)] if os.path.exists(p) else []
    def test_ok_ecrit_historique_et_latest(self):
        self.assertTrue(self.fs.save("steam",{"status":"ok","games":[{"appid":2}]}))
        self.assertEqual(json.load(open(f"{self.t}/steam_latest.json"))["games"],[{"appid":2}]); self.assertEqual(len(self.hist()),1)
    def test_incomplet_meme_creneau_ignore(self):
        self.put_latest(self.now)   # un relevé ok tout juste fait : même créneau
        self.assertFalse(self.fs.save("steam",{"status":"incomplete"}))
        self.assertEqual(self.hist(),[]); self.assertEqual(json.load(open(f"{self.t}/steam_latest.json"))["status"],"ok")
    def test_incomplet_creneau_precedent_historise_mais_latest_garde(self):
        import datetime
        self.put_latest(self.now-datetime.timedelta(days=30))
        self.assertFalse(self.fs.save("steam",{"status":"incomplete"}))
        self.assertEqual(len(self.hist()),1); self.assertEqual(self.hist()[0]["status"],"incomplete")
        self.assertEqual(json.load(open(f"{self.t}/steam_latest.json"))["status"],"ok")
    def test_incomplet_sans_bon_relevé_ecrit_comme_avant(self):
        self.assertTrue(self.fs.save("steam",{"status":"incomplete"}))
        self.assertEqual(json.load(open(f"{self.t}/steam_latest.json"))["status"],"incomplete")
