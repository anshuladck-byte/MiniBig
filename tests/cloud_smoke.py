"""Build the frontend first. Uses a disposable database and mocked email delivery."""
import json
import os
import re
import socket
import sys
import threading
import time
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from contextlib import closing

import uvicorn

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))


def check_admin(fetch, token, email):
    from database import get_connection, initialize_database
    from auth import create_access_token

    def denied(status, *args, **kwargs):
        try:
            fetch(*args, **kwargs)
        except HTTPError as exc:
            assert exc.code == status, exc.code
        else:
            raise AssertionError(f"Expected {status}")

    dashboard = "/api/admin/dashboard"
    denied(401, dashboard)
    os.environ.pop("CAMPUS_ADMIN_EMAIL", None)
    denied(403, dashboard, token=token)
    os.environ["CAMPUS_ADMIN_EMAIL"] = email.upper()
    assert fetch("/api/me", token=token)["is_admin"]
    assert fetch(dashboard, token=token)["totals"]["sales"] == 0
    with closing(get_connection()) as db, db:
        db.executescript("""
            INSERT INTO students(full_name,usn,email,phone,branch,semester,section,password_hash)
                VALUES ('Writer','TESTUSER','writer@example.test','','',0,'','unused');
            INSERT INTO tiffin_listings(seller_id,title,menu,pickup,seller_phone,base_price_paise,
                commission_paise,photo,seller_upi_id)
                VALUES (2,'Lunch','Rice','Gate','',10000,500,x'00','test@bank');
            INSERT INTO tiffin_interests(listing_id,buyer_id,buyer_phone,status)
                VALUES (1,1,'','accepted');
            INSERT INTO tiffin_orders(interest_id,receipt,account,amount,seller_amount,reported_at)
                VALUES (1,'sample','test@bank',10500,10000,CURRENT_TIMESTAMP);
            INSERT INTO writing_jobs(owner,partner,kind,subject,category,details,pages,booked_pages,
                rate,drawings,terms,hours,deadline,owner_phone,state)
                VALUES (1,2,'request','Physics','Journal','Record',3,3,1001,0,'advance',1,0,'','delivered');
        """)
    provider = create_access_token(2)
    denied(403, dashboard, token=provider)
    pending = fetch(dashboard, token=token)
    assert pending["activity"]["awaiting_confirmation"] == pending["activity"]["in_progress"] == 1
    assert pending["count"] == 0
    fetch("/api/tiffins/interests/1/confirm", {}, provider)
    fetch("/api/writing/1/1/complete", {}, token)
    report = fetch(dashboard, token=token)
    assert report["totals"] == dict(sales=2, earned=560, collected=0, due_count=2, tiffin_fees=500)
    assert all(row["provider_id"] == 2 and row["earned_at"] for row in report["entries"])
    meal, = fetch(dashboard + "?service=tiffin&q=T-1", token=token)["entries"]
    assert meal["fee"] == 500
    assert fetch(dashboard + "?q=%232&status=due", token=token)["subtotal"] == 560
    assert fetch(dashboard + "?q=%231", token=token)["count"] == 0
    path = "/api/admin/commissions/" + str(meal["id"])
    receipt = {"received": True, "revision": 0}
    denied(403, path, receipt, provider)
    fetch(path, receipt, token)
    denied(409, path, receipt, token)
    initialize_database()
    report = fetch(dashboard + "?status=received", token=token)
    received, = report["entries"]
    assert report["totals"]["collected"] == 500 and report["totals"]["due_count"] == 1
    assert fetch("/api/tiffins/interests", token=provider)[0]["commission_received"] == 1
    assert fetch("/api/tiffins/interests", token=token)[0]["commission_received"] is None
    fetch(path, dict(received=False, revision=received["revision"]), token)
    denied(409, path, receipt, token)
    assert fetch(dashboard + "?status=due", token=token)["count"] == 2
    with closing(get_connection()) as db, db:
        assert db.execute("SELECT COUNT(*) FROM commission_events").fetchone()[0] == 2
        db.executemany("""
            INSERT INTO writing_jobs(owner,partner,kind,subject,category,details,pages,booked_pages,
                rate,drawings,terms,hours,deadline,owner_phone,state)
                VALUES (2,1,'offer',?,'Journal','Record',8,3,1001,0,'after',1,0,'','done')
        """, [(f"Past job {i}",) for i in range(9)])
    initialize_database()
    initialize_database()
    old = fetch(dashboard + "?q=past&service=writing&page=2", token=token)
    assert old["count"] == 9 and old["pages"] == 2 and old["subtotal"] == 540
    job, = old["entries"]
    assert job["fee"] == 60 and job["earned_at"] is None and job["provider_id"] == 2
    print("PASS admin permissions, commission totals, filters, receipts, stale updates and backfill")


