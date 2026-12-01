import type {ClassificationNode, IterationApi} from './api.js';
import {parseApiDate, type PlannedIteration} from './dates.js';

export type NodeStatus = 'Created' | 'Existing' | 'Planned';
export type TeamStatus = 'NotRequested' | 'Planned' | 'AlreadyAssigned' | 'Assigned';
export interface ExecutionResult extends PlannedIteration {
  status: NodeStatus;
  teamStatus: TeamStatus;
}

function nameKey(name: string): string {return name.toLowerCase();}
function nodeRange(node: ClassificationNode): {start: string | null; finish: string | null} {
  return {
    start: parseApiDate(node.attributes?.startDate),
    finish: parseApiDate(node.attributes?.finishDate)
  };
}

/** Sibling-level preflight: reject all conflicts BEFORE any POST. */
export function preflightPlan(entries: PlannedIteration[], children: ClassificationNode[]): Map<string, ClassificationNode> {
  const siblings = new Map<string, ClassificationNode>();
  for (const child of children) {
    if (typeof child.name !== 'string') throw new Error('Invalid child node received from Azure DevOps.');
    const key = nameKey(child.name);
    if (siblings.has(key)) throw new Error(`Duplicate sibling iteration name: '${child.name}'.`);
    siblings.set(key, child);
  }
  for (const entry of entries) {
    const sameName = siblings.get(nameKey(entry.name));
    if (sameName) {
      const {start, finish} = nodeRange(sameName);
      if (start !== entry.startDate || finish !== entry.finishDate) {
        throw new Error(`Existing iteration '${entry.name}' has different or unset dates. Aborting without changes.`);
      }
    }
    for (const child of siblings.values()) {
      if (nameKey(child.name) === nameKey(entry.name)) continue;
      const {start, finish} = nodeRange(child);
      if (start !== null && finish !== null && start <= entry.finishDate && entry.startDate <= finish) {
        throw new Error(`Planned '${entry.name}' overlaps existing sibling '${child.name}'. Aborting without changes.`);
      }
    }
  }
  return siblings;
}

export async function executeIterations(
  entries: PlannedIteration[], api: IterationApi,
  options: {team?: string; whatIf?: boolean} = {}
): Promise<ExecutionResult[]> {
  const parent = await api.getParent();
  const siblings = preflightPlan(entries, parent.children ?? []);
  const teamIds = new Set<string>();
  if (options.team) {
    for (const item of await api.listTeamIterations()) {
      if (typeof item.id !== 'string') throw new Error('Invalid Team Iteration ID returned by Azure DevOps.');
      teamIds.add(item.id.toLowerCase());
    }
  }
  const results: ExecutionResult[] = [];
  for (const entry of entries) {
    let node = siblings.get(nameKey(entry.name));
    let status: NodeStatus = 'Existing';
    if (!node) {
      if (options.whatIf) status = 'Planned';
      else {
        node = await api.createChild(entry.name, entry.startDate, entry.finishDate);
        siblings.set(nameKey(entry.name), node);
        status = 'Created';
      }
    }
    let teamStatus: TeamStatus = 'NotRequested';
    if (options.team) {
      if (!node) teamStatus = 'Planned';
      else if (!node.identifier) throw new Error(`Iteration '${entry.name}' has no identifier for Team assignment.`);
      else if (teamIds.has(node.identifier.toLowerCase())) teamStatus = 'AlreadyAssigned';
      else if (options.whatIf) teamStatus = 'Planned';
      else {
        await api.assignTeamIteration(node.identifier);
        teamIds.add(node.identifier.toLowerCase());
        teamStatus = 'Assigned';
      }
    }
    results.push({...entry, status, teamStatus});
  }
  return results;
}
