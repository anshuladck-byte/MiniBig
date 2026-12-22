import secrets
from contextlib import closing
from urllib.parse import quote, urlencode

from fastapi import APIRouter, Depends, HTTPException

from commissions import record_tiffin
from database import get_connection
from tiffins import RecordId, require_market_student

router = APIRouter(prefix="/tiffins/interests", tags=["Tiffin payments"])


@router.post("/{interest_id}/checkout")
def checkout(interest_id: RecordId, student_id: int = Depends(require_market_student)):
    with closing(get_connection()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        meal = db.execute(
            """
            SELECT l.id, l.seller_upi_id, l.base_price_paise, l.commission_paise, s.full_name
            FROM tiffin_interests i JOIN tiffin_listings l ON i.listing_id = l.id
            JOIN students s ON s.id = l.seller_id
            WHERE i.id = ? AND i.buyer_id = ? AND i.status = 'accepted' AND l.active = 1
            """, (interest_id, student_id),
        ).fetchone()
        if not meal:
            raise HTTPException(409, "This request is unavailable for payment.")
        if not meal["seller_upi_id"]:
            raise HTTPException(409, "The seller needs to add a UPI ID first.")
        # One listing represents one box. Never issue competing payment codes.
        if db.execute(
            """SELECT 1 FROM tiffin_interests i JOIN tiffin_orders o ON o.interest_id = i.id
               WHERE i.listing_id = ? AND i.id != ? AND i.status = 'accepted'""",
            (meal["id"], interest_id),
        ).fetchone():
            raise HTTPException(409, "Another buyer is checking out this box.")
        amount = meal["base_price_paise"] + meal["commission_paise"]
        reference = "MB" + secrets.token_hex(6).upper()
        db.execute(
            """
            INSERT INTO tiffin_orders (interest_id, receipt, account, amount, seller_amount, order_id)
            VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(interest_id) DO NOTHING
            """, (interest_id, reference, meal["seller_upi_id"], amount, meal["base_price_paise"], "upi_" + reference),
        )
        order = db.execute("SELECT * FROM tiffin_orders WHERE interest_id = ?", (interest_id,)).fetchone()
        if order["payment_id"] or order["reported_at"] or order["account"] != meal["seller_upi_id"]:
            raise HTTPException(409, "Payment already started or completed. Do not pay again.")
        params = {
            "pa": order["account"], "pn": meal["full_name"], "cu": "INR",
            "am": f"{order['amount'] // 100}.{order['amount'] % 100:02d}", "tn": order["receipt"],
        }
        return {"uri": "upi://pay?" + urlencode(params, quote_via=quote), "upi": order["account"],
                "amount": order["amount"], "reference": order["receipt"]}


# A listing may close while the buyer is in their UPI app. Allow existing
# orders to finish, but never create a new checkout after closure.
@router.post("/{interest_id}/report", status_code=204)
def report_payment(interest_id: RecordId, student_id: int = Depends(require_market_student)):
    with closing(get_connection()) as db, db:
        result = db.execute(
            """
            UPDATE tiffin_orders SET reported_at = CURRENT_TIMESTAMP
            WHERE interest_id = ? AND account LIKE '%@%' AND payment_id IS NULL AND reported_at IS NULL
            AND interest_id IN (SELECT id FROM tiffin_interests WHERE buyer_id = ? AND status = 'accepted')
            """, (interest_id, student_id),
        )
        if not result.rowcount:
            raise HTTPException(409, "Cannot report this payment. Refresh your requests.")


@router.post("/{interest_id}/confirm", status_code=204)
def confirm_receipt(interest_id: RecordId, student_id: int = Depends(require_market_student)):
    with closing(get_connection()) as db, db:
        result = db.execute(
            """
            UPDATE tiffin_orders SET payment_id = 'manual_' || receipt
            WHERE interest_id = ? AND reported_at IS NOT NULL AND payment_id IS NULL
            AND interest_id IN (
                SELECT i.id FROM tiffin_interests i JOIN tiffin_listings l ON l.id = i.listing_id
                WHERE l.seller_id = ? AND i.status = 'accepted' AND l.seller_upi_id = tiffin_orders.account
            )
            """, (interest_id, student_id),
        )
        if not result.rowcount:
            raise HTTPException(409, "Cannot confirm this payment. Refresh your requests.")
        record_tiffin(db, interest_id)
        listing_id = db.execute(
            "SELECT listing_id FROM tiffin_interests WHERE id = ?", (interest_id,)
        ).fetchone()["listing_id"]
        db.execute("UPDATE tiffin_listings SET active = 0 WHERE id = ?", (listing_id,))
        db.execute(
            """UPDATE tiffin_interests SET status = 'declined'
               WHERE listing_id = ? AND id != ? AND status != 'declined'""",
            (listing_id, interest_id),
        )
