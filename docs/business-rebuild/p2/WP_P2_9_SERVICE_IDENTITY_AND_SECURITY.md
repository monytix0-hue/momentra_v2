# WP-P2.9 Service Identity and Security

- Worker identity: `momentra-biz-worker`
- Does not assume Owner/Admin/Finance/requester/emergency identities
- Original actor retained on `domain_event.actor_user_id` as evidence
- Tenant scope enforced (COMPANY/MOMENT) before bounded consumer success
- Invitation secrets / tokens not added to event payloads beyond existing minimized fields
