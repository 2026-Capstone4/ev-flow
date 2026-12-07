import { COLORS } from '@ev-flow/core/lib/theme'
import { useEffect, useSyncExternalStore } from 'react'
import { MarkerRenderer, type PillSpec, type PillStyle } from '../../modules/marker-renderer'
import type { MarkerColor } from './markerImages'

/**
 * 숫자 마커 알약(N/M)을 실행 중에 그려 두는 캐시
 * 네이티브 모듈(modules/marker-renderer)이 PNG를 캐시 폴더에 그리고, 여기서는 색 · 숫자별로 결과를 한 번만 만들어 둠
 * 같은 결과 객체를 계속 넘겨서 StationMarker의 memo가 그대로 걸리고, 지도 SDK도 reuseIdentifier로 그림 하나를 같이 씀
 */

/**
 * 알약 모양 값. 예전에 미리 구운 그림(generate-marker-images.py)과 같은 값
 * 높이 29 = 글자 13 + 6 + (위아래 여백 4 + 테두리 1) × 2
 */
const PILL_SHAPE = {
  height: 29,
  padX: 8,
  border: 1,
  fontSize: 13,
  fontName: 'Pretendard-Black',
}

/**
 * 그리는 방식 자체를 바꿀 때(네이티브 그리기 코드 등) 올리는 번호
 * 모양 값 · 색은 아래 PILL_STYLE의 해시에 들어가서, 바꾸면 따로 올리지 않아도 기기 캐시를 새로 그림
 */
// 2: 고정폭 숫자(tnum)를 켜서 같은 자릿수면 알약 길이가 같음
const PILL_DRAW_VERSION = 2

/** 네이티브에 한 번에 넘길 알약 수. 너무 많으면 첫 결과가 늦게 오고, 너무 적으면 왕복이 늘어남 */
const BATCH_SIZE = 100

/** 알약 색 이름. 충전소 마커 색 + 묶음(개수) 마커 */
export type PillColor = MarkerColor | 'cluster'

/** 알약 바탕색. 혼잡도 5가지 + 추천 + 묶음 */
export const FILL_COLOR: Record<PillColor, string> = {
  low: COLORS['congestion-free'],
  medium: COLORS['congestion-normal'],
  high: COLORS['congestion-busy'],
  unknown: COLORS['congestion-unknown'],
  unavailable: COLORS['congestion-unavailable'],
  recommended: COLORS['marker-recommended'],
  // 묶음은 혼잡도 색과 헷갈리지 않게 서비스 대표색
  cluster: COLORS['brand-primary'],
}

/** 글자색. 웹 StationMarker와 같이 혼잡도 바탕엔 흰 글자, 추천엔 추천 글자색 */
export const TEXT_COLOR: Record<PillColor, string> = {
  low: COLORS['text-on-brand'],
  medium: COLORS['text-on-brand'],
  high: COLORS['text-on-brand'],
  unknown: COLORS['text-on-brand'],
  unavailable: COLORS['text-on-brand'],
  recommended: COLORS['marker-recommended-text'],
  cluster: COLORS['text-on-brand'],
}

/** 짧은 문자열 해시 (FNV-1a 32비트, 16진수). 캐시 폴더 이름에 넣을 만큼만 짧게 */
function hashText(text: string) {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16)
}

/**
 * 네이티브에 넘기는 모양 값. version에 모양 값 · 색의 해시를 넣어, 하나라도 바뀌면 캐시 폴더가 바뀌고 예전 그림을 지움
 * 파일 이름엔 색 이름만 들어가서, 해시가 없으면 theme.ts 색을 바꿔도 예전 색 그림을 계속 씀
 */
const PILL_STYLE: PillStyle = {
  ...PILL_SHAPE,
  version: `v${PILL_DRAW_VERSION}-${hashText(JSON.stringify([PILL_SHAPE, FILL_COLOR, TEXT_COLOR]))}`,
}

/** 그려 둔 알약. image는 지도 SDK 마커에 그대로 넘기는 값, 크기는 pt */
export type RenderedPill = {
  image: { httpUri: string; reuseIdentifier: string }
  width: number
  height: number
}

/** 알약을 그려 달라는 요청 하나. text는 충전소면 '사용 가능/전체', 묶음이면 개수 */
export type PillRequest = { color: PillColor; text: string }

