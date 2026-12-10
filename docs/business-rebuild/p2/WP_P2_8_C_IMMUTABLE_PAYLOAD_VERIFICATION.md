# WP-P2.8-C Immutable Payload Verification

Submit stores immutable `payload_json` containing:
- `originalCommand.{commandId,actionCode,payload,businessPayloadHash}`
- `_approvalMeta.{correlationId,companyId,momentId,requesterUserId,policyRuleId,policyVersion,evaluationReasonCode,amount,currency,...}`

Decide/Withdraw UPDATE only status/decided_by/version — **never** payload_json/payload_hash (SEC-P16-ATC-030).