def check_resale(fetch, seller):
    from base64 import b64encode
    from io import BytesIO
    from PIL import Image
    from database import get_connection, initialize_database
    from auth import create_access_token

    with closing(get_connection()) as db, db:
        observer_id = db.execute("""
            INSERT INTO students(full_name,usn,email,phone,branch,semester,section,password_hash)
            VALUES ('Observer','OBSERVER','observer@example.test','','',0,'','unused')
        """).lastrowid
    buyer, observer = create_access_token(2), create_access_token(observer_id)
    buffer = BytesIO()
    Image.new("RGB", (24, 24)).save(buffer, "PNG")
    product = dict(title="Scientific calculator", category="Calculators", condition="Good",
                   price=750, details="Includes cover", pickup="Library", phone="9000000000",
                   photo=b64encode(buffer.getvalue()).decode())

    def rejected(expected, *args, **kwargs):
        try:
            fetch(*args, **kwargs)
        except HTTPError as error:
            assert error.code == expected, error.code
        else:
            raise AssertionError(f"Expected {expected}")

    board = "/api/resale"
    rejected(401, board)
    for change in [dict(price=0), dict(category="Invalid"), dict(photo="bad"), dict(phone="42")]:
        rejected(422, board, {**product, **change}, seller)
    item = board + "/" + str(fetch(board, product, seller)["id"])
    rejected(401, item + "/photo")
    assert Image.open(BytesIO(fetch(item + "/photo", token=buyer))).format == "JPEG"
    rejected(409, item + "/request", {}, seller)
    fetch(item + "/request", {}, buyer)
    rejected(409, item + "/request", {}, buyer)
    assert fetch(board, token=buyer)[0]["decision"] == "pending"
    assert product["phone"] not in str(fetch(board, token=buyer))
    assert not fetch(board, token=observer)[0]["requests"]
    request = fetch(board, token=seller)[0]["requests"][0]
    decision = board + "/requests/" + str(request["id"])
    rejected(409, decision, {"status": "accepted"}, buyer, "PATCH")
    fetch(decision, {"status": "accepted"}, seller, "PATCH")
    rejected(409, decision, {"status": "declined"}, seller, "PATCH")
    initialize_database()
    assert fetch(board, token=buyer)[0]["contact"] == product["phone"]
    assert product["phone"] not in str(fetch(board, token=observer))
    rejected(409, item, {"status": "sold"}, buyer, "PATCH")
    fetch(item, {"status": "sold"}, seller, "PATCH")
    assert fetch(board, token=observer) == []
    assert fetch(board, token=buyer)[0]["contact"] is None
    assert fetch(board, token=seller)[0]["status"] == "sold"
    rejected(404, item + "/photo", token=observer)
    rejected(409, item + "/request", {}, observer)
    other = board + "/" + str(fetch(board, dict(product, category="Electronics"), seller)["id"])
    fetch(other + "/request", {}, observer)
    request = fetch(board, token=seller)[0]["requests"][0]
    fetch(board + "/requests/" + str(request["id"]), {"status": "declined"}, seller, "PATCH")
    assert fetch(board, token=observer)[0]["contact"] is None
    fetch(other, {"status": "withdrawn"}, seller, "PATCH")
    assert fetch(board, token=observer)[0]["status"] == "withdrawn"
    print("PASS resale listings, photos, approvals, contact privacy, sold and withdrawn items")


