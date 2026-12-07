import { View } from 'react-native'
import { Text } from './Text'

/** 범례 알약 높이. 지도 홈이 현재 위치 버튼과 가운데를 맞출 때 씀 */
export const MAP_LEGEND_HEIGHT = 32

/** 마커 색과 이름. 첫 방문 안내 1장의 범례와 같은 순서 · 색 (클래스는 Tailwind가 찾게 글자 그대로 씀) */
const LEGEND_ITEMS = [
  { label: '여유', dotClassName: 'bg-congestion-free' },
  { label: '보통', dotClassName: 'bg-congestion-normal' },
  { label: '혼잡', dotClassName: 'bg-congestion-busy' },
  { label: '추천', dotClassName: 'bg-marker-recommended' },
] as const

/** 지도 마커 색 범례. 누를 수 없는 표시라 지도 터치를 막지 않음 */
export function MapLegend() {
  return (
    <View
      pointerEvents="none"
      // 화면 읽기는 점 · 이름을 하나씩 읽지 않고 한 번에 색 뜻을 읽음
      accessible
      accessibilityLabel="지도 마커 색: 초록 여유, 주황 보통, 빨강 혼잡, 하늘색 추천"
      style={{ height: MAP_LEGEND_HEIGHT }}
      // 뒤 지도가 살짝 비치게 바탕만 반투명으로 둠 (점 · 글자는 불투명)
      // Android 그림자는 반투명 바탕 안쪽으로 비쳐 얼룩처럼 보여서 그림자 없이 둠 (위쪽 기준 시각과 같은 모양)
      className="flex-row items-center gap-3 rounded-full bg-bg-page/90 px-3"
    >
      {LEGEND_ITEMS.map(({ label, dotClassName }) => (
        <View key={label} className="flex-row items-center gap-1">
          <View className={`size-2.5 rounded-full ${dotClassName}`} />
          <Text className="font-medium text-[13px] text-text-primary">{label}</Text>
        </View>
      ))}
    </View>
  )
}
