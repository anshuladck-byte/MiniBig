"""One-to-one tutoring slots. Only a confirmed pair can exchange contact numbers."""
from contextlib import closing
from time import time
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, StringConstraints

from database import get_connection
from tiffins import Phone, RecordId, require_market_student

router = APIRouter(prefix="/tutoring", tags=["Tutoring"])
Student = Annotated[int, Depends(require_market_student)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)]


class Slot(BaseModel):
    kind: Literal["offer", "request"]
    subject: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
    details: Description
    mode: Literal["On campus", "Online"]
    starts: int = Field(strict=True, gt=0, le=253402300799)
    minutes: Literal[30, 45, 60, 90, 120]
    price: int = Field(strict=True, ge=0, le=100000)  # Total rupees for the slot
    phone: Phone


class Reply(BaseModel):
    note: Description
    phone: Phone


@router.post("", status_code=201)
def publish(slot: Slot, student: Student):
    if slot.starts <= time():
        raise HTTPException(422, "Choose a future start time.")
    with closing(get_connection()) as db, db:
        row = db.execute("""
            INSERT INTO tutoring_sessions(owner,kind,subject,details,mode,starts,minutes,price,owner_phone)
            VALUES (:owner,:kind,:subject,:details,:mode,:starts,:minutes,:price,:phone)
        """, {**slot.model_dump(), "owner": student})
        return {"id": row.lastrowid}


@router.get("")
def list_sessions(response: Response, student: Student):
    response.headers["Cache-Control"] = "no-store"
    with closing(get_connection()) as db:
        rows = db.execute("""
            SELECT t.id,t.kind,t.subject,t.details,t.mode,t.starts,t.minutes,t.price,t.revision,
                t.owner=:student AS mine, a.full_name AS owner_name, b.full_name AS partner_name,
                CASE WHEN t.state IN ('open','pending') AND t.starts<=:now
                     THEN 'expired' ELSE t.state END AS state,
                t.note,
                CASE WHEN t.state IN ('booked','owner_done','partner_done')
                     THEN CASE WHEN t.owner=:student THEN t.partner_phone ELSE t.owner_phone END
                END AS contact
            FROM tutoring_sessions t JOIN students a ON a.id=t.owner
            LEFT JOIN students b ON b.id=t.partner
            WHERE t.owner=:student OR t.partner=:student
                OR (t.state='open' AND t.starts>:now)
            ORDER BY (t.state IN ('cancelled','done') OR
                      (t.state IN ('open','pending') AND t.starts<=:now)), t.starts, t.id
        """, {"student": student, "now": int(time())})
        return [dict(row) for row in rows]


@router.post("/{session_id}/{revision}/reply", status_code=204)
def respond(session_id: RecordId, revision: RecordId, reply: Reply, student: Student):
    with closing(get_connection()) as db, db:
        result = db.execute("""
            UPDATE tutoring_sessions SET partner=?, partner_phone=?, note=?,
                state='pending', revision=revision+1
            WHERE id=? AND revision=? AND owner<>? AND state='open' AND starts>?
        """, (student, reply.phone, reply.note, session_id, revision, student, int(time())))
        if not result.rowcount:
            raise HTTPException(409, "This slot is no longer available. Check the latest sessions.")


@router.post("/{session_id}/{revision}/{action}", status_code=204)
def update(session_id: RecordId, revision: RecordId,
           action: Literal["accept", "decline", "withdraw", "cancel", "complete"], student: Student):
    with closing(get_connection()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        slot = db.execute("""
            SELECT * FROM tutoring_sessions WHERE id=? AND (owner=? OR partner=?)
        """, (session_id, student, student)).fetchone()
        if not slot:
            raise HTTPException(404, "Session unavailable.")
        if revision != slot["revision"]:
            raise HTTPException(409, "This session changed. Check its latest status.")
        owner = slot["owner"] == student
        state = slot["state"]
        started = slot["starts"] <= time()
        if state == "pending" and not started and action == ("decline" if owner else "withdraw"):
            db.execute("""
                UPDATE tutoring_sessions SET partner=NULL, partner_phone=NULL, note=NULL,
                    state='open', revision=revision+1 WHERE id=?
            """, (session_id,))
            return
        if state == "pending" and not started and owner and action == "accept":
            clash = db.execute("""
                SELECT 1 FROM tutoring_sessions
                WHERE state IN ('booked','owner_done','partner_done')
                    AND (owner IN (:owner,:partner) OR partner IN (:owner,:partner))
                    AND starts < :end AND starts + minutes * 60 > :start
            """, dict(owner=slot["owner"], partner=slot["partner"], start=slot["starts"],
                      end=slot["starts"] + slot["minutes"] * 60)).fetchone()
            if clash:
                raise HTTPException(409, "One of you already has a booking at this time.")
            new = "booked"
        elif action == "cancel" and (state == "booked" or (state == "open" and owner)):
            new = "cancelled"
        elif action == "complete" and started and state == "booked":
            new = "owner_done" if owner else "partner_done"
        elif action == "complete" and started and state == ("partner_done" if owner else "owner_done"):
            new = "done"
        else:
            raise HTTPException(409, "This action is unavailable. Check the session time and status.")
        db.execute("UPDATE tutoring_sessions SET state=?,revision=revision+1 WHERE id=?", (new, session_id))
        if new in ("done", "cancelled"):
            db.execute("UPDATE tutoring_sessions SET owner_phone='',partner_phone=NULL WHERE id=?", (session_id,))
