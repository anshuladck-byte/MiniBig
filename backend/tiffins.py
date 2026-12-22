import base64
import binascii
import re
from contextlib import closing
from io import BytesIO
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Request, Response
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field, StringConstraints, ValidationError, field_validator
from starlette.concurrency import run_in_threadpool

from auth import require_student_id
from database import get_connection


router = APIRouter(prefix="/tiffins", tags=["Tiffins"])
MAX_PHOTO_BYTES = 5 * 1024 * 1024
MAX_REQUEST_BYTES = 4 * ((MAX_PHOTO_BYTES + 2) // 3) + 8192
COMMISSION_PERCENT = 5
Phone = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\+?[0-9]{10,15}$")]
RecordId = Annotated[int, Path(ge=1, le=2**63 - 1)]


class PaymentAddress(BaseModel):
    seller_upi_id: Annotated[str, StringConstraints(
        strip_whitespace=True, max_length=100,
        pattern=r"^[a-zA-Z0-9][a-zA-Z0-9._-]+@[a-zA-Z0-9]+$",
    )]


    @field_validator("seller_upi_id")
    @classmethod
    def protect_phone(cls, value: str) -> str:
        if re.search(r"[0-9]{10}", value):
            raise ValueError("Use a UPI ID without a phone number.")
        return value


class ListingInput(PaymentAddress):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
    menu: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=600)]
    pickup: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
    seller_phone: Phone
    base_price_paise: int = Field(strict=True, ge=100, le=100_000)
    photo: str


class InterestInput(BaseModel):
    buyer_phone: Phone


class InterestDecision(BaseModel):
    status: Literal["accepted", "declined"]


def require_market_student(student_id: int = Depends(require_student_id)) -> int:
    with closing(get_connection()) as connection:
        exists = connection.execute("SELECT 1 FROM students WHERE id = ?", (student_id,)).fetchone()
    if not exists:
        raise HTTPException(401, "Sign in with an active student account.")
    return student_id


