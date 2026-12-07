import { Pressable, View } from 'react-native'
import { Text } from './Text'
import { formatWaitTime } from '@ev-flow/core/lib/congestion'
import { getHorizonLabel } from '@ev-flow/core/lib/horizon'
import type { Prediction } from '@ev-flow/core/types/station'
import { CongestionBadge } from './CongestionBadge'

type PredictionTileProps = {
  prediction: Prediction
  isSelected: boolean
  onSelect: () => void
  /** 대기시간 자리에 대신 보여줄 글자 (지금 출발: 사용 가능 2/4대) */
  caption?: string
  /** 켜면 누를 수 없고 흐리게 보임 (예측 지역 밖의 15 · 30분) */
  isDisabled?: boolean
}

/** 상세 화면 "시간대별 혼잡 예측"의 한 칸 */
export function PredictionTile({
  prediction,
  isSelected,
  onSelect,
  caption,
  isDisabled = false,
}: PredictionTileProps) {
  // 지금 출발은 사용 가능 대수, 그 외는 예상 대기시간. 둘 다 없으면 null
  const waitText =
    caption ??
    formatWaitTime(
      prediction.waitTimeP50Minutes,
      prediction.waitTimeP90Minutes,
      prediction.congestion,
    )
  // 15 · 30분 후처럼 앞으로의 시점이면 AI 예측 값
  const isForecast = prediction.horizonMinutes !== 0

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onSelect}
      className={`min-w-0 flex-1 items-center gap-2.5 rounded-md border-[1.5px] px-2 py-4 ${
        isSelected ? 'border-brand-primary bg-brand-primary-bg' : 'border-transparent bg-bg-subtle'
      } ${isDisabled ? 'opacity-40' : ''}`}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        className={`text-[17px] ${
          isSelected ? 'font-bold text-brand-primary' : 'font-medium text-text-secondary'
        }`}
      >
        {getHorizonLabel(prediction.horizonMinutes)}
      </Text>
      {/* 웹은 가운데 정렬 칸이라 배지도 가운데. 배지 기본값(self-start)을 덮지 않게 한 겹 감쌈 */}
      <View className="items-center">
        <CongestionBadge congestion={prediction.congestion} size="lg" />
      </View>
      {/* 대기시간(또는 사용 가능 대수)을 먼저, 그 아래 예측 시점이면 보라색 'AI 예측' 표시 */}
      {(waitText || isForecast) && (
        // 칸 너비를 꽉 채워 두어야 Android에서 글자를 칸에 맞춰 줄일 기준 너비가 생김
        <View className="items-center gap-1 self-stretch">
          {/* 대기시간이 아직 없으면 이 줄은 빼고 'AI 예측'만 보여 줌. 두 줄로 꺾이면 세 칸이 같이 늘어나서 한 줄로 고정하고 넘치면 글자를 줄임 */}
          {waitText && (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              className="text-center font-semibold text-[14px] text-text-primary"
            >
              {waitText}
            </Text>
          )}
          {isForecast && (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              className="text-center font-semibold text-[13px] text-ai"
            >
              ✦ AI 예측
            </Text>
          )}
        </View>
      )}
    </Pressable>
  )
}
