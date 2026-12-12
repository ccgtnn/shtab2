import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { expect, it, vi } from 'vitest'
import type { Weight } from '../modules/weight'
import WeightChart from './WeightChart.vue'

const measurements = vi.hoisted(() => ({ value: [] as Weight[] }))
vi.mock('./history', () => ({ measurements }))

it.each([
  [74900, 76500],
  [74900, 74900],
  [74999, 75000],
  [1, Number.MAX_SAFE_INTEGER],
  [Number.MAX_SAFE_INTEGER - 1, Number.MAX_SAFE_INTEGER],
])('шкала веса вмещает диапазон %i–%i г', async (min, max) => {
  measurements.value = [min, max].map((grams, i) => ({
    id: crypto.randomUUID(), date: '2026-12-0' + (i + 1), grams,
  }))
  const html = await renderToString(h(WeightChart, { end: '2026-12-02', period: 7 }))
  expect(html).not.toMatch(/NaN|Infinity|undefined/)
  const labels = [...html.matchAll(/<text x="0"[^>]*>([^<]+)<\/text>/g)]
  expect(labels).toHaveLength(3)
  for (const [, label] of labels) expect(Number.isFinite(Number(label!.replace(',', '.')))).toBe(true)

  const points = [...html.matchAll(/<circle cx="([^"]+)" cy="([^"]+)"/g)]
  expect(points).toHaveLength(2)
  for (const [, x, y] of points) {
    expect(Number(x)).toBeGreaterThanOrEqual(33)
    expect(Number(x)).toBeLessThanOrEqual(307)
    expect(Number(y)).toBeGreaterThanOrEqual(8)
    expect(Number(y)).toBeLessThanOrEqual(148)
  }
  if (min !== max) expect(Number(points[0]![2])).toBeGreaterThan(Number(points[1]![2]))
})
