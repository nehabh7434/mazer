import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as d from '../src/assets/js/dashboard/data.js'
import { toTime, escapeHtml } from '../src/assets/js/dashboard/utils.js'

const raw = JSON.parse(readFileSync(new URL('../src/static/data.json', import.meta.url)))
const respond = (body, ok = true) => async () => ({ ok, status: ok ? 200 : 404, json: async () => body })
globalThis.fetch = respond(raw)
const data = await d.loadData('data.json')

test('chart buckets and breakdowns add up to the KPI revenue', () => {
  for (const preset of ['7', '30', '90', '365', 'all']) {
    const range = d.resolveRange(preset, data)
    const orders = d.within(data.orders, range)
    const traffic = d.within(data.traffic, range)
    const total = d.summarise(orders, traffic).revenue
    const add = (rows, key) => rows.reduce((s, r) => s + r[key], 0)
    assert.equal(add(d.series(d.buildBuckets(range), orders, traffic), 'revenue'), total, preset)
    assert.equal(add(d.revenueBy(orders, 'category'), 'value'), total)
    assert.equal(add(d.revenueBy(orders, 'channel'), 'value'), total)
  }
})

test('presets are inclusive and previous periods require full coverage', () => {
  const range = d.resolveRange('30', data)
  assert.equal((range.end - range.start) / 864e5, 29)
  assert.equal(d.previousRange(range, data).end, range.start - 864e5)
  assert.ok(d.previousRange(d.resolveRange('365', data), data))
  assert.equal(d.previousRange(d.resolveRange('all', data), data), null)
})

test('search, status filter, sorting and pagination', () => {
  const rows = d.queryOrders(data.orders, { search: 'ASTER pro', status: 'Paid', key: 'amount', direction: 'asc' })
  assert.ok(rows.length)
  assert.ok(rows.every((r) => r.status === 'Paid' && r.customer === 'Aster Labs'))
  assert.ok(rows.every((r, i) => !i || rows[i - 1].amount <= r.amount))
  const page = d.paginate(rows, 999, 10)
  assert.equal(page.page, page.pages)
  assert.equal(d.paginate([], 3, 10).page, 1)
})

test('empty data and zero baselines', () => {
  assert.deepEqual(d.summarise([], []), { revenue: 0, orders: 0, average: 0, conversion: 0 })
  assert.equal(d.change(5, 0), null)
  assert.equal(escapeHtml('<img src=x>'), '&lt;img src=x&gt;')
  assert.equal(toTime('2026-11-30') > 0, true)
})

test('bad responses are rejected with readable errors', async () => {
  globalThis.fetch = respond({}, false)
  await assert.rejects(d.loadData('x.json'), /404/)
  globalThis.fetch = respond({ orders: [] })
  await assert.rejects(d.loadData('x.json'), /traffic/)
  globalThis.fetch = respond({ orders: [{ date: 'nope' }], traffic: [] })
  await assert.rejects(d.loadData('x.json'), /Order #1/)
})
