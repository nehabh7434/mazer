// DOM rendering. Every value shown comes from the data passed in.
import { escapeHtml, formatDate, formatNumber } from './utils.js'
import { change } from './data.js'

const KPIS = [
  { key: 'revenue', label: 'Net revenue', icon: 'bi-cash-stack', format: (v, money) => money.full(v) },
  { key: 'orders', label: 'Paid orders', icon: 'bi-bag-check', format: (v) => formatNumber(v) },
  { key: 'average', label: 'Average order value', icon: 'bi-receipt', format: (v, money) => money.full(v) },
  { key: 'conversion', label: 'Conversion rate', icon: 'bi-bullseye', format: (v) => `${v.toFixed(2)}%` },
]

const STATUS = {
  Paid: ['success', 'bi-check-circle-fill'],
  Pending: ['warning', 'bi-clock-fill'],
  Refunded: ['danger', 'bi-arrow-counterclockwise'],
}

function sparkline(values) {
  if (values.length < 2) return ''
  const max = Math.max(...values, 1)
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${30 - (v / max) * 28}`).join(' ')
  return `<svg class="an-spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
    <polyline points="${points}" /></svg>`
}

function delta(current, previous) {
  const value = previous ? change(current, previous) : null
  if (value === null) return '<span class="an-delta">No earlier data to compare</span>'
  const rounded = Math.round(value * 10) / 10
  const [tone, icon] = rounded > 0 ? ['up', 'bi-arrow-up-right'] : rounded < 0 ? ['down', 'bi-arrow-down-right'] : ['', 'bi-dash']
  return `<span class="an-delta ${tone}"><i class="bi ${icon}" aria-hidden="true"></i>
    <strong>${rounded > 0 ? '+' : ''}${rounded.toFixed(1)}%</strong> vs previous period</span>`
}

export function renderKpis(container, current, previous, points, money) {
  container.innerHTML = KPIS.map(({ key, label, icon, format }) => `
    <div class="col-12 col-sm-6 col-xxl-3">
      <article class="card an-card an-kpi h-100">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start">
            <h2 class="an-label">${label}</h2>
            <span class="an-icon"><i class="bi ${icon}" aria-hidden="true"></i></span>
          </div>
          <p class="an-value" data-kpi="${key}">${format(current[key], money)}</p>
          ${delta(current[key], previous?.[key])}
          ${sparkline(points.map((p) => p[key]))}
        </div>
      </article>
    </div>`).join('')
}

export function renderDataTable(table, headings, rows) {
  table.querySelector('thead').innerHTML = `<tr>${headings.map((h) => `<th scope="col">${h}</th>`).join('')}</tr>`
  table.querySelector('tbody').innerHTML = rows
    .map(([first, ...rest]) => `<tr><th scope="row">${escapeHtml(first)}</th>${rest.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
    .join('')
}

export function renderRows(body, rows, money) {
  const cell = (label, content, extra = '') => `<td data-label="${label}" class="${extra}">${content}</td>`
  body.innerHTML = rows.map((order) => {
    const [tone, icon] = STATUS[order.status] ?? ['secondary', 'bi-question-circle']
    return `<tr>
      <th scope="row" data-label="Order">${escapeHtml(order.id)}</th>
      ${cell('Date', formatDate(order.time))}
      ${cell('Customer', escapeHtml(order.customer), 'fw-semibold')}
      ${cell('Product', escapeHtml(order.product))}
      ${cell('Channel', escapeHtml(order.channel))}
      ${cell('Status', `<span class="badge rounded-pill an-status an-status-${tone}"><i class="bi ${icon}" aria-hidden="true"></i> ${escapeHtml(order.status)}</span>`)}
      ${cell('Amount', money.full(order.amount), 'text-md-end an-num')}
    </tr>`
  }).join('')
}

export function renderPagination(list, page, pages) {
  const numbers = [...new Set([1, page - 1, page, page + 1, pages])]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b)
  const item = (target, content, { disabled, active, label } = {}) => `
    <li class="page-item ${disabled ? 'disabled' : ''} ${active ? 'active' : ''}">
      <button type="button" class="page-link" data-page="${target}" ${disabled ? 'disabled' : ''}
        ${active ? 'aria-current="page"' : ''} aria-label="${label ?? `Page ${target}`}">${content}</button>
    </li>`
  let last = 0
  const links = numbers.map((n) => {
    const gap = n - last > 1 ? '<li class="page-item disabled" aria-hidden="true"><span class="page-link">…</span></li>' : ''
    last = n
    return gap + item(n, n, { active: n === page })
  })
  list.innerHTML = item(page - 1, '<i class="bi bi-chevron-left" aria-hidden="true"></i>', { disabled: page === 1, label: 'Previous page' }) +
    links.join('') +
    item(page + 1, '<i class="bi bi-chevron-right" aria-hidden="true"></i>', { disabled: page === pages, label: 'Next page' })
}
