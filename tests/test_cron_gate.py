#!/usr/bin/env python3
import datetime, json, os, random, re, sys, tempfile, unittest
from zoneinfo import ZoneInfo
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),".."))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import cron_gate as g
PARIS=ZoneInfo("Europe/Paris")
def at(y,mo,d,h,m=0): return datetime.datetime(y,mo,d,h,m,tzinfo=PARIS)
def winter(h, m=0, day=10, month=11, year=2026):
    return datetime.datetime(year,month,day,h,m,tzinfo=PARIS)  # +0100
def workflow_crons(name):
    txt=open(os.path.join(ROOT,".github","workflows",name),encoding="utf-8").read()
    return re.findall(r'- cron: "([^"]+)"',txt)
class Season(unittest.TestCase):
    def test_hiver_premier_18h_ok(self):
        self.assertTrue(g.season_ok("valorant","17 12 * * *",winter(13,17)))
        self.assertFalse(g.season_ok("valorant","17 11 * * *",winter(13,17)))  # cron d'été
    def test_hiver_secours_18h_ok(self):
        self.assertTrue(g.season_ok("valorant","17 17 * * *",winter(18,17)))
        self.assertTrue(g.season_ok("valorant","17 15 * * *",winter(16,17)))   # nouveau secours
    def test_hiver_1h(self):
        self.assertTrue(g.season_ok("valorant","17 20 * * *",winter(21,17,day=9)))
        self.assertTrue(g.season_ok("valorant","17 0 * * *",winter(1,17)))
        self.assertFalse(g.season_ok("valorant","17 21 * * *",winter(21,17,day=9)))  # 23:17 d'été
    def test_cron_partage_entre_saisons(self):
        # 17 19 UTC = 20:17 Paris en hiver (créneau 18:00) ET 21:17 Paris en été (créneau 01:00)
        self.assertEqual(g.slot_of("valorant","17 19 * * *",winter(20,17)),"18:00")
        self.assertEqual(g.slot_of("valorant","17 19 * * *",at(2026,7,10,21,17)),"01:00")
        self.assertTrue(g.season_ok("valorant","17 19 * * *",at(2026,7,10,21,17)))
    def test_steam_hiver(self):
        self.assertTrue(g.season_ok("steam","43 19 * * 2",winter(20,43,day=3)))  # mardi
        self.assertTrue(g.season_ok("steam","43 23 * * 6",winter(0,43,day=8)))
        self.assertFalse(g.season_ok("steam","43 18 * * 2",winter(20,43,day=3)))
        self.assertTrue(g.season_ok("steam","43 2 * * 3",winter(3,43,day=4)))   # secours mercredi 03:43
    def test_inconnu(self):
        self.assertFalse(g.season_ok("valorant","17 7 * * *",winter(13)))
        self.assertIsNone(g.table("valorant").get("0 0 * * *"))
class Workflows(unittest.TestCase):
    """Les crons déclarés dans les workflows = ceux de cron_gate (sinon un cron serait ignoré sans bruit)."""
    def test_valorant(self): self.assertEqual(workflow_crons("valorant.yml"),g.crons("valorant"))
    def test_steam(self): self.assertEqual(workflow_crons("fetch.yml"),g.crons("steam"))
