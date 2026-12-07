"""Uploader PC (tools/rl-uploader) : manifeste de mise a jour coherent, script lisible par Windows PowerShell 5.1."""
import fcntl, hashlib, json, os, re, shutil, subprocess, tempfile, time, unittest

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools", "rl-uploader")
PS1 = os.path.join(D, "rl-replay-uploader.ps1")


def rb(p):
    with open(p, "rb") as f:
        return f.read()


def sha(p):
    return hashlib.sha256(rb(p)).hexdigest()


class Manifest(unittest.TestCase):
    def setUp(self):
        self.ps = rb(PS1).decode("ascii")  # échoue si un caractère non ASCII s'est glissé
        self.m = json.loads(rb(os.path.join(D, "latest.json")))

    def test_version_identique(self):
        v = re.search(r"\$UploaderVersion = '([^']+)'", self.ps).group(1)
        self.assertEqual(self.m["version"], v)

    def test_fichiers_et_empreintes(self):
        allowed = re.findall(r"'([^']+)'", re.search(r"\$AllowedUpdateFiles = @\(([^)]*)\)", self.ps).group(1))
        self.assertEqual(sorted(self.m["files"]), sorted(allowed), "latest.json = liste blanche du script")
        for f, h in self.m["files"].items():
            self.assertRegex(h, r"^[0-9a-f]{64}$")
            self.assertEqual(sha(os.path.join(D, f)), h, f"empreinte périmée pour {f} : lancer make-release.sh")

    def test_bat_crlf_ascii(self):
        for f in os.listdir(D):
            if f.endswith(".bat"):
                b = rb(os.path.join(D, f))
                b.decode("ascii")
                self.assertIn(b"\r\n", b, f)
                self.assertNotIn(b"\n", b.replace(b"\r\n", b""), f"{f} : fin de ligne LF seule")

    def test_garde_fous_presents(self):
        self.assertIn("[System.Threading.AbandonedMutexException]", self.ps)
        self.assertIn("bc = $false", self.ps)
        self.assertIn("ZeroFreeBSTR", self.ps)
        self.assertIn("'Read', 'Read')", self.ps)  # ouverture en lecture partagée
        self.assertIn("OneDriveCommercial", self.ps)
        # v2.0.4 : nettoyage des vieux replays - corbeille uniquement, jamais de suppression definitive
        self.assertIn("SendToRecycleBin", self.ps)
        self.assertNotRegex(self.ps, r"Remove-Item[^\n]*\.replay|\[IO\.File\]::Delete|\.Delete\(\)")
        self.assertIn("-ieq 'DemosEpic'", self.ps)
        self.assertIn("'Open', 'Read', 'None'", self.ps)

    @unittest.skipUnless(shutil.which("pwsh"), "pwsh absent")
    def test_syntaxe_powershell(self):
        cmd = ("$e=$null;$t=$null;[void][System.Management.Automation.Language.Parser]::ParseFile('%s',[ref]$t,[ref]$e);"
               "$e | %% { $_.Extent.StartLineNumber.ToString() + ': ' + $_.Message }; exit $e.Count") % PS1.replace("'", "''")
        r = subprocess.run(["pwsh", "-NoProfile", "-Command", cmd], capture_output=True, text=True, timeout=120)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


