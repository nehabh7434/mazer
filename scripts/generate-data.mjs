// Deterministic sample-data generator: `npm run data` rewrites src/static/data.json.
import { writeFileSync } from 'node:fs'

let seed = 42
const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647)
const pick = (pairs) => {
  let r = rand() * pairs.reduce((s, [, w]) => s + w, 0)
  return pairs.find(([, w]) => (r -= w) <= 0)?.[0] ?? pairs.at(-1)[0]
}

const products = [
  { name: 'Insights Starter', category: 'Subscriptions', price: 49 },
  { name: 'Insights Pro', category: 'Subscriptions', price: 129 },
  { name: 'Insights Enterprise', category: 'Subscriptions', price: 499 },
  { name: 'Data Connector', category: 'Add-ons', price: 39 },
  { name: 'Forecasting Module', category: 'Add-ons', price: 89 },
  { name: 'Onboarding Package', category: 'Services', price: 350 },
  { name: 'Team Training', category: 'Services', price: 240 },
]
const weights = [26, 24, 7, 17, 11, 7, 8]
const companies = ['Aster Labs', 'Bluepeak Foods', 'Cedar & Co', 'Dune Logistics', 'Everline Health',
  'Fernway Studio', 'Granite Works', 'Harbor Retail', 'Ivory Systems', 'Juniper Travel', 'Kite Mobility',
  'Lumen Energy', 'Marlow Legal', 'Nimbus Media', 'Orchard Bank', 'Pinecrest Schools', 'Quartz Design',
  'Riverton Auto', 'Solace Clinics', 'Tidewater Marine', 'Umber Coffee', 'Vantage Realty', 'Willow Pharma', 'Zephyr Air']

const orders = []
const traffic = []
const start = Date.UTC(2024, 11, 1)
const end = Date.UTC(2026, 10, 30)
const DAY = 864e5
let id = 10000
for (let t = start; t <= end; t += DAY) {
  const day = new Date(t)
  const date = day.toISOString().slice(0, 10)
  const growth = 1 + ((t - start) / (end - start)) * 0.7
  const weekend = [0, 6].includes(day.getUTCDay()) ? 0.55 : 1
  const season = 1 + 0.12 * Math.sin((day.getUTCMonth() / 12) * Math.PI * 2 - 1)
  const count = Math.round(3.4 * growth * weekend * season * (0.6 + rand() * 0.8))
  traffic.push({ date, sessions: Math.round((count / (0.022 + rand() * 0.012)) + rand() * 20) })
  for (let i = 0; i < count; i++) {
    const p = pick(products.map((item, k) => [item, weights[k]]))
    const quantity = pick([[1, 70], [2, 20], [3, 7], [5, 3]])
    const recent = (end - t) / DAY < 10
    orders.push({
      id: `NL-${++id}`,
      date,
      customer: companies[Math.floor(rand() * companies.length)],
      product: p.name,
      category: p.category,
      channel: pick([['Direct', 38], ['Organic search', 27], ['Partner', 20], ['Paid ads', 15]]),
      region: pick([['North America', 42], ['Europe', 31], ['Asia Pacific', 20], ['Latin America', 7]]),
      status: pick([['Paid', 90], ['Pending', recent ? 30 : 4], ['Refunded', 5]]),
      amount: p.price * quantity,
    })
  }
}
const meta = { company: 'Northline', currency: 'USD', note: 'Fictional sample data' }
writeFileSync(new URL('../src/static/data.json', import.meta.url), JSON.stringify({ meta, traffic, orders }))
console.log(`${orders.length} orders, ${traffic.length} days`)