class Fenetres(unittest.TestCase):
    def test_valorant_partition_sans_trou_ni_chevauchement(self):
        s=lambda h,m=0:g.slot_start("valorant",winter(h,m,day=10))
        self.assertEqual(s(12,59),at(2026,11,9,21))
        self.assertEqual(s(13,0),at(2026,11,10,13))
        self.assertEqual(s(20,59),at(2026,11,10,13))
        self.assertEqual(s(21,0),at(2026,11,10,21))
        self.assertEqual(s(0,30),at(2026,11,9,21))
    def test_steam_fenetres(self):
        # mardi 2026-12-01, samedi 2026-12-05
        self.assertEqual(g.slot_start("steam",at(2026,12,2,16,47)),at(2026,12,1,20,30))      # mercredi 16:47
        self.assertEqual(g.slot_start("steam",at(2026,12,5,20,29)),at(2026,12,1,20,30))
        self.assertEqual(g.slot_start("steam",at(2026,12,5,20,30)),at(2026,12,5,20,30))
        self.assertEqual(g.slot_start("steam",at(2026,12,7,11,0)),at(2026,12,5,20,30))
    def test_changement_d_heure(self):
        # dimanche 25 oct. 2026 : 03:00 → 02:00 ; les fenêtres restent à l'heure locale
        self.assertEqual(g.slot_start("valorant",at(2026,10,26,12,0)),at(2026,10,25,21))
        self.assertEqual(g.slot_start("valorant",at(2026,10,26,13,5)),at(2026,10,26,13))
class SlotCovered(unittest.TestCase):
    def test_18h_deja_releve(self):
        now=winter(18,17)
        self.assertTrue(g.slot_covered(datetime.datetime(2026,11,10,16,5,tzinfo=PARIS),"valorant",now))
        self.assertFalse(g.slot_covered(datetime.datetime(2026,11,10,5,39,tzinfo=PARIS),"valorant",now))  # créneau 1 h
        self.assertFalse(g.slot_covered(datetime.datetime(2026,11,9,21,31,tzinfo=PARIS),"valorant",now))
    def test_1h_couvre_soiree_et_matin(self):
        now=winter(1,17)
        self.assertTrue(g.slot_covered(datetime.datetime(2026,11,9,22,10,tzinfo=PARIS),"valorant",now))
        self.assertTrue(g.slot_covered(datetime.datetime(2026,11,10,0,47,tzinfo=PARIS),"valorant",now))
        self.assertFalse(g.slot_covered(datetime.datetime(2026,11,9,20,59,tzinfo=PARIS),"valorant",now))  # fenêtre 18:00
    def test_incident_6_dec_pas_de_doublon(self):
        """Relevé de 21:43 (fenêtre 21:00) : le passage de 00:19 (cron « 18:17 » très en retard) ne refait pas un relevé."""
        snaps=[(at(2026,12,6,21,43),"ok")]
        self.assertTrue(g.covered(snaps,"valorant",at(2026,12,7,0,19)))
        # …mais à l'ouverture de la fenêtre 13:00 du lendemain, un nouveau relevé est dû
        self.assertFalse(g.covered(snaps,"valorant",at(2026,12,7,13,17)))
    def test_trou_de_midi_comble(self):
        """Avant : entre 12:00 et 13:00 aucune fenêtre ne comptait ; maintenant la fenêtre de 21:00 court jusqu'à 13:00."""
        snaps=[(at(2026,12,1,22,0),"ok")]
        self.assertTrue(g.covered(snaps,"valorant",at(2026,12,2,12,30)))
    def test_steam_mercredi_2_dec_pas_de_second_releve(self):
        snaps=[(at(2026,11,29,1,53),"ok"),(at(2026,12,2,16,47),"ok")]
        self.assertTrue(g.covered(snaps,"steam",at(2026,12,2,19,31)))   # avant : 2e relevé « incomplet »
    def test_steam_incomplet_reessaye_puis_abandonne(self):
        inc=lambda *a:(at(*a),"incomplete")
        self.assertTrue(g.covered([inc(2026,12,2,16,47)],"steam",at(2026,12,2,17,20)))      # < 1 h : on attend
        self.assertFalse(g.covered([inc(2026,12,2,16,47)],"steam",at(2026,12,2,19,31)))     # réessai
        self.assertTrue(g.covered([inc(2026,12,2,1,0),inc(2026,12,2,5,0),inc(2026,12,2,9,0)],"steam",at(2026,12,2,19,31)))  # 3 essais : stop
        self.assertTrue(g.covered([inc(2026,12,2,16,47),(at(2026,12,2,19,0),"ok")],"steam",at(2026,12,2,23,0)))
    def test_simulation_un_seul_releve_par_fenetre(self):
        """Semaine entière, retards aléatoires de 0 à 20 h, passages exécutés dans l'ordre : jamais 2 relevés dans une
        fenêtre, et un relevé dans chaque fenêtre où un passage a eu lieu."""
        for kind in ("valorant","steam"):
            for seed in range(30):
                rnd=random.Random(seed); events=[]
                day=at(2026,12,1,0)
                for n in range(14):
                    d=day+datetime.timedelta(days=n)
                    for wd,h,m in g.ATTEMPTS[kind]:
                        if wd is not None and d.weekday()!=wd: continue
                        t=datetime.datetime(d.year,d.month,d.day,h,m,tzinfo=PARIS)
                        events.append(t+datetime.timedelta(minutes=rnd.randint(0,20*60)))
                events.sort(); snaps=[]
                for t in events:
                    if not g.covered(snaps,kind,t): snaps.append((t,"ok"))
                per={}
                for t,_ in snaps: per.setdefault(g.slot_start(kind,t),[]).append(t)
                self.assertTrue(all(len(v)==1 for v in per.values()),(kind,seed,per))
                wins={g.slot_start(kind,t) for t in events}
                self.assertEqual(set(per),wins,(kind,seed))