def check_tutoring(fetch, owner):
    from auth import create_access_token
    from database import get_connection, initialize_database

    partner, observer = create_access_token(2), create_access_token(3)
    board = "/api/tutoring"
    starts = int(time.time()) + 3600
    offer = dict(kind="offer", subject="Maths", details="Calculus practice", mode="Online",
                 starts=starts, minutes=60, price=120, phone="9000000001")
    reply = dict(note="Help with integration", phone="9000000002")

    def rejected(expected, *args):
        try:
            fetch(*args)
        except HTTPError as error:
            assert error.code == expected, error.code
        else:
            raise AssertionError(f"Expected {expected}")

    rejected(401, board)
    for change in [dict(price=-1), dict(minutes=0), dict(starts=1), dict(phone="42")]:
        rejected(422, board, {**offer, **change}, owner)
    key = fetch(board, offer, owner)["id"]
    path = board + "/" + str(key)
    assert offer["phone"] not in str(fetch(board, token=partner))
    rejected(409, path + "/1/reply", reply, owner)
    fetch(path + "/1/reply", reply, partner)
    rejected(409, path + "/1/reply", reply, observer)
    rejected(409, path + "/2/accept", {}, partner)
    rejected(404, path + "/2/accept", {}, observer)
    assert fetch(board, token=observer) == []
    assert fetch(board, token=owner)[0]["contact"] is None
    assert fetch(board, token=partner)[0]["contact"] is None
    fetch(path + "/2/withdraw", {}, partner)
    assert fetch(board, token=observer)[0]["note"] is None
    fetch(path + "/3/reply", reply, partner)
    rejected(409, path + "/2/accept", {}, owner)
    fetch(path + "/4/decline", {}, owner)
    fetch(path + "/5/reply", reply, partner)
    fetch(path + "/6/accept", {}, owner)
    initialize_database()
    assert fetch(board, token=partner)[0]["contact"] == offer["phone"]
    assert fetch(board, token=owner)[0]["contact"] == reply["phone"]
    assert fetch(board, token=observer) == []
    rejected(409, path + "/7/complete", {}, partner)
    request = dict(offer, kind="request", mode="On campus", price=0, starts=starts+60)
    other = board + "/" + str(fetch(board, request, observer)["id"])
    fetch(other + "/1/reply", reply, partner)
    rejected(409, other + "/2/accept", {}, observer)
    fetch(other + "/2/decline", {}, observer)
    fetch(other + "/3/cancel", {}, observer)
    with closing(get_connection()) as db, db:
        db.execute("UPDATE tutoring_sessions SET starts=? WHERE id=?", (starts-8000, key))
    fetch(path + "/7/complete", {}, partner)
    rejected(409, path + "/8/complete", {}, partner)
    assert fetch(board, token=owner)[0]["state"] == "partner_done"
    fetch(path + "/8/complete", {}, owner)
    completed = fetch(board, token=partner)[0]
    assert completed["state"] == "done" and completed["contact"] is None
    free = board + "/" + str(fetch(board, request, observer)["id"])
    fetch(free + "/1/reply", reply, partner)
    fetch(free + "/2/accept", {}, observer)
    fetch(free + "/3/cancel", {}, partner)
    assert all(s["contact"] is None for s in fetch(board, token=observer))
    print("PASS tutoring privacy, requests, approvals, stale replies, conflicts, cancellation and completion")


