
import os
import sqlite3
from commissions import initialize_commissions
from pathlib import Path

DATABASE_PATH = Path(os.getenv("CAMPUS_DATA_DIR", Path(__file__).parent)) / "campus.db"


def get_connection():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def initialize_database():
    connection = get_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS students (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            full_name TEXT NOT NULL,
            usn TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL UNIQUE,
            phone TEXT NOT NULL,
            branch TEXT NOT NULL,
            semester INTEGER NOT NULL,
            section TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Existing accounts keep their registration details when profiles are introduced.
    columns = {row["name"] for row in connection.execute("PRAGMA table_info(students)")}
    for field in ("display_name", "headline", "bio", "looking_for", "skills", "profile_updated_at"):
        if field not in columns:
            connection.execute(f"ALTER TABLE students ADD COLUMN {field} TEXT")

    connection.execute("""
        CREATE TABLE IF NOT EXISTS registration_codes (
            email TEXT PRIMARY KEY,
            verification_id TEXT NOT NULL,
            code_digest TEXT NOT NULL,
            expires_at INTEGER NOT NULL,
            failed_attempts INTEGER NOT NULL DEFAULT 0
        )
    """)
    connection.execute("""
        CREATE TABLE IF NOT EXISTS registration_email_sends (
            sender_digest TEXT NOT NULL,
            sent_at INTEGER NOT NULL
        )
    """)
    connection.execute("""
        CREATE INDEX IF NOT EXISTS registration_email_sends_time
        ON registration_email_sends (sent_at)
    """)

    connection.executescript("""
        CREATE TABLE IF NOT EXISTS tutoring_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            owner INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
            partner INTEGER REFERENCES students(id) ON DELETE CASCADE,
            kind TEXT NOT NULL CHECK(kind IN ('offer','request')),
            subject TEXT NOT NULL, details TEXT NOT NULL, mode TEXT NOT NULL,
            starts INTEGER NOT NULL, minutes INTEGER NOT NULL,
            price INTEGER NOT NULL CHECK(price >= 0),
            owner_phone TEXT NOT NULL, partner_phone TEXT, note TEXT,
            revision INTEGER NOT NULL DEFAULT 1,
            state TEXT NOT NULL DEFAULT 'open'
                CHECK(state IN ('open','pending','booked','owner_done','partner_done','done','cancelled'))
        );
        CREATE INDEX IF NOT EXISTS tutoring_starts ON tutoring_sessions(starts);
        CREATE TABLE IF NOT EXISTS resale_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            seller INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
            title TEXT NOT NULL, category TEXT NOT NULL, condition TEXT NOT NULL,
            details TEXT NOT NULL, price INTEGER NOT NULL CHECK(price > 0),
            pickup TEXT NOT NULL, phone TEXT NOT NULL, photo BLOB,
            status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','sold','withdrawn'))
        );
        CREATE INDEX IF NOT EXISTS resale_seller ON resale_items(seller);
        CREATE TABLE IF NOT EXISTS resale_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            item INTEGER NOT NULL REFERENCES resale_items(id) ON DELETE CASCADE,
            buyer INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
            decision TEXT NOT NULL DEFAULT 'pending' CHECK(decision IN ('pending','accepted','declined')),
            UNIQUE(item,buyer)
        );
        CREATE INDEX IF NOT EXISTS resale_buyer ON resale_requests(buyer);
        CREATE TABLE IF NOT EXISTS rides (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            driver INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
            origin TEXT NOT NULL, destination TEXT NOT NULL, departure INTEGER NOT NULL,
            vehicle TEXT NOT NULL CHECK(vehicle IN ('Bike','Scooter','Car')),
            capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 7 AND (vehicle='Car' OR capacity=1)),
            price_paise INTEGER NOT NULL CHECK(price_paise >= 0),
            phone TEXT NOT NULL, notes TEXT NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS rides_departure ON rides(departure);
        CREATE TABLE IF NOT EXISTS ride_bookings (
            ride_id INTEGER NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
            passenger INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
            seats INTEGER NOT NULL CHECK(seats BETWEEN 1 AND 7),
            phone TEXT NOT NULL, PRIMARY KEY(ride_id, passenger)
        );
        CREATE TABLE IF NOT EXISTS writing_jobs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            owner INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
            partner INTEGER REFERENCES students(id) ON DELETE CASCADE,
            kind TEXT NOT NULL, subject TEXT NOT NULL, category TEXT NOT NULL,
            details TEXT NOT NULL, pages INTEGER NOT NULL, rate INTEGER NOT NULL,
            drawings INTEGER NOT NULL, terms TEXT NOT NULL, hours INTEGER NOT NULL,
            deadline INTEGER NOT NULL, owner_phone TEXT NOT NULL, upi TEXT,
            revision INTEGER NOT NULL DEFAULT 1,
            state TEXT NOT NULL DEFAULT 'open', partner_phone TEXT,
            booked_pages INTEGER, booked_drawings INTEGER, brief TEXT
        );
        CREATE TABLE IF NOT EXISTS tiffin_listings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            seller_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            menu TEXT NOT NULL,
            pickup TEXT NOT NULL,
            seller_phone TEXT NOT NULL,
            base_price_paise INTEGER NOT NULL CHECK (base_price_paise > 0),
            commission_paise INTEGER NOT NULL CHECK (commission_paise >= 0),
            photo BLOB NOT NULL,
            active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
        );
        CREATE TABLE IF NOT EXISTS tiffin_interests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            listing_id INTEGER NOT NULL REFERENCES tiffin_listings(id) ON DELETE CASCADE,
            buyer_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
            buyer_phone TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
            UNIQUE (listing_id, buyer_id)
        );
        CREATE INDEX IF NOT EXISTS tiffin_listings_seller ON tiffin_listings(seller_id);
        CREATE INDEX IF NOT EXISTS tiffin_interests_buyer ON tiffin_interests(buyer_id);
        CREATE TABLE IF NOT EXISTS tiffin_orders (
            interest_id INTEGER PRIMARY KEY REFERENCES tiffin_interests(id) ON DELETE CASCADE,
            receipt TEXT NOT NULL UNIQUE,
            account TEXT NOT NULL,
            amount INTEGER NOT NULL,
            seller_amount INTEGER NOT NULL,
            order_id TEXT UNIQUE,
            payment_id TEXT UNIQUE
        );
    """)

    if "seller_upi_id" not in {row["name"] for row in connection.execute("PRAGMA table_info(tiffin_listings)")}:
        connection.execute("ALTER TABLE tiffin_listings ADD COLUMN seller_upi_id TEXT")
    if "reported_at" not in {row["name"] for row in connection.execute("PRAGMA table_info(tiffin_orders)")}:
        connection.execute("ALTER TABLE tiffin_orders ADD COLUMN reported_at TEXT")

    # Older confirmed orders may still have a visible listing.
    connection.execute("""
        UPDATE tiffin_listings SET active = 0 WHERE active = 1 AND id IN (
            SELECT i.listing_id FROM tiffin_interests i JOIN tiffin_orders o
            ON o.interest_id = i.id WHERE o.payment_id IS NOT NULL
        )
    """)
    initialize_commissions(connection)
    connection.commit()
    connection.close()
