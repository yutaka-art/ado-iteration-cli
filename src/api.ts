import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const RESOURCE_ID = '499b84ac-1321-427f-aa17-267ca6975798';

export interface ClassificationNode {
  name: string;
  identifier?: string;
  hasChildren?: boolean;
  children?: ClassificationNode[];
  attributes?: {startDate?: unknown; finishDate?: unknown};
}
export interface TeamIteration {id: string; name?: string}
export interface IterationApi {
  getParent(): Promise<ClassificationNode>;
  createChild(name: string, startDate: string, finishDate: string): Promise<ClassificationNode>;
  listTeamIterations(): Promise<TeamIteration[]>;
  assignTeamIteration(identifier: string): Promise<void>;
}
export type FetchLike = typeof fetch;

export async function getAuthorization(
  env: NodeJS.ProcessEnv = process.env,
  azureTokenProvider: () => Promise<string> = fetchAzureCliToken,
  allowAzureCli = true
): Promise<string> {
  if (env.AZDO_BEARER_TOKEN?.trim()) return `Bearer ${env.AZDO_BEARER_TOKEN.trim()}`;
  if (env.SYSTEM_ACCESSTOKEN?.trim()) return `Bearer ${env.SYSTEM_ACCESSTOKEN.trim()}`;
  if (env.AZDO_PAT?.trim()) return `Basic ${Buffer.from(`:${env.AZDO_PAT.trim()}`).toString('base64')}`;
  if (allowAzureCli) return `Bearer ${await azureTokenProvider()}`;
  throw new Error('Authentication is missing: set AZDO_BEARER_TOKEN, SYSTEM_ACCESSTOKEN, or AZDO_PAT.');
}

/**
 * Resolve Azure CLI without passing user-controlled text through a shell.
 * On Windows, Azure CLI is usually installed as az.cmd, which execFile('az')
 * cannot launch. Run a fixed, argument-free-from-user command using cmd.exe.
 */
export function azureCliInvocation(platform: NodeJS.Platform = process.platform): {file: string; args: string[]} {
  const args = ['account', 'get-access-token', '--resource', RESOURCE_ID, '--query', 'accessToken', '-o', 'tsv'];
  if (platform === 'win32') {
    return {file: 'cmd.exe', args: ['/d', '/c', `az ${args.join(' ')}`]};
  }
  return {file: 'az', args};
}

export async function fetchAzureCliToken(env: NodeJS.ProcessEnv = process.env): Promise<string> {
  try {
    const invocation = azureCliInvocation();
    const {stdout} = await execFileAsync(invocation.file, invocation.args,
      {env, timeout: 30_000, windowsHide: true, maxBuffer: 1_048_576});
    const token = stdout.trim();
    if (!token) throw new Error('empty Azure CLI token');
    return token;
  } catch {
    throw new Error('Could not obtain an Azure DevOps token from Azure CLI. Run az login in the appropriate tenant, or set AZDO_BEARER_TOKEN / SYSTEM_ACCESSTOKEN / AZDO_PAT.');
  }
}

export function validateParentPath(path: string): string[] {
  if (!path.trim()) return [];
  const segments = path.replace(/^\\+|\\+$/g, '').split('\\');
  if (segments.some(segment => !segment.trim() || /[\\/:*?"<>|#$&+\p{Cc}]/u.test(segment))) {
    throw new Error('Invalid --parent-path: use a relative Azure DevOps Iteration Path such as 2027\\Q1.');
  }
  return segments;
}

export class AzureDevOpsApi implements IterationApi {
  private readonly base: string;
  private readonly nodesUrl: string;
  private readonly teamUrl: string | undefined;

  constructor(
    organization: string,
    project: string,
    private readonly authorization: string,
    parentPath = '',
    team?: string,
    private readonly doFetch: FetchLike = fetch
  ) {
    if (!organization.trim() || !project.trim()) throw new Error('--org and --project are required.');
    const segments = validateParentPath(parentPath);
    this.base = `https://dev.azure.com/${encodeURIComponent(organization)}/${encodeURIComponent(project)}`;
    this.nodesUrl = `${this.base}/_apis/wit/classificationnodes/Iterations${segments.map(s => '/' + encodeURIComponent(s)).join('')}`;
    this.teamUrl = team ? `${this.base}/${encodeURIComponent(team)}/_apis/work/teamsettings/iterations` : undefined;
  }

  private async request<T>(method: 'GET' | 'POST', url: string, payload?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await this.doFetch(url, {
        method,
        headers: {
          'Accept': 'application/json',
          'Authorization': this.authorization,
          ...(payload !== undefined ? {'Content-Type': 'application/json; charset=utf-8'} : {})
        },
        ...(payload !== undefined ? {body: JSON.stringify(payload)} : {}),
        signal: AbortSignal.timeout(30_000)
      });
    } catch (cause) {
      throw new Error(`Azure DevOps ${method} request failed (network, timeout or DNS).`, {cause});
    }
    if (!response.ok) {
      // Never echo the supplied Authorization header or response body (may contain sensitive values).
      const hint = response.status === 401 ? ' Check token expiry / authentication.'
        : response.status === 403 ? ' Check Azure DevOps permissions.'
        : response.status === 404 ? ' Check the organization, project, team, and parent path.' : '';
      throw new Error(`Azure DevOps API ${method} returned HTTP ${response.status}.${hint}`);
    }
    try {return await response.json() as T;}
    catch {throw new Error(`Azure DevOps API ${method} returned invalid JSON.`);}
  }
  async getParent(): Promise<ClassificationNode> {
    const parent = await this.request<ClassificationNode>('GET', `${this.nodesUrl}?$depth=1&api-version=7.1`);
    if (!parent || typeof parent.name !== 'string') throw new Error('Azure DevOps returned an invalid parent Iteration node.');
    if (parent.hasChildren && !Array.isArray(parent.children)) {
      throw new Error('Azure DevOps did not return the direct child Iterations. Aborting to prevent duplication.');
    }
    return parent;
  }
  async createChild(name: string, startDate: string, finishDate: string): Promise<ClassificationNode> {
    const node = await this.request<ClassificationNode>('POST', `${this.nodesUrl}?api-version=7.1`, {
      name,
      attributes: {startDate: `${startDate}T00:00:00Z`, finishDate: `${finishDate}T00:00:00Z`}
    });
    if (!node || typeof node.name !== 'string') throw new Error('Azure DevOps returned an invalid created Iteration node.');
    return node;
  }
  async listTeamIterations(): Promise<TeamIteration[]> {
    if (!this.teamUrl) throw new Error('Team was not configured.');
    const result = await this.request<{value?: TeamIteration[]; values?: TeamIteration[]}>('GET', `${this.teamUrl}?api-version=7.1`);
    // Azure DevOps documented examples show both `value` and `values` depending on response rendering.
    const entries = result.value ?? result.values;
    if (!Array.isArray(entries)) throw new Error('Azure DevOps returned an invalid Team Iterations list.');
    return entries;
  }
  async assignTeamIteration(identifier: string): Promise<void> {
    if (!this.teamUrl) throw new Error('Team was not configured.');
    await this.request<unknown>('POST', `${this.teamUrl}?api-version=7.1`, {id: identifier});
  }
}
