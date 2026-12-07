#!/usr/bin/env python3
import datetime, os, sys, unittest
from zoneinfo import ZoneInfo
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),".."))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import cron_gate as g, check_freshness as cf
P=ZoneInfo("Europe/Paris")
def at(*a): return datetime.datetime(*a,tzinfo=P)
class Fresh(unittest.TestCase):
    def test_ok_pending_missed_duplicate(self):
        snaps=[at(2026,12,6,21,43),at(2026,12,7,0,19)]           # 2 relevés dans la fenêtre 21:00 → doublon
        ev=cf.evaluate("valorant",snaps,at(2026,12,7,12,0),days=2)
        st={r[0]:r[4] for r in ev}
        self.assertEqual(st[at(2026,12,6,21)],"duplicate")
        self.assertEqual(st[at(2026,12,6,13)],"missed")           # aucun relevé et 8 h de grâce dépassées
        self.assertEqual(cf.evaluate("valorant",[],at(2026,12,6,14,0),days=1)[-1][4],"pending")   # 1 h après l'ouverture : on attend
    def test_derniere_fenetre_en_cours_n_est_pas_manquee(self):
        ev=cf.evaluate("valorant",[],at(2026,12,7,13,30),days=1)
        self.assertEqual(ev[-1][0],at(2026,12,7,13)); self.assertEqual(ev[-1][4],"pending")
    def test_failing_recents_seulement(self):
        ev=cf.evaluate("valorant",[],at(2026,12,7,12,0),days=5)
        self.assertTrue(cf.failing("valorant",ev))
        self.assertEqual(cf.failing("valorant",ev,at(2026,12,8)),[])
    def test_steam_grace_24h(self):
        ev=cf.evaluate("steam",[],at(2026,12,2,20,0),days=3)       # fenêtre ouverte mar. 1er 20:30, 23 h 30 plus tard
        self.assertEqual(ev[-1][4],"pending")
        ev=cf.evaluate("steam",[],at(2026,12,2,21,0),days=3)
        self.assertEqual(ev[-1][4],"missed")
    def test_parse_et_sujets(self):
        rows=cf.parse_log("2026-12-06T21:43:03+01:00\tValorant 2026-12-06\n2026-12-06T02:19:34+01:00\tSnapshot 2026-12-06\n2026-12-06T03:00:00+01:00\tReplays 2026\n")
        self.assertEqual(len(cf.snapshots(rows,"valorant")),2); self.assertEqual(len(cf.snapshots(rows,"steam")),1)
    def test_workflow_existe_et_lance_le_script(self):
        t=open(os.path.join(ROOT,".github","workflows","watchdog.yml"),encoding="utf-8").read()
        self.assertIn("tools/check_freshness.py",t); self.assertIn("fetch-depth: 0",t)
if __name__=="__main__": unittest.main()
