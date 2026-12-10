# WP-P2.8-C Concurrent Decision Verification

ApproveRequest vs RejectRequest same PENDING row (parallel HTTP):
- Exactly one 200
- Peer 409 VERSION_CONFLICT or 400 INVALID_APPROVAL_TRANSITION
- Final status ∈ {APPROVED, REJECTED}
