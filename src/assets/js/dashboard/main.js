// Entry point: owns dashboard state and connects data, charts and view.
import * as data from './data.js'
import * as view from './view.js'
import { breakdownOptions, destroyChart, renderChart, trendOptions } from './charts.js'
import { enhanceSidebar } from './shell.js'
import { DAY, debounce, formatDate, formatNumber, makeMoney, toIso } from './utils.js'

const $ = (id) => document.getElementById(id)
const root = $('dashboard')

const state = {
  data: null,
  money: null,
  preset: '30',
  custom: { from: '', to: '' },
  table: { search: '', status: '', key: 'date', direction: 'desc', page: 1, size: 10 },
  inRange: [],
}

/** `?data=other.json` selects another same-origin file or endpoint. */
function sourceUrl() {
  const override = new URLSearchParams(window.location.search).get('data')
  const url = new URL(override || root.dataset.source, window.location.href)
  return url.origin === window.location.origin ? url.href : root.dataset.source
}

function setView(name) {
  root.setAttribute('aria-busy', String(name === 'loading'))
  root.querySelectorAll('[data-view]').forEach((el) => el.classList.toggle('d-none', el.dataset.view !== name))
  $('filters').disabled = name !== 'ready'
}

async function load() {
  setView('loading')
  try {
    state.data = await data.loadData(sourceUrl())
    state.money = makeMoney(state.data.meta.currency)
    if (state.data.first === null) return setView('empty')
    for (const input of [$('date-from'), $('date-to')]) {
      input.min = toIso(state.data.first)
      input.max = toIso(state.data.last)
    }
    $('data-asof').textContent = `Data through ${formatDate(state.data.last)}`
    setView('ready')
    renderDashboard()
  } catch (error) {
    console.error(error)
    $('error-message').textContent = error.message || 'Something went wrong.'
    setView('error')
  }
}

function renderDashboard() {
  const { data: source, money } = state
  const range = data.resolveRange(state.preset, source, state.custom)
  const previous = data.previousRange(range, source)
  state.inRange = data.within(source.orders, range)
  const traffic = data.within(source.traffic, range)
  const buckets = data.buildBuckets(range)
  const points = data.series(buckets, state.inRange, traffic)

  let previousSummary = null
  let previousPoints = null
  if (previous) {
    const orders = data.within(source.orders, previous)
    const sessions = data.within(source.traffic, previous)
    const offset = range.start - previous.start
    previousSummary = data.summarise(orders, sessions)
    previousPoints = data.series(
      buckets.map((b) => ({ ...b, start: b.start - offset, end: b.end - offset })), orders, sessions,
    )
  }

  const period = `${formatDate(range.start)} – ${formatDate(range.end)}`
  $('period-label').textContent = period
  view.renderKpis($('kpis'), data.summarise(state.inRange, traffic), previousSummary, points, money)

  const unit = data.granularityFor(range)
  $('trend-subtitle').textContent = `Paid revenue per ${unit}`
  view.renderDataTable($('trend-table'), ['Period starting', 'Revenue', ...(previousPoints ? ['Previous period'] : [])],
    points.map((p, i) => [formatDate(p.start), money.full(p.revenue),
      ...(previousPoints ? [money.full(previousPoints[i].revenue)] : [])]))
  drawChart('trend-chart', points.some((p) => p.revenue), () => trendOptions(points, previousPoints, money))

  for (const [key, name] of [['category', 'Category'], ['channel', 'Channel']]) {
    const rows = data.revenueBy(state.inRange, key)
    view.renderDataTable($(`${key}-table`), [name, 'Revenue'], rows.map((r) => [r.name, money.full(r.value)]))
    drawChart(`${key}-chart`, rows.some((r) => r.value), () => breakdownOptions(rows, money))
  }

  state.table.page = 1
  renderTable()
  $('announcer').textContent = `Dashboard updated for ${period}: ${formatNumber(state.inRange.length)} orders.`
}

function drawChart(id, hasData, options) {
  const element = $(id)
  element.nextElementSibling.classList.toggle('d-none', hasData) // empty message
  element.classList.toggle('d-none', !hasData)
  if (hasData) renderChart(element, options())
  else destroyChart(element)
}

