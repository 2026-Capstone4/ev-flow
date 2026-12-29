import type { CaptureResult } from 'posthog-js'
import { useEffect } from 'react'
import { matchPath, useLocation } from 'react-router'

/**
 * 리텐션 · 웹 유입 분석용 PostHog 연결 (US Cloud, 앱과 같은 프로젝트)
 * 키는 frontend/.env의 VITE_POSTHOG_KEY. 비어 있으면 아무것도 보내지 않아서 개발 · 시연 빌드가 실데이터에 섞이지 않음
 * 앱(mobile/src/lib/analytics.ts)과 같은 기준: 화면 보기 · 길찾기 버튼만 보내고, 위치 좌표 · 검색어는 보내지 않음
 * 화면 보기에는 어느 충전소 · 휴게소를 봤는지 station_id · service_area_id로 따로 담음 (2026-12-07 결정, 앱과 같은 이름)
 * 바꾸면 개인정보 처리방침(웹 PrivacyPage · 앱 more/privacy)도 같이 고침
 */
const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY ?? ''
const POSTHOG_HOST = 'https://us.i.posthog.com'

/**
 * 화면 경로 패턴. 실제 주소(/stations/123) 대신 이 패턴으로 보내 화면별로 모임 (어느 충전소인지는 station_id로 따로 보냄)
 * App.tsx의 사용자 화면 경로와 맞춤. 여기 없는 주소는 not_found로 보냄
 */
const SCREEN_PATTERNS = [
  '/',
  '/map',
  '/search',
  '/charger-issues',
  '/stations/:stationId',
  '/stations/:stationId/route',
  '/service-areas',
  '/service-areas/route',
  '/service-areas/region',
  '/service-areas/detail',
  '/more',
  '/more/service-area',
  '/more/data-sources',
  '/more/licenses',
  '/support',
  '/privacy',
]

/** 주소 경로를 화면 패턴으로 바꿈. 운영자 화면은 null (보내지 않음) */
export function toScreen(pathname: string) {
  // 운영자 대시보드는 이용 통계 대상이 아님
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return null
  return SCREEN_PATTERNS.find((pattern) => matchPath(pattern, pathname)) ?? '/not_found'
}

/**
 * 화면 보기에 담을 충전소 · 휴게소 ID. 주소에 있는 값이라 데이터를 받기 전에도 늘 같은 값이 들어감
 * 다른 화면은 빈 객체. 검색어 등 다른 쿼리는 넣지 않음
 */
export function toScreenProperties(pathname: string, search: string): Record<string, string> {
  const station = matchPath('/stations/:stationId/*', pathname)
  // 충전소 상세 · 길찾기 화면이면 충전소 ID
  if (station?.params.stationId) return { station_id: station.params.stationId }
  // 휴게소 상세면 id 쿼리 (15번 목록 id - 휴게소명 또는 statId)
  if (pathname === '/service-areas/detail') {
    const id = new URLSearchParams(search).get('id')
    if (id) return { service_area_id: id }
  }
  return {}
}

/**
 * 보내기 직전에 주소 속성을 화면 패턴으로 바꿈. SDK가 $current_url · $pathname · $session_entry_url 등을 자동으로 붙여서
 * 화면별로 묶이게 함 (충전소 · 휴게소는 station_id · service_area_id로 따로 보냄). IP로 도시를 추정하는 것도 끔 (앱 disableGeoip와 같음)
 * SDK가 화면 보기에 붙이는 탭 제목(title)은 지움. 데이터가 캐시에 있을 때만 충전소 이름이 들어가 같은 화면도 값이 들쭉날쭉함
 */
export function sanitize(event: CaptureResult | null): CaptureResult | null {
  // 다른 단계에서 이미 버린 이벤트는 그대로 버림
  if (!event) return null
  // 화면 보기는 보낼 때 경로를 담아 두므로 그 값을, 다른 이벤트는 지금 주소를 봄
  const pathname = event.properties.$pathname
  const screen = toScreen(typeof pathname === 'string' ? pathname : window.location.pathname)
  // 운영자 화면에서 생긴 이벤트는 보내지 않음
  if (screen === null) return null
  const origin = window.location.origin
  for (const properties of [event.properties, event.$set, event.$set_once]) {
    // $set · $set_once는 없는 이벤트도 있음
    if (!properties) continue
    for (const [key, value] of Object.entries(properties)) {
      // 문자열 속성만 봄. 경로 속성은 패턴으로, 이 사이트 주소는 쿼리 · 해시를 뗀 패턴 주소로 바꿈
      if (typeof value !== 'string') continue
      if (key.endsWith('pathname')) properties[key] = toScreen(value) ?? '/admin'
      else if (value.startsWith(`${origin}/`) || value === origin) {
        properties[key] = `${origin}${toScreen(new URL(value).pathname) ?? '/admin'}`
      }
    }
  }
  delete event.properties.title
  event.properties.$geoip_disable = true
  return event
}

