# DersPusula Firestore Security Specification

## 1. Data Invariants
1. **Owner Isolation**: Every classroom, student, annual plan item, and student note belongs to a single verified teacher (`teacherId == request.auth.uid`).
2. **Relational Integrity**: Students, annual plan items, and student notes must reference an existing `classId` owned by the creating teacher (`get(/databases/$(database)/documents/classes/$(classId)).data.teacherId == request.auth.uid`). Student notes must also reference an existing `studentId` owned by the teacher.
3. **Immutable Ownership & Timestamps**: `teacherId`, `createdAt`, `uid`, and `sessionCode` are immutable after creation. All `createdAt` and `updatedAt` timestamps must equal `request.time`.
4. **Live QR Session Containment**: Live sessions contain zero PII. Only the owning teacher can list, update, end, or delete their live sessions and list/delete student responses. Students joining via a 6-character session code can read only that exact active session document (`get`) and create strictly schema-validated responses while `status == 'active'`.
5. **Terminal State Locking**: Once a `liveSession` reaches `status == 'ended'`, no further updates or new student responses are permitted.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Class Create**: Attacker sends `teacherId: "other_teacher_uid"` -> Rejected by `incoming().teacherId == request.auth.uid`.
2. **Shadow Field Injection ("Ghost Field")**: Attacker sends `{ ..., isAdmin: true }` -> Rejected by `data.keys().hasOnly(...)`.
3. **Orphaned Student Create**: Attacker creates a student referencing a non-existent or another teacher's `classId` -> Rejected by `exists()` and `get(...classes/$(classId)).data.teacherId == request.auth.uid`.
4. **ID Poisoning**: Attacker targets `/classes/` + 1500-char ID -> Rejected by `isValidId(classId)`.
5. **Unverified Email Write**: Attacker with `email_verified: false` attempts to create a class -> Rejected by `isEmailVerified()`.
6. **Unauthorized List Scraping**: Attacker runs `list` on `/students` without owning them -> Rejected by `allow list: if isSignedIn() && existing().teacherId == request.auth.uid`.
7. **Post-Termination Mutation**: Teacher or user attempts to update a `liveSession` after `status == 'ended'` -> Rejected by `existing().status != 'ended'`.
8. **Response Injection on Ended Session**: Student submits a response to an ended `liveSession` -> Rejected by `get(...liveSessions/$(sessionCode)).data.status == 'active'`.
9. **Timestamp Forgery**: Client sends `createdAt: new Date('2020-01-01')` -> Rejected by `incoming().createdAt == request.time`.
10. **Oversized Content DoW**: Attacker sends 2MB `noteText` -> Rejected by `data.noteText.size() <= 1000`.
11. **PII Leak on User Profile**: Authenticated user B attempts `get` on `/users/userA` -> Rejected by `request.auth.uid == userId`.
12. **Immutable Owner Reassignment**: Attacker updates `teacherId` on an existing `studentNotes` doc -> Rejected by `incoming().teacherId == existing().teacherId` and `affectedKeys().hasOnly(...)`.
