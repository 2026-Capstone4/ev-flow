import { Pressable, View } from 'react-native'
import { Text } from './Text'
import { formatWaitTime } from '@ev-flow/core/lib/congestion'
import { formatDistance, type StationSearchResult } from '@ev-flow/core/lib/stationSearch'
import { CongestionBadge } from './CongestionBadge'

type SearchResultRowProps = {
  result: StationSearchResult
  onPress: () => void
}

/** 문구 안의 숫자 부분만 굵게 (예 대기 5~12분 → 5 · 12만 굵게) */
function boldNumbers(text: string) {
  // 숫자 덩어리를 기준으로 나누면 홀수 번째 조각이 숫자
  return text.split(/(\d+)/).map((part, index) =>
    index % 2 === 1 ? (
      <Text key={index} className="font-bold">
        {part}
      </Text>
    ) : (
      part
    ),
  )
}

/** 검색 결과 한 줄. 혼잡도는 선택한 예측 시점 기준 */
export function SearchResultRow({ result, onPress }: SearchResultRowProps) {
  const { station, distanceMeters, prediction } = result
  // 거리는 숫자와 단위를 나눠 숫자만 굵게 (예 1.2km → 1.2 + km)
  const distance = formatDistance(distanceMeters)
  const distanceNumber = distance.match(/^[\d.,]+/)?.[0] ?? ''
  // 검색 목록은 대기가 있을 때만 대기 구간을 보여 줌
  // P90이 0분이면 나오는 거의 안 기다려요 · 대기 예측 어려움은 빼서 줄을 짧게 함
  const waitTime =
    prediction && prediction.waitTimeP90Minutes !== 0
      ? formatWaitTime(
          prediction.waitTimeP50Minutes,
          prediction.waitTimeP90Minutes,
          prediction.congestion,
        )
      : null

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[68px] w-full flex-row items-center gap-3 border-b border-border-default px-4 py-3 active:bg-bg-subtle"
    >
      <View className="min-w-0 flex-1 gap-0.5">
        <Text numberOfLines={1} className="font-bold text-[18px] text-text-primary">
          {station.name}
        </Text>
        <Text numberOfLines={1} className="font-medium text-[16px] text-text-secondary">
          <Text className="font-bold text-brand-primary">{distanceNumber}</Text>
          {distance.slice(distanceNumber.length)}
          {' · '}
          {/* 예측 시점과 상관없이 지금 비어 있는 충전기 수, 줄 끝에서 잘리지 않게 거리 바로 뒤에 둠 */}
          <Text className="font-bold text-text-primary">{station.availableChargers}</Text>/
          {station.totalChargers}대{waitTime && ' · '}
          {waitTime && boldNumbers(waitTime)}
        </Text>
      </View>
      {/* 배지가 위로 붙는 모양(self-start)이라 칸으로 감싸 줄 가운데에 둠 */}
      <View>
        <CongestionBadge congestion={prediction?.congestion ?? null} />
      </View>
    </Pressable>
  )
}
