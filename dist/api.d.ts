export interface ClassificationNode {
    name: string;
    identifier?: string;
    hasChildren?: boolean;
    children?: ClassificationNode[];
    attributes?: {
        startDate?: unknown;
        finishDate?: unknown;
    };
}
export interface TeamIteration {
    id: string;
    name?: string;
}
export interface IterationApi {
    getParent(): Promise<ClassificationNode>;
    createChild(name: string, startDate: string, finishDate: string): Promise<ClassificationNode>;
    listTeamIterations(): Promise<TeamIteration[]>;
    assignTeamIteration(identifier: string): Promise<void>;
}
export type FetchLike = typeof fetch;
export declare function getAuthorization(env?: NodeJS.ProcessEnv, azureTokenProvider?: () => Promise<string>, allowAzureCli?: boolean): Promise<string>;
export declare function validateParentPath(path: string): string[];
export declare class AzureDevOpsApi implements IterationApi {
    private readonly authorization;
    private readonly doFetch;
    private readonly base;
    private readonly nodesUrl;
    private readonly teamUrl;
    constructor(organization: string, project: string, authorization: string, parentPath?: string, team?: string, doFetch?: FetchLike);
    private request;
    getParent(): Promise<ClassificationNode>;
    createChild(name: string, startDate: string, finishDate: string): Promise<ClassificationNode>;
    listTeamIterations(): Promise<TeamIteration[]>;
    assignTeamIteration(identifier: string): Promise<void>;
}
