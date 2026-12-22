# Security Specification — MedPlan Studio Firestore Rules

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: A user document at `/users/{userId}` contains personal data (`firstName`, `lastName`, `degreeCourse`, `email`). Only the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) can read, create, update, or delete it.
2. **Master Gate on Subcollections**: Every document in `/users/{userId}/exams/{examId}` and `/users/{userId}/sessions/{sessionId}` requires the parent `/users/{userId}` document to exist and `userId == request.auth.uid` as well as `ownerId == request.auth.uid`.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` can never be altered after document creation; `createdAt` on create and `updatedAt` on create/update must strictly equal `request.time`.
4. **No Shadow Fields & Bounded Sizes**: All writes enforce `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, and `.size()` caps on every string and list.
5. **Secure List Queries**: `allow list` on subcollections explicitly validates `resource.data.ownerId == request.auth.uid` alongside parent path binding.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Rejected)
1. **Unauthenticated read** of `/users/uid1`.
2. **Cross-user PII read**: `uid2` attempts `get` on `/users/uid1`.
3. **Unverified email write**: authenticated user with `email_verified: false` creates `/users/uid1`.
4. **Identity spoofing**: `uid1` creates `/users/uid1` with `ownerId: "uid2"`.
5. **Shadow field injection on profile create**: `uid1` includes `isAdmin: true` in `/users/uid1`.
6. **Client-forged timestamp**: `uid1` submits a client timestamp for `createdAt` instead of `request.time`.
7. **Orphaned exam creation**: `uid1` creates `/users/uid1/exams/exam-1` when `/users/uid1` does not exist.
8. **ID poisoning**: `uid1` attempts to create `/users/uid1/exams/bad$id%with spaces`.
9. **Oversized string DoS**: `uid1` submits a 200-char `firstName` (exceeding `maxLength: 80`).
10. **Immutable field tampering on update**: `uid1` attempts to change `ownerId` or `createdAt` on `/users/uid1/exams/exam-1`.
11. **Value poisoning on update**: `uid1` updates `totalPages` on an exam to `-50` or a string `"hack"`.
12. **Unbounded array injection**: `uid1` writes an exam with `notes.size() > 200` or invalid `durationMinutes: 99999` on a session.
