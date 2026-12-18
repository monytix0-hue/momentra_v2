# Document Security Acceptance — NXT-B08.2

| Case | Result |
|---|---|
| Invalid mediaUploadId | PASS (400) |
| COMPLETED Moment-scoped media register | PASS |
| List returns bucket/object_key only (no FS path) | PASS |
| Archive | PASS |

Storage remains `platform.media_upload`. Registry is metadata + ACL only.
