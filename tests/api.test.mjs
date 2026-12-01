import test from 'node:test';
import assert from 'node:assert/strict';
import {AzureDevOpsApi, getAuthorization, validateParentPath, azureCliInvocation, fetchAzureCliToken} from '../dist/api.js';
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const parent = {name:'Iterations',hasChildren:false,children:[]};
const jsonResponse = (value,status=200) => new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});

test('environment bearer token takes precedence over PAT', async () => {
  assert.equal(await getAuthorization({AZDO_BEARER_TOKEN:'bearer',AZDO_PAT:'pat'}, async()=>{throw Error('unwanted');}), 'Bearer bearer');
});
test('system access token precedes PAT', async () => {
  assert.equal(await getAuthorization({SYSTEM_ACCESSTOKEN:'system',AZDO_PAT:'pat'}, async()=>{throw Error('unwanted');}), 'Bearer system');
});
test('PAT basic is correctly encoded', async () => {
  assert.equal(await getAuthorization({AZDO_PAT:'abc'}, async()=>{throw Error('unwanted');}), 'Basic OmFiYw==');
});
test('Azure CLI fallback obtains bearer token without shell interpolation', async () => {
  assert.equal(await getAuthorization({},async()=> 'az-token'), 'Bearer az-token');
});
test('Azure CLI on Windows launches the fixed command via cmd.exe', () => {
  assert.deepEqual(azureCliInvocation('win32'), {
    file: 'cmd.exe',
    args: ['/d', '/c', 'az account get-access-token --resource 499b84ac-1321-427f-aa17-267ca6975798 --query accessToken -o tsv']
  });
});
test('Azure CLI on Unix uses execFile directly without a shell', () => {
  assert.deepEqual(azureCliInvocation('linux'), {
    file: 'az',
    args: ['account', 'get-access-token', '--resource', '499b84ac-1321-427f-aa17-267ca6975798', '--query', 'accessToken', '-o', 'tsv']
  });
});
test('Windows Azure CLI fallback can launch az.cmd without invoking real Azure', {skip: process.platform !== 'win32'}, async () => {
  const directory = mkdtempSync(join(tmpdir(), 'ado-cli-auth-'));
  try {
    writeFileSync(join(directory, 'az.cmd'), '@echo off\r\necho mock-ado-token\r\n');
    const pathKey = Object.keys(process.env).find(key => key.toLowerCase() === 'path') ?? 'Path';
    const env = {...process.env, [pathKey]: `${directory};${process.env[pathKey] ?? ''}`};
    assert.equal(await fetchAzureCliToken(env), 'mock-ado-token');
  } finally {
    rmSync(directory, {recursive: true, force: true});
  }
});
test('missing auth with Azure CLI disabled fails clearly', async () => {
  await assert.rejects(getAuthorization({},async()=> 'ignored',false),/authentication is missing/i);
});
test('parent path splits literal backslash', () => {
  assert.deepEqual(validateParentPath('2027\\Q1'),['2027','Q1']);
});
test('parent path rejects empty inner segment', () => {
  assert.throws(()=>validateParentPath('2027\\\\Q1'),/invalid --parent-path/i);
});
test('get parent constructs correctly escaped path and depth query', async () => {
  let url;
  const api = new AzureDevOpsApi('example-org','example-project','Bearer fake','2027\\Q 1',undefined,async (u,opts)=>{
    url=u;assert.equal(opts.headers.Authorization,'Bearer fake');return jsonResponse(parent);
  });
  await api.getParent();
  assert.equal(url,'https://dev.azure.com/example-org/example-project/_apis/wit/classificationnodes/Iterations/2027/Q%201?$depth=1&api-version=7.1');
});
test('create child uses ISO UTC date values', async () => {
  let body;
  const api = new AzureDevOpsApi('my org','my project','Bearer fake','',undefined,async (url,opts)=>{
    assert.equal(opts.method,'POST');body=JSON.parse(opts.body);
    return jsonResponse({name:body.name,identifier:'fake'} ,201);
  });
  await api.createChild('Sprint 2027-01-04','2027-01-04','2027-01-17');
  assert.deepEqual(body,{name:'Sprint 2027-01-04',attributes:{startDate:'2027-01-04T00:00:00Z',finishDate:'2027-01-17T00:00:00Z'}});
});
test('team list works with documented value property', async () => {
  const api = new AzureDevOpsApi('org','project','Bearer fake','', 'team',async()=>jsonResponse({value:[{id:'abc'}]}));
  assert.deepEqual(await api.listTeamIterations(),[{id:'abc'}]);
});
test('team list also handles alternative values property', async () => {
  const api = new AzureDevOpsApi('org','project','Bearer fake','', 'team',async()=>jsonResponse({values:[{id:'def'}]}));
  assert.deepEqual(await api.listTeamIterations(),[{id:'def'}]);
});
test('team assignment posts identifier as ID', async () => {
  let payload;
  const api = new AzureDevOpsApi('org','project','Bearer fake','', 'team',async(url,opts)=>{
    payload=JSON.parse(opts.body);return jsonResponse({id:payload.id},201);
  });
  await api.assignTeamIteration('fake-guid');
  assert.deepEqual(payload,{id:'fake-guid'});
});
test('API 404 gives safe explanation without leaking content', async () => {
  const api = new AzureDevOpsApi('org','project','Bearer SECRET','',undefined,async()=>new Response('SECRET', {status:404}));
  await assert.rejects(api.getParent(),e=>e.message.includes('HTTP 404')&&!e.message.includes('SECRET'));
});
test('parent with hasChildren true but missing children aborts', async () => {
  const api = new AzureDevOpsApi('org','project','Bearer fake','',undefined,async()=>jsonResponse({name:'Iterations',hasChildren:true}));
  await assert.rejects(api.getParent(),/did not return the direct child/);
});
