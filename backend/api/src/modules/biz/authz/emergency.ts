/**
 * Dormant emergency-access foundations (SEC-P16-04 / EMERGENCY-ACCESS-01).
 * Activation remains disabled; ordinary company roles never receive emergency permissions.
 */
export const EMERGENCY_ACCESS = {
  activationEnabled: false,
  exportAllowlist: [] as readonly string[],
  maxDurationMinutes: 120,
  autoRenew: false,
  readOnlyWhenActive: true,
  profitOrMarginAccess: false,
  ordinaryUserEscalationForbidden: true,
  platformImpersonationForbidden: true,
} as const;

export function assertEmergencyActivationDisabled(): void {
  if (EMERGENCY_ACCESS.activationEnabled) {
    throw new Error('Emergency activation must remain disabled until release gates pass.');
  }
}

export function isEmergencyPermission(permissionId: string): boolean {
  return (
    permissionId === 'PERM-EMERGENCY-REQUEST' ||
    permissionId === 'PERM-EMERGENCY-AUTHORIZE' ||
    permissionId === 'PERM-EMERGENCY-OPERATE'
  );
}
