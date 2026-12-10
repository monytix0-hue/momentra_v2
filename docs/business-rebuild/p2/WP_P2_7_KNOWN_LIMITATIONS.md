# WP-P2.7 Known Limitations

- Only 24 of 130 persistent commands have registered handlers
- Approval commands fail closed until WP-P2.8
- Offline queue/sync client storage not implemented
- Largest-remainder primitive shipped without tax/cost engines
- Resource routes still call handlers directly (same runCommand safeguards) rather than exclusively via executeBizCommand
