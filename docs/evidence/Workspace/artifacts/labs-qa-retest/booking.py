"""Run with a disposable, funded QA account. The credentials file contains the sign-in JSON."""
import json
import subprocess
import sys
import tempfile
import time
import uuid
from pathlib import Path
import requests

base = "https://beyondmarks.ai"
session = requests.Session()
session.headers["Origin"] = base
login = session.post(base + "/api/auth", json=json.loads(Path(sys.argv[1]).read_text()), timeout=45)
assert login.ok, ("QA sign-in", login.status_code)
def call(body=None):
    url = base + "/api/labs/rental"
    return session.get(url, timeout=45) if body is None else session.post(url, json=body, timeout=45)

with tempfile.TemporaryDirectory() as directory:
    key = Path(directory) / "qa"
    subprocess.run(["ssh-keygen","-q","-t","rsa","-b","2048","-N","","-f",str(key)],check=True)
    before=call().json()
    assert before["rental"] is None and before["credits"]==500
    req=dict(action="start",plan="Basic",minutes=15,region="centralindia",gb=64,key=key.with_suffix(".pub").read_text().strip(),requestId=str(uuid.uuid4()),previous=None)
    first=call(req)
    assert first.ok, ("Booking failed", first.status_code)
    booked=first.json()
    rid=booked["rental"]["id"]
    try:
        assert booked["credits"]==410
        same=call(req)
        assert same.ok and same.json()["rental"]["id"]==rid and same.json()["credits"]==410
        changed=call(dict(req,gb=128))
        assert changed.status_code==409, ("Changed retry",changed.status_code)
        restored=call().json()
        assert restored["rental"]["gb"]==64 and restored["credits"]==410
        print("Identical retry reused the booking. Changed SSD returned 409. One 90-credit hold.",flush=True)
    finally:
        released=call(dict(action="end",id=rid));assert released.ok,("Release",released.status_code)
        for i in range(100):
            final=call().json()
            if final["rental"]["state"]=="closed":break
            time.sleep(7)
        assert final["rental"]["state"]=="closed"
        assert final["credits"]==500-final["rental"]["charged"]
        print("Cleanup finished. Charge",final["rental"]["charged"],"final balance",final["credits"],flush=True)
