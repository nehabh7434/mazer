export const DAY = 864e5

export const toTime = (iso) => Date.parse(`${iso}T00:00:00Z`)
export const toIso = (time) => new Date(time).toISOString().slice(0, 10)

const dateFormats = {
  full: { day: 'numeric', month: 'short', year: 'numeric' },
  day: { day: 'numeric', month: 'short' },
  month: { month: 'short', year: '2-digit' },
}
export const formatDate = (time, style = 'full') =>
  new Intl.DateTimeFormat('en-US', { ...dateFormats[style], timeZone: 'UTC' }).format(time)

export const makeMoney = (currency) => {
  const make = (options) => new Intl.NumberFormat('en-US', { style: 'currency', currency, ...options })
  const full = make({ maximumFractionDigits: 0 })
  const compact = make({ notation: 'compact', maximumFractionDigits: 1 })
  return { full: (v) => full.format(v), compact: (v) => compact.format(v) }
}

export const formatNumber = (v) => new Intl.NumberFormat('en-US').format(v)

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => entities[c])

export const debounce = (fn, wait = 200) => {
  let timer
  return (...args) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), wait)
  }
}
