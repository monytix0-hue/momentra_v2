/**
 * SEC-P16-05 / INDEP-APPR-01 — independent approver required; no Owner/Admin/single-owner exception.
 */
import { AppError, ErrorCode } from '../../../platform/errors/errors';

export const APPROVAL_INDEPENDENCE = {
  independentApproverRequired: true,
  submitterCannotApprove: true,
  singleOwnerException: false,
  ownerSelfApprovalException: false,
  adminSelfApprovalException: false,
  identityComparison: 'canonical_user_id' as const,
} as const;

/**
 * When an operation is approval-required and no independent approver path exists,
 * keep it blocked/pending — never self-approve.
 */
export function assertIndependentApprover(params: {
  submitterUserId: string;
  approverUserId: string | null | undefined;
}): void {
  const approver = params.approverUserId;
  if (!approver) {
    throw new AppError(
      ErrorCode.APPROVAL_REQUIRED,
      'An independent approver is required before this operation can proceed.',
      403
    );
  }
  if (approver === params.submitterUserId) {
    throw new AppError(
      ErrorCode.GOVERNANCE_DENIED,
      'Self-approval is not permitted.',
      403
    );
  }
}