class Cli(unittest.TestCase):
    def run_cli(self,*argv):
        import io, contextlib
        buf=io.StringIO()
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(io.StringIO()):
            g.main(list(argv))
        return buf.getvalue()
    def test_season_cli_hiver(self):
        out=self.run_cli("--kind","valorant","--phase","season","--event","schedule","--schedule","17 12 * * *","--now","2026-11-10T13:17:00+01:00")
        self.assertIn("run=true",out); self.assertIn("slot=18:00",out)
        out=self.run_cli("--kind","valorant","--phase","season","--event","schedule","--schedule","17 11 * * *","--now","2026-11-10T13:17:00+01:00")
        self.assertIn("run=false",out)
    def test_slot_skip_et_manuel(self):
        with tempfile.NamedTemporaryFile("w",suffix=".json",delete=False) as f:
            json.dump({"fetched_at":"2026-11-10T16:05:00+01:00"},f); path=f.name
        try:
            out=self.run_cli("--kind","valorant","--phase","slot","--file",path,"--slot","18:00","--event","schedule","--schedule","17 17 * * *","--now","2026-11-10T18:17:00+01:00")
            self.assertIn("skip=true",out)
            out=self.run_cli("--kind","valorant","--phase","slot","--file",path,"--slot","18:00","--event","workflow_dispatch","--now","2026-11-10T18:17:00+01:00")
            self.assertIn("skip=false",out)
            # très en retard : le passage de 13:17 s'exécute à 21:42, après la fenêtre de 18:00 → nouvelle fenêtre, nouveau relevé
            out=self.run_cli("--kind","valorant","--phase","slot","--file",path,"--slot","18:00","--event","schedule","--schedule","17 12 * * *","--now","2026-11-10T21:42:00+01:00")
            self.assertIn("skip=false",out)
        finally:
            os.remove(path)
    def test_steam_jsonl_incomplet_ne_compte_pas(self):
        with tempfile.NamedTemporaryFile("w",suffix=".jsonl",delete=False) as f:
            f.write(json.dumps({"fetched_at":"2026-12-02T16:47:00+01:00","status":"incomplete"})+"\n"); path=f.name
        try:
            out=self.run_cli("--kind","steam","--phase","slot","--file",path,"--event","schedule","--schedule","43 7 * * 3","--now","2026-12-02T19:31:00+01:00")
            self.assertIn("skip=false",out)
        finally:
            os.remove(path)
if __name__=="__main__":
    unittest.main()
