-- V136: Trip Quick Add expense taxonomy.
-- FOOD / TRAVEL / SHOPPING / OTHER already exist from V045/V081.
-- STAY / EVENTS / HOME are new trip categories.
-- Subcategory codes are TRIP_* so Personal GROCERIES / DINING_OUT stay untouched.

INSERT INTO finance.expense_category(category_code, label, sort_order) VALUES
  ('STAY', 'Stay', 70),
  ('EVENTS', 'Events', 80),
  ('HOME', 'Home', 90)
ON CONFLICT (category_code) DO NOTHING;

INSERT INTO finance.expense_subcategory(subcategory_code, category_code, label, sort_order) VALUES
  ('TRIP_BREAKFAST', 'FOOD', 'Breakfast', 110),
  ('TRIP_LUNCH', 'FOOD', 'Lunch', 120),
  ('TRIP_DINNER', 'FOOD', 'Dinner', 130),
  ('TRIP_SNACKS', 'FOOD', 'Snacks', 140),
  ('TRIP_COFFEE_TEA', 'FOOD', 'Coffee & tea', 150),
  ('TRIP_DRINKS', 'FOOD', 'Drinks', 160),
  ('TRIP_GROCERIES', 'FOOD', 'Groceries', 170),
  ('TRIP_FOOD_DELIVERY', 'FOOD', 'Food delivery', 180),
  ('TRIP_FLIGHTS', 'TRAVEL', 'Flights', 10),
  ('TRIP_TRAIN', 'TRAVEL', 'Train tickets', 20),
  ('TRIP_BUS', 'TRAVEL', 'Bus', 30),
  ('TRIP_TAXI', 'TRAVEL', 'Taxi & rides', 40),
  ('TRIP_SCOOTER', 'TRAVEL', 'Scooter rental', 50),
  ('TRIP_CAR_RENTAL', 'TRAVEL', 'Car rental', 60),
  ('TRIP_FUEL', 'TRAVEL', 'Fuel', 70),
  ('TRIP_PARKING', 'TRAVEL', 'Parking', 80),
  ('TRIP_TOLLS', 'TRAVEL', 'Tolls', 90),
  ('TRIP_HOTELS', 'STAY', 'Hotels', 10),
  ('TRIP_VILLA', 'STAY', 'Villa / homestay', 20),
  ('TRIP_HOSTEL', 'STAY', 'Hostel', 30),
  ('TRIP_ACCOMMODATION', 'STAY', 'Accommodation', 40),
  ('TRIP_CAMPING', 'STAY', 'Camping', 50),
  ('TRIP_SOUVENIRS', 'SHOPPING', 'Souvenirs', 110),
  ('TRIP_GIFTS', 'SHOPPING', 'Gifts', 120),
  ('TRIP_CLOTHING', 'SHOPPING', 'Clothing', 130),
  ('TRIP_ESSENTIALS', 'SHOPPING', 'Essentials', 140),
  ('TRIP_SIGHTSEEING', 'EVENTS', 'Sightseeing', 10),
  ('TRIP_ACTIVITIES', 'EVENTS', 'Activities', 20),
  ('TRIP_TOURS', 'EVENTS', 'Tours', 30),
  ('TRIP_TICKETS', 'EVENTS', 'Tickets', 40),
  ('TRIP_ENTERTAINMENT', 'EVENTS', 'Entertainment', 50),
  ('TRIP_ADVENTURE', 'EVENTS', 'Adventure', 60),
  ('TRIP_HOUSEHOLD', 'HOME', 'Household supplies', 10),
  ('TRIP_MAINTENANCE', 'HOME', 'Maintenance', 20),
  ('TRIP_INSURANCE', 'OTHER', 'Travel insurance', 110),
  ('TRIP_VISA', 'OTHER', 'Visa & documents', 120),
  ('TRIP_FEES', 'OTHER', 'Fees', 130),
  ('TRIP_MISC', 'OTHER', 'Miscellaneous', 140)
ON CONFLICT (subcategory_code) DO NOTHING;
