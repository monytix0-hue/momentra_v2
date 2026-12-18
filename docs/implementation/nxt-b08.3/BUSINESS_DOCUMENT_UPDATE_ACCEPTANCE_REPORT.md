# Document Center & Share update acceptance (B08.3)

## Share update

- Native forms: `ShareUpdatePanel` (Android/iOS)
- Command: `PostBusinessUpdate` (`body`, `visibility`, optional related record)
- History: `GET …/updates`
- Not a general messaging system; Moment/Company visibility only
- Cross-company denial covered in B08.2 journey B (re-run PASS)

## Document Center

- Entry: Shared modules → Docs
- List: `GET …/documents` (category filter optional)
- Storage: `platform.media_upload` + `biz.document_registry`
- UI shows title/category/status/mediaStatus; **no public filesystem URLs**
- Register requires COMPLETED scoped media (`RegisterBusinessDocument`) — invalid media rejected (journey C)
- Archive: `ArchiveBusinessDocument` with OCC
- Expired/missing/restricted media: mediated keys only; retrieval remains fail-closed without inventing download URLs

## Gaps

- Full preview/download byte stream UX polish remains PARTIAL (metadata + mediated keys live).
