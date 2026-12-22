import os
from contextlib import closing
from time import time
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field

from auth import require_student_id
from database import get_connection
from tiffins import RecordId

router = APIRouter(prefix="/admin", tags=["Administration"])
PAGE_SIZE = 8


def is_admin(email):
    allowed = os.getenv("CAMPUS_ADMIN_EMAIL", "").strip().lower()
    return bool(allowed) and email.lower() == allowed


def require_admin(student_id: int = Depends(require_student_id)):
    with closing(get_connection()) as db:
        user = db.execute("SELECT email FROM students WHERE id=?", (student_id,)).fetchone()
    if not user or not is_admin(user["email"]):
        raise HTTPException(403, "Administrator access required.")
    return student_id


@router.get("/dashboard")
def dashboard(response: Response, status: Literal["all", "due", "received"] = "all",
              service: Literal["all", "tiffin", "writing"] = "all",
              q: str = Query("", max_length=80), page: int = Query(1, ge=1, le=1000000),
              admin: int = Depends(require_admin)):
    response.headers["Cache-Control"] = "no-store"
    now = int(time())
    with closing(get_connection()) as db, db:
        db.execute("BEGIN")
        totals = dict(db.execute("""
            SELECT COUNT(*) sales, COALESCE(SUM(fee),0) earned,
                COALESCE(SUM(fee*received),0) collected,
                COALESCE(SUM(1-received),0) due_count,
                COALESCE(SUM(CASE WHEN job_id IS NULL THEN fee ELSE 0 END),0) tiffin_fees
            FROM commission_status
        """).fetchone())
        activity = dict(db.execute("""
            SELECT (SELECT COUNT(*) FROM students) students,
                (SELECT COUNT(*) FROM tiffin_listings WHERE active=1) tiffins,
                (SELECT COUNT(*) FROM writing_jobs
                    WHERE state='open' AND (kind='offer' OR deadline>:now)) writing,
                (SELECT COUNT(*) FROM rides r WHERE cancelled=0 AND departure>:now
                    AND capacity>(SELECT COALESCE(SUM(seats),0) FROM ride_bookings WHERE ride_id=r.id)) rides,
                (SELECT COUNT(*) FROM writing_jobs WHERE state NOT IN ('open','pending','done')) in_progress,
                (SELECT COUNT(*) FROM tiffin_orders WHERE reported_at IS NOT NULL AND payment_id IS NULL)
                + (SELECT COUNT(*) FROM writing_jobs WHERE state IN ('advance_reported','balance_reported'))
                    awaiting_confirmation
        """, {"now": now}).fetchone())
        source = """
            FROM (
                SELECT c.id, c.gross, c.fee, c.earned_at, c.received, c.revision, c.changed_at,
                    s.full_name provider, s.id provider_id, COALESCE(l.title,j.subject) title,
                    CASE WHEN c.job_id IS NULL THEN 'tiffin' ELSE 'writing' END service,
                    COALESCE('T-' || c.interest_id,'W-' || c.job_id) reference
                FROM commission_status c JOIN students s ON s.id=c.provider
                LEFT JOIN tiffin_interests i ON i.id=c.interest_id
                LEFT JOIN tiffin_listings l ON l.id=i.listing_id
                LEFT JOIN writing_jobs j ON j.id=c.job_id
            ) entries
            WHERE (:status='all' OR received=(:status='received'))
              AND (:service='all' OR service=:service)
              AND CASE WHEN :q LIKE '#%' THEN '#' || provider_id=:q
                  ELSE instr(lower(provider || ' ' || title || ' ' || reference),lower(:q))>0 END
        """
        params = dict(status=status, service=service, q=q.strip())
        count, subtotal = db.execute(
            "SELECT COUNT(*), COALESCE(SUM(fee), 0) " + source, params
        ).fetchone()
        pages = max(1, (count + PAGE_SIZE - 1) // PAGE_SIZE)
        page = min(pages, page)
        params.update(limit=PAGE_SIZE, offset=(page - 1) * PAGE_SIZE)
        rows = db.execute("SELECT * " + source + """
            ORDER BY received, earned_at DESC, id DESC LIMIT :limit OFFSET :offset
        """, params)
        return dict(totals=totals, activity=activity, count=count, subtotal=subtotal, page=page, pages=pages,
                    entries=[dict(r) for r in rows], updated_at=now)


class Receipt(BaseModel):
    revision: int = Field(strict=True, ge=0, le=2**63-1)
    received: bool = Field(strict=True)


@router.post("/commissions/{entry_id}", status_code=204)
def record_receipt(entry_id: RecordId, update: Receipt, admin: int = Depends(require_admin)):
    with closing(get_connection()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("SELECT received, revision FROM commission_status WHERE id=?", (entry_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Commission no longer exists.")
        if row["revision"] != update.revision or row["received"] == update.received:
            raise HTTPException(409, "This record changed. Refresh and review the current status.")
        db.execute("""
            INSERT INTO commission_events(commission_id,admin_id,received,recorded_at)
            VALUES (?,?,?,?)
        """, (entry_id, admin, update.received, int(time())))
