// Pure data layer: loading, validation, filtering and aggregation (no DOM access).
import { DAY, toTime, toIso, formatDate } from './utils.js'

const ORDER_FIELDS = ['id', 'date', 'customer', 'product', 'category', 'channel', 'region', 'status']

export async function loadData(url, { timeout = 10000 } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(url, { signal: controller.signal, cache: 'no-cache' })
    if (!response.ok) throw new Error(`The server returned ${response.status} for ${url}.`)
    return normalise(await response.json())
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('The request timed out.')
    if (error instanceof SyntaxError) throw new Error('The data file is not valid JSON.')
    throw error
  } finally {
    clearTimeout(timer)
  }
}

const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toTime(value))

function normalise(raw) {
  if (!raw || !Array.isArray(raw.orders) || !Array.isArray(raw.traffic)) {
    throw new Error('The data file needs "orders" and "traffic" arrays.')
  }
  const orders = raw.orders.map((order, index) => {
    const valid = order && isDate(order.date) && Number.isFinite(order.amount) &&
      ORDER_FIELDS.every((field) => typeof order[field] === 'string')
    if (!valid) throw new Error(`Order #${index + 1} has missing or invalid fields.`)
    return { ...order, time: toTime(order.date) }
  })
  const traffic = raw.traffic.map((row, index) => {
    if (!row || !isDate(row.date) || !Number.isFinite(row.sessions)) {
      throw new Error(`Traffic row #${index + 1} is invalid.`)
    }
    return { time: toTime(row.date), sessions: row.sessions }
  })
  const times = [...orders, ...traffic].map((row) => row.time)
  return {
    meta: { currency: 'USD', company: '', ...raw.meta },
    orders,
    traffic,
    first: times.length ? Math.min(...times) : null,
    last: times.length ? Math.max(...times) : null,
  }
}

/** Resolve a preset ("30", "all") or custom dates into an inclusive range. */
export function resolveRange(preset, data, custom) {
  if (preset === 'custom') return { start: toTime(custom.from), end: toTime(custom.to) }
  if (preset === 'all') return { start: data.first, end: data.last }
  return { start: data.last - (Number(preset) - 1) * DAY, end: data.last }
}

/** The equal-length period immediately before `range`, or null if data doesn't cover it. */
export function previousRange({ start, end }, data) {
  const length = end - start + DAY
  const previous = { start: start - length, end: start - DAY }
  return previous.start >= data.first ? previous : null
}

export const within = (rows, { start, end }) => rows.filter((row) => row.time >= start && row.time <= end)

const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0)

export function summarise(orders, traffic) {
  const paid = orders.filter((order) => order.status === 'Paid')
  const revenue = sum(paid, 'amount')
  const sessions = sum(traffic, 'sessions')
  return {
    revenue,
    orders: paid.length,
    average: paid.length ? revenue / paid.length : 0,
    conversion: sessions ? (orders.length / sessions) * 100 : 0,
  }
}

export const change = (current, previous) =>
  previous ? ((current - previous) / previous) * 100 : null

export const granularityFor = ({ start, end }) => {
  const days = (end - start) / DAY + 1
  if (days <= 45) return 'day'
  return days <= 190 ? 'week' : 'month'
}

/** Split a range into labelled buckets; weeks are counted back from the range end. */
export function buildBuckets({ start, end }, unit = granularityFor({ start, end })) {
  const buckets = []
  if (unit === 'month') {
    for (let cursor = start; cursor <= end;) {
      const date = new Date(cursor)
      const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
      buckets.push({ start: cursor, end: Math.min(next - DAY, end), label: formatDate(cursor, 'month') })
      cursor = next
    }
    return buckets
  }
  const step = (unit === 'week' ? 7 : 1) * DAY
  for (let to = end; to >= start; to -= step) {
    const from = Math.max(to - step + DAY, start)
    buckets.unshift({ start: from, end: to, label: formatDate(from, 'day') })
  }
  return buckets
}

/** Aggregate each bucket in one pass over the rows. */
export function series(buckets, orders, traffic) {
  return buckets.map((bucket) => ({
    ...bucket,
    id: toIso(bucket.start),
    ...summarise(within(orders, bucket), within(traffic, bucket)),
  }))
}

export function revenueBy(orders, key) {
  const totals = new Map()
  orders.forEach((order) => {
    if (!totals.has(order[key])) totals.set(order[key], 0)
    if (order.status === 'Paid') totals.set(order[key], totals.get(order[key]) + order.amount)
  })
  return [...totals].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
}

export function queryOrders(orders, { search = '', status = '', key = 'date', direction = 'desc' }) {
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const sign = direction === 'asc' ? 1 : -1
  return orders
    .filter((order) => {
      if (status && order.status !== status) return false
      const text = `${order.id} ${order.customer} ${order.product} ${order.channel} ${order.region}`.toLowerCase()
      return terms.every((term) => text.includes(term))
    })
    .sort((a, b) => {
      const result = typeof a[key] === 'number'
        ? a[key] - b[key]
        : String(a[key]).localeCompare(String(b[key]))
      return (result || a.id.localeCompare(b.id)) * sign
    })
}

export function paginate(rows, page, size) {
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const current = Math.min(Math.max(1, page), pages)
  const from = (current - 1) * size
  return { rows: rows.slice(from, from + size), page: current, pages, from, total: rows.length }
}