def check_profile(fetch, token):
    from auth import create_access_token
    from database import initialize_database

    path = "/api/me"
    original = fetch(path, token=token)
    other = create_access_token(2)
    other_before = fetch(path, token=other)
    assert original["skills"] == [] and original["created_at"]
    for status, actor, data in [
        (401, None, {"section": "B"}), (422, token, {"semester": 9}),
        (422, token, {"phone": "abc"}), (422, token, {"skills": ["  "]}),
        (422, token, {"skills": ["Python", "python"]}),
        (422, token, {"bio": "x" * 501}), (422, token, {"is_admin": True}),
        (422, token, {"usn": "newusn"}), (422, token, {"email": "new@example.test"}),
        (422, token, {"student_id": 2, "section": "C"}),
    ]:
        try:
            fetch(path, data, actor, "PATCH")
        except HTTPError as exc:
            assert exc.code == status, exc.code
        else:
            raise AssertionError(f"Expected {status}")
    assert fetch(path, token=token) == original
    partial = fetch(path, {"branch": " CSE ", "semester": 4, "section": "A"}, token, "PATCH")
    assert partial["branch"] == "CSE" and partial["semester"] == 4
    extra = dict(display_name="Test", headline="Student", bio="I like maths", looking_for="Study group",
                 phone="9876543210", skills=["Drawing", "Python"])
    updated = fetch(path, extra, token, "PATCH")
    assert all(updated[key] == value for key, value in extra.items())
    assert updated["branch"] == "CSE" and updated["section"] == "A"
    assert updated["full_name"] == original["full_name"] and updated["profile_updated_at"]
    initialize_database()
    assert fetch(path, token=token) == updated
    cleared = fetch(path, {"skills": [], "phone": None, "semester": None}, token, "PATCH")
    assert cleared["skills"] == [] and cleared["phone"] is None and cleared["semester"] is None
    assert cleared["bio"] == extra["bio"]
    assert fetch(path, token=other) == other_before
    print("PASS profile validation, account isolation, partial edits, persistence and clearing")


def run():
    import cloud
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        url = f"http://127.0.0.1:{sock.getsockname()[1]}"
        server = uvicorn.Server(uvicorn.Config(cloud.app, log_level="error"))
        thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        thread.start()
        try:
            for _ in range(100):
                if server.started:
                    break
                time.sleep(0.05)
            assert server.started
            def fetch(path, data=None, token=None, method=None):
                headers = {"Content-Type": "application/json"}
                if token:
                    headers["Authorization"] = "Bearer " + token
                req = Request(url + path, json.dumps(data).encode() if data is not None else None, headers, method=method)
                with urlopen(req, timeout=5) as response:
                    content = response.read()
                    return json.loads(content) if content and "application/json" in response.headers.get("Content-Type", "") else content

            assert fetch("/health")["status"] == "ok"
            page = fetch("/")
            assert page == fetch("/profile?edit=1") == fetch("/services?type=tutoring") == fetch("/resale") == fetch("/jobs") == fetch("/admin") == fetch("/rides") == fetch("/register")
            assert fetch("/campus.svg")
            bundle = fetch(re.search(rb'src="(/assets/[^"]+.js)"', page)[1].decode())
            assert b"127.0.0.1:8000" not in bundle
            with patch("registration_email.urlopen") as send:
                send.return_value.__enter__.return_value.status = 201
                email = "demo@example.test"
                result = fetch("/api/register/email-code", {"email": email})
                message = json.loads(send.call_args.args[0].data)
                assert message["sender"] == {"id": 42}
                assert message["to"] == [{"email": email}]
                code = re.search(r"\b[0-9]{6}\b", message["textContent"])[0]
            credentials = {"usn": "TESTCAMPUS", "password": "example-only"}
            fetch("/api/register", dict(credentials, full_name="Test Student", email=email,
                  email_code=code, verification_id=result["verification_id"]))
            token = fetch("/api/login", credentials)["access_token"]
            assert fetch("/api/me", token=token)["usn"] == credentials["usn"]
            check_admin(fetch, token, email)
            check_resale(fetch, token)
            check_tutoring(fetch, token)
            check_profile(fetch, token)
            print("PASS health, deep links, bundle, mocked OTP, registration, login and profile")
        finally:
            server.should_exit = True
            thread.join(timeout=5)


if __name__ == "__main__":
    with TemporaryDirectory() as folder:
        os.environ.update(RAILWAY_VOLUME_MOUNT_PATH=folder, BREVO_API_KEY="test-only",
                          BREVO_SENDER_ID="42", BREVO_FROM="sender@example.test")
        run()
