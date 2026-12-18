// Deathloom fork (idea 44): the data file check the data jobs run before committing
import test from 'node:test'
import assert from 'node:assert/strict'
import { checkAll, checkText, checkKeys } from '../tools/check-data.mjs'

test('check-data: the bundled data files pass', () => {
  assert.deepEqual(checkAll(), [])
})

test('check-data: catches broken, empty and half-built files', () => {
  const rule = { file: 'x.json', keys: { v: 'number', mods: ['array', 3] } }
  assert.match(checkText(rule, '{oops')[0], /not valid JSON/)
  assert.match(checkText(rule, '{"v":1}')[0], /"mods" is missing/)
  assert.match(checkText(rule, '{"v":"1","mods":[1,2,3]}')[0], /should be number/)
  assert.match(checkText(rule, '{"v":1,"mods":[1]}')[0], /has 1, expected at least 3/)
  assert.deepEqual(checkText(rule, '{"v":1,"mods":[1,2,3]}'), [])
  assert.match(checkText({ file: 'a.ndjson', lines: 2 }, '{"a":1}\nnope\n').join(' '), /line 2 isn't valid JSON/)
  assert.match(checkText({ file: 'l.json', array: 1, item: { query: 'any' } }, '[{"x":1}]')[0], /"query" is missing/)
  assert.match(checkKeys('y', [], {})[0], /expected an object/)
})
