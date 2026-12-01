import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);
const RESOURCE_ID = '499b84ac-1321-427f-aa17-267ca6975798';
export async function getAuthorization(env = process.env, azureTokenProvider = fetchAzureCliToken, allowAzureCli = true) {
    if (env.AZDO_BEARER_TOKEN?.trim())
        return `Bearer ${env.AZDO_BEARER_TOKEN.trim()}`;
    if (env.SYSTEM_ACCESSTOKEN?.trim())
        return `Bearer ${env.SYSTEM_ACCESSTOKEN.trim()}`;
    if (env.AZDO_PAT?.trim())
        return `Basic ${Buffer.from(`:${env.AZDO_PAT.trim()}`).toString('base64')}`;
    if (allowAzureCli)
        return `Bearer ${await azureTokenProvider()}`;
    throw new Error('Authentication is missing: set AZDO_BEARER_TOKEN, SYSTEM_ACCESSTOKEN, or AZDO_PAT.');
}
async function fetchAzureCliToken() {
    try {
        const { stdout } = await execFileAsync('az', [
            'account', 'get-access-token', '--resource', RESOURCE_ID,
            '--query', 'accessToken', '-o', 'tsv'
        ], { timeout: 30_000, windowsHide: true, maxBuffer: 1_048_576 });
        const token = stdout.trim();
        if (!token)
            throw new Error('empty Azure CLI token');
        return token;
    }
    catch {
        throw new Error('Could not obtain an Azure DevOps token from Azure CLI. Run az login in the appropriate tenant, or set AZDO_BEARER_TOKEN / SYSTEM_ACCESSTOKEN / AZDO_PAT.');
    }
}
export function validateParentPath(path) {
    if (!path.trim())
        return [];
    const segments = path.replace(/^\\+|\\+$/g, '').split('\\');
    if (segments.some(segment => !segment.trim() || /[\\/:*?"<>|#$&+\p{Cc}]/u.test(segment))) {
        throw new Error('Invalid --parent-path: use a relative Azure DevOps Iteration Path such as 2027\\Q1.');
    }
    return segments;
}
export class AzureDevOpsApi {
    authorization;
    doFetch;
    base;
    nodesUrl;
    teamUrl;
    constructor(organization, project, authorization, parentPath = '', team, doFetch = fetch) {
        this.authorization = authorization;
        this.doFetch = doFetch;
        if (!organization.trim() || !project.trim())
            throw new Error('--org and --project are required.');
        const segments = validateParentPath(parentPath);
        this.base = `https://dev.azure.com/${encodeURIComponent(organization)}/${encodeURIComponent(project)}`;
        this.nodesUrl = `${this.base}/_apis/wit/classificationnodes/Iterations${segments.map(s => '/' + encodeURIComponent(s)).join('')}`;
        this.teamUrl = team ? `${this.base}/${encodeURIComponent(team)}/_apis/work/teamsettings/iterations` : undefined;
    }
    async request(method, url, payload) {
        let response;
        try {
            response = await this.doFetch(url, {
                method,
                headers: {
                    'Accept': 'application/json',
                    'Authorization': this.authorization,
                    ...(payload !== undefined ? { 'Content-Type': 'application/json; charset=utf-8' } : {})
                },
                ...(payload !== undefined ? { body: JSON.stringify(payload) } : {}),
                signal: AbortSignal.timeout(30_000)
            });
        }
        catch (cause) {
            throw new Error(`Azure DevOps ${method} request failed (network, timeout or DNS).`, { cause });
        }
        if (!response.ok) {
            // Never echo the supplied Authorization header or response body (may contain sensitive values).
            const hint = response.status === 401 ? ' Check token expiry / authentication.'
                : response.status === 403 ? ' Check Azure DevOps permissions.'
                    : response.status === 404 ? ' Check the organization, project, team, and parent path.' : '';
            throw new Error(`Azure DevOps API ${method} returned HTTP ${response.status}.${hint}`);
        }
        try {
            return await response.json();
        }
        catch {
            throw new Error(`Azure DevOps API ${method} returned invalid JSON.`);
        }
    }
    async getParent() {
        const parent = await this.request('GET', `${this.nodesUrl}?$depth=1&api-version=7.1`);
        if (!parent || typeof parent.name !== 'string')
            throw new Error('Azure DevOps returned an invalid parent Iteration node.');
        if (parent.hasChildren && !Array.isArray(parent.children)) {
            throw new Error('Azure DevOps did not return the direct child Iterations. Aborting to prevent duplication.');
        }
        return parent;
    }
    async createChild(name, startDate, finishDate) {
        const node = await this.request('POST', `${this.nodesUrl}?api-version=7.1`, {
            name,
            attributes: { startDate: `${startDate}T00:00:00Z`, finishDate: `${finishDate}T00:00:00Z` }
        });
        if (!node || typeof node.name !== 'string')
            throw new Error('Azure DevOps returned an invalid created Iteration node.');
        return node;
    }
    async listTeamIterations() {
        if (!this.teamUrl)
            throw new Error('Team was not configured.');
        const result = await this.request('GET', `${this.teamUrl}?api-version=7.1`);
        // Azure DevOps documented examples show both `value` and `values` depending on response rendering.
        const entries = result.value ?? result.values;
        if (!Array.isArray(entries))
            throw new Error('Azure DevOps returned an invalid Team Iterations list.');
        return entries;
    }
    async assignTeamIteration(identifier) {
        if (!this.teamUrl)
            throw new Error('Team was not configured.');
        await this.request('POST', `${this.teamUrl}?api-version=7.1`, { id: identifier });
    }
}
