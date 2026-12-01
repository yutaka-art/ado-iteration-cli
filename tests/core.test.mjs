import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPlan} from '../dist/dates.js';
import {executeIterations, preflightPlan} from '../dist/core.js';

const entries = buildPlan({startDate:'2027-01-04',unit:'week',every:2,count:2}).entries;
const node = (entry, id='mock-id') => ({name:entry.name, identifier:id, attributes:{startDate:`${entry.startDate}T00:00:00Z`,finishDate:`${entry.finishDate}T00:00:00Z`}});
class MockApi {
  constructor(children = [], team = []) {this.children = [...children]; this.team = [...team]; this.calls=[];}
  async getParent() {this.calls.push('GET parent');return {name:'Iterations',hasChildren:true,children:this.children};}
  async createChild(name,startDate,finishDate) {
    this.calls.push(`POST create ${name}`);
    const result = node({name,startDate,finishDate},`id-${this.children.length}`);
    this.children.push(result);return result;
  }
  async listTeamIterations(){this.calls.push('GET team');return this.team;}
  async assignTeamIteration(id){this.calls.push(`POST assign ${id}`);this.team.push({id});}
}

test('first invocation creates all, second invocation marks Existing', async () => {
  const api = new MockApi();
  const first = await executeIterations(entries, api);
  const second = await executeIterations(entries, api);
  assert.deepEqual(first.map(e => e.status), ['Created','Created']);
  assert.deepEqual(second.map(e => e.status), ['Existing','Existing']);
  assert.equal(api.calls.filter(call=>call.startsWith('POST create')).length,2);
});
test('what-if retrieves server state but never writes', async () => {
  const api = new MockApi([node(entries[0])]);
  const results = await executeIterations(entries, api, {whatIf:true});
  assert.deepEqual(results.map(e => e.status),['Existing','Planned']);
  assert.deepEqual(api.calls,['GET parent']);
});
test('existing ISO date from API is parsed', async () => {
  const api = new MockApi([node(entries[0]),node(entries[1])]);
  assert.deepEqual((await executeIterations(entries,api)).map(e=>e.status),['Existing','Existing']);
});
test('existing date-only and US server formats are parsed', async () => {
  const n = node(entries[0]);n.attributes.startDate='01/04/2027';n.attributes.finishDate='2027-01-17';
  const api = new MockApi([n]);
  assert.equal((await executeIterations([entries[0]],api))[0].status,'Existing');
});
test('same name with different dates fails without POST', async () => {
  const n = node(entries[0]);n.attributes.finishDate='2027-01-15T00:00:00Z';
  const api = new MockApi([n]);
  await assert.rejects(executeIterations(entries,api),/different or unset/);
  assert.equal(api.calls.filter(c=>c.startsWith('POST')).length,0);
});
test('same name with missing start date fails without POST', async () => {
  const n = node(entries[0]);n.attributes.startDate=null;
  const api = new MockApi([n]);
  await assert.rejects(executeIterations(entries,api),/different or unset/);
  assert.equal(api.calls.filter(c=>c.startsWith('POST')).length,0);
});
test('overlapping sibling different name fails without POST', async () => {
  const n = node({...entries[1],name:'Elsewhere',startDate:'2027-01-20',finishDate:'2027-01-23'});
  const api = new MockApi([n]);
  await assert.rejects(executeIterations(entries,api),/overlaps existing sibling/);
  assert.equal(api.calls.filter(c=>c.startsWith('POST')).length,0);
});
test('preflight detects overlap in later iteration before any earlier POST', async () => {
  const n = node({...entries[1],name:'Elsewhere',startDate:'2027-01-20',finishDate:'2027-01-21'});
  const api = new MockApi([n]);
  await assert.rejects(executeIterations(entries,api),/overlaps/);
  assert.deepEqual(api.calls, ['GET parent']);
});
test('same name matching is case insensitive', async () => {
  const n = node(entries[0]);n.name=n.name.toUpperCase();
  const api = new MockApi([n]);
  assert.equal((await executeIterations([entries[0]],api))[0].status,'Existing');
});
test('team assignment makes one POST per iteration, repeated create returns AlreadyAssigned', async () => {
  const api = new MockApi();
  const created = await executeIterations(entries,api,{team:'team'});
  const repeated = await executeIterations(entries,api,{team:'team'});
  assert.deepEqual(created.map(e=>e.teamStatus),['Assigned','Assigned']);
  assert.deepEqual(repeated.map(e=>e.teamStatus),['AlreadyAssigned','AlreadyAssigned']);
  assert.equal(api.calls.filter(c=>c.startsWith('POST assign')).length,2);
});
test('team what-if leaves uncreated child as Planned and never posts', async () => {
  const api = new MockApi();
  const results = await executeIterations(entries,api,{team:'team',whatIf:true});
  assert.deepEqual(results.map(e=>e.teamStatus),['Planned','Planned']);
  assert.equal(api.calls.filter(c=>c.startsWith('POST')).length,0);
});
test('team what-if shows assignment Planned for an Existing node', async () => {
  const api = new MockApi([node(entries[0])]);
  const results = await executeIterations([entries[0]],api,{team:'team',whatIf:true});
  assert.equal(results[0].status,'Existing');
  assert.equal(results[0].teamStatus,'Planned');
});
test('malformed child causes preflight failure', () => {
  assert.throws(() => preflightPlan(entries,[{identifier:'id'}]),/invalid child node/i);
});