@unittest.skipUnless(shutil.which("pwsh") and os.name == "posix", "pwsh absent")
class Nettoyage(unittest.TestCase):
    """v2.0.4 : nettoyage des vieux replays (DemosEpic) - la « corbeille » est un dossier de test (-TrashDir)."""
    DAY = 86400

    def setUp(self):
        self.t = tempfile.mkdtemp(prefix="rlu-clean-")
        self.cfg = os.path.join(self.t, "cfg"); self.demos = os.path.join(self.t, "DemosEpic"); self.trash = os.path.join(self.t, "trash")
        os.makedirs(self.cfg); os.makedirs(self.demos)
        self.an = []; self.pushed = []; self.up = []

    def tearDown(self):
        shutil.rmtree(self.t, ignore_errors=True)

    def replay(self, name, days, size=2048, folder=None, sent=True, state="queued", uploaded=False):
        d = folder or self.demos
        os.makedirs(d, exist_ok=True)
        p = os.path.join(d, name)
        with open(p, "wb") as f:
            f.write(b"x" * size)
        t = time.time() - days * self.DAY
        os.utime(p, (t, t))
        rid = "ID" + name.split(".")[0].upper()
        key = "%s:%d" % (name, size)
        if state:
            self.an.append("%s|%s|%s|2026-11-01T10:00:00" % (key, rid, state))
        if sent:
            self.pushed.append("%s|2026-11-01T10:01:00" % rid)
        if uploaded:
            self.up.append("%s|201|bc|2026-11-01T10:00:00" % key)
        return p

    def run_ps(self, *args, cfg=None, demos=None, trash=True):
        with open(os.path.join(self.cfg, "analyzed.log"), "w") as f:
            f.write("\n".join(self.an) + ("\n" if self.an else ""))
        with open(os.path.join(self.cfg, "pushed.log"), "w") as f:
            f.write("\n".join(self.pushed) + ("\n" if self.pushed else ""))
        with open(os.path.join(self.cfg, "uploaded.log"), "w") as f:
            f.write("\n".join(self.up) + ("\n" if self.up else ""))
        with open(os.path.join(self.cfg, "config.json"), "w") as f:
            json.dump(cfg or {}, f)
        cmd = ["pwsh", "-NoProfile", "-File", PS1, "-Analyzer", "/bin/true", "-ConfigDir", self.cfg, "-DemosDir", demos or self.demos, *args]
        if trash:
            cmd += ["-TrashDir", self.trash]
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        return r.stdout

    def log(self):
        p = os.path.join(self.cfg, "activity.log")
        return open(p, encoding="utf-8").read() if os.path.exists(p) else ""

    def trashed(self):
        return sorted(os.listdir(self.trash)) if os.path.isdir(self.trash) else []

    def test_vieux_et_envoye_supprime_le_reste_garde(self):
        self.replay("vieux_envoye.replay", 10)
        self.replay("vieux_non_envoye.replay", 10, sent=False)                  # analyse faite, envoi pas confirme
        self.replay("vieux_sans_trace.replay", 10, sent=False, state=None)      # etat inconnu
        self.replay("vieux_ancien_etat.replay", 10, state="old")                # ecarte (avant la date mini) : jamais envoye
        self.replay("recent.replay", 6)
        self.replay("limite.replay", 6.9)
        d = os.path.join(self.demos, "sous"); self.replay("dans_sous_dossier.replay", 20, folder=d)
        for n in ("note.txt", "vieux.replay.bak", "vieux.replay.zip"):
            open(os.path.join(self.demos, n), "w").write("x"); os.utime(os.path.join(self.demos, n), (1, 1))
        out = self.run_ps("-CleanupNow")
        self.assertEqual(self.trashed(), ["vieux_envoye.replay"])
        left = sorted(os.listdir(self.demos))
        self.assertEqual(left, ["limite.replay", "note.txt", "recent.replay", "sous", "vieux.replay.bak", "vieux.replay.zip", "vieux_ancien_etat.replay", "vieux_non_envoye.replay", "vieux_sans_trace.replay"])
        self.assertTrue(os.path.exists(os.path.join(d, "dans_sous_dossier.replay")))
        cl = open(os.path.join(self.cfg, "cleaned.log")).read().strip().splitlines()
        self.assertEqual(len(cl), 1); self.assertTrue(cl[0].startswith("vieux_envoye.replay:2048|IDVIEUX_ENVOYE|"))
        log = self.log()
        self.assertIn("Nettoyage : vieux_envoye.replay mis a la corbeille", log)
        self.assertRegex(log, r"Nettoyage \(> 7 j\) : 1 replay\(s\) mis a la corbeille .*; 3 garde\(s\).*; 2 recent\(s\)")
        self.assertTrue(os.path.exists(os.path.join(self.cfg, "cleanup-last.txt")))

    def test_etat_inconnu_ou_echec_garde(self):
        p = self.replay("echec.replay", 15, sent=False, state=None)
        with open(os.path.join(self.cfg, "analysis-failed.log"), "w") as f:
            f.write("echec.replay:2048|1|0.2.0|2026-11-01T10:00:00|3|0\n")
        self.run_ps("-CleanupNow")
        self.assertTrue(os.path.exists(p)); self.assertEqual(self.trashed(), [])

    def test_taille_differente_garde(self):
        p = self.replay("a.replay", 12)
        with open(p, "ab") as f:
            f.write(b"plus")                                    # le fichier n'est plus celui qui a ete analyse
        t = time.time() - 12 * self.DAY; os.utime(p, (t, t))
        self.run_ps("-CleanupNow")
        self.assertTrue(os.path.exists(p)); self.assertEqual(self.trashed(), [])

    def test_desactive(self):
        for cfg in ({"cleanup": False}, {"cleanupDays": 0}, {"cleanup": "false"}, {"cleanupDays": "abc"}):
            self.an.clear(); self.pushed.clear()
            p = self.replay("a.replay", 30)
            out = self.run_ps("-CleanupNow", cfg=cfg)
            self.assertTrue(os.path.exists(p), cfg); self.assertEqual(self.trashed(), [], cfg)
            self.assertIn("desactive", out + self.log(), cfg)

    def test_nombre_de_jours_configurable(self):
        self.replay("dix.replay", 10); self.replay("quarante.replay", 40)
        self.run_ps("-CleanupNow", cfg={"cleanupDays": 30})
        self.assertEqual(self.trashed(), ["quarante.replay"])
        self.assertTrue(os.path.exists(os.path.join(self.demos, "dix.replay")))

    def test_uniquement_demosepic(self):
        steam = os.path.join(self.t, "Demos")
        p = self.replay("s.replay", 30, folder=steam)
        self.run_ps("-CleanupNow", demos=steam)
        self.assertTrue(os.path.exists(p)); self.assertEqual(self.trashed(), [])

    def test_ballchasing_actif_exige_aussi_son_envoi(self):
        a = self.replay("pas_bc.replay", 30); b = self.replay("avec_bc.replay", 30, uploaded=True)
        self.run_ps("-CleanupNow", cfg={"bc": True})
        self.assertEqual(self.trashed(), ["avec_bc.replay"]); self.assertTrue(os.path.exists(a))

    def test_dry_run_ne_supprime_rien(self):
        p = self.replay("a.replay", 30)
        out = self.run_ps("-CleanupNow", "-DryRun")
        self.assertTrue(os.path.exists(p)); self.assertEqual(self.trashed(), [])
        self.assertIn("serait mis a la corbeille : a.replay", out)
        self.assertFalse(os.path.exists(os.path.join(self.cfg, "cleaned.log")))

    def test_sans_corbeille_on_saute_jamais_de_suppression_definitive(self):
        p = self.replay("a.replay", 30)
        self.run_ps("-CleanupNow", trash=False)                  # pas de -TrashDir et pas Windows : corbeille indisponible
        self.assertTrue(os.path.exists(p))
        self.assertIn("corbeille Windows indisponible", self.log())
        self.assertFalse(os.path.exists(os.path.join(self.cfg, "cleaned.log")))

    def test_fichier_en_cours_d_utilisation_garde(self):
        p = self.replay("utilise.replay", 30); q = self.replay("libre.replay", 30)
        with open(p, "rb") as h:
            fcntl.flock(h, fcntl.LOCK_EX)                         # .NET (FileShare.None) respecte ce verrou sous Linux
            self.run_ps("-CleanupNow")
            fcntl.flock(h, fcntl.LOCK_UN)
        self.assertTrue(os.path.exists(p)); self.assertEqual(self.trashed(), ["libre.replay"])
        self.assertIn("en cours d'utilisation", self.log())

    def test_interrupteurs_et_etat(self):
        self.replay("a.replay", 30); self.replay("b.replay", 2); self.replay("c.replay", 30, sent=False)
        out = self.run_ps("-Status")
        self.assertRegex(out, r"Nettoyage des vieux replays : actif \(> 7 j.*DemosEpic : 3 replay\(s\), 1 a nettoyer, 1 gardes \(pas encore envoyes\), 1 recents")
        self.run_ps("-CleanupOff")
        self.assertFalse(json.load(open(os.path.join(self.cfg, "config.json")))["cleanup"])
        self.run_ps("-CleanupOn", cfg={"cleanup": False, "cleanupDays": 0})
        c = json.load(open(os.path.join(self.cfg, "config.json")))
        self.assertTrue(c["cleanup"]); self.assertEqual(c["cleanupDays"], 7)

    def test_pas_de_nettoyage_pendant_un_simple_test_a_blanc(self):
        """-DryRun du lanceur normal : rien n'est supprime, meme sans -CleanupNow."""
        p = self.replay("a.replay", 30)
        self.run_ps("-DryRun")
        self.assertTrue(os.path.exists(p)); self.assertEqual(self.trashed(), [])


if __name__ == "__main__":
    unittest.main()
