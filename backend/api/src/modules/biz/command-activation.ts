/**
 * AMD-D12-001 — Command activation matrix (PD-D12-10).
 * Architecture-wide 130 persistent commands; 29 executable foundation baseline preserved.
 */
import {
  ARCHITECTURE_PERSISTENT_COMMAND_COUNT,
  P28_IMPLEMENTED_COMMANDS,
} from './command-registry';

export type ActivationStatus = 'IMPLEMENTED' | 'ARCHITECTURE_DEFINED' | 'BLOCKED' | 'DEFERRED';

export interface CommandActivationRow {
  commandId: string;
  implementationStatus: ActivationStatus;
  activationBlocker: string | null;
  approvedExecutionSupport: string;
  riskEvidence: string;
}

export function loadCommandActivationMatrix(): {
  architecturePersistentCommandCount: number;
  implementedExecutableCount: number;
  commands: CommandActivationRow[];
} {
  const commands: CommandActivationRow[] = (P28_IMPLEMENTED_COMMANDS as readonly string[]).map(
    (commandId) => ({
      commandId,
      implementationStatus: 'IMPLEMENTED',
      activationBlocker: null,
      approvedExecutionSupport: 'INFRA_READY',
      riskEvidence: 'UNAVAILABLE_NO_CLASSIFIER',
    })
  );
  return {
    architecturePersistentCommandCount: ARCHITECTURE_PERSISTENT_COMMAND_COUNT,
    implementedExecutableCount: P28_IMPLEMENTED_COMMANDS.length,
    commands,
  };
}
