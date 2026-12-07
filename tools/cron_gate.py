#!/usr/bin/env python3
"""Filtre les crons d'été/hiver et garantit UN relevé par créneau (check-up du 7 déc. 2026).
Usage :
  tools/cron_gate.py --kind valorant|steam --phase season
  tools/cron_gate.py --kind valorant|steam --phase slot --file FICHIER [--slot 18:00]
Lit EVENT_NAME / EVENT_SCHEDULE (ou --event / --schedule). Écrit run=/skip=/slot= sur la sortie
(et dans $GITHUB_OUTPUT s'il est défini). TZ : Europe/Paris.

Pourquoi ce modèle ? GitHub retarde les crons planifiés de 1 h à plus de 15 h (constaté fin nov.-déc. 2026), parfois par
rafales. Les créneaux sont donc des FENÊTRES SANS CHEVAUCHEMENT ni trou, qui couvrent toute la journée :
  Valorant : [13:00, 21:00) = créneau 18:00 ; [21:00, 13:00 le lendemain) = créneau 01:00 (heure de Paris)
  Steam    : [mardi 20:30, samedi 20:30) = créneau « mercredi 00:00 » ; [samedi 20:30, mardi 20:30) = « dimanche 00:00 »
Un passage (quel que soit son cron, même très en retard) relève seulement si AUCUN relevé n'existe déjà dans la fenêtre en
cours : exactement un relevé par créneau, jamais deux. Plusieurs crons de secours (voir ATTEMPTS) multiplient les chances
d'avoir un passage dans la fenêtre. Un relevé Steam « incomplet » ne compte pas : on réessaie (3 essais max par créneau,
au moins 1 h d'écart)."""
import argparse, datetime, json, os, sys
from zoneinfo import ZoneInfo
PARIS=ZoneInfo("Europe/Paris")
TD=datetime.timedelta

# Passages prévus, en heure de Paris : (jour de semaine Python lun=0 ou None = tous les jours, heure, minute).
# Minute creuse :17 / :43. Premier passage à l'ouverture de la fenêtre + 17 min, puis des secours.
ATTEMPTS={
    "valorant":[(None,h,17) for h in (13,16,18,20,21,23,1,5,10)],
    "steam":[(wd,h,43) for wd,hs in ((1,(20,22)),(2,(0,3,8,14)),(5,(20,22)),(6,(0,3,8,14))) for h in hs],
}
# Ouverture des fenêtres (heure de Paris) : (jour de semaine ou None, heure, minute).
STARTS={
    "valorant":[(None,13,0),(None,21,0)],
    "steam":[(1,20,30),(5,20,30)],
}
SEASONS=(("+0200",2),("+0100",1))   # heure d'été / d'hiver : décalage de Paris par rapport à UTC

def _utc_cron(kind,wd,h,m,off_h):
    """Cron UTC (« M H * * D ») d'un passage donné en heure de Paris pour un décalage donné."""
    tot=h*60+m-off_h*60; day=0
    if tot<0: tot+=1440; day=-1
    cd=None if wd is None else ((wd+day)%7+1)%7   # lun=0 → cron lun=1 ... dim=0
    return f"{tot%60} {tot//60} * * {'*' if cd is None else cd}"

def _slot_label(kind,wd,h):
    if kind=="steam": return "00:00"
    return "18:00" if 13<=h<=20 else "01:00"

def build_table(kind):
    """cron UTC -> liste de (créneau visé, saison). Deux passages d'une même heure UTC peuvent se partager un cron
    (ex. 20:17 hiver = 21:17 été) : d'où la liste."""
    T={}
    for wd,h,m in ATTEMPTS[kind]:
        for season,off in SEASONS:
            T.setdefault(_utc_cron(kind,wd,h,m,off),[]).append((_slot_label(kind,wd,h),season))
    return T
TABLES={k:build_table(k) for k in ATTEMPTS}

def crons(kind):
    """Crons (UTC) à déclarer dans le workflow, dans l'ordre des passages."""
    seen=[]
    for wd,h,m in ATTEMPTS[kind]:
        for season,off in SEASONS:
            c=_utc_cron(kind,wd,h,m,off)
            if c not in seen: seen.append(c)
    return seen

def now_paris(now=None):
    if now is None: now=datetime.datetime.now(PARIS)
    elif now.tzinfo is None: now=now.replace(tzinfo=PARIS)
    else: now=now.astimezone(PARIS)
    return now

def offset(now=None):
    return now_paris(now).strftime("%z")

def table(kind):
    return TABLES[kind]

def season_ok(kind, schedule, now=None):
    """True si lancement manuel, ou cron de la saison en cours."""
    if not schedule: return True
    meta=table(kind).get(schedule)
    if not meta: return False
    return any(s==offset(now) for _,s in meta)

def slot_of(kind, schedule, now=None):
    meta=table(kind).get(schedule) if schedule else None
    if not meta: return ""
    off=offset(now)
    for slot,season in meta:
        if season==off: return slot
    return meta[0][0]

def slot_start(kind, now=None):
    """Ouverture de la fenêtre en cours (Paris) : dernier début de créneau ≤ maintenant."""
    now=now_paris(now); best=None
    for back in range(0,10):
        d=(now-TD(days=back)).date()
        for wd,h,m in STARTS[kind]:
            if wd is not None and d.weekday()!=wd: continue
            t=datetime.datetime(d.year,d.month,d.day,h,m,tzinfo=PARIS)
            if t<=now and (best is None or t>best): best=t
    return best

