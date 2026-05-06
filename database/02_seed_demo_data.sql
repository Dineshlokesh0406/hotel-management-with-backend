-- Hotel Management System
-- Demo seed data for MySQL 8+
-- Run this file after 01_create_schema.sql

USE hm_pbl;

INSERT INTO users
    (user_code, full_name, email, country_code, phone_number, address_line, username, password_hash, role, account_status, failed_login_attempts, first_login_required)
VALUES
    ('CUS1001', 'Aarav Sharma', 'aarav@example.com', '+91', '9876543210', '221 Residency Road, Bengaluru, Karnataka', 'aarav', SHA2('Cust@123', 256), 'CUSTOMER', 'ACTIVE', 0, FALSE),
    ('ADM1001', 'Front Office Admin', 'admin@hotel.com', '+91', '9999999999', 'Hotel HQ, MG Road, Bengaluru', 'admin', SHA2('Admin@123', 256), 'ADMIN', 'ACTIVE', 0, FALSE),
    ('STF1001', 'Support Staff', 'staff@hotel.com', '+91', '8888888888', 'Hotel Support Wing, Bengaluru', 'staff', SHA2('Staff@123', 256), 'STAFF', 'ACTIVE', 0, FALSE);

INSERT INTO amenities (amenity_name)
VALUES
    ('WiFi'),
    ('TV'),
    ('AC'),
    ('Mini-bar'),
    ('Breakfast'),
    ('Work Desk');

INSERT INTO rooms
    (room_number, room_type, bed_type, price_per_night, room_status, is_bookable, max_adults, max_children, size_sq_ft, description_text)
VALUES
    ('101', 'Standard', 'Queen', 3200.00, 'AVAILABLE', TRUE, 2, 1, 240, 'Compact room for short business and leisure stays.'),
    ('205', 'Deluxe', 'King', 4800.00, 'AVAILABLE', TRUE, 3, 2, 340, 'Spacious deluxe room with city view and breakfast.'),
    ('307', 'Suite', 'King', 7200.00, 'AVAILABLE', TRUE, 4, 2, 480, 'Large suite with lounge area suited for families.'),
    ('410', 'Supreme', 'King', 9500.00, 'OCCUPIED', FALSE, 4, 2, 560, 'Premium room category for luxury stays.');

INSERT INTO room_amenities (room_id, amenity_id)
SELECT r.room_id, a.amenity_id
FROM rooms r
JOIN amenities a
WHERE (r.room_number = '101' AND a.amenity_name IN ('WiFi', 'TV', 'AC'))
   OR (r.room_number = '205' AND a.amenity_name IN ('WiFi', 'TV', 'AC', 'Mini-bar', 'Breakfast'))
   OR (r.room_number = '307' AND a.amenity_name IN ('WiFi', 'TV', 'AC', 'Mini-bar', 'Breakfast', 'Work Desk'))
   OR (r.room_number = '410' AND a.amenity_name IN ('WiFi', 'TV', 'AC', 'Mini-bar', 'Breakfast', 'Work Desk'));

INSERT INTO bookings
    (booking_code, customer_id, room_id, check_in_date, check_out_date, adults_count, children_count, booking_status, payment_status, payment_method, special_requests, total_nights, base_amount, tax_amount, discount_amount, total_amount, refund_amount)
VALUES
    (
        'BK2001',
        (SELECT user_id FROM users WHERE user_code = 'CUS1001'),
        (SELECT room_id FROM rooms WHERE room_number = '205'),
        DATE_ADD(CURDATE(), INTERVAL 10 DAY),
        DATE_ADD(CURDATE(), INTERVAL 13 DAY),
        2,
        1,
        'CONFIRMED',
        'PAID',
        'Credit Card',
        'Late check-in requested',
        3,
        14400.00,
        2592.00,
        0.00,
        16992.00,
        0.00
    ),
    (
        'BK2002',
        (SELECT user_id FROM users WHERE user_code = 'CUS1001'),
        (SELECT room_id FROM rooms WHERE room_number = '101'),
        DATE_SUB(CURDATE(), INTERVAL 12 DAY),
        DATE_SUB(CURDATE(), INTERVAL 9 DAY),
        2,
        0,
        'CHECKED_OUT',
        'PAID',
        'UPI',
        '',
        3,
        9600.00,
        1152.00,
        0.00,
        10752.00,
        0.00
    );

