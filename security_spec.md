# Security Specification: TERA Ecosystem Zero-Trust Architecture

This document specifies the data invariants, threat model ("Dirty Dozen" attack vectors), and verification protocols for the hardened Firestore Security Rules.

## 1. Data Invariants
1. **PII Isolation**: User documents (containing highly sensitive Thai ID, Full Name, and Laser ID) must be restricted strictly to the document owner (`request.auth.uid`) or an authorized Admin. Non-owner read requests must be blocked.
2. **Reservation Owner Boundaries**: Customers must only query, create, or read their own reservations.
3. **Role Segregation**: Partners and Providers can view and update reservations/bookings generally or within authorized listings, but cannot tamper with other users' profile roles or self-elevate permissions.
4. **ID Poisoning Prevention**: All target document ID paths must be alphanumeric and restricted to safe sizes to avoid denial-of-wallet resource attacks.
5. **Temporal Integrity**: Timestamps (`createdAt`, `updatedAt`) must be verified against server-defined time (`request.time`) instead of trusting client values.

---

## 2. The "Dirty Dozen" Threat Payloads

Here are 12 malicious payloads designed to test the robustness of the firestore rules:

1. **User Identity Spoofing (PII Theft)**: Attempting to read another user's profile containing their Thai National ID and Laser ID.
2. **Self-Elevated Privilege**: Creating or updating a user document setting `"role": "Owner"` to bypass admin restrictions.
3. **Ghost Field Update**: Modifying a reservation with arbitrary extra properties (e.g. `isVerifiedAdmin: true`) to bypass schema validation.
4. **Orphaned Reservation**: Creating a reservation referencing an invalid or non-existent `serviceId` or using a fabricated `uid`.
5. **ID Poisoning / Denial-of-Wallet**: Writing to `/users/` or `/reservations/` with an excessively long string ID (e.g., 2048 characters with special symbols) to consume storage/index resources.
6. **Time Spoofing (Backdated Reservation)**: Creating a reservation with `createdAt` set to a past date to exploit billing cycles.
7. **Cross-User Listing Hijacking**: Modifying a partner listing with `submittedBy` set to a different user's UID to claim ownership.
8. **Unauthorized Blanket Listing**: A client query requesting all reservations without specifying a matching `uid` constraint, attempting to scrape other customers' booking details.
9. **Fake FCM Token Injection**: Injecting an FCM token mapped to another user's UID to intercept secure push notifications.
10. **Price Alert Hijacking**: Creating a price alert targeting another user's email or service with an invalid negative price.
11. **Terminal State Bypass**: Bypassing terminal reservation locking (e.g., trying to modify a reservation that is already `cancelled` or `confirmed` to alter the fee splits).
12. **Malicious Splitting Alteration**: Updating a reservation's `commissionSplit` directly in the client to pay out 100% to the agent instead of the designated split.

---

## 3. Verification & Rules Enforcement

The following hardened ruleset handles all structural definitions of Firestore access control securely and robustly. No unauthorized reads or orphan writes are permitted.
