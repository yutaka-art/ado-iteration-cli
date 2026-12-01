import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPlan, parseApiDate} from '../dist/dates.js';

function dates(o, today = '2026-11-14') {
  return buildPlan(o, today).entries.map(e => [e.startDate, e.finishDate]);
}
const reject = (input, text) => assert.throws(() => dates(input), new RegExp(text, 'i'));

test('legacy default: from Saturday to Monday, 2 week steps', () => {
  assert.deepEqual(dates({fromDate:'2026-11-14', count:2}), [
    ['2026-11-16','2026-11-29'],['2026-11-30','2026-12-13']
  ]);
});
test('already-Monday legacy reference is not skipped', () => {
  assert.equal(dates({fromDate:'2027-01-04'})[0][0],'2027-01-04');
});
test('legacy custom sprint length of 21 days works', () => {
  assert.deepEqual(dates({fromDate:'2027-01-04',sprintLengthDays:21, count:2}), [
    ['2027-01-04','2027-01-24'],['2027-01-25','2027-02-14']]);
});
test('exact start does not shift mid-week', () => {
  assert.deepEqual(dates({startDate:'2026-11-18',count:1}), [['2026-11-18','2026-12-01']]);
});
test('next-monday from Wednesday', () => {
  assert.equal(dates({startDate:'2026-11-18',align:'next-monday'})[0][0],'2026-11-23');
});
test('calendar week moves back to prior Monday', () => {
  assert.equal(dates({startDate:'2026-11-18',align:'calendar'})[0][0],'2026-11-16');
});
test('daily periods can span > 1 day', () => {
  assert.deepEqual(dates({startDate:'2027-01-01',unit:'day',every:3,count:2}), [
    ['2027-01-01','2027-01-03'],['2027-01-04','2027-01-06']]);
});
test('default month interval is 1 not 2', () => {
  assert.deepEqual(dates({startDate:'2027-01-15',unit:'month',count:2}), [
    ['2027-01-15','2027-02-14'],['2027-02-15','2027-03-14']]);
});
test('calendar month returns 1st to final date', () => {
  assert.deepEqual(dates({startDate:'2027-01-15',unit:'month',align:'calendar',count:3}), [
    ['2027-01-01','2027-01-31'],['2027-02-01','2027-02-28'],['2027-03-01','2027-03-31']]);
});
test('bi-monthly intervals remain contiguous', () => {
  assert.deepEqual(dates({startDate:'2027-01-01',unit:'month',every:2,count:2}), [
    ['2027-01-01','2027-02-28'],['2027-03-01','2027-04-30']]);
});
test('31 January does not drift after February', () => {
  assert.deepEqual(dates({startDate:'2027-01-31',unit:'month',count:3}), [
    ['2027-01-31','2027-02-27'],['2027-02-28','2027-03-30'],['2027-03-31','2027-04-29']]);
});
test('calendar months include leap February', () => {
  assert.deepEqual(dates({startDate:'2028-02-17',unit:'month',align:'calendar',count:2}), [
    ['2028-02-01','2028-02-29'],['2028-03-01','2028-03-31']]);
});
test('rolling years use original leap-day anchor', () => {
  assert.deepEqual(dates({startDate:'2028-02-29',unit:'year',count:5}), [
    ['2028-02-29','2029-02-27'],['2029-02-28','2030-02-27'],
    ['2030-02-28','2031-02-27'],['2031-02-28','2032-02-28'],
    ['2032-02-29','2033-02-27']]);
});
test('two-year calendar periods align to January 1', () => {
  assert.deepEqual(dates({startDate:'2026-11-16',unit:'year',every:2,align:'calendar',count:2}), [
    ['2026-01-01','2027-12-31'],['2028-01-01','2029-12-31']]);
});
test('custom prefix changes name only', () => {
  assert.equal(buildPlan({startDate:'2027-01-01',prefix:'FY'},'2026-11-14').entries[0].name,'FY 2027-01-01');
});
test('both date flags rejected', () => reject({startDate:'2027-01-01',fromDate:'2027-01-02'},'only one'));
test('old sprint-length and unit conflict', () => reject({sprintLengthDays:14,unit:'week'},'cannot be combined'));
test('old sprint-length and every conflict', () => reject({sprintLengthDays:14,every:2},'cannot be combined'));
test('non-multiple of seven is rejected', () => reject({sprintLengthDays:15},'multiple of 7'));
test('invalid leap day rejected', () => reject({startDate:'2027-02-29'},'Invalid calendar'));
test('non-ISO format rejected', () => reject({startDate:'01/04/2027'},'ISO'));
test('next-monday align with months rejected', () => reject({startDate:'2027-01-01',unit:'month',align:'next-monday'},'only for'));
test('date overflow rejected', () => reject({startDate:'9999-12-31',unit:'year',count:2},'outside'));
test('forbidden prefix rejected', () => reject({startDate:'2027-01-01',prefix:'FY/2027'},'forbidden'));
test('blank prefix rejected', () => reject({startDate:'2027-01-01',prefix:' '},'empty'));
test('iteration count rejected', () => reject({count:101},'count'));
test('every limit rejected', () => reject({every:121},'every'));
test('US server date 01/04/2027 parsed without locale dependency', () => assert.equal(parseApiDate('01/04/2027'),'2027-01-04'));
test('ISO server UTC date parsed correctly', () => assert.equal(parseApiDate('2027-01-04T00:00:00Z'),'2027-01-04'));
test('ISO offset date converts to UTC', () => assert.equal(parseApiDate('2027-01-04T00:00:00+09:00'),'2027-01-03'));
test('Date object from API parsed correctly', () => assert.equal(parseApiDate(new Date('2027-01-04T00:00:00Z')),'2027-01-04'));
test('null server date is nullable', () => assert.equal(parseApiDate(null),null));
