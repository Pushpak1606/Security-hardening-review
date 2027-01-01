"""Development-only seed script for Royal Heritage Hotels.

Run from `backend/`:
    python -m app.database.seed

Strictly refuses to run when ENVIRONMENT=production.
"""

from __future__ import annotations

import secrets
import sys
from datetime import timedelta
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import generate_booking_reference, hash_password
from app.database.session import Base, SessionLocal, engine
from app.models.entities import (
    Booking,
    BookingStatus,
    Hotel,
    PaymentStatus,
    Room,
    RoomType,
    User,
    UserRole,
)
from app.services.booking_service import calculate_price_breakdown, today_ist

HOTELS_DATA = [
    {
        "slug": "lake-palace-haveli-udaipur",
        "name": "Lake Palace Haveli",
        "city": "Udaipur",
        "state": "Rajasthan",
        "address": "14 Pichola Promenade, Old City, Udaipur, Rajasthan 313001",
        "description": (
            "An 18th-century lakeside marble haveli framed by tranquil Aravalli reflections, "
            "courtyard fountains, and hand-carved jharokha balconies."
        ),
        "image_url": "/images/hotel-udaipur.jpg",
        "amenities": ["Lake View", "Heritage Courtyard", "Fine Dining", "Ayurvedic Spa", "Wi-Fi", "Airport Transfer"],
        "rooms": [
            ("101", "Pichola Courtyard Room", RoomType.COURTYARD_ROOM, 2, Decimal("9500.00"), "/images/room-courtyard.jpg", ["King Bed", "Courtyard View", "Breakfast", "Wi-Fi"]),
            ("201", "Aravalli Lakeview Suite", RoomType.LAKEVIEW_SUITE, 3, Decimal("16500.00"), "/images/room-royal-suite.jpg", ["Lake View", "Private Balcony", "Butler Service", "Breakfast", "Wi-Fi"]),
            ("301", "Mewar Maharaja Suite", RoomType.MAHARAJA_SUITE, 4, Decimal("28500.00"), "/images/room-royal-suite.jpg", ["Panoramic Lake View", "Four-Poster Bed", "Private Lounge", "Spa Access", "Wi-Fi"]),
        ],
    },
    {
        "slug": "surya-vilas-heritage-jaipur",
        "name": "Surya Vilas Heritage",
        "city": "Jaipur",
        "state": "Rajasthan",
        "address": "8 Amber Palace Road, Civil Lines, Jaipur, Rajasthan 302006",
        "description": (
            "A rose-sandstone palace residence with Mughal water channels, vaulted colonnades, "
            "and brass-lit gardens in the heart of the Pink City."
        ),
        "image_url": "/images/hotel-jaipur.jpg",
        "amenities": ["Mughal Gardens", "Outdoor Pool", "Royal Dining Hall", "Heritage Walks", "Wi-Fi", "Concierge"],
        "rooms": [
            ("102", "Chandra Heritage Deluxe", RoomType.HERITAGE_DELUXE, 2, Decimal("8800.00"), "/images/room-courtyard.jpg", ["Garden View", "King Bed", "Breakfast", "Wi-Fi"]),
            ("202", "Amer Royal Suite", RoomType.ROYAL_SUITE, 3, Decimal("15200.00"), "/images/room-royal-suite.jpg", ["Carved Archways", "Sitting Parlor", "Breakfast", "Tea Service", "Wi-Fi"]),
            ("302", "Surya Maharaja Suite", RoomType.MAHARAJA_SUITE, 4, Decimal("26000.00"), "/images/room-royal-suite.jpg", ["Private Terrace", "Four-Poster Bed", "Dining Alcove", "Butler Service", "Wi-Fi"]),
        ],
    },
    {
        "slug": "mehrangarh-courtyard-jodhpur",
        "name": "Mehrangarh Courtyard",
        "city": "Jodhpur",
        "state": "Rajasthan",
        "address": "22 Navchokiya Heritage Lane, Jodhpur, Rajasthan 342001",
        "description": (
            "Golden sandstone arches, indigo accents, and palm-shaded verandas nestled below "
            "the timeless ridge of the Blue City."
        ),
        "image_url": "/images/hotel-jodhpur.jpg",
        "amenities": ["Fort View", "Rooftop Dining", "Courtyard Palms", "Cultural Evenings", "Wi-Fi", "Valet"],
        "rooms": [
            ("103", "Marwar Courtyard Room", RoomType.COURTYARD_ROOM, 2, Decimal("7800.00"), "/images/room-courtyard.jpg", ["Sandstone Courtyard", "Queen Bed", "Breakfast", "Wi-Fi"]),
            ("203", "Rao Heritage Deluxe", RoomType.HERITAGE_DELUXE, 3, Decimal("11500.00"), "/images/room-courtyard.jpg", ["Fort View", "Writing Desk", "Breakfast", "Wi-Fi"]),
            ("303", "Sun City Royal Suite", RoomType.ROYAL_SUITE, 4, Decimal("18900.00"), "/images/room-royal-suite.jpg", ["Panoramic Fort View", "Lounge Area", "Mini Bar", "Wi-Fi"]),
        ],
    },
    {
        "slug": "sabarmati-heritage-mansion-ahmedabad",
        "name": "Sabarmati Heritage Mansion",
        "city": "Ahmedabad",
        "state": "Gujarat",
        "address": "5 Old Pol Heritage Precinct, Khadia, Ahmedabad, Gujarat 380001",
        "description": (
            "A restored Gujarati pol mansion celebrating intricately carved teakwood pillars, "
            "copper oil lamps, and warm vegetarian thali hospitality."
        ),
        "image_url": "/images/hotel-ahmedabad.jpg",
        "amenities": ["Teakwood Courtyard", "Gujarati Thali Dining", "Library Lounge", "Heritage Walk", "Wi-Fi", "Parking"],
        "rooms": [
            ("104", "Pol Courtyard Room", RoomType.COURTYARD_ROOM, 2, Decimal("6500.00"), "/images/room-courtyard.jpg", ["Inner Courtyard", "King Bed", "Breakfast", "Wi-Fi"]),
            ("204", "Sabarmati Heritage Deluxe", RoomType.HERITAGE_DELUXE, 3, Decimal("9800.00"), "/images/room-courtyard.jpg", ["Carved Veranda", "Work Desk", "Breakfast", "Wi-Fi"]),
            ("304", "Narmada Royal Suite", RoomType.ROYAL_SUITE, 4, Decimal("14500.00"), "/images/room-royal-suite.jpg", ["Living Salon", "Brass Lanterns", "Breakfast", "Wi-Fi"]),
        ],
    },
    {
        "slug": "colaba-grand-heritage-mumbai",
        "name": "Colaba Grand Heritage",
        "city": "Mumbai",
        "state": "Maharashtra",
        "address": "19 Apollo Bunder Crescent, Colaba, Mumbai, Maharashtra 400001",
        "description": (
            "An Indo-Saracenic landmark facing the Arabian Sea breeze with arched stone verandas, "
            "palm gardens, and timeless coastal elegance."
        ),
        "image_url": "/images/hotel-mumbai.jpg",
        "amenities": ["Sea Breeze Veranda", "Fine Dining", "Fitness Pavilion", "Concierge", "Wi-Fi", "Airport Transfer"],
        "rooms": [
            ("105", "Apollo Heritage Deluxe", RoomType.HERITAGE_DELUXE, 2, Decimal("13500.00"), "/images/room-courtyard.jpg", ["Garden Facing", "King Bed", "Breakfast", "Wi-Fi"]),
            ("205", "Arabian Sea Suite", RoomType.LAKEVIEW_SUITE, 3, Decimal("21500.00"), "/images/room-royal-suite.jpg", ["Sea View", "Marble Bath", "Breakfast", "Lounge Access", "Wi-Fi"]),
            ("305", "Harbour Maharaja Suite", RoomType.MAHARAJA_SUITE, 4, Decimal("32000.00"), "/images/room-royal-suite.jpg", ["Corner Sea View", "Private Dining", "Butler Service", "Wi-Fi"]),
        ],
    },
    {
        "slug": "deccan-royal-retreat-pune",
        "name": "Deccan Royal Retreat",
        "city": "Pune",
        "state": "Maharashtra",
        "address": "31 Koregaon Park Heritage Avenue, Pune, Maharashtra 411001",
        "description": (
            "A peaceful Deccan wada sanctuary featuring lotus courtyards, sloping terracotta eaves, "
            "and shaded banyan gardens tailored for unhurried stays."
        ),
        "image_url": "/images/hotel-pune.jpg",
        "amenities": ["Lotus Courtyard", "Ayurvedic Spa", "Garden Cafe", "Yoga Pavilion", "Wi-Fi", "Parking"],
        "rooms": [
            ("106", "Wada Courtyard Room", RoomType.COURTYARD_ROOM, 2, Decimal("7200.00"), "/images/room-courtyard.jpg", ["Lotus Fountain View", "Queen Bed", "Breakfast", "Wi-Fi"]),
            ("206", "Deccan Heritage Deluxe", RoomType.HERITAGE_DELUXE, 3, Decimal("10800.00"), "/images/room-courtyard.jpg", ["Garden Veranda", "King Bed", "Breakfast", "Wi-Fi"]),
            ("306", "Sahyadri Royal Suite", RoomType.ROYAL_SUITE, 4, Decimal("16800.00"), "/images/room-royal-suite.jpg", ["Terrace Deck", "Four-Poster Bed", "Breakfast", "Wi-Fi"]),
        ],
    },
]


