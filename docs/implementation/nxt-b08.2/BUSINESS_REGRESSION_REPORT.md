# Business Regression Report — NXT-B08.2

| Area | Verdict | Notes |
|---|---|---|
| Trading Gate A | NOT_RE-RUN | Schema additive; no intentional change to commercial cmds |
| Retail Gate A / SALE_ISSUE | NOT_RE-RUN | Untouched |
| Manufacturing Gate A | NOT_RE-RUN | Untouched |
| Marketing commercial integrity | PASS smoke | Client/Own eligibility preserved for execution cmds |
| GST restrictions | NOT_RE-RUN | Untouched |
| Approvals lifecycle | PASS | Creative approval reuses Submit/Approve/Reject |
| Search / Intelligence | NOT_RE-RUN | Routes retained |
| OpenAPI | PARTIAL | B08 GETs exported earlier; new closure GETs live in router (export follow-up OK in B08.3) |
| Production fail-closed | PASS | Runtime gate unchanged |
| Personal/Group | NOT_EXECUTED | Dirty V137/V139/V140 not modified by Business commit intent |
| Outbox protected set | NO ACK | Fingerprint drifted from new PENDING only |

B08 shared journeys (`biz-nxt-b08-shared-modules-journeys`) remain valid against upgraded schema.
