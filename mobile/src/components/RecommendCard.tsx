import { Pressable, View } from 'react-native'
import { NavigationIcon } from './NavigationIcon'
import { COLORS } from '@ev-flow/core/lib/theme'
import { SummaryDivider } from './SummaryDivider'
import { Text } from './Text'
import { formatWaitRange, getCongestionLabel } from '@ev-flow/core/lib/congestion'
import { formatDistance } from '@ev-flow/core/lib/stationSearch'
import type { CurrentCongestion, Recommendation } from '@ev-flow/core/types/station'

/**
 * 추천 카드 기본 높이. 로딩 자리표시도 같은 값을 써서 데이터가 와도 시트 크기가 그대로임
 * 글이 길어도 높이가 변하지 않게 카드 안 글은 모두 한 줄로 자름. 글자 크기를 키우면 그만큼 커짐
 */
export const RECOMMEND_CARD_HEIGHT = 140

/**
 * 혼잡도 글자색. 지도 마커와 같은 색을 써서 카드와 마커를 한눈에 이어 보게 함 (예측 없음은 확인 불가와 같은 회색)
 * 카드의 색은 혼잡도(신호등 색)와 브랜드 파랑(추천 이유 · 길찾기) 두 가지만 남겨 색마다 뜻을 하나로 맞춤
 */
const CONGESTION_TEXT_CLASS: Record<CurrentCongestion | 'none', string> = {
  low: 'text-congestion-free',
  medium: 'text-congestion-normal',
  high: 'text-congestion-busy',
  unknown: 'text-congestion-unknown',
  unavailable: 'text-congestion-unavailable',
  none: 'text-congestion-unknown',
}

type RecommendCardProps = {
  recommendation: Recommendation
  onPress: () => void
  /** 길찾기 버튼을 누를 때. 없으면 버튼을 그리지 않음 */
  onRoutePress?: () => void
}

/**
 * 추천 충전소 카드. 대기는 범위(P50~P90)로 표시하고 신뢰도는 표시하지 않음
 * 요약은 두 줄로 윗줄은 지금 상태, 아랫줄은 가는 길. 대기 예측이 없으면(마포구 밖) 대기 대신 거리
 */
