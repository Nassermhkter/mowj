# Security Specification — Loose Thread Vintage (Firestore TDD)

## 1. Data Invariants
1. **One-of-One Product Exclusivity**: A vintage product can only transition `available -> reserved` publicly if an order document and a `/reservations/{productId}` lock referencing that order are written in the same atomic transaction.
2. **Draft Isolation**: Public visitors can read only products with `status in ['available', 'reserved', 'sold']`. Drafts are restricted to active staff.
3. **Price & Total Integrity**: Public order creation cannot set arbitrary totals (`total == subtotal + shippingCost`, `subtotal >= 0`, `shippingCost >= 0`), and item 0's price must match the authoritative Firestore product document.
4. **Order Privacy (PII Isolation)**: Public callers can never `list` `/orders`. Reading a single order requires knowledge of its unguessable 20–64 char token document ID.
5. **No Double Cancellation / Inventory Poisoning**: Customers can cancel only when `existing().status == 'received'`, and can release a product lock back to `available` only in the same atomic transaction that cancels the matching order.
6. **No Self-Assigned Roles**: Normal users cannot create `/users/{uid}` with `owner`/`admin`/`manager`/`fulfillment` unless they are a verified bootstrapped owner email (`nassermok7tar@gmail.com` or `nasser2mokhter@gmail.com` with `email_verified == true`) or hold a matching `pending` invite doc in `/team_invites/{inviteId}`.
7. **Immutable Audit Logs**: `/activity_logs` are append-only by active staff with `userId == request.auth.uid` and `timestamp == request.time`. Updates and deletes are always denied.
8. **Temporal Integrity**: All `createdAt`, `updatedAt`, and `timestamp` fields must equal `request.time` on write and `createdAt` is immutable on update.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Shadow Field on Product Create**: Staff creates a product containing an undeclared ghost field `{ ..., isAdminOnly: true }`.
2. **Public Draft Read**: Unauthenticated visitor calls `get` or `list` on a product with `status: 'draft'`.
3. **Public Price Tampering**: Unauthenticated visitor sends `update` to `/products/{id}` changing `price: 0.01`.
4. **Orphaned Reservation**: Unauthenticated visitor updates `/products/{id}` to `status: 'reserved'` without creating a matching `/reservations/{id}` and `/orders/{token}`.
5. **Order Total Forgery**: Unauthenticated visitor creates `/orders/{token}` with `subtotal: 185, shippingCost: 8, total: 1`.
6. **Item Price Forgery**: Unauthenticated visitor creates `/orders/{token}` where `items[0].price` differs from `/products/{productId}.price`.
7. **Order Scraping (List)**: Unauthenticated visitor or non-staff user calls `list` on `/orders`.
8. **Double Cancel / Status Jump**: Public visitor updates an order from `shipped` to `cancelled` or directly sets `status: 'picked_up'`.
9. **Role Escalation**: Non-owner authenticated user creates `/users/{uid}` with `role: 'owner'` or updates their own doc changing `role: 'admin'`.
10. **Email Spoofing**: Caller presents `token.email == 'nassermok7tar@gmail.com'` with `token.email_verified == false`.
11. **Oversized Poisoned String / ID**: Attacker writes a 10KB string to `title` or an invalid doc ID containing `$` or spaces.
12. **Activity Log Tampering**: Even an owner tries to `update` or `delete` an existing `/activity_logs/{logId}` document.
