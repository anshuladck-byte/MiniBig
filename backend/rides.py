from contextlib import closing
from time import time
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, StringConstraints

from database import get_connection
from tiffins import Phone, RecordId, require_market_student

router = APIRouter(prefix="/rides", tags=["Campus rides"])
Place = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Seats = Annotated[int, Field(strict=True, ge=1, le=7)]


class Offer(BaseModel):
    origin: Place
    destination: Place
    departure: int = Field(strict=True, gt=0, le=253402300799)
    vehicle: Literal["Bike", "Scooter", "Car"]
    capacity: Seats
    price_paise: int = Field(strict=True, ge=0, le=10000000)
    phone: Phone
    notes: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] = ""


class Reservation(BaseModel):
    seats: Seats
    phone: Phone


@router.post("", status_code=201)
def offer(data: Offer, student: int = Depends(require_market_student)):
    if data.origin.casefold() == data.destination.casefold():
        raise HTTPException(422, "Choose different pickup and drop-off points.")
    if data.departure <= time():
        raise HTTPException(422, "Choose a departure in the future.")
    if data.vehicle != "Car" and data.capacity != 1:
        raise HTTPException(422, "Bikes and scooters have one passenger seat.")
    with closing(get_connection()) as db, db:
        row = db.execute("""
            INSERT INTO rides(driver,origin,destination,departure,vehicle,capacity,price_paise,phone,notes)
            VALUES (:driver,:origin,:destination,:departure,:vehicle,:capacity,:price_paise,:phone,:notes)
        """, {**data.model_dump(), "driver": student})
        return {"id": row.lastrowid}


@router.get("")
def list_rides(response: Response, student: int = Depends(require_market_student)):
    response.headers["Cache-Control"] = "no-store"
    with closing(get_connection()) as db:
        db.execute("BEGIN")
        now = int(time())
        rows = db.execute("""
            SELECT r.id,r.origin,r.destination,r.departure,r.vehicle,r.capacity,r.price_paise,
                   r.notes,r.cancelled,s.full_name AS driver_name,r.driver=:student AS mine,
                   r.capacity - COALESCE(SUM(b.seats),0) AS available,
                   SUM(CASE WHEN b.passenger=:student THEN b.seats ELSE 0 END) AS booked,
                   CASE WHEN r.cancelled=0 AND MAX(b.passenger=:student) THEN r.phone END AS driver_phone
            FROM rides r JOIN students s ON r.driver=s.id
            LEFT JOIN ride_bookings b ON b.ride_id=r.id
            WHERE r.departure>:now GROUP BY r.id
            HAVING mine OR booked>0 OR (available>0 AND r.cancelled=0)
            ORDER BY r.departure,r.id
        """, {"student": student, "now": now})
        rides = {row["id"]: dict(row, passengers=[]) for row in rows}
        for row in db.execute("""
            SELECT b.ride_id,s.full_name,b.phone,b.seats FROM ride_bookings b
            JOIN rides r ON r.id=b.ride_id JOIN students s ON s.id=b.passenger
            WHERE r.driver=? AND r.cancelled=0 AND r.departure>?
        """, (student, now)):
            rides[row["ride_id"]]["passengers"].append(dict(row))
        return list(rides.values())


@router.post("/{ride_id}/book", status_code=204)
def book(ride_id: RecordId, data: Reservation, student: int = Depends(require_market_student)):
    with closing(get_connection()) as db, db:
        # Serialize the capacity check and insert, including simultaneous last-seat requests.
        db.execute("BEGIN IMMEDIATE")
        ride = db.execute("""
            SELECT r.capacity-COALESCE(SUM(b.seats),0) AS remaining,
                   MAX(b.passenger=?) AS already_booked
            FROM rides r LEFT JOIN ride_bookings b ON b.ride_id=r.id
            WHERE r.id=? AND r.driver!=? AND r.cancelled=0 AND r.departure>?
            GROUP BY r.id
        """, (student, ride_id, student, int(time()))).fetchone()
        if not ride or ride["already_booked"] or data.seats > ride["remaining"]:
            raise HTTPException(409, "Those seats are unavailable. Check your rides and try again.")
        db.execute("INSERT INTO ride_bookings(ride_id,passenger,seats,phone) VALUES (?,?,?,?)",
                   (ride_id, student, data.seats, data.phone))


@router.delete("/{ride_id}/booking", status_code=204)
def release(ride_id: RecordId, student: int = Depends(require_market_student)):
    with closing(get_connection()) as db, db:
        result = db.execute("""
            DELETE FROM ride_bookings WHERE ride_id=? AND passenger=? AND ride_id IN
                (SELECT id FROM rides WHERE departure>? AND cancelled=0)
        """, (ride_id, student, int(time())))
        if not result.rowcount:
            raise HTTPException(409, "No active booking to cancel.")


@router.delete("/{ride_id}", status_code=204)
def cancel(ride_id: RecordId, student: int = Depends(require_market_student)):
    with closing(get_connection()) as db, db:
        result = db.execute("""
            UPDATE rides SET cancelled=1 WHERE id=? AND driver=? AND cancelled=0 AND departure>?
        """, (ride_id, student, int(time())))
        if not result.rowcount:
            raise HTTPException(409, "No active ride to cancel.")
