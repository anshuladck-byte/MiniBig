from contextlib import closing
from time import time
from typing import Annotated, Literal
from urllib.parse import quote, urlencode

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, StringConstraints

from commissions import record_writing, writing_fee
from database import get_connection
from tiffins import PaymentAddress, Phone, RecordId, require_market_student

router = APIRouter(prefix="/writing", tags=["Writing services"])
Pages = Annotated[int, Field(strict=True, ge=1, le=1000)]
Details = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=600)]


class Contact(BaseModel):
    phone: Phone
    upi: str = ""

    def address(self):
        try:
            return PaymentAddress(seller_upi_id=self.upi).seller_upi_id
        except ValueError:
            raise HTTPException(422, "Enter a valid writer UPI ID without a phone number.") from None


class Post(Contact):
    kind: Literal["offer", "request"]
    subject: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=90)]
    category: Literal["Journal", "Assignment"]
    details: Details
    pages: Pages
    rate: int = Field(strict=True, ge=100, le=100000)
    drawings: bool = Field(strict=True)
    terms: Literal["split", "advance", "after"]
    hours: int = Field(default=0, ge=0, le=2160, strict=True)
    deadline: int = Field(default=0, ge=0, le=2**53, strict=True)


class Reply(Contact):
    pages: Pages
    drawings: bool = Field(strict=True)
    brief: Details


