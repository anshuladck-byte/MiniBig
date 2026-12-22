"""Student resale listings. Contact access requires the seller's approval per buyer."""
from contextlib import closing
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, StringConstraints, ValidationError
from starlette.concurrency import run_in_threadpool

from database import get_connection
from tiffins import (
    InterestDecision, Phone, RecordId, prepare_photo, read_listing_body, require_market_student,
)

router = APIRouter(prefix="/resale", tags=["Second-hand market"])
Student = Annotated[int, Depends(require_market_student)]
ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]


class Product(BaseModel):
    title: ShortText
    category: Literal["Calculators", "Electronics", "Books", "Study supplies", "Cycles",
                      "Hostel essentials", "Sports", "Other"]
    condition: Literal["Like new", "Good", "Fair", "Needs repair"]
    details: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=600)]
    price: int = Field(strict=True, ge=1, le=1000000)  # Whole rupees
    pickup: ShortText
    phone: Phone
    photo: str


class CloseListing(BaseModel):
    status: Literal["sold", "withdrawn"]


@router.get("")
def board(response: Response, student: Student):
    response.headers["Cache-Control"] = "no-store"
    with closing(get_connection()) as db, db:
        db.execute("BEGIN")
        rows = db.execute("""
            SELECT i.id, i.title, i.category, i.condition, i.price, i.details, i.pickup, i.status,
                   i.seller=:student AS mine, s.full_name AS seller_name, r.decision,
                   CASE WHEN r.decision='accepted' AND i.status='available' THEN i.phone END AS contact
            FROM resale_items i JOIN students s ON s.id=i.seller
            LEFT JOIN resale_requests r ON r.item=i.id AND r.buyer=:student
            WHERE i.status='available' OR i.seller=:student OR r.id IS NOT NULL
            ORDER BY i.status='available' DESC, i.id DESC
        """, {"student": student})
        items = {row["id"]: dict(row, requests=[]) for row in rows}
        for request in db.execute("""
            SELECT r.item, r.id, s.full_name AS buyer_name, r.decision
            FROM resale_requests r JOIN resale_items i ON i.id=r.item
            JOIN students s ON s.id=r.buyer
            WHERE i.seller=? AND i.status='available'
            ORDER BY r.decision='pending' DESC, r.id DESC
        """, (student,)):
            items[request["item"]]["requests"].append(dict(request))
        return list(items.values())


@router.post("", status_code=201)
async def publish(request: Request, student: Student):
    try:
        product = Product.model_validate_json(await read_listing_body(request))
    except ValidationError as error:
        field = error.errors(include_input=False)[0]["loc"]
        name = field[0] if field else "listing"
        raise HTTPException(422, f"Check the {name} and try again.") from None
    return await run_in_threadpool(save, product, student)


def save(product, student):
    photo = prepare_photo(product.photo)
    with closing(get_connection()) as db, db:
        result = db.execute("""
            INSERT INTO resale_items(seller,title,category,condition,details,price,pickup,phone,photo)
            VALUES (?,?,?,?,?,?,?,?,?)
        """, (student, product.title, product.category, product.condition, product.details,
              product.price, product.pickup, product.phone, photo))
        return {"id": result.lastrowid}


@router.get("/{item_id}/photo")
def picture(item_id: RecordId, student: Student):
    with closing(get_connection()) as db:
        row = db.execute("SELECT photo FROM resale_items WHERE id=? AND status='available'",
                         (item_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Photo unavailable.")
        return Response(row["photo"], media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@router.post("/{item_id}/request", status_code=204)
def request_contact(item_id: RecordId, student: Student):
    with closing(get_connection()) as db, db:
        result = db.execute("""
            INSERT INTO resale_requests(item,buyer)
            SELECT id,? FROM resale_items WHERE id=? AND seller<>? AND status='available'
            ON CONFLICT(item,buyer) DO NOTHING
        """, (student, item_id, student))
        if not result.rowcount:
            raise HTTPException(409, "Item unavailable or contact already requested.")


@router.patch("/requests/{request_id}", status_code=204)
def decide(request_id: RecordId, decision: InterestDecision, student: Student):
    with closing(get_connection()) as db, db:
        result = db.execute("""
            UPDATE resale_requests SET decision=? WHERE id=? AND decision='pending'
            AND item IN (SELECT id FROM resale_items WHERE seller=? AND status='available')
        """, (decision.status, request_id, student))
        if not result.rowcount:
            raise HTTPException(409, "This request is no longer available.")


@router.patch("/{item_id}", status_code=204)
def close(item_id: RecordId, listing: CloseListing, student: Student):
    with closing(get_connection()) as db, db:
        result = db.execute("""
            UPDATE resale_items SET status=?, photo=NULL, phone=''
            WHERE id=? AND seller=? AND status='available'
        """, (listing.status, item_id, student))
        if not result.rowcount:
            raise HTTPException(409, "This listing is no longer available.")
