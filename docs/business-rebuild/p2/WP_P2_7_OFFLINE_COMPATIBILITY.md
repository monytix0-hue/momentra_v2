# WP-P2.7 Offline Compatibility (Server-side)

- Envelope accepts offline evidence fields without trusting them for authorization
- Implemented-command eligibility map + `OFFLINE_AUTHZ_WINDOWS` (24h / 12h / 4h / ONLINE_ONLY)
- WP-OFF-02 / WP-OFF-03 client stores BLOCKED (no local-storage deps)
- Offline evidence never replaces current server authorization
