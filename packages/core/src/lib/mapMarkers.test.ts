import { describe, expect, it } from 'vitest'
import {
  isDotStation,
  isHiddenZoom,
  isInView,
  planMarkers,
  toMarkerKey,
  toViewBounds,
  toZIndex,
} from './mapMarkers'
import type { Station } from '../types/station'

function station(overrides: Partial<Station> = {}): Station {
  return {
    stationId: 'S1',
    name: '충전소',
    lat: 37.55,
    lng: 126.9,
    availableChargers: 1,
    totalChargers: 2,
    congestion: 'medium',
    // 기본은 서울(마포 밖) 충전소. 마포는 테스트에서 따로 켬
    predictionAvailable: false,
    ...overrides,
  } as Station
}

describe('isHiddenZoom', () => {
  it('줌 11 이하면 숨김, 12부터 보임', () => {
    expect(isHiddenZoom(11)).toBe(true)
    expect(isHiddenZoom(12)).toBe(false)
  })
})

describe('isDotStation', () => {
  it('줌 13 이하는 지역과 상관없이 점, 14부터 숫자', () => {
    expect(isDotStation(13, false)).toBe(true)
    expect(isDotStation(14, false)).toBe(false)
  })

  it('점 구간에서도 추천 충전소는 숫자', () => {
    expect(isDotStation(12, true)).toBe(false)
  })
})

describe('toZIndex', () => {
  it('추천만 위로 올리고 나머지는 지역과 상관없이 같은 순서', () => {
    expect(toZIndex(true)).toBeGreaterThan(toZIndex(false))
  })
})

describe('toMarkerKey', () => {
  it('대수 · 혼잡도 · 추천 여부가 같으면 이름 · 좌표가 달라도 같은 키', () => {
    expect(toMarkerKey(station(), false)).toBe(
      toMarkerKey(station({ name: '다른 이름', lat: 37.6 }), false),
    )
  })

  it('대수 · 혼잡도 · 추천 여부 중 하나라도 바뀌면 다른 키', () => {
    const key = toMarkerKey(station(), false)
    expect(toMarkerKey(station({ availableChargers: 2 }), false)).not.toBe(key)
    expect(toMarkerKey(station({ congestion: 'high' }), false)).not.toBe(key)
    expect(toMarkerKey(station(), true)).not.toBe(key)
  })
})

describe('toViewBounds · isInView', () => {
  it('화면 범위에 위아래 · 좌우 30%씩 여유를 더함', () => {
    expect(toViewBounds({ lat: 37, lng: 126 }, { lat: 38, lng: 127 })).toEqual({
      south: 36.7,
      west: 125.7,
      north: 38.3,
      east: 127.3,
    })
  })

  it('여유 비율을 넘기면 그만큼 더함 (앱 50%)', () => {
    expect(toViewBounds({ lat: 37, lng: 126 }, { lat: 38, lng: 127 }, 0.5)).toEqual({
      south: 36.5,
      west: 125.5,
      north: 38.5,
      east: 127.5,
    })
  })

  it('여유 범위 안(경계 포함)이면 안, 밖이면 밖', () => {
    const view = { south: 37, west: 126, north: 38, east: 127 }
    expect(isInView(station({ lat: 37, lng: 127 }), view)).toBe(true)
    expect(isInView(station({ lat: 38.01, lng: 126.5 }), view)).toBe(false)
    expect(isInView(station({ lat: 37.5, lng: 125.99 }), view)).toBe(false)
  })
})

describe('planMarkers', () => {
  const center = { lat: 37.55, lng: 126.9 }
  /** 가운데에서 동쪽으로 i × 0.001도씩 떨어진 충전소 n개 */
  const line = (n: number, overrides: Partial<Station> = {}) =>
    Array.from({ length: n }, (_, i) =>
      station({ stationId: `S${i}`, lng: center.lng + i * 0.001, ...overrides }),
    )
  const base = { zoom: 15, center, isDot: () => false, isPinned: () => false }

  it('상한 안이면 줌 기준대로만 숫자 · 점을 나눔', () => {
    const stations = line(4)
    const plan = planMarkers(stations, { ...base, isDot: (s) => s.stationId === 'S3' })
    expect(plan.numbers.map((s) => s.stationId)).toEqual(['S0', 'S1', 'S2'])
    expect(plan.dots.map((s) => s.stationId)).toEqual(['S3'])
    expect(plan.clusters).toEqual([])
  })

  it('숫자가 넘치면 가운데에서 가까운 순으로 남기고 나머지는 점', () => {
    const plan = planMarkers(line(5), { ...base, maxNumbers: 2 })
    expect(plan.numbers.map((s) => s.stationId)).toEqual(['S0', 'S1'])
    expect(plan.dots.map((s) => s.stationId)).toEqual(['S2', 'S3', 'S4'])
  })

  it('숫자가 넘치면 늘 숫자(추천)를 먼저 남기고, 마포라고 앞세우지 않음', () => {
    const stations = [
      ...line(3),
      station({ stationId: 'MAPO', lng: center.lng + 0.5, predictionAvailable: true }),
      station({ stationId: 'PICK', lng: center.lng + 0.9 }),
    ]
    const plan = planMarkers(stations, {
      ...base,
      maxNumbers: 2,
      isPinned: (s) => s.stationId === 'PICK',
    })
    // 추천 다음은 마포가 아니라 가운데에서 가까운 S0
    expect(plan.numbers.map((s) => s.stationId)).toEqual(['PICK', 'S0'])
  })

  it('점 구간이어도 늘 숫자인 충전소는 숫자', () => {
    const plan = planMarkers(line(2), {
      ...base,
      isDot: () => true,
      isPinned: (s) => s.stationId === 'S1',
    })
    expect(plan.numbers.map((s) => s.stationId)).toEqual(['S1'])
    expect(plan.dots.map((s) => s.stationId)).toEqual(['S0'])
  })

  it('점이 넘치면 같은 격자 칸끼리 묶고, 혼자인 칸은 점으로 둠', () => {
    // 줌 10이면 칸 한 변이 경도 약 0.18도라 0.001도 간격 3곳은 한 칸, 멀리 떨어진 1곳은 혼자
    const near = line(3)
    const far = station({ stationId: 'FAR', lat: 35.1, lng: 129.0 })
    const plan = planMarkers([...near, far], {
      ...base,
      zoom: 10,
      isDot: () => true,
      maxDots: 2,
    })
    expect(plan.dots.map((s) => s.stationId)).toEqual(['FAR'])
    expect(plan.clusters).toHaveLength(1)
    expect(plan.clusters[0].count).toBe(3)
    expect(plan.clusters[0].lng).toBeCloseTo(center.lng + 0.001)
  })

  it('같은 줌 · 같은 칸이면 묶음 ID가 같음 (지도를 끌어도 마커를 다시 만들지 않음)', () => {
    const options = { ...base, zoom: 10, isDot: () => true, maxDots: 0 }
    const first = planMarkers(line(3), options)
    const moved = planMarkers(line(3), { ...options, center: { lat: 37.6, lng: 127.0 } })
    expect(moved.clusters[0].id).toBe(first.clusters[0].id)
  })
})
