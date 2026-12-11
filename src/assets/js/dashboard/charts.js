// ApexCharts wrappers. Colours come from CSS custom properties so charts follow the theme.
import ApexCharts from 'apexcharts/dist/apexcharts.common.js'

const css = (name) => getComputedStyle(document.body).getPropertyValue(name).trim()
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function base(type, height) {
  return {
    chart: {
      type, height,
      fontFamily: 'Nunito, system-ui, sans-serif',
      foreColor: css('--an-muted'),
      background: 'transparent',
      toolbar: { show: false },
      zoom: { enabled: false },
      animations: { enabled: !reducedMotion() },
      redrawOnParentResize: true,
    },
    theme: { mode: document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light' },
    grid: { borderColor: css('--an-border'), strokeDashArray: 4 },
    dataLabels: { enabled: false },
  }
}

export function trendOptions(points, previous, money) {
  const series = [{ name: 'This period', data: points.map((p) => p.revenue) }]
  if (previous) series.push({ name: 'Previous period', data: previous.map((p) => p.revenue) })
  return {
    ...base('area', 300),
    series,
    colors: [css('--an-accent'), css('--an-compare')],
    stroke: { width: 2, curve: 'straight', dashArray: [0, 5] },
    fill: { type: 'solid', opacity: [0.12, 0] },
    markers: { size: points.length === 1 ? 5 : 0, hover: { size: 5 } },
    xaxis: {
      categories: points.map((p) => p.label),
      tickAmount: Math.min(points.length - 1, window.innerWidth < 576 ? 4 : 8) || undefined,
      labels: { rotate: 0, hideOverlappingLabels: true },
      axisBorder: { show: false },
      tooltip: { enabled: false },
    },
    yaxis: { min: 0, forceNiceScale: true, labels: { formatter: money.compact } },
    legend: { position: 'top', horizontalAlign: 'right' },
    tooltip: { shared: true, intersect: false, y: { formatter: money.full } },
  }
}

export function breakdownOptions(rows, money) {
  return {
    ...base('bar', Math.max(200, rows.length * 52)),
    series: [{ name: 'Revenue', data: rows.map((row) => row.value) }],
    colors: [css('--an-accent')],
    plotOptions: { bar: { horizontal: true, borderRadius: 4, borderRadiusApplication: 'end', barHeight: '48%' } },
    xaxis: { categories: rows.map((row) => row.name), labels: { formatter: money.compact }, tickAmount: 3 },
    yaxis: { labels: { maxWidth: 130 } },
    tooltip: { y: { formatter: money.full } },
  }
}

const instances = new Map()

export function renderChart(element, options) {
  const chart = instances.get(element)
  if (chart) return chart.updateOptions(options, true, !reducedMotion())
  const created = new ApexCharts(element, options)
  instances.set(element, created)
  return created.render()
}

export function destroyChart(element) {
  instances.get(element)?.destroy()
  instances.delete(element)
}
