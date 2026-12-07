import type { LatLng } from '../types/geo'
import type { Station } from '../types/station'

/**
 * 지도 마커를 어떻게 그릴지 정하는 판단. 지도 SDK 없이 돌아서 웹 · 앱이 같이 씀
 * 줌 숫자는 웹 네이버 지도 JS API 기준. 앱 SDK는 같은 넓이가 보이는 줌이 다를 수 있어 옮길 때 다시 확인
 */

/**
 * 이 줌 이하에서는 숫자 대신 색 점으로 그림. 줌 13 ≈ 모바일 화면 가로 6km, 알약끼리 겹치기 시작함
 * 2026-12-07부터 마포도 다른 지역과 같은 기준 (예전엔 마포는 이 구간에서도 숫자). 추천만 숫자로 남김
 */
export const DOT_MAX_ZOOM = 13
/** 이 줌 이하에서는 마커를 숨김. 줌 11이면 서울 대부분이 화면에 들어와 1,600여 개를 모두 그리게 됨 */
export const HIDDEN_MAX_ZOOM = 11
/** 색 점을 누르면 이 줌으로 확대해 숫자 마커를 보여 줌 (지도 첫 화면과 같은 줌) */
export const DOT_TAP_ZOOM = 14

/** 추천 충전소 마커는 겹쳐도 다른 마커에 가리지 않게 가장 위로 */
const RECOMMENDED_Z_INDEX = 1

/** 화면 크기의 이 비율만큼 바깥까지 미리 그림 (기본값, 웹). 지도를 조금 끌 때 마커가 늦게 뜨지 않게 함 */
export const DEFAULT_VIEW_MARGIN_RATIO = 0.3

/** 너무 멀리 봐서 마커를 모두 숨기는 줌인지 */
export function isHiddenZoom(zoom: number) {
  return zoom <= HIDDEN_MAX_ZOOM
}

/** 숫자 마커 대신 색 점으로 그릴지. 지역과 상관없이 줌으로만 정하고, 추천은 점 구간에서도 숫자로 그림 */
export function isDotStation(zoom: number, isRecommended: boolean) {
  return zoom <= DOT_MAX_ZOOM && !isRecommended
}

/** 마커 겹침 순서. 추천 > 나머지 (지역과 상관없음) */
export function toZIndex(isRecommended: boolean) {
  return isRecommended ? RECOMMENDED_Z_INDEX : 0
}

/** 마커 모양을 정하는 값만 이어 붙인 키. 키가 같으면 아이콘을 다시 만들지 않음 */
export function toMarkerKey(station: Station, isRecommended: boolean) {
  return `${station.availableChargers}/${station.totalChargers}/${station.congestion}/${isRecommended}`
}

export type ViewBounds = { south: number; west: number; north: number; east: number }

/**
 * 화면의 남서 · 북동 모서리에 여유를 더한 위경도 범위
 * marginRatio는 위아래 · 좌우 각각에 더할 화면 크기 비율. 앱은 더 넓게(0.4) 미리 그림
 */
export function toViewBounds(
  southWest: LatLng,
  northEast: LatLng,
  marginRatio = DEFAULT_VIEW_MARGIN_RATIO,
): ViewBounds {
  const latMargin = (northEast.lat - southWest.lat) * marginRatio
  const lngMargin = (northEast.lng - southWest.lng) * marginRatio
  return {
    south: southWest.lat - latMargin,
    west: southWest.lng - lngMargin,
    north: northEast.lat + latMargin,
    east: northEast.lng + lngMargin,
  }
}

/** 충전소가 범위 안에 있는지 (경계 포함) */
export function isInView(station: Station, view: ViewBounds) {
  return (
    station.lat >= view.south &&
    station.lat <= view.north &&
    station.lng >= view.west &&
    station.lng <= view.east
  )
}

/**
 * 한 화면에 그리는 숫자 마커 상한. 넘으면 우선순위가 낮은 충전소는 점으로 그림
 * 숫자 마커는 앱은 그림 하나 · 웹은 HTML 요소 하나라, 전국으로 넓혀 도심을 볼 때 수백 개가 한 번에 생기면 끌 때 버벅임
 */
export const MAX_NUMBER_MARKERS = 300
/** 한 화면에 그리는 점 상한. 넘으면 격자 칸별로 묶어 개수 마커 하나로 그림 (전국을 멀리서 볼 때) */
export const MAX_DOT_MARKERS = 1500
/**
 * 묶는 격자 칸 한 변(화면 px, 웹 줌 기준. 폰에서는 거의 pt와 같음)
 * 64면 칸이 알약 폭과 비슷해 화면에 묶음이 70~80개 깔려 빽빽했음 → 128로 늘려 화면당 20개 안팎 (12/7 가짜 2만 곳 기준)
 */
export const CLUSTER_CELL_PX = 128
/**
 * 격자 위도 폭을 정할 때 쓰는 기준 위도 (대한민국 가운데쯤). 화면 가운데 위도를 쓰면 지도를 끌 때마다 칸이 바뀌어 고정함
 * 제주(33°) ~ 북쪽 끝(38.6°) 사이 칸 모양 차이는 7% 안팎이라 눈에 띄지 않음
 */
const CLUSTER_REFERENCE_LAT = 36

/** 격자 칸 하나에 모인 충전소 묶음. 위치는 들어간 충전소 위치의 평균 */
export type MarkerCluster = {
  /** 줌 · 칸 번호로 만든 ID. 같은 줌에서 지도를 끌어도 같은 칸이면 같은 ID라 마커를 다시 만들지 않음 */
  id: string
  lat: number
  lng: number
  count: number
}