def cost(pages, rate, terms):
    base = pages * rate
    fee = writing_fee(base)
    total = base + fee
    advance = {"split": total // 2, "advance": total, "after": 0}[terms]
    return dict(fee=fee, total=total, advance=advance, balance=total - advance)


@router.post("", status_code=201)
def publish(post: Post, student: int = Depends(require_market_student)):
    offer = post.kind == "offer"
    if offer and not post.hours:
        raise HTTPException(422, "Choose a turnaround of at least one hour.")
    if not offer and post.deadline <= time():
        raise HTTPException(422, "Select a future deadline.")
    with closing(get_connection()) as db, db:
        row = db.execute("""
            INSERT INTO writing_jobs (owner,kind,subject,category,details,pages,rate,drawings,
                terms,hours,deadline,owner_phone,upi)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
        """, (student, post.kind, post.subject, post.category, post.details, post.pages,
              post.rate, post.drawings, post.terms, post.hours if offer else 0,
              0 if offer else post.deadline, post.phone, post.address() if offer else None))
        return {"id": row.lastrowid}


def present(row, student):
    job = dict(row)
    owner = job.pop("owner")
    partner = job.pop("partner")
    owner_phone = job.pop("owner_phone")
    partner_phone = job.pop("partner_phone")
    upi = job.pop("upi")
    state = job["state"]
    offer = job["kind"] == "offer"
    job["mine"] = owner == student
    job["writer"] = (owner if offer else partner) == student
    job.update(cost(job["booked_pages"] or job["pages"], job["rate"], job["terms"]))
    if state not in ("open", "pending"):
        job["contact"] = partner_phone if job["mine"] else owner_phone
        if state in ("advance", "balance") and not job["writer"]:
            amount = job[state]
            params = {"pa": upi, "pn": job["owner_name"] if offer else job["partner_name"],
                      "am": f"{amount // 100}.{amount % 100:02d}", "cu": "INR",
                      "tn": f"MBW{job['id']} {state}"}
            job["upi"] = upi
            job["uri"] = "upi://pay?" + urlencode(params, quote_via=quote)
    return job


@router.get("")
def board(response: Response, student: int = Depends(require_market_student)):
    response.headers["Cache-Control"] = "no-store"
    with closing(get_connection()) as db:
        rows = db.execute("""
            SELECT j.*, a.full_name owner_name, b.full_name partner_name,
                   CASE WHEN (CASE WHEN j.kind='offer' THEN j.owner ELSE j.partner END)=:student
                        THEN c.received END commission_received
            FROM writing_jobs j JOIN students a ON a.id=j.owner
            LEFT JOIN students b ON b.id=j.partner
            LEFT JOIN commission_status c ON c.job_id=j.id
            WHERE j.owner=:student OR j.partner=:student OR
                (j.state='open' AND (j.kind='offer' OR j.deadline>:now))
            ORDER BY j.id DESC
        """, {"student": student, "now": int(time())})
        return [present(row, student) for row in rows]


@router.post("/{job_id}/reply", status_code=204)
def reply(job_id: RecordId, data: Reply, student: int = Depends(require_market_student)):
    with closing(get_connection()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        job = db.execute("SELECT * FROM writing_jobs WHERE id=? AND state='open' AND owner!=?",
                         (job_id, student)).fetchone()
        if not job or (job["deadline"] and job["deadline"] <= time()):
            raise HTTPException(409, "This post is no longer available.")
        offer = job["kind"] == "offer"
        if data.pages > job["pages"] or (not offer and data.pages != job["pages"]):
            raise HTTPException(422, "Check the page count against the listing.")
        if (offer and data.drawings and not job["drawings"]) or (not offer and job["drawings"] and not data.drawings):
            raise HTTPException(422, "The drawing requirements do not match.")
        db.execute("""
            UPDATE writing_jobs SET revision=revision+1, partner=?, partner_phone=?, booked_pages=?, brief=?,
                booked_drawings=?, upi=?, state='pending' WHERE id=?
        """, (student, data.phone, data.pages, data.brief, data.drawings if offer else job["drawings"],
              job["upi"] if offer else data.address(), job_id))


@router.post("/{job_id}/{revision}/{action}", status_code=204)
def act(job_id: RecordId, revision: RecordId, action: str, student: int = Depends(require_market_student)):
    with closing(get_connection()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        j = db.execute("SELECT * FROM writing_jobs WHERE id=? AND (owner=? OR partner=?)",
                       (job_id, student, student)).fetchone()
        if not j:
            raise HTTPException(404, "Post unavailable.")
        if j["revision"] != revision:
            raise HTTPException(409, "Booking changed. Check its latest details and try again.")
        state = j["state"]
        owner = j["owner"] == student
        writer = owner == (j["kind"] == "offer")
        if state == "open" and action == "remove" and owner:
            db.execute("DELETE FROM writing_jobs WHERE id=?", (job_id,))
            return
        if state == "pending" and action == ("decline" if owner else "withdraw"):
            db.execute("""
                UPDATE writing_jobs SET revision=revision+1, partner=NULL,partner_phone=NULL,booked_pages=NULL,
                    brief=NULL,booked_drawings=NULL,state='open',
                    upi=CASE WHEN kind='offer' THEN upi END WHERE id=?
            """, (job_id,))
            return
        deadline = j["deadline"]
        if state == "pending" and owner and action == "accept":
            if j["kind"] == "offer":
                deadline = int(time()) + j["hours"] * 3600
            if deadline <= time():
                raise HTTPException(409, "The deadline has passed. Decline this reply.")
            new = "working" if j["terms"] == "after" else "advance"
        elif state in ("advance", "balance") and action == "report" and not writer:
            new = state + "_reported"
        elif state in ("advance_reported", "balance_reported") and action == "confirm" and writer:
            new = "working" if state == "advance_reported" else "done"
        elif state == "working" and action == "complete":
            # Existing delivered bookings already have the writer's confirmation.
            new = "delivered" if writer else "client_confirmed"
        elif action == "complete" and state == ("client_confirmed" if writer else "delivered"):
            new = "done" if j["terms"] == "advance" else "balance"
        else:
            raise HTTPException(409, "This action is unavailable. Refresh your bookings.")
        if new == "done":
            record_writing(db, j)
        db.execute("UPDATE writing_jobs SET revision=revision+1, state=?, deadline=? WHERE id=?", (new, deadline, job_id))