export function RecommendCard({ recommendation, onPress, onRoutePress }: RecommendCardProps) {
  const { station, congestion, travelTimeMinutes, travelTimeSource, distanceMeters, reason } =
    recommendation
  const waitRange = formatWaitRange(
    recommendation.waitTimeP50Minutes,
    recommendation.waitTimeP90Minutes,
    recommendation.congestion,
  )
  // 카드에선 다른 칸처럼 '대기 + 값' 모양으로 맞추려고 문장을 짧은 값으로 바꿈. 상세 화면은 문장 그대로
  const waitValue = waitRange === '거의 안 기다려요' ? '거의 없음' : waitRange
  // 분 구간이나 '거의 없음'만 '대기'를 붙이고 굵게. '대기 예측 어려움' 같은 문구는 그대로 둠
  const isWaitValue = (waitValue?.endsWith('분') || waitValue === '거의 없음') ?? false
  // 대기 칸 내용. 분 구간이나 '거의 없음'은 앞에 '대기'를 붙이고 값만 굵게
  const waitText = isWaitValue ? (
    <>
      대기 <Text className="font-bold">{waitValue}</Text>
    </>
  ) : (
    waitValue
  )
  // 남은 대수는 기본 글자색으로 두고, 남은 칸이 없을 때만 회색으로 바꿔 눈에 띄게 함
  const availableColor =
    station.availableChargers > 0 ? 'text-text-primary' : 'text-congestion-unavailable'

  // 혼잡도는 태그 대신 글자로만 두고, 색으로 정도를 나타냄
  const congestionText = (
    <Text className={`font-bold text-[16px] ${CONGESTION_TEXT_CLASS[congestion ?? 'none']}`}>
      {getCongestionLabel(congestion)}
    </Text>
  )
  // 남은 칸이 없으면 남은 대수(N)만 회색으로 바꾸고, 전체 대수(/M대)는 늘 기본 글자색으로 둠
  const countText = (
    <Text className="font-bold text-[16px] text-text-primary">
      <Text className={availableColor}>{station.availableChargers}</Text>/{station.totalChargers}대
    </Text>
  )
  // 길찾기 실패로 직선거리 추정이면 이동 · 거리 모두 근사값임을 표시
  const approx = travelTimeSource === 'estimate' ? '약 ' : ''
  const travelText = (
    <Text className="font-medium text-[16px] text-text-primary">
      이동 {approx}
      <Text className="font-bold">{travelTimeMinutes}분</Text>
    </Text>
  )

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      // 기본 글자 크기에선 웹과 같은 높이. 앱 글자 줄 높이가 웹보다 조금 작아서 칸 사이를 고르게 벌려 채움
      // iOS 글자 크기를 키우면 잘리지 않게 높이를 고정하지 않고 최소 높이로 둠 (시트가 첫 카드를 재서 접힘 높이를 정함)
      style={{ minHeight: RECOMMEND_CARD_HEIGHT }}
      // 왼쪽은 글 네 줄(이름 · 요약 두 줄 · 추천 이유), 오른쪽은 길찾기 버튼. 카드 높이는 글 쪽이 정하고 버튼은 그 높이의 가운데에 둠
      className="w-full flex-row gap-3 rounded-lg border border-border-default bg-bg-page p-4 active:bg-bg-subtle"
    >
      {/* 버튼 칸만큼 좁아져도 글이 줄바꿈되지 않고 잘리게 min-w-0을 줌 */}
      <View className="min-w-0 flex-1 justify-between gap-2">
        {/* 글 세 줄은 따로 여백 없이 카드 안쪽 여백(p-4)에서 바로 시작해 이름 칸을 넓게 씀 */}
        <Text numberOfLines={1} className="w-full font-bold text-[18px] text-text-primary">
          {station.name}
        </Text>
        {/* 칸 사이는 가운데 점 대신 얇은 세로선으로 나눔. 선이 View라 글 한 줄이 아니라 칸을 가로로 늘어놓음 */}
        <View className="w-full gap-1">
          {/* 윗줄은 지금 충전소 상태(혼잡도 · 남은 대수 · 남은 칸 막대) */}
          <View className="w-full flex-row items-center gap-2">
            {congestionText}
            <SummaryDivider />
            {countText}
            {/* 1대뿐이면 한 칸이 통째로 차거나 비어 막대 뜻이 약해서 앞 세로선과 함께 막대를 뺌 */}
            {station.totalChargers > 1 && (
              <>
                <SummaryDivider />
                <AvailabilityBar
                  available={station.availableChargers}
                  total={station.totalChargers}
                />
              </>
            )}
          </View>
          {/* 아랫줄은 가는 길(이동 · 대기). 대기 예측이 없으면(마포구 밖) 대기 대신 거리 */}
          <View className="w-full flex-row items-center gap-2">
            {travelText}
            <SummaryDivider />
            {/* 글자 크기를 키워도 넘치지 않게 마지막 칸만 줄여 자름 */}
            <Text
              numberOfLines={1}
              className="min-w-0 shrink font-medium text-[16px] text-text-primary"
            >
              {waitValue === null ? (
                <>
                  거리 {approx}
                  <Text className="font-bold">{formatDistance(distanceMeters)}</Text>
                </>
              ) : (
                waitText
              )}
            </Text>
          </View>
        </View>
        {/* 색을 채운 길찾기 버튼과 겹쳐 보이지 않게 배경 상자 없이 파란 글자로만 구분함 */}
        <Text numberOfLines={1} className="w-full font-bold text-[15px] text-brand-primary">
          {reason}
        </Text>
      </View>
      {/* RN은 Pressable 안에 Pressable을 둘 수 있어서 웹처럼 카드 위에 겹쳐 띄우지 않고 카드 안에 바로 넣음 */}
      {onRoutePress && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${station.name} 길찾기`}
          onPress={onRoutePress}
          // 누르기 쉽게 권장 최소 터치 크기(44pt)로 둔 정사각형 아이콘 버튼, 색을 채워 버튼임을 구분함
          className="h-11 w-11 items-center justify-center self-center rounded-sm bg-brand-primary active:opacity-80"
        >
          <NavigationIcon size={24} strokeWidth={2.2} color={COLORS['text-on-brand']} />
        </Pressable>
      )}
    </Pressable>
  )
}

/** 추천을 불러오는 동안 카드 자리에 그리는 회색 상자. 카드와 높이가 같음 (움직임 없이) */
export function RecommendCardSkeleton() {
  return (
    <View style={{ height: RECOMMEND_CARD_HEIGHT }} className="w-full rounded-lg bg-bg-subtle" />
  )
}

type AvailabilityBarProps = {
  available: number
  total: number
}

/**
 * 충전기 1대 = 1칸 막대. 남은 칸은 여유 초록, 나머지는 회색 (추천 응답엔 대수만 있어 충전 중 · 점검을 나누지 않음)
 * 상세 화면 상태 막대(ChargerStatusBar)와 같은 칸 모양을 작게 줄임. 대수는 옆 글에 있어서 읽기 도구에선 숨김
 */
function AvailabilityBar({ available, total }: AvailabilityBarProps) {
  return (
    // 줄 끝까지 늘이지 않고 짧은 고정 폭 안에 칸을 나눠 넣음. 대수가 많으면 칸이 가늘어짐
    <View aria-hidden className="h-2.5 w-32 shrink flex-row gap-[2px]">
      {Array.from({ length: total }, (_, index) => (
        <View
          key={index}
          className={`flex-1 rounded-[2px] ${index < available ? 'bg-congestion-free' : 'bg-border-default'}`}
        />
      ))}
    </View>
  )
}