def prepare_photo(encoded: str) -> bytes:
    photo_limit = 4 * ((MAX_PHOTO_BYTES + 2) // 3)
    if len(encoded) > photo_limit:
        raise HTTPException(413, "Choose a photo under 5 MB.")
    try:
        raw = base64.b64decode(encoded, validate=True)
        if len(raw) > MAX_PHOTO_BYTES:
            raise HTTPException(413, "Choose a photo under 5 MB.")
        with Image.open(BytesIO(raw), formats=("JPEG", "PNG", "WEBP")) as photo:
            if photo.width * photo.height > 24_000_000:
                raise HTTPException(422, "Choose a photo up to 24 megapixels.")
            photo = ImageOps.exif_transpose(photo)
            photo.thumbnail((1280, 1280))
            output = BytesIO()
            photo = photo.convert("RGB")
            photo.info.clear()
            photo.save(output, "JPEG", quality=86, optimize=True)
            return output.getvalue()
    except (binascii.Error, UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError):
        raise HTTPException(422, "Upload a valid JPEG, PNG, or WebP photo.") from None


@router.get("")
def list_tiffins(response: Response, student_id: int = Depends(require_market_student)):
    response.headers["Cache-Control"] = "no-store"
    with closing(get_connection()) as connection:
        rows = connection.execute(
            """
            SELECT listing.id, listing.title, listing.menu, listing.pickup, listing.active,
                   listing.seller_upi_id IS NULL AS needs_upi, student.full_name AS seller_name, listing.seller_id = ? AS is_owner,
                   listing.base_price_paise, listing.commission_paise,
                   listing.base_price_paise + listing.commission_paise AS total_price_paise
            FROM tiffin_listings AS listing
            JOIN students AS student ON student.id = listing.seller_id
            WHERE listing.active = 1 OR (listing.seller_id = ? AND NOT EXISTS (
                SELECT 1 FROM tiffin_interests i JOIN tiffin_orders o ON o.interest_id = i.id
                WHERE i.listing_id = listing.id AND o.payment_id IS NOT NULL
            ))
            ORDER BY listing.id DESC
            """,
            (student_id, student_id),
        )
        return [dict(row) for row in rows]


async def read_listing_body(request: Request):
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_REQUEST_BYTES:
            raise HTTPException(413, "Choose a photo under 5 MB.")
        body.extend(chunk)
    return body


@router.post("", status_code=201)
async def create_tiffin(request: Request, student_id: int = Depends(require_market_student)):
    body = await read_listing_body(request)
    try:
        listing = ListingInput.model_validate_json(body)
    except ValidationError as error:
        field = error.errors(include_input=False)[0]["loc"]
        name = field[0] if field else ""
        messages = {
            "title": "Enter a meal name of 2 to 80 characters.",
            "menu": "Describe what's in the box in 2 to 600 characters.",
            "pickup": "Enter a pickup location and time in 2 to 120 characters.",
            "seller_upi_id": "Use a valid UPI ID without a phone number, such as name@bank.",
            "seller_phone": "Enter a phone number with 10 to 15 digits.",
            "base_price_paise": "Enter a price between ₹1 and ₹1,000.",
            "photo": "Choose a meal photo.",
        }
        raise HTTPException(422, messages.get(name, "Check your listing details.")) from None
    return await run_in_threadpool(save_tiffin, listing, student_id)


def save_tiffin(listing: ListingInput, student_id: int):
    photo = prepare_photo(listing.photo)
    commission = (listing.base_price_paise * COMMISSION_PERCENT + 50) // 100
    with closing(get_connection()) as connection, connection:
        result = connection.execute(
            """
            INSERT INTO tiffin_listings
                (seller_id, title, menu, pickup, seller_phone, seller_upi_id, base_price_paise, commission_paise, photo)
            SELECT id, ?, ?, ?, ?, ?, ?, ?, ? FROM students WHERE id = ?
            """,
            (
                listing.title, listing.menu, listing.pickup, listing.seller_phone, listing.seller_upi_id,
                listing.base_price_paise, commission, photo, student_id,
            ),
        )
        if not result.rowcount:
            raise HTTPException(401, "Sign in with an active student account.")
        return {"id": result.lastrowid}


@router.patch("/{listing_id}/upi", status_code=204)
def set_upi(listing_id: RecordId, address: PaymentAddress, student_id: int = Depends(require_market_student)):
    with closing(get_connection()) as connection, connection:
        result = connection.execute(
            """UPDATE tiffin_listings SET seller_upi_id = ?
               WHERE id = ? AND seller_id = ? AND active = 1 AND seller_upi_id IS NULL""",
            (address.seller_upi_id, listing_id, student_id),
        )
        if not result.rowcount:
            raise HTTPException(409, "This listing cannot be updated.")


@router.get("/interests")
def list_interests(response: Response, student_id: int = Depends(require_market_student)):
    response.headers["Cache-Control"] = "no-store"
    with closing(get_connection()) as connection:
        rows = connection.execute(
            """
            SELECT interest.id, interest.listing_id, interest.status, listing.title,
                   listing.base_price_paise + listing.commission_paise AS total_price_paise,
                   orders.payment_id IS NOT NULL AS paid,
                   CASE WHEN listing.seller_id=:student THEN c.received END commission_received,
                   orders.reported_at IS NOT NULL AS reported,
                   CASE WHEN orders.account LIKE '%@%' THEN orders.receipt END AS reference,
                   listing.commission_paise, listing.seller_upi_id IS NULL AS needs_upi,
                   listing.active,
                   listing.seller_id = :student AS incoming,
                   CASE WHEN listing.seller_id = :student THEN buyer.full_name
                        ELSE seller.full_name END AS contact_name,
                   CASE WHEN interest.status = 'accepted' AND orders.payment_id IS NOT NULL THEN
                       CASE WHEN listing.seller_id = :student THEN interest.buyer_phone
                            ELSE listing.seller_phone END
                   END AS contact_phone
            FROM tiffin_interests AS interest
            LEFT JOIN tiffin_orders AS orders ON orders.interest_id = interest.id
            LEFT JOIN commission_status c ON c.interest_id=interest.id
            JOIN tiffin_listings AS listing ON listing.id = interest.listing_id
            JOIN students AS buyer ON buyer.id = interest.buyer_id
            JOIN students AS seller ON seller.id = listing.seller_id
            WHERE interest.buyer_id = :student OR listing.seller_id = :student
            ORDER BY interest.id DESC
            """,
            {"student": student_id},
        )
        return [dict(row) for row in rows]


@router.get("/{listing_id}/photo")
def get_photo(listing_id: RecordId, student_id: int = Depends(require_market_student)):
    with closing(get_connection()) as connection:
        row = connection.execute(
            "SELECT photo FROM tiffin_listings WHERE id = ? AND (active = 1 OR seller_id = ?)",
            (listing_id, student_id),
        ).fetchone()
    if not row:
        raise HTTPException(404, "Listing not found.")
    return Response(
        row["photo"], media_type="image/jpeg",
        headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
    )


@router.put("/{listing_id}/interest", status_code=204)
def express_interest(listing_id: RecordId, interest: InterestInput, student_id: int = Depends(require_market_student)):
    with closing(get_connection()) as connection, connection:
        connection.execute("BEGIN IMMEDIATE")
        listing = connection.execute(
            "SELECT active, seller_id FROM tiffin_listings WHERE id = ?", (listing_id,)
        ).fetchone()
        if not listing or not listing["active"]:
            raise HTTPException(404, "This tiffin is no longer available.")
        if listing["seller_id"] == student_id:
            raise HTTPException(409, "You posted this listing.")
        connection.execute(
            """
            INSERT INTO tiffin_interests (listing_id, buyer_id, buyer_phone)
            SELECT ?, id, ? FROM students WHERE id = ?
            ON CONFLICT (listing_id, buyer_id) DO NOTHING
            """,
            (listing_id, interest.buyer_phone, student_id),
        )


@router.patch("/interests/{interest_id}", status_code=204)
def decide_interest(interest_id: RecordId, decision: InterestDecision, student_id: int = Depends(require_market_student)):
    with closing(get_connection()) as connection, connection:
        result = connection.execute(
            """
            UPDATE tiffin_interests SET status = ?
            WHERE id = ? AND status = 'pending' AND listing_id IN (
                SELECT id FROM tiffin_listings WHERE seller_id = ? AND active = 1
            )
            """,
            (decision.status, interest_id, student_id),
        )
        if not result.rowcount:
            raise HTTPException(409, "This request is no longer available to update.")


@router.post("/{listing_id}/close", status_code=204)
def close_tiffin(listing_id: RecordId, student_id: int = Depends(require_market_student)):
    with closing(get_connection()) as connection, connection:
        result = connection.execute(
            "UPDATE tiffin_listings SET active = 0 WHERE id = ? AND seller_id = ?",
            (listing_id, student_id),
        )
        if not result.rowcount:
            raise HTTPException(404, "Listing not found.")
        connection.execute(
            "UPDATE tiffin_interests SET status = 'declined' WHERE listing_id = ? AND status = 'pending'",
            (listing_id,),
        )
