# PWallet Ethiopia Firestore Security Specification

## 1. Data Invariants
1. Every document inside `/users/{userId}/...` belongs strictly to `userId` and requires `request.auth.uid == userId` and `request.auth.token.email_verified == true` for writes.
2. `ownerId`, `createdAt`, `id`, `brand`, `maskedPan`, `last4`, and `expiry` are immutable after document creation.
3. No raw card numbers (PANs) or CVV codes are stored in Firestore. Only `maskedPan` and `last4` are persisted.
4. Transactions (`/users/{userId}/transactions/{txId}`) are append-only immutable ledger records; client updates and deletes are strictly forbidden.
5. `balanceEtb`, `monthlySpentEtb`, `originalAmount`, `amountEtb`, `feeEtb`, `totalEtb`, and `exchangeRate` must be valid bounded numbers (no negatives, no zero payment amounts).
6. All timestamps must equal server `request.time` on creation and update.
7. Every `allow list` query enforces `resource.data.ownerId == request.auth.uid` on the rule side rather than delegating filtering to the client.
8. Every single-document operation validates document IDs via `isValidId()`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-Account Read**: User B attempts `get /users/userA/wallet/main` -> `PERMISSION_DENIED`.
2. **Owner Spoofing on Create**: User A creates `/users/userA/cards/card1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: User A with `email_verified: false` writes to `/users/userA/wallet/main` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Create wallet with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Immutable Owner Mutation**: Update card changing `ownerId` -> `PERMISSION_DENIED`.
6. **Negative Balance Poisoning**: Update wallet with `balanceEtb: -5000` -> `PERMISSION_DENIED`.
7. **Ledger Tampering (Update)**: Update completed transaction `status` or `amountEtb` -> `PERMISSION_DENIED`.
8. **Ledger Tampering (Delete)**: Delete transaction from `/users/userA/transactions/tx1` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Create transaction with client-supplied `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
10. **ID Poisoning**: Write card with 500-char ID or special characters `card$../` -> `PERMISSION_DENIED`.
11. **Invalid Phone Format**: Create wallet with `phoneNumber: "12345"` -> `PERMISSION_DENIED`.
12. **Blanket List Query**: User B lists `/users/userA/transactions` -> `PERMISSION_DENIED`.