def seed_database(db: Session, *, allow_demo_users: bool = True) -> dict[str, object]:
    settings = get_settings()
    if settings.is_production:
        raise RuntimeError("Seeding demo data is strictly prohibited when ENVIRONMENT=production.")

    summary: dict[str, object] = {"hotels_created": 0, "rooms_created": 0, "users_created": 0, "bookings_created": 0}
    generated_creds: dict[str, str] = {}

    # Seed hotels and rooms idempotently
    for h_data in HOTELS_DATA:
        hotel = db.scalar(select(Hotel).where(Hotel.slug == h_data["slug"]))
        if hotel is None:
            hotel = Hotel(
                slug=h_data["slug"],
                name=h_data["name"],
                city=h_data["city"],
                state=h_data["state"],
                address=h_data["address"],
                description=h_data["description"],
                image_url=h_data["image_url"],
                amenities=h_data["amenities"],
                is_active=True,
            )
            db.add(hotel)
            db.flush()
            summary["hotels_created"] = int(summary["hotels_created"]) + 1

        for room_num, room_name, room_type, capacity, price, img_url, amenities in h_data["rooms"]:
            exists = db.scalar(
                select(Room).where(Room.hotel_id == hotel.id, Room.room_number == room_num)
            )
            if exists is None:
                room = Room(
                    hotel_id=hotel.id,
                    room_number=room_num,
                    room_name=room_name,
                    room_type=room_type.value,
                    capacity=capacity,
                    price_per_night=price,
                    description=(
                        f"Thoughtfully restored {room_name} at {hotel.name}, {hotel.city}. "
                        "Features bespoke Indian heritage craftsmanship, natural marble finishes, "
                        "and contemporary comfort."
                    ),
                    image_url=img_url,
                    amenities=amenities,
                    is_active=True,
                )
                db.add(room)
                summary["rooms_created"] = int(summary["rooms_created"]) + 1

    db.flush()

    if allow_demo_users:
        admin_email = settings.demo_admin_email.strip().lower()
        admin_password = settings.demo_admin_password or f"Admin@{secrets.token_urlsafe(9)}1!"
        admin_user = db.scalar(select(User).where(User.email == admin_email))
        if admin_user is None:
            admin_user = User(
                full_name="Ananya Rathore",
                email=admin_email,
                password_hash=hash_password(admin_password),
                role=UserRole.ADMIN.value,
                preferred_language="en",
                is_active=True,
            )
            db.add(admin_user)
            db.flush()
            summary["users_created"] = int(summary["users_created"]) + 1
            generated_creds["admin"] = f"{admin_email} / {'(from env)' if settings.demo_admin_password else admin_password}"

        guest_email = settings.demo_customer_email.strip().lower()
        guest_password = settings.demo_customer_password or f"Guest@{secrets.token_urlsafe(9)}1!"
        guest_user = db.scalar(select(User).where(User.email == guest_email))
        if guest_user is None:
            guest_user = User(
                full_name="Aarav Mehta",
                email=guest_email,
                password_hash=hash_password(guest_password),
                role=UserRole.CUSTOMER.value,
                preferred_language="en",
                is_active=True,
            )
            db.add(guest_user)
            db.flush()
            summary["users_created"] = int(summary["users_created"]) + 1
            generated_creds["customer"] = f"{guest_email} / {'(from env)' if settings.demo_customer_password else guest_password}"

        # Create realistic sample reservations if none exist yet
        existing_bookings = db.scalar(select(Booking.id).limit(1))
        if existing_bookings is None and guest_user is not None:
            sample_rooms = db.scalars(select(Room).order_by(Room.id.asc()).limit(4)).all()
            today = today_ist()
            samples = [
                (0, today + timedelta(days=5), today + timedelta(days=8), 2, BookingStatus.CONFIRMED.value, PaymentStatus.PAY_AT_HOTEL.value),
                (1, today + timedelta(days=18), today + timedelta(days=20), 2, BookingStatus.PENDING.value, PaymentStatus.PAY_AT_HOTEL.value),
                (2, today - timedelta(days=12), today - timedelta(days=9), 2, BookingStatus.COMPLETED.value, PaymentStatus.DEMO_PAID.value),
                (3, today - timedelta(days=4), today - timedelta(days=2), 1, BookingStatus.CANCELLED.value, PaymentStatus.VOID.value),
            ]
            for idx, check_in, check_out, guests, b_status, p_status in samples:
                if idx >= len(sample_rooms):
                    continue
                room = sample_rooms[idx]
                nights = (check_out - check_in).days
                _sub, _tax, total = calculate_price_breakdown(room.price_per_night, nights)
                db.add(
                    Booking(
                        booking_reference=generate_booking_reference(),
                        user_id=guest_user.id,
                        room_id=room.id,
                        check_in=check_in,
                        check_out=check_out,
                        number_of_guests=guests,
                        nightly_rate=room.price_per_night,
                        total_amount=total,
                        booking_status=b_status,
                        payment_status=p_status,
                        special_requests="Early check-in if available" if idx == 0 else None,
                    )
                )
                summary["bookings_created"] = int(summary["bookings_created"]) + 1

    db.commit()
    if generated_creds:
        summary["generated_demo_accounts"] = generated_creds
    return summary


def main() -> None:
    settings = get_settings()
    if settings.is_production:
        print("ERROR: Refusing to seed demo data in production environment.", file=sys.stderr)
        sys.exit(1)
    if settings.is_sqlite:
        Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        result = seed_database(db, allow_demo_users=True)
    print("Seed completed:", result)


if __name__ == "__main__":
    main()
