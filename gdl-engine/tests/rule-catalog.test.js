const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, SOURCES, RULE_CATALOG_VERSION } = require('../rule-catalog');

test('rule catalog has unique stable identifiers', () => {
  const ids = RULES.map(rule => rule.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 15);
});

test('each catalog rule declares provenance, status, and source references', () => {
  for (const rule of RULES) {
    assert.ok(rule.id && rule.stage && rule.title && rule.ruleType && rule.status, rule.id);
    assert.ok(Array.isArray(rule.sourceIds), rule.id);
    for (const sourceId of rule.sourceIds) assert.ok(SOURCES[sourceId], `${rule.id}: missing ${sourceId}`);
  }
});

test('age-18 exemption is documented without waiving active lookbacks', () => {
  const rule = RULES.find(item => item.id === 'GDL-AGE18-INTERMEDIATE-EXEMPTION');
  assert.equal(rule.status, 'documented');
  assert.match(rule.note, /automatic waiver/i);
});

test('project-owner administrative interpretations remain separately labeled', () => {
  const rules = RULES.filter(item => item.ruleType === 'dor_confirmed_project_owner');
  assert.ok(rules.length >= 3);
  assert.ok(rules.every(item => item.status === 'project_owner_confirmed'));
});
