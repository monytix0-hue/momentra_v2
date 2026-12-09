# P1.6 Media and Storage Security

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Media policy

{
  "schemaVersion": "1.0.0-draft",
  "baselineCommit": "7063dff8671734c70dfd16009b26a46626e46e36",
  "baselineTag": "business-rebuild-p0-complete",
  "phase": "P1.6",
  "signedUrlTtlSeconds": 300,
  "noPermanentConfidentialUrls": true,
  "companyScopedBucketPrefix": "company/{companyId}/",
  "crossCompanyAttachmentForbidden": true
}

Downloads via short-lived signed URLs; no permanent unrestricted confidential URLs.