function renderTable() {
  const rows = data.queryOrders(state.inRange, state.table)
  const result = data.paginate(rows, state.table.page, state.table.size)
  state.table.page = result.page

  view.renderRows($('order-rows'), result.rows, state.money)
  view.renderPagination($('pagination'), result.page, result.pages)
  $('table-wrap').classList.toggle('d-none', !result.total)
  $('table-footer').classList.toggle('d-none', !result.total)
  $('table-empty').classList.toggle('d-none', Boolean(result.total))
  $('table-summary').textContent = result.total
    ? `Showing ${result.from + 1}–${result.from + result.rows.length} of ${formatNumber(result.total)} orders`
    : 'No orders match'

  document.querySelectorAll('th[data-sort]').forEach((th) => {
    const active = th.dataset.sort === state.table.key
    th.setAttribute('aria-sort', active ? `${state.table.direction}ending` : 'none')
  })
  $('sort-select').value = `${state.table.key}:${state.table.direction}`
}

function updateTable(changes) {
  Object.assign(state.table, { page: 1 }, changes)
  renderTable()
}

function bindDateFilters() {
  const form = $('date-form')
  form.addEventListener('change', (event) => {
    if (event.target.name !== 'range') return
    const custom = event.target.value === 'custom'
    $('custom-range').classList.toggle('d-none', !custom)
    $('date-error').textContent = ''
    if (custom) {
      // Start from the period currently on screen.
      const range = data.resolveRange(state.preset, state.data, state.custom)
      $('date-from').value = toIso(Math.max(range.start, state.data.first, state.data.last - 3650 * DAY))
      $('date-to').value = toIso(range.end)
      return
    }
    state.preset = event.target.value
    renderDashboard()
  })
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    const from = $('date-from')
    const to = $('date-to')
    let message = ''
    if (!from.value || !to.value) message = 'Choose both a start and an end date.'
    else if (from.value > to.value) message = 'The start date must be on or before the end date.'
    else if (from.value < from.min || to.value > to.max) {
      message = `Choose dates between ${formatDate(state.data.first)} and ${formatDate(state.data.last)}.`
    }
    $('date-error').textContent = message
    for (const input of [from, to]) input.classList.toggle('is-invalid', Boolean(message))
    if (message) return
    state.preset = 'custom'
    state.custom = { from: from.value, to: to.value }
    renderDashboard()
  })
}

function bindTable() {
  const search = debounce((value) => updateTable({ search: value }), 180)
  $('search').addEventListener('input', (e) => search(e.target.value))
  $('status-filter').addEventListener('change', (e) => updateTable({ status: e.target.value }))
  $('page-size').addEventListener('change', (e) => updateTable({ size: Number(e.target.value) }))
  $('sort-select').addEventListener('change', (e) => {
    const [key, direction] = e.target.value.split(':')
    updateTable({ key, direction })
  })
  document.querySelectorAll('th[data-sort]').forEach((th) => {
    th.querySelector('button').addEventListener('click', () => {
      const key = th.dataset.sort
      const flip = state.table.direction === 'asc' ? 'desc' : 'asc'
      const initial = ['date', 'amount'].includes(key) ? 'desc' : 'asc'
      updateTable({ key, direction: state.table.key === key ? flip : initial })
    })
  })
  $('pagination').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-page]')
    if (!button) return
    state.table.page = Number(button.dataset.page)
    renderTable()
    $('pagination').querySelector('[aria-current]')?.focus()
  })
  $('clear-filters').addEventListener('click', () => {
    $('search').value = ''
    $('status-filter').value = ''
    updateTable({ search: '', status: '' })
    $('search').focus()
  })
}

enhanceSidebar()
bindDateFilters()
bindTable()
$('retry').addEventListener('click', load)
// Re-colour charts when the theme changes.
new MutationObserver(() => state.data?.first != null && !root.querySelector('[data-view="ready"].d-none') && recolour())
  .observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] })

function recolour() {
  const { page } = state.table
  renderDashboard()
  state.table.page = page
  renderTable()
}

load()
