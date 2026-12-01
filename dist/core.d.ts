import type { ClassificationNode, IterationApi } from './api.js';
import { type PlannedIteration } from './dates.js';
export type NodeStatus = 'Created' | 'Existing' | 'Planned';
export type TeamStatus = 'NotRequested' | 'Planned' | 'AlreadyAssigned' | 'Assigned';
export interface ExecutionResult extends PlannedIteration {
    status: NodeStatus;
    teamStatus: TeamStatus;
}
/** Sibling-level preflight: reject all conflicts BEFORE any POST. */
export declare function preflightPlan(entries: PlannedIteration[], children: ClassificationNode[]): Map<string, ClassificationNode>;
export declare function executeIterations(entries: PlannedIteration[], api: IterationApi, options?: {
    team?: string;
    whatIf?: boolean;
}): Promise<ExecutionResult[]>;