const rendered = new Map<string, RenderedPill>()
/** 그리는 중이거나 실패한 키. 실패한 키는 다시 부르지 않고 빈 알약 + 캡션으로 둠 */
const requested = new Set<string>()
const listeners = new Set<() => void>()
/** 새 알약이 생길 때마다 올라가는 숫자. 지도 홈이 이 값으로 다시 그림 */
let version = 0

/** 충전소 알약 글자 '사용 가능/전체' */
export function toCountText(station: { availableChargers: number; totalChargers: number }) {
  return `${station.availableChargers}/${station.totalChargers}`
}

/** 색 · 글자로 만든 키. 파일 이름에도 쓰여서 '/'는 '-', '+'는 'p'로 바꿔 영문 · 숫자 · '-'만 씀 */
function toPillKey({ color, text }: PillRequest) {
  return `${color}-${text.replace(/\//g, '-').replace(/\+/g, 'p')}`
}

/** 그려 둔 알약을 꺼냄. 아직 없거나 모듈이 없는 빌드면 undefined */
export function getRenderedPill(color: PillColor, text: string) {
  return rendered.get(toPillKey({ color, text }))
}

/** 새로 그린 알약이 생겼다고 지도 홈에 알림 */
function notify() {
  version += 1
  listeners.forEach((listener) => listener())
}

/**
 * 아직 없는 알약을 그려 달라고 함. 넘긴 순서대로 BATCH_SIZE개씩 그려서, 화면 안 마커를 앞에 넣으면 먼저 보임
 * 같은 키를 여러 번 넘겨도 한 번만 그림
 */
export function requestPills(requests: PillRequest[]) {
  // 모듈이 없는 개발 빌드면 그리지 않음. StationMarker가 빈 알약 + 캡션으로 그림
  if (!MarkerRenderer) return
  const specs: PillSpec[] = []
  for (const request of requests) {
    const key = toPillKey(request)
    // 이미 있거나 그리는 중이면 건너뜀
    if (rendered.has(key) || requested.has(key)) continue
    requested.add(key)
    specs.push({
      key,
      text: request.text,
      fill: FILL_COLOR[request.color],
      textColor: TEXT_COLOR[request.color],
    })
  }
  // 새로 그릴 게 없으면 끝
  if (specs.length === 0) return
  void renderInBatches(specs)
}

/** 묶음별로 차례로 그리고, 한 묶음이 끝날 때마다 알림. 실패한 묶음은 requested에 남겨 다시 부르지 않음 */
async function renderInBatches(specs: PillSpec[]) {
  for (let start = 0; start < specs.length; start += BATCH_SIZE) {
    const batch = specs.slice(start, start + BATCH_SIZE)
    try {
      const results = await MarkerRenderer!.renderPills(batch, PILL_STYLE)
      results.forEach(({ key, uri, width, height }) => {
        rendered.set(key, { image: { httpUri: uri, reuseIdentifier: uri }, width, height })
      })
      notify()
    } catch (error) {
      // 그리기에 실패하면 그 묶음은 빈 알약 + 캡션으로 남김 (개발 중 원인을 보려고 경고만 남김)
      console.warn('[markerPills] 알약 그리기 실패', error)
    }
  }
}

/** 새 알약 알림을 받을 함수를 등록하고, 해제 함수를 돌려줌. 렌더마다 다시 구독하지 않게 모듈에 둠 */
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** 지금 알약 버전 */
function getVersion() {
  return version
}

/** 지도 홈에서 새 알약이 생길 때 다시 그리게 하는 훅. 값 자체는 쓰지 않고 바뀐 것만 알림 받음 */
export function useRenderedPillsVersion() {
  return useSyncExternalStore(subscribe, getVersion)
}

/**
 * 마커 하나만 그리는 화면(길찾기)에서 쓰는 훅. 알약을 그려 달라고 하고, 다 그리면 그 알약을 돌려줌
 * request가 null이면(충전소를 아직 못 받음) 아무것도 하지 않음
 */
export function useRenderedPill(request: PillRequest | null) {
  useRenderedPillsVersion()
  const key = request ? toPillKey(request) : null
  useEffect(() => {
    // 충전소를 받기 전이면 그릴 게 없음
    if (request) requestPills([request])
    // 키가 같으면 같은 알약이라 다시 부르지 않음
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return request ? getRenderedPill(request.color, request.text) : undefined
}
