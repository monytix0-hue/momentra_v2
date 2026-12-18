# Planning / Target Acceptance — NXT-B08.2

| Case | Result |
|---|---|
| CreateBusinessPlan | PASS |
| ReviseBusinessPlan + revision row | PASS |
| Stale OCC | PASS (409) |
| DefineBusinessTarget | PASS |
| ReviseBusinessTarget supersede chain | PASS |
| Historical versions via includeSuperseded | PASS |
| Unauthorized stranger | PASS (404/403) |
| ArchiveBusinessPlan | PASS |

Commands: `CreateBusinessPlan`, `ReviseBusinessPlan`, `ArchiveBusinessPlan`, `DefineBusinessTarget`, `ReviseBusinessTarget`.  
Queries: `GET …/plans`, `GET …/targets`.
