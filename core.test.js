const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html.html'), 'utf8');
const start = html.indexOf('/* ---------- helpers ---------- */');
const end = html.indexOf('/* ---------- rendering ---------- */', start);

assert.notEqual(start, -1, 'core helper section must exist in the HTML');
assert.notEqual(end, -1, 'rendering section must exist after core helpers');

const sandbox = {};
vm.runInNewContext(
  `${html.slice(start, end)}
   globalThis.testApi = { normalizeMobile, validateComplaint, parseCSV, pdate, fromRows, analyse };`,
  sandbox
);
const { normalizeMobile, validateComplaint, parseCSV, pdate, fromRows, analyse } = sandbox.testApi;

const validComplaint = {
  name: 'Ramesh Kumar',
  mobile: '9876543210',
  state: 'Madhya Pradesh',
  district: 'Bhopal',
  city: 'Bhopal',
  pin: '462001',
  address: 'Lane 3, Shanti Nagar',
  text: 'No water supply for three days'
};

test('complaint validation accepts a valid complaint and normalized Indian mobile numbers', () => {
  assert.equal(validateComplaint(validComplaint), null);
  assert.equal(normalizeMobile('+91 98765-43210'), '9876543210');
  assert.equal(validateComplaint({ ...validComplaint, mobile: '+91 98765-43210' }), null);
});

test('complaint validation reports the first invalid field', () => {
  assert.equal(validateComplaint({ ...validComplaint, name: 'A' }), 'msg_name');
  assert.equal(validateComplaint({ ...validComplaint, mobile: '1234567890' }), 'msg_mob');
  assert.equal(validateComplaint({ ...validComplaint, state: '' }), 'msg_state');
  assert.equal(validateComplaint({ ...validComplaint, district: '' }), 'msg_dist');
  assert.equal(validateComplaint({ ...validComplaint, city: '' }), 'msg_city');
  assert.equal(validateComplaint({ ...validComplaint, pin: '46200x' }), 'msg_pin');
  assert.equal(validateComplaint({ ...validComplaint, address: 'Road' }), 'msg_addr');
  assert.equal(validateComplaint({ ...validComplaint, text: 'Too short' }), 'msg_short');
});

test('CSV parser handles quoted commas, escaped quotes, and embedded newlines', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(parseCSV('description,note\r\n"Water, dirty","She said ""help"""\r\n"Line one\nLine two",ok'))), [
    ['description', 'note'],
    ['Water, dirty', 'She said "help"'],
    ['Line one\nLine two', 'ok']
  ]);
});

test('CSV parser rejects an unclosed quoted field', () => {
  assert.throws(() => parseCSV('date,description\n2026-10-02,"unclosed'), /unclosed quoted field/i);
});

test('CSV import accepts a UTF-8 BOM and rejects impossible calendar dates', () => {
  const { recs, skipped } = fromRows(parseCSV('\uFEFFdate,ward,description\n2026-10-02,Ward 4,No water supply\n2026-02-31,Ward 4,No water supply'));
  assert.equal(recs.length, 1);
  assert.equal(skipped, 1);
  assert.equal(pdate('31/02/2026'), null);
  assert.equal(pdate('2026-02-28').getDate(), 28);
});

function complaintOn(day, closedDay) {
  const date = new Date(Date.UTC(2026, 0, 1 + day));
  return {
    date,
    closed: closedDay == null ? null : new Date(Date.UTC(2026, 0, 1 + closedDay)),
    ward: 'Ward 4',
    dept: 'Water',
    text: 'No water supply'
  };
}

test('repeat analytics include the 45-day boundary but exclude day 46', () => {
  assert.equal(analyse([complaintOn(0), complaintOn(45)]).repeats, 1);
  assert.equal(analyse([complaintOn(0), complaintOn(46)]).repeats, 0);
});

test('failed-fix analytics include 30 days after closure but exclude day 31', () => {
  assert.equal(analyse([complaintOn(0, 5), complaintOn(35)]).failed, 1);
  assert.equal(analyse([complaintOn(0, 5), complaintOn(36)]).failed, 0);
});