/**
 * 키가 있을 때만 SDK를 따로 받아 켬. 첫 화면 번들에 넣지 않아 지도가 늦게 뜨지 않고, 키가 없는 빌드는 받지도 않음
 * 받는 동안 생긴 이벤트는 then 순서대로 쌓였다가 보내짐
 * 자동 수집(클릭 · 리플레이 · 설문 등)은 모두 끄고 화면 보기 · 길찾기 버튼만 직접 보냄
 */
const posthogReady = POSTHOG_KEY
  ? import('posthog-js')
      .then(({ default: posthog }) => {
        posthog.init(POSTHOG_KEY, {
          api_host: POSTHOG_HOST,
          // 화면 보기는 useScreenTracking이 패턴 경로로 직접 보냄
          capture_pageview: false,
          // 탭을 닫을 때 남는 이벤트로 머문 시간을 잼 (웹 분석 화면의 이탈률 · 체류 시간)
          capture_pageleave: true,
          autocapture: false,
          rageclick: false,
          capture_dead_clicks: false,
          capture_heatmaps: false,
          capture_exceptions: false,
          capture_performance: false,
          disable_session_recording: true,
          disable_surveys: true,
          disable_product_tours: true,
          disable_conversations: true,
          disable_web_experiments: true,
          // 기능 플래그를 안 써서 시작할 때 설정 요청을 보내지 않음. 원격 설정으로 리플레이 등이 켜지는 것도 막음
          advanced_disable_flags: true,
          disable_external_dependency_loading: true,
          // 쿠키 대신 브라우저 저장소에 무작위 식별자를 둠. identify를 부르지 않으므로 사람 프로필은 만들어지지 않음
          persistence: 'localStorage',
          person_profiles: 'identified_only',
          // 브라우저의 추적 안 함(Do Not Track)을 켠 사람은 보내지 않음. 처리방침에 적은 거부 방법
          respect_dnt: true,
          before_send: sanitize,
        })
        return posthog
      })
      // 광고 차단 · 배포 뒤 사라진 파일 등으로 못 받으면 통계만 빼고 그대로 씀
      .catch(() => null)
  : null

/** 웹에서 보내는 행동 이벤트 이름과 속성. 앱 AnalyticsEvents와 같은 이름 · 값을 씀 */
type AnalyticsEvents = {
  /**
   * 지도 앱 길찾기 버튼을 누름. 추천을 실제로 쓴 것으로 보는 핵심 행동
   * 버튼은 데이터를 받은 뒤에만 보여서 이름이 늘 정확함. 화면 보기와 같은 ID에 이름을 더해 실제로 간 곳을 이름으로 봄
   */
  route_opened: { app: 'naver' | 'kakao' } & RouteOpenedTarget
}

/** 길찾기 목적지. 충전소면 station_*, 휴게소면 service_area_* (앱과 같은 이름) */
export type RouteOpenedTarget =
  | { target: 'station'; station_id: string; station_name: string }
  | { target: 'service_area'; service_area_id: string; service_area_name: string }

/** 행동 이벤트 하나를 보냄. 키가 없는 빌드에서는 아무것도 안 함 */
export function track<E extends keyof AnalyticsEvents>(event: E, properties: AnalyticsEvents[E]) {
  // 키가 없으면 SDK를 받지 않았으므로 아무것도 안 함
  void posthogReady?.then((posthog) => posthog?.capture(event, properties))
}

/**
 * 주소가 바뀔 때마다 화면 보기($pageview)를 보냄. BrowserRouter 안에서 한 번만 부름
 * 같은 화면 안에서 다른 충전소로 옮겨도(경로만 바뀜) 화면 보기로 한 번 더 셈 (앱과 같음)
 */
export function useScreenTracking() {
  const { pathname, search } = useLocation()
  // 휴게소 상세는 쿼리(id)로 휴게소가 바뀌므로 그 값도 의존성에 씀. 다른 화면의 쿼리 변화로는 다시 세지 않음
  const serviceAreaId = toScreenProperties(pathname, search).service_area_id
  useEffect(() => {
    // SDK를 받는 사이 화면을 또 옮겨도 이 화면 주소로 남게 지금 주소를 담아 보냄
    const url = window.location.href
    const properties = toScreenProperties(window.location.pathname, window.location.search)
    // 키가 없으면 아무것도 안 보냄. 운영자 화면은 sanitize에서 버림
    void posthogReady?.then((posthog) =>
      posthog?.capture('$pageview', { $current_url: url, $pathname: pathname, ...properties }),
    )
  }, [pathname, serviceAreaId])
}
