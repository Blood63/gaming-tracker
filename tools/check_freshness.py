#!/usr/bin/env python3
"""Veille des relevés : un créneau Valorant (18:00 / 01:00) ou Steam (mer. / dim. 00:00) est-il resté sans relevé ?

Lit l'historique git (commits « Valorant AAAA-MM-JJ » des relevés Valorant, « Snapshot AAAA-MM-JJ » de Fetch stats, qui relève aussi
Valorant), compare aux fenêtres de tools/cron_gate.py et écrit un tableau des 7 derniers jours (résumé du run GitHub Actions).
Code de sortie 1 (run rouge = notification GitHub) si l'un des derniers créneaux est en retard au-delà du délai de grâce.
Ne répare rien : l'alerte seule (le relevé de rattrapage part tout seul au prochain passage de cron).
Usage : python3 tools/check_freshness.py [--now ISO] [--log fichier] [--days 7]"""
import argparse, datetime, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cron_gate as g
TD=datetime.timedelta
GRACE={"valorant":TD(hours=8),"steam":TD(hours=24)}   # retard au-delà duquel un créneau sans relevé est « manqué »
RECENT={"valorant":2,"steam":1}                       # nombre de créneaux récents qui font échouer le run
SUBJECTS={"valorant":("Valorant ","Snapshot "),"steam":("Snapshot ",)}
LABEL={"valorant":"Valorant / RL","steam":"Steam"}

def git_log(days):
    out=subprocess.run(["git","log",f"--since={days+3} days ago","--format=%cI%x09%s"],capture_output=True,text=True,check=True).stdout
    return out
def parse_log(text):
    rows=[]
    for line in text.splitlines():
        if "\t" not in line: continue
        d,s=line.split("\t",1); t=g.parse_iso(d)
        if t: rows.append((t,s))
    return rows
def snapshots(rows,kind):
    return sorted(t for t,s in rows if s.startswith(SUBJECTS[kind]))

def evaluate(kind,snaps,now,days=7):
    """[(début, fin, nb relevés, premier relevé, statut)] du plus ancien au plus récent ; statut : ok | duplicate | missed | pending."""
    now=g.now_paris(now)
    starts=g.slot_starts_between(kind,now-TD(days=days),now+TD(days=9))   # ouvertures, y compris les suivantes (fin de la fenêtre en cours)
    rows=[]
    for a,b in zip(starts,starts[1:]):
        if a>now: break
        inside=[t for t in snaps if a<=t<b]
        if len(inside)>1: st="duplicate"
        elif inside: st="ok"
        elif now>=a+GRACE[kind]: st="missed"
        else: st="pending"
        rows.append((a,b,len(inside),inside[0] if inside else None,st))
    return rows

def failing(kind,rows,ignore_before=None):
    """Créneaux « manqués » parmi les plus récents (les anciens restent visibles dans le tableau sans rougir le run indéfiniment).
    ignore_before : on ne rougit pas pour une fenêtre ouverte avant cette date (créneaux perdus avant le correctif du 7 déc. 2026)."""
    return [r for r in rows[-RECENT[kind]-1:] if r[4]=="missed" and not (ignore_before and r[0]<ignore_before)]

def render(kind,rows):
    f=lambda t:t.strftime("%a %d/%m %H:%M") if t else "—"
    icon={"ok":"✅ ok","duplicate":"⚠️ doublon","missed":"❌ manqué","pending":"⏳ en attente"}
    out=[f"### {LABEL[kind]}","","| Fenêtre (Paris) | Relevés | Premier relevé | Statut |","|---|---|---|---|"]
    for a,b,n,first,st in reversed(rows): out.append(f"| {f(a)} → {f(b)} | {n} | {f(first)} | {icon[st]} |")
    return "\n".join(out)

def main(argv=None):
    ap=argparse.ArgumentParser(); ap.add_argument("--now"); ap.add_argument("--log"); ap.add_argument("--days",type=int,default=7); ap.add_argument("--ignore-before")
    a=ap.parse_args(argv)
    now=g.parse_iso(a.now) if a.now else g.now_paris()
    text=open(a.log,encoding="utf-8").read() if a.log else git_log(a.days)
    rows=parse_log(text); bad=[]; md=[]; ib=g.parse_iso(a.ignore_before) if a.ignore_before else None
    for kind in ("valorant","steam"):
        ev=evaluate(kind,snapshots(rows,kind),now,a.days); md.append(render(kind,ev))
        for r in failing(kind,ev,ib): bad.append((kind,r))
    report="## Relevés des "+str(a.days)+" derniers jours\n\n"+"\n\n".join(md)+"\n"
    if bad:
        report+="\n**Créneau(x) sans relevé :** "+", ".join(f"{LABEL[k]} {r[0]:%d/%m %H:%M}" for k,r in bad)+"\n"
        for k,r in bad: print(f"::error title=Relevé manquant::{LABEL[k]} : aucun relevé pour la fenêtre ouverte le {r[0]:%d/%m à %H:%M} (heure de Paris)")
    else: print("Tous les créneaux récents ont leur relevé.")
    summ=os.environ.get("GITHUB_STEP_SUMMARY")
    if summ: open(summ,"a",encoding="utf-8").write(report)
    else: print(report)
    return 1 if bad else 0
if __name__=="__main__": sys.exit(main())
