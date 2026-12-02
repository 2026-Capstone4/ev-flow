import { usePathname, useSegments } from 'expo-router'
import PostHog from 'posthog-react-native'
import { useEffect } from 'react'

/**
 * 리텐션 · Carrying Capacity 분석용 PostHog 연결 (US Cloud)
 * 키는 mobile/.env.local의 EXPO_PUBLIC_POSTHOG_KEY. 비어 있으면 아무것도 보내지 않아서 개발 · 시연 빌드가 실데이터에 섞이지 않음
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

/** 앱에서 보내는 행동 이벤트 이름과 속성. 여기 없는 이벤트는 보내지 않음 */
type AnalyticsEvents = {
  /** 지도 앱 길찾기 버튼을 누름. 추천을 실제로 쓴 것으로 보는 핵심 행동 */
  route_opened: { app: 'naver' | 'kakao'; target: 'station' | 'service_area' }
}

/** 행동 이벤트 하나를 보냄. 키가 없는 빌드에서는 아무것도 안 함 */
export function track<E extends keyof AnalyticsEvents>(event: E, properties: AnalyticsEvents[E]) {
  void posthog?.capture(event, properties)
}

/**
 * 화면이 바뀔 때마다 화면 이름을 보냄. 루트 레이아웃에서 한 번만 부름
 * 실제 경로(/stations/123) 대신 파일 경로(stations/[stationId])로 보내 충전소 ID가 남지 않고 화면별로 모임
 */
export function useScreenTracking() {
  const pathname = usePathname()
  const segments = useSegments()
  useEffect(() => {
    // 키가 없으면 화면 이름을 만들 필요도 없음
    if (!posthog) return
    // 탭 묶음 이름 (tabs)은 빼서 탭 화면도 다른 화면과 같은 모양으로 남김
    const screen = segments.filter((segment) => !segment.startsWith('(')).join('/') || 'index'
    void posthog.screen(screen)
    // pathname이 바뀔 때만 보냄. segments는 매 렌더 새 배열이라 의존성에 넣지 않음
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])
}
