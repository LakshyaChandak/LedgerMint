# LedgerMint Firestore Security Specification

## Data Invariants
1. Every document under `/users/{userId}/investments/{investmentId}` belongs strictly to `userId` (`ownerId == request.auth.uid == userId`).
2. Every document under `/users/{userId}/settings/preferences` belongs strictly to `userId`.
3. Only authenticated users with verified emails (`request.auth.token.email_verified == true`) may read or write their own portfolio records.
4. No cross-user reads or list queries are permitted.
5. All string fields enforce explicit maxLength bounds; IDs match `^[a-zA-Z0-9_\-]+$` with length <= 128.
6. Timestamps (`createdAt`, `updatedAt`) strictly match `request.time`.
7. Numeric amounts enforce sane bounds (`purchasePrice > 0`, `currentPrice >= 0`, `quantity > 0`, `sortOrder >= 0`).
8. Updates cannot alter `ownerId` or `createdAt` and only affect explicitly allowlisted fields.

## Dirty Dozen Attack Payloads (must return PERMISSION_DENIED)
1. Unauthenticated read of `/users/alice/investments/inv1`.
2. Unverified email user writing `/users/alice/investments/inv1`.
3. Bob writing `/users/alice/investments/inv1` with `ownerId: "bob"`.
4. Alice creating `/users/alice/investments/inv1` with spoofed `ownerId: "bob"`.
5. Alice adding shadow field `{ isAdmin: true }` on create.
6. Alice updating `ownerId` or `createdAt` on an existing investment.
7. Alice sending `name` longer than 80 characters.
8. Alice sending invalid `category: "crypto"`.
9. Alice sending invalid `purchaseDate: "15-03-2024"`.
10. Alice sending negative `purchasePrice: -10` or `quantity: 0`.
11. Alice sending spoofed client timestamp `updatedAt: "2020-01-01T00:00:00Z"`.
12. Alice setting `categoryOrder` array length > 4 or with invalid element types.
