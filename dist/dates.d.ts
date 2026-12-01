/** Deterministic UTC calendar dates. No local/UTC mixing after reading today's date. */
export type Unit = 'day' | 'week' | 'month' | 'year';
export type Alignment = 'none' | 'next-monday' | 'calendar';
export interface PlanInput {
    startDate?: string;
    fromDate?: string;
    sprintLengthDays?: number;
    unit?: Unit;
    every?: number;
    align?: Alignment;
    count?: number;
    prefix?: string;
}
export interface PlannedIteration {
    name: string;
    startDate: string;
    finishDate: string;
}
export interface ResolvedPlan {
    unit: Unit;
    every: number;
    align: Alignment;
    count: number;
    anchorDate: string;
    entries: PlannedIteration[];
}
export declare function parseIsoDate(raw: string): Date;
export declare function formatIsoDate(date: Date): string;
export declare function buildPlan(input: PlanInput, referenceDate?: string): ResolvedPlan;
/** Normalize Azure DevOps API date-only/midnight-UTC values for comparisons. */
export declare function parseApiDate(value: unknown): string | null;