/** 화면에 그릴 마커를 숫자 · 점 · 묶음으로 나눈 결과 */
export type MarkerPlan = {
  numbers: Station[]
  dots: Station[]
  clusters: MarkerCluster[]
}

export type PlanMarkersOptions = {
  /** 지금 줌 (웹 줌 정수 단계). 묶는 칸 크기를 정함 */
  zoom: number
  /** 화면 가운데. 숫자 마커가 넘칠 때 가운데에서 가까운 충전소를 남김 */
  center: LatLng
  /** 줌 기준으로 점으로 그릴 충전소인지 (isDotStation) */
  isDot: (station: Station) => boolean
  /** 상한과 상관없이 늘 숫자로 그릴 충전소인지 (추천 Top 3 등) */
  isPinned: (station: Station) => boolean
  maxNumbers?: number
  /** 점 상한. 웹은 캔버스 한 장에 점을 그려 많아도 괜찮아서 Infinity로 묶기를 끔 */
  maxDots?: number
}

/**
 * 화면 안 충전소를 숫자 · 점 · 묶음으로 나눔. 지도 SDK 없이 돌아서 웹 · 앱이 같이 씀
 * 1) 줌 기준(isDot)으로 숫자 · 점을 나눔
 * 2) 숫자가 상한을 넘으면 늘 숫자(추천) > 가운데에서 가까운 순으로 남기고, 나머지는 점으로 내림 (지역과 상관없음)
 * 3) 점이 상한을 넘으면 격자 칸별로 묶음. 칸에 하나뿐이면 점 그대로 둠
 */
export function planMarkers(stations: Station[], options: PlanMarkersOptions): MarkerPlan {
  const {
    zoom,
    center,
    isDot,
    isPinned,
    maxNumbers = MAX_NUMBER_MARKERS,
    maxDots = MAX_DOT_MARKERS,
  } = options
  let numbers: Station[] = []
  let dots: Station[] = []
  stations.forEach((station) => {
    // 늘 숫자인 충전소는 줌과 상관없이 숫자
    if (isPinned(station) || !isDot(station)) numbers.push(station)
    else dots.push(station)
  })

  // 숫자가 상한을 넘으면 우선순위대로 자르고 넘친 건 점으로 내림
  if (numbers.length > maxNumbers) {
    const sorted = [...numbers].sort((a, b) => compareNumberPriority(a, b, center, isPinned))
    numbers = sorted.slice(0, maxNumbers)
    dots = dots.concat(sorted.slice(maxNumbers))
  }

  // 점이 상한 안이면 묶지 않음
  if (dots.length <= maxDots) return { numbers, dots, clusters: [] }
  const grouped = groupByGrid(dots, zoom)
  return { numbers, dots: grouped.singles, clusters: grouped.clusters }
}

/** 숫자 마커로 남길 순서. 늘 숫자 > 가운데에서 가까운 순 (음수면 a가 앞) */
function compareNumberPriority(
  a: Station,
  b: Station,
  center: LatLng,
  isPinned: (station: Station) => boolean,
) {
  const pinned = Number(isPinned(b)) - Number(isPinned(a))
  // 늘 숫자인지가 다르면 그것만으로 정함
  if (pinned !== 0) return pinned
  return toDistanceScore(a, center) - toDistanceScore(b, center)
}

/** 가운데까지 거리 비교용 값. 경도 차는 위도에 따라 줄여 실제 거리 순서와 맞춤 (제곱근은 순서에 영향 없어 생략) */
function toDistanceScore(station: Station, center: LatLng) {
  const dLat = station.lat - center.lat
  const dLng = (station.lng - center.lng) * Math.cos((center.lat * Math.PI) / 180)
  return dLat * dLat + dLng * dLng
}

/**
 * 웹 줌 단계에 맞춘 격자로 충전소를 묶음. 칸 크기는 줌으로만 정해져 같은 줌에서 지도를 끌어도 칸이 그대로임
 * 웹 지도(메르카토르)는 줌 z에서 256px이 경도 360 / 2^z도라 CLUSTER_CELL_PX만큼의 경도 폭을 구하고,
 * 위도 폭은 같은 화면 거리가 되게 기준 위도의 cos를 곱함
 */
function groupByGrid(stations: Station[], zoom: number) {
  const lngCell = (360 / 2 ** zoom) * (CLUSTER_CELL_PX / 256)
  const latCell = lngCell * Math.cos((CLUSTER_REFERENCE_LAT * Math.PI) / 180)
  const cells = new Map<string, { latSum: number; lngSum: number; members: Station[] }>()
  stations.forEach((station) => {
    const key = `${Math.floor(station.lat / latCell)}:${Math.floor(station.lng / lngCell)}`
    const cell = cells.get(key)
    // 처음 보는 칸이면 새로 만듦
    if (!cell) {
      cells.set(key, { latSum: station.lat, lngSum: station.lng, members: [station] })
      return
    }
    cell.latSum += station.lat
    cell.lngSum += station.lng
    cell.members.push(station)
  })
  const singles: Station[] = []
  const clusters: MarkerCluster[] = []
  cells.forEach((cell, key) => {
    // 칸에 하나뿐이면 묶지 않고 점 그대로
    if (cell.members.length === 1) {
      singles.push(cell.members[0])
      return
    }
    const count = cell.members.length
    clusters.push({
      id: `${zoom}:${key}`,
      lat: cell.latSum / count,
      lng: cell.lngSum / count,
      count,
    })
  })
  return { singles, clusters }
}
