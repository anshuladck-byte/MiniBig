"""Record one commission per completed transaction, in integer paise."""
from time import time


def writing_fee(base):
    return (base * 2 + 50) // 100


def initialize_commissions(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS commissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            interest_id INTEGER UNIQUE REFERENCES tiffin_orders(interest_id) ON DELETE CASCADE,
            job_id INTEGER UNIQUE REFERENCES writing_jobs(id) ON DELETE CASCADE,
            provider INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
            gross INTEGER NOT NULL CHECK(gross >= fee),
            fee INTEGER NOT NULL CHECK(fee > 0),
            earned_at INTEGER,
            CHECK ((interest_id IS NULL) != (job_id IS NULL))
        );
        CREATE TABLE IF NOT EXISTS commission_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commission_id INTEGER NOT NULL REFERENCES commissions(id) ON DELETE CASCADE,
            admin_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
            received INTEGER NOT NULL CHECK(received IN (0,1)),
            recorded_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS commission_history ON commission_events(commission_id,id);
        CREATE VIEW IF NOT EXISTS commission_status AS
            SELECT c.*, COALESCE(e.received,0) received, COALESCE(e.id,0) revision,
                   e.recorded_at changed_at
            FROM commissions c LEFT JOIN commission_events e ON e.id=(
                SELECT MAX(id) FROM commission_events WHERE commission_id=c.id
            );
    """)
    # Older sales have no reliable completion timestamp. Keep the date unknown.
    record_tiffin(db)
    for job in db.execute("""
        SELECT * FROM writing_jobs j WHERE state='done'
        AND NOT EXISTS (SELECT 1 FROM commissions c WHERE c.job_id=j.id)
    """).fetchall():
        record_writing(db, job, historical=True)


def record_tiffin(db, interest_id=None):
    db.execute("""
        INSERT INTO commissions(interest_id,provider,gross,fee,earned_at)
        SELECT o.interest_id,l.seller_id,o.amount,o.amount-o.seller_amount,?
        FROM tiffin_orders o JOIN tiffin_interests i ON i.id=o.interest_id
        JOIN tiffin_listings l ON l.id=i.listing_id
        WHERE o.payment_id IS NOT NULL AND o.amount>o.seller_amount
        AND (? IS NULL OR o.interest_id=?)
        ON CONFLICT(interest_id) DO NOTHING
    """, (int(time()) if interest_id else None, interest_id, interest_id))


def record_writing(db, job, historical=False):
    provider = job["owner"] if job["kind"] == "offer" else job["partner"]
    base = (job["booked_pages"] or job["pages"]) * job["rate"]
    fee = writing_fee(base)
    db.execute("""
        INSERT INTO commissions(job_id,provider,gross,fee,earned_at) VALUES (?,?,?,?,?)
        ON CONFLICT(job_id) DO NOTHING
    """, (job["id"], provider, base + fee, fee, None if historical else int(time())))
