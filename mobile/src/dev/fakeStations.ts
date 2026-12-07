import type { Station } from '@ev-flow/core/types/station'

/**
 * 전국 확대 대비 성능 측정용 가짜 충전소. 개발 빌드(__DEV__)에서 EXPO_PUBLIC_FAKE_STATIONS에 개수를 넣으면 실제 목록 뒤에 붙임
 * 스토어 빌드는 __DEV__가 false라 값이 있어도 붙지 않음. 가짜 충전소를 누르면 상세가 없어 오류 화면이 뜸
 */
export const FAKE_STATION_COUNT = __DEV__
  ? Math.max(0, Number(process.env.EXPO_PUBLIC_FAKE_STATIONS) || 0)
  : 0

/**
 * 충전소가 몰리는 도시 (위도, 경도, 퍼짐 정도(도), 비중)
 * 실제처럼 도시에 몰리고 그 밖은 듬성듬성하게 해서, 도심 확대 · 전국 축소 두 경우를 함께 잼
 */
const CITIES: [number, number, number, number][] = [
  [37.55, 126.98, 0.12, 30], // 서울
  [37.45, 126.9, 0.25, 20], // 경기 서부 · 인천
  [37.4, 127.2, 0.25, 15], // 경기 동부
  [35.16, 129.06, 0.1, 8], // 부산
  [35.87, 128.6, 0.08, 6], // 대구
  [35.16, 126.85, 0.07, 5], // 광주
  [36.35, 127.38, 0.07, 5], // 대전
  [35.54, 129.31, 0.07, 3], // 울산
  [33.4, 126.55, 0.2, 3], // 제주
  [36.3, 127.8, 1.2, 5], // 그 밖 전국
]

/** 같은 개수면 늘 같은 배치가 나오게 하는 난수 (mulberry32) */
function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 정규분포 난수 (Box-Muller). 도시 가운데에 몰리게 함 */
function gaussian(random: () => number) {
  return Math.sqrt(-2 * Math.log(random() || 1e-9)) * Math.cos(2 * Math.PI * random())
}

const CONGESTIONS: Station['congestion'][] = ['low', 'medium', 'high', 'unknown', 'unavailable']

/** 가짜 충전소 count개를 만듦. 화면 · 마커에 쓰는 값만 채우고 나머지는 빈 값 */
export function makeFakeStations(count: number): Station[] {
  const random = createRandom(count)
  const totalWeight = CITIES.reduce((sum, city) => sum + city[3], 0)
  return Array.from({ length: count }, (_, index) => {
    // 비중에 따라 도시 하나를 고름
    let pick = random() * totalWeight
    const city = CITIES.find((candidate) => (pick -= candidate[3]) < 0) ?? CITIES[0]
    const total = 1 + Math.floor(random() * 12)
    const station: Station = {
      stationId: `FAKE-${index}`,
      name: `가짜 충전소 ${index}`,
      address: '',
      lat: city[0] + gaussian(random) * city[2],
      lng: city[1] + gaussian(random) * city[2],
      operator: '',
      totalChargers: total,
      availableChargers: Math.floor(random() * (total + 1)),
      slowChargerCount: 0,
      midChargerCount: 0,
      congestion: CONGESTIONS[Math.floor(random() * CONGESTIONS.length)],
      dataQuality: 'normal',
      chargers: [],
      predictions: [],
      predictionAvailable: false,
    }
    return station
  })
}
