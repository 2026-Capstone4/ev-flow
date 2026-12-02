import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Navigation } from 'lucide-react-native'
import { COLORS } from '@ev-flow/core/lib/theme'
import { Text } from './Text'
import { formatWaitRange, getCongestionLabel } from '@ev-flow/core/lib/congestion'
import type { CurrentCongestion, Recommendation } from '@ev-flow/core/types/station'

/**
 * 추천 카드 기본 높이. 로딩 자리표시도 같은 값을 써서 데이터가 와도 시트 크기가 그대로임
 * 글이 길어도 높이가 변하지 않게 카드 안 글은 모두 한 줄로 자름. 글자 크기를 키우거나 대기 칸이 둘째 줄로 내려가면 그만큼 커짐
 */
export const RECOMMEND_CARD_HEIGHT = 140

/** 요약 칸 세로선 양옆 간격(gap-2 두 번)과 선 두께(w-px)를 더한 값. SummaryDivider와 함께 바꿈 */
const DIVIDER_SPACE = 8 + 1 + 8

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

/** 추천 충전소 카드. 대기는 범위(P50~P90)로 표시하고 신뢰도는 표시하지 않음 */
export function RecommendCard({ recommendation, onPress, onRoutePress }: RecommendCardProps) {
  const { station, congestion, travelTimeMinutes, travelTimeSource, reason } = recommendation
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
  // 요약 줄 너비 · 앞 세 칸 너비 · 대기 칸 원래 너비. 셋을 비교해 대기 칸을 둘째 줄로 내릴지 정함
  const [rowWidth, setRowWidth] = useState(0)
  const [leadWidth, setLeadWidth] = useState(0)
  const [waitWidth, setWaitWidth] = useState(0)
  // 셋을 다 잰 뒤 한 줄 폭을 넘을 때만 내림. 잰 값은 내림 여부와 상관없이 같아서 줄이 왔다 갔다 하지 않음
  const waitOnNextLine =
    rowWidth > 0 && waitWidth > 0 && leadWidth + DIVIDER_SPACE + waitWidth > rowWidth + 0.5
  // 남은 대수는 기본 글자색으로 두고, 남은 칸이 없을 때만 회색으로 바꿔 눈에 띄게 함
  const availableColor =
    station.availableChargers > 0 ? 'text-text-primary' : 'text-congestion-unavailable'

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      // 기본 글자 크기에선 웹과 같은 높이. 앱 글자 줄 높이가 웹보다 조금 작아서 칸 사이를 고르게 벌려 채움
      // iOS 글자 크기를 키우면 잘리지 않게 높이를 고정하지 않고 최소 높이로 둠 (시트가 첫 카드를 재서 접힘 높이를 정함)
      style={{ minHeight: RECOMMEND_CARD_HEIGHT }}
      // 왼쪽은 글 세 줄, 오른쪽은 길찾기 버튼. 카드 높이는 글 쪽이 정하고 버튼은 그 높이의 가운데에 둠
      className="w-full flex-row gap-3 rounded-lg border border-border-default bg-bg-page p-4 active:bg-bg-subtle"
    >
      {/* 버튼 칸만큼 좁아져도 글이 줄바꿈되지 않고 잘리게 min-w-0을 줌 */}
      <View className="min-w-0 flex-1 justify-between gap-2">
        <Text numberOfLines={1} className="w-full px-3 font-bold text-[18px] text-text-primary">
          {station.name}
        </Text>
        {/* 충전소 이름 · 요약 · 추천 이유 글의 시작 위치를 맞추려고 같은 왼쪽 여백(px-3)을 줌 */}
        {/* 칸 사이는 가운데 점 대신 얇은 세로선으로 나눔. 선이 View라 글 한 줄이 아니라 칸을 가로로 늘어놓음 */}
        <View className="w-full gap-1 px-3">
          <View
            className="w-full flex-row items-center gap-2"
            onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}
          >
            {/* 앞 세 칸(혼잡도 · 대수 · 이동)의 너비를 재려고 한 묶음으로 둠 */}
            <View
              className="shrink-0 flex-row items-center gap-2"
              onLayout={(e) => setLeadWidth(e.nativeEvent.layout.width)}
            >
              {/* 혼잡도는 태그 대신 글자로만 두고, 색으로 정도를 나타냄 */}
              <Text
                className={`font-bold text-[16px] ${CONGESTION_TEXT_CLASS[congestion ?? 'none']}`}
              >
                {getCongestionLabel(congestion)}
              </Text>
              <SummaryDivider />
              {/* 혼잡도 바로 옆에 두어 지금 충전소 상태(혼잡도 · 남은 대수)를 한데 모아 읽게 함 */}
              {/* 남은 칸이 없으면 남은 대수(N)만 회색으로 바꾸고, 전체 대수(/M대)는 늘 기본 글자색으로 둠 */}
              <Text className="font-bold text-[16px] text-text-primary">
                <Text className={availableColor}>{station.availableChargers}</Text>/
                {station.totalChargers}대
              </Text>
              <SummaryDivider />
              {/* 길찾기 실패로 직선거리 추정이면 근사값임을 표시 */}
              <Text className="font-medium text-[16px] text-text-primary">
                이동 {travelTimeSource === 'estimate' ? '약 ' : ''}
                <Text className="font-bold">{travelTimeMinutes}분</Text>
              </Text>
            </View>
            {waitValue !== null && (
              <>
                {/* 대기 칸이 줄어들기 전 원래 너비를 재는 보이지 않는 글. 자리를 차지하지 않게 절대 위치로 띄움 */}
                <Text
                  aria-hidden
                  style={{ position: 'absolute', opacity: 0 }}
                  className="font-medium text-[16px]"
                  onLayout={(e) => setWaitWidth(e.nativeEvent.layout.width)}
                >
                  {waitText}
                </Text>
                {!waitOnNextLine && (
                  <>
                    <SummaryDivider />
                    {/* 재기 전 잠깐이나 글자 크기 변경 직후에도 넘치지 않게 마지막 칸만 줄여 자름 */}
                    <Text
                      numberOfLines={1}
                      className="min-w-0 shrink font-medium text-[16px] text-text-primary"
                    >
                      {waitText}
                    </Text>
                  </>
                )}
              </>
            )}
          </View>
          {/* 한 줄에 다 안 들어가면 대기 칸을 잘라 숨기지 않고 둘째 줄로 내림 (안드로이드 글꼴이 iOS보다 넓음) */}
          {waitValue !== null && waitOnNextLine && (
            <Text numberOfLines={1} className="w-full font-medium text-[16px] text-text-primary">
              {waitText}
            </Text>
          )}
        </View>
        {/* 색을 채운 길찾기 버튼과 겹쳐 보이지 않게 배경 상자 없이 파란 글자로만 구분함 */}
        <Text numberOfLines={1} className="w-full px-3 font-bold text-[15px] text-brand-primary">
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
          <Navigation size={24} strokeWidth={2.2} color={COLORS['text-on-brand']} />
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

/** 요약 칸 사이의 얇은 세로선. 카드 테두리와 같은 회색이라 글보다 뒤로 물러나 보임 */
function SummaryDivider() {
  return <View className="h-3 w-px bg-border-default" />
}
