#!/usr/bin/env python3
"""Relevé Steam (mercredi et dimanche 00:00, heure de Paris) -> history/steam.jsonl + steam_latest.json.
Valorant : HenrikDev (tools/fetch_valorant.py, HENRIK_API_KEY) ; Rocket League : ballchasing (tools/fetch_ballchasing.py).
tracker.gg n'est plus interrogé (clé refusée, 401) : on n'ajoute plus d'échecs à history/valorant.jsonl ni history/rocket_league.jsonl,
et les fichiers existants sont conservés tels quels."""
import urllib.error, json, os, datetime, urllib.request, re, time
D=os.path.dirname(os.path.abspath(__file__)); NOW=datetime.datetime.now().astimezone().isoformat()
def get(u,h={}):
    r=urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0",**h})
    with urllib.request.urlopen(r,timeout=20) as f: return f.status,f.read().decode()
def steam_status(out):
    """Un relevé n'est « ok » que si le profil est lisible (état en ligne + confidentialité)."""
    if out.get("privacyState") and out.get("onlineState"): return "ok"
    return "incomplete"

def _gate():
    """tools/cron_gate.py (fenêtres de créneaux), absent dans certains contextes de test : None."""
    try:
        import importlib.util
        sp=importlib.util.spec_from_file_location("cron_gate",f"{D}/tools/cron_gate.py"); m=importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m
    except Exception: return None

def save(game,data):
    """Ajoute le relevé à history/<jeu>.jsonl et met à jour <jeu>_latest.json.
    Check-up du 7 déc. 2026 : un relevé Steam « incomplet » ou en erreur ne remplace JAMAIS un bon relevé :
    - <jeu>_latest.json garde le dernier relevé « ok » (les robots boutique/succès y lisent la liste des jeux) ;
    - s'il existe déjà un relevé « ok » dans la fenêtre du créneau en cours, le relevé raté n'est même pas ajouté à l'historique."""
    now=datetime.datetime.now().astimezone().isoformat()
    rec={"fetched_at":now,**data}
    latest=f"{D}/{game}_latest.json"
    if game=="steam" and data.get("status")!="ok":
        try: prev=json.load(open(latest))
        except Exception: prev=None
        if prev and prev.get("status")=="ok":
            g=_gate(); start=g.slot_start("steam") if g else None
            fa=g.parse_iso(prev.get("fetched_at")) if g else None
            if start and fa and fa>=start:
                print(f"relevé {data.get('status')} ignoré : un relevé ok existe déjà dans ce créneau ({prev.get('fetched_at')})"); return False
            with open(f"{D}/history/{game}.jsonl","a") as f: f.write(json.dumps(rec,ensure_ascii=False)+"\n")
            print(f"relevé {data.get('status')} ajouté à l'historique ; {game}_latest.json conserve le dernier relevé ok"); return False
    with open(f"{D}/history/{game}.jsonl","a") as f: f.write(json.dumps(rec,ensure_ascii=False)+"\n")
    json.dump(rec,open(latest,"w"),ensure_ascii=False,indent=1)
    return True
import subprocess, sys
# Valorant : HenrikDev (valorant.json). tracker.gg : plus aucun appel (voir en-tête).
# NB : rocket_league.json = données manuelles (captures tracker.gg), jamais écrit par ce script.
def main():
    if os.environ.get("HENRIK_API_KEY"): subprocess.run([sys.executable,f"{D}/tools/fetch_valorant.py"])
    SID="76561198754159593"; out={"steamid64":SID}

    try:

        try: s,x=get(f"https://steamcommunity.com/profiles/{SID}/?xml=1")

        except Exception as e: x=""; out["profile_xml_error"]=str(e)

        for t in ["steamID","privacyState","onlineState","memberSince","hoursPlayed2Wk","vacBanned"]:  # vie privée : jamais la ville (location) du profil

            m=re.search(rf"<{t}>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?</{t}>",x,re.S); out[t]=m.group(1) if m else None

        SK=os.environ.get("STEAM_API_KEY")

        if SK:

            A="https://api.steampowered.com"

            def api(path,**q):

                qs="&".join(f"{k}={v}" for k,v in q.items())

                try: return json.loads(get(f"{A}/{path}/?key={SK}&{qs}")[1])

                except urllib.error.HTTPError as e: return {"error_http":e.code}

                except Exception as e: return {"error":type(e).__name__}

            out["level"]=api("IPlayerService/GetSteamLevel/v1",steamid=SID).get("response",{}).get("player_level")

            out["recent"]=api("IPlayerService/GetRecentlyPlayedGames/v1",steamid=SID).get("response")

            og=api("IPlayerService/GetOwnedGames/v1",steamid=SID,include_appinfo=1,include_played_free_games=1)

            games=og.get("response",{}).get("games",[]) if "response" in og else []

            if not games: out["owned_error"]=og

            for g in games:

                time.sleep(0.25)  # politesse API Steam (17 jeux, ~20 appels)

                g["hours"]=round(g.get("playtime_forever",0)/60,1)

                pa=api("ISteamUserStats/GetPlayerAchievements/v1",steamid=SID,appid=g["appid"])

                ps=pa.get("playerstats",{})

                if ps.get("success") and "achievements" in ps:

                    a=ps["achievements"]; g["ach_unlocked"]=sum(x["achieved"] for x in a); g["ach_total"]=len(a)

                else:

                    sc=api("ISteamUserStats/GetSchemaForGame/v2",appid=g["appid"])

                    n=len(sc.get("game",{}).get("availableGameStats",{}).get("achievements",[]))

                    g["ach_total"]=n; g["ach_note"]=ps.get("error") or pa.get("error_http") or "no achievements"

            out["games"]=sorted(games,key=lambda g:-g.get("playtime_forever",0))

        else: out["games_note"]="games/playtime page requires Steam login or STEAM_API_KEY"

        out["status"]=steam_status(out)

        if out["status"]=="incomplete":

            out.setdefault("incomplete_reason","profil Steam incomplet (état en ligne ou confidentialité manquant)")

    except Exception as e: out.update(status="error",reason=str(e))

    save("steam",out)

    print("done",NOW,out.get("status"))

if __name__=="__main__":
    main()