def slot_starts_between(kind, a, b):
    """Débuts de fenêtre dans [a, b] (heure de Paris), ordre croissant."""
    a,b=now_paris(a),now_paris(b); out=[]
    d=a.date()-TD(days=1)
    while d<=b.date()+TD(days=1):
        for wd,h,m in STARTS[kind]:
            if wd is not None and d.weekday()!=wd: continue
            t=datetime.datetime(d.year,d.month,d.day,h,m,tzinfo=PARIS)
            if a<=t<=b: out.append(t)
        d+=TD(days=1)
    return sorted(out)

def parse_iso(s):
    if not s: return None
    s=str(s)
    if s.endswith("Z"): s=s[:-1]+"+00:00"
    try:
        dt=datetime.datetime.fromisoformat(s)
    except ValueError:
        return None
    if dt.tzinfo is None: dt=dt.replace(tzinfo=PARIS)
    return dt.astimezone(PARIS)

def read_snapshots(path, kind):
    """-> (relevés [(date, statut)] triés). Valorant : valorant.json (un seul relevé, toujours « ok »).
    Steam : history/steam.jsonl (un relevé par ligne, statut ok / incomplete / error)."""
    if not path or not os.path.exists(path): return []
    if kind=="steam" and path.endswith(".jsonl"):
        out=[]
        with open(path,encoding="utf-8") as fh:
            for line in fh:
                line=line.strip()
                if not line: continue
                try: rec=json.loads(line)
                except Exception: continue
                d=parse_iso(rec.get("fetched_at"))
                if d: out.append((d,rec.get("status") or "ok"))
        return sorted(out,key=lambda x:x[0])
    try:
        with open(path,encoding="utf-8") as f: data=json.load(f)
    except Exception: return []
    d=parse_iso(data.get("fetched_at"))
    return [(d,"ok")] if d else []

def read_fetched_at(path, kind):
    """Date du dernier relevé « ok » (compatibilité)."""
    ok=[d for d,s in read_snapshots(path,kind) if s=="ok"]
    return ok[-1] if ok else None

def slot_covered(fetched, kind, now=None):
    """Un relevé existe déjà dans la fenêtre en cours (le passage doit alors être sauté)."""
    now=now_paris(now)
    fetched=fetched if isinstance(fetched,datetime.datetime) else parse_iso(fetched)
    if not fetched: return False
    return fetched>=slot_start(kind,now)

def covered(snaps, kind, now=None):
    """Fenêtre en cours couverte ? Un relevé « ok » dedans suffit ; sinon des relevés incomplets récents (≥ 3, ou < 1 h)
    arrêtent les essais."""
    now=now_paris(now); start=slot_start(kind,now)
    inwin=[(d,s) for d,s in snaps if d>=start]
    if any(s=="ok" for _,s in inwin): return True
    bad=[d for d,s in inwin if s!="ok"]
    if len(bad)>=3: return True
    if bad and now-max(bad)<TD(hours=1): return True
    return False

def emit(pairs):
    text="".join(f"{k}={v}\n" for k,v in pairs)
    sys.stdout.write(text)
    out=os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out,"a",encoding="utf-8") as f: f.write(text)

def main(argv=None):
    p=argparse.ArgumentParser()
    p.add_argument("--kind",required=True,choices=("valorant","steam"))
    p.add_argument("--phase",required=True,choices=("season","slot"))
    p.add_argument("--file")
    p.add_argument("--slot")
    p.add_argument("--event",default=os.environ.get("EVENT_NAME") or os.environ.get("GITHUB_EVENT_NAME") or "")
    p.add_argument("--schedule",default=os.environ.get("EVENT_SCHEDULE") if "EVENT_SCHEDULE" in os.environ else os.environ.get("GITHUB_EVENT_SCHEDULE") or "")
    p.add_argument("--now")
    args=p.parse_args(argv)
    now=parse_iso(args.now) if args.now else now_paris()
    sched=args.schedule.strip() or ""
    event=args.event.strip()
    manual=event in ("workflow_dispatch","") and not sched
    if args.phase=="season":
        ok=True if (manual or event=="workflow_dispatch" or not sched) else season_ok(args.kind,sched,now)
        # un cron inconnu en schedule : ne pas lancer
        if sched and sched not in table(args.kind) and event=="schedule": ok=False
        if event=="schedule" and sched and not season_ok(args.kind,sched,now): ok=False
        if event in ("workflow_dispatch",) or (not sched and event!="schedule"): ok=True
        slot=slot_of(args.kind,sched,now) or (args.slot or "")
        emit([("run","true" if ok else "false"),("slot",slot)])
        return 0
    # phase slot
    slot=args.slot or slot_of(args.kind,sched,now)
    if event=="workflow_dispatch" or not sched:
        emit([("skip","false"),("slot",slot or "")]); return 0
    skip=covered(read_snapshots(args.file,args.kind),args.kind,now)
    sys.stderr.write(f"fenêtre ouverte à {slot_start(args.kind,now).isoformat()} · {'déjà relevé : passage sauté' if skip else 'aucun relevé dans la fenêtre : relevé en cours'}\n")
    emit([("skip","true" if skip else "false"),("slot",slot or "")])
    return 0

if __name__=="__main__":
    sys.exit(main())
