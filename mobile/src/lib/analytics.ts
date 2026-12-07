import { useGlobalSearchParams, usePathname, useSegments } from 'expo-router'
import PostHog from 'posthog-react-native'
import { useEffect } from 'react'

/**
 * 리텐션 · Carrying Capacity 분석용 PostHog 연결 (US Cloud)
 * 키는 mobile/.env.local의 EXPO_PUBLIC_POSTHOG_KEY. 비어 있으면 아무것도 보내지 않아서 개발 · 시연 빌드가 실데이터에 섞이지 않음
 * 보내는 것: 화면 이름, 충전소 상세 · 길찾기 화면의 station_id, 휴게소 상세 화면의 service_area_id, 아래 행동 이벤트(길찾기 목적지 ID · 이름 포함)
 * 위치 좌표 · 검색어는 보내지 않음. 바꾸면 개인정보 처리방침(앱 more/privacy · 웹 PrivacyPage)도 같이 고침
 */
const POSTHOG_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY ?? ''
const POSTHOG_HOST = 'https://us.i.posthog.com'

const posthog = POSTHOG_KEY
  ? new PostHog(POSTHOG_KEY, {
      host: POSTHOG_HOST,
      // 앱 설치 · 실행 · 백그라운드 전환 이벤트. 신규 사용자 · 재방문 계산의 기준
      captureAppLifecycleEvents: true,
      // IP로 도시를 추정하지 않음. 처리방침에 적은 것보다 위치를 더 알지 않게 함
      disableGeoip: true,
      enableSessionReplay: false,
      preloadFeatureFlags: false,
    })
  : null

/**
 * 길찾기 버튼이 어느 화면의 어느 목적지인지. 웹과 같은 이름 · 값
 * id는 화면 보기의 station_id · service_area_id와 같은 값(충전소 경로의 stationId, 휴게소 상세의 ?id=)
 */
export type RouteOpenedTarget =
  | { target: 'station'; station_id: string; station_name: string }
  | { target: 'service_area'; service_area_id: string; service_area_name: string }

/** 앱에서 보내는 행동 이벤트 이름과 속성. 여기 없는 이벤트는 보내지 않음 */
type AnalyticsEvents = {
  /** 지도 앱 길찾기 버튼을 누름. 추천을 실제로 쓴 것으로 보는 핵심 행동 */
  route_opened: { app: 'naver' | 'kakao' } & RouteOpenedTarget
}

/** 행동 이벤트 하나를 보냄. 키가 없는 빌드에서는 아무것도 안 함 */
export function track<E extends keyof AnalyticsEvents>(event: E, properties: AnalyticsEvents[E]) {
  void posthog?.capture(event, properties)
}

/** 경로 파라미터 값 하나를 문자열로 꺼냄. 배열이면 첫 값 */
function firstParam(value: string | string[] | undefined) {
  // 같은 이름이 여러 번 붙어 배열로 오면 첫 값만 씀
  if (Array.isArray(value)) return value[0]
  return value
}

/**
 * 화면이 바뀔 때마다 화면 이름을 보냄. 루트 레이아웃에서 한 번만 부름
 * 실제 경로(/stations/123) 대신 파일 경로(stations/[stationId])로 보내 화면별로 모으고, 어느 충전소 · 휴게소인지는 속성으로 따로 붙임
 */
export function useScreenTracking() {
  const pathname = usePathname()
  const segments = useSegments()
  // 루트 레이아웃에는 화면 파라미터가 안 와서 지금 보이는 화면의 파라미터를 전역으로 읽음
  const params = useGlobalSearchParams<{ stationId?: string | string[]; id?: string | string[] }>()
  // 탭 묶음 이름 (tabs)은 빼서 탭 화면도 다른 화면과 같은 모양으로 남김
  // segments는 매 렌더 새 배열이라 문자열로 바꿔 의존성에 씀
  const screen = segments.filter((segment) => !segment.startsWith('(')).join('/') || 'index'
  // 충전소 상세 · 길찾기 화면(stations/[stationId] 아래)에서만 경로의 충전소 ID를 씀
  const stationId = screen.startsWith('stations/[stationId]')
    ? firstParam(params.stationId)
    : undefined
  // 휴게소 상세 화면에서만 ?id= 값(15번 목록 id. 휴게소명, statId, 묶인 곳은 쉼표로 이은 statId)을 씀
  const serviceAreaId = screen === 'service-areas/detail' ? firstParam(params.id) : undefined
  useEffect(() => {
    // 키가 없으면 아무것도 안 보냄
    if (!posthog) return
    // 충전소 화면이면 station_id를 붙임 (웹과 같은 이름 · 값)
    if (stationId) {
      void posthog.screen(screen, { station_id: stationId })
      return
    }
    // 휴게소 상세 화면이면 service_area_id를 붙임 (웹과 같은 이름 · 값)
    if (serviceAreaId) {
      void posthog.screen(screen, { service_area_id: serviceAreaId })
      return
    }
    // 다른 화면은 속성 없이 화면 이름만
    void posthog.screen(screen)
    // 같은 화면 안에서 다른 충전소(pathname) · 휴게소(?id=)로 옮겨도 화면 보기로 한 번 더 셈
  }, [pathname, screen, stationId, serviceAreaId])
}