INSERT INTO payments
    (payment_code, booking_id, amount_paid, payment_method, payment_status, cardholder_name, card_last4, gateway_reference, paid_at)
VALUES
    (
        'TXN93211',
        (SELECT booking_id FROM bookings WHERE booking_code = 'BK2001'),
        16992.00,
        'Credit Card',
        'SUCCESS',
        'Aarav Sharma',
        '4242',
        'GWREF93211',
        NOW()
    ),
    (
        'TXN91001',
        (SELECT booking_id FROM bookings WHERE booking_code = 'BK2002'),
        10752.00,
        'UPI',
        'SUCCESS',
        NULL,
        NULL,
        'GWREF91001',
        DATE_SUB(NOW(), INTERVAL 9 DAY)
    );

INSERT INTO bills
    (bill_number, booking_id, customer_id, issue_date, room_charges, service_charges, tax_amount, discount_amount, total_amount, payment_status, notes)
VALUES
    (
        'BILL4001',
        (SELECT booking_id FROM bookings WHERE booking_code = 'BK2002'),
        (SELECT user_id FROM users WHERE user_code = 'CUS1001'),
        DATE_SUB(NOW(), INTERVAL 9 DAY),
        9600.00,
        0.00,
        1152.00,
        0.00,
        10752.00,
        'PAID',
        'Generated for completed stay'
    ),
    (
        'BILL4002',
        (SELECT booking_id FROM bookings WHERE booking_code = 'BK2001'),
        (SELECT user_id FROM users WHERE user_code = 'CUS1001'),
        NOW(),
        14400.00,
        0.00,
        2592.00,
        0.00,
        16992.00,
        'PAID',
        'Advance invoice for upcoming booking'
    );

INSERT INTO bill_items
    (bill_id, item_type, item_description, quantity, unit_price, line_total)
VALUES
    ((SELECT bill_id FROM bills WHERE bill_number = 'BILL4001'), 'ROOM_CHARGE', 'Standard Room Stay', 3, 3200.00, 9600.00),
    ((SELECT bill_id FROM bills WHERE bill_number = 'BILL4001'), 'TAX', 'GST and service tax', 1, 1152.00, 1152.00),
    ((SELECT bill_id FROM bills WHERE bill_number = 'BILL4002'), 'ROOM_CHARGE', 'Deluxe Room Stay', 3, 4800.00, 14400.00),
    ((SELECT bill_id FROM bills WHERE bill_number = 'BILL4002'), 'TAX', 'GST and service tax', 1, 2592.00, 2592.00);

INSERT INTO complaints
    (complaint_code, customer_id, booking_id, category, complaint_title, complaint_description, contact_preference, complaint_status, assigned_to, expected_resolution_date, response_text, resolution_notes)
VALUES
    (
        'CMP3001',
        (SELECT user_id FROM users WHERE user_code = 'CUS1001'),
        (SELECT booking_id FROM bookings WHERE booking_code = 'BK2001'),
        'SERVICE_ISSUE',
        'Breakfast timing mismatch at restaurant',
        'Restaurant team denied early breakfast even though it was mentioned at check-in.',
        'EMAIL',
        'IN_PROGRESS',
        (SELECT user_id FROM users WHERE user_code = 'STF1001'),
        DATE_ADD(CURDATE(), INTERVAL 2 DAY),
        'Team has been informed and is reviewing the shift log.',
        NULL
    );

INSERT INTO complaint_actions
    (complaint_id, action_by, previous_status, new_status, action_note)
VALUES
    (
        (SELECT complaint_id FROM complaints WHERE complaint_code = 'CMP3001'),
        (SELECT user_id FROM users WHERE user_code = 'ADM1001'),
        'OPEN',
        'IN_PROGRESS',
        'Complaint assigned to support staff for review.'
    ),
    (
        (SELECT complaint_id FROM complaints WHERE complaint_code = 'CMP3001'),
        (SELECT user_id FROM users WHERE user_code = 'STF1001'),
        'IN_PROGRESS',
        'IN_PROGRESS',
        'Restaurant operations log is being verified with the shift supervisor.'
    );
