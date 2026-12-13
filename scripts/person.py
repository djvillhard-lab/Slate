"""Add, rename or remove a person in users/registry (run by .github/workflows/person.yml).
Env: SB_KEY, ACTION (rename/remove), PID, PNAME. Adding is done by invite in the app (3.243.5)."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from sb import get, put

act, pid = os.environ.get("ACTION", "add"), os.environ.get("PID", "").strip().lower()
name = os.environ.get("PNAME", "").strip()
if not re.fullmatch(r"[a-z]{2,20}", pid) or pid == "dj": sys.exit("id must be 2-20 lowercase letters, not dj")
reg = (get(["users/registry"]).get("users/registry") or {}).get("data") or {}
users = reg.get("users") or {}
if act == "add":
    # 3.243.5 (security review): no more adding by hash. This repo is public, so the hash typed into the action was
    # printed in a public log, and a plain SHA-256 of a short passcode can be guessed. People join by invite now.
    sys.exit("Adding a person here was removed. Make an invite in the app: Settings > Account and people.")
elif act == "rename":
    # only the shown name changes: the id (and so their data under u/<id>/) and the passcode stay
    hit = [u for u in users.values() if u.get("id") == pid]
    if not hit or not name: sys.exit(f"need a name, and someone with id {pid}")
    for u in hit: u["name"] = name
elif act == "remove":
    gone = [k for k, u in users.items() if u.get("id") == pid]
    if not gone: sys.exit(f"no one with id {pid}")
    for k in gone: users.pop(k)
else: sys.exit("action must be rename or remove")
reg["users"] = users
print(put("users/registry", reg))
print("people now:", ", ".join(f"{u.get('name')} ({u.get('id')})" for u in users.values()) or "none")
