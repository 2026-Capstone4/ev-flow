import { ChevronRight } from 'lucide-react-native'
import { Fragment } from 'react'
import { Pressable, View } from 'react-native'
import { SummaryDivider } from './SummaryDivider'
import { Text } from './Text'
import { AVAILABILITY_TONE_CLASS, getAvailabilityTone } from '@ev-flow/core/lib/serviceArea'
import { COLORS } from '@ev-flow/core/lib/theme'
import type { NationwideServiceArea } from '@ev-flow/core/types/serviceArea'

type ServiceAreaRowProps = {
  serviceArea: NationwideServiceArea
  /** 보여 줄 이름. 노선 화면(방향 탭 안)은 shortName, 그 밖은 name */
  title: string
  /** 이름 아래 줄에 작게 늘어놓는 정보 (거리 · 노선 · 표지판 방향 · 양방향). 빈 값은 건너뛰고 칸 사이는 세로선 */
  details?: (string | null | undefined)[]
  onPress: () => void
  /** 묶음의 첫 줄이면 위 구분선을 그리지 않음 */
  isFirst?: boolean
}

/** 전국 휴게소 목록 한 줄. 이름 · 사용 가능 충전기 수(N/M) · 화살표 */
export function ServiceAreaRow({
  serviceArea,
  title,
  details = [],
  onPress,
  isFirst = false,
}: ServiceAreaRowProps) {
  const { availableChargers, totalChargers, statusCounts } = serviceArea
  const tone = getAvailabilityTone(availableChargers, totalChargers, statusCounts.unknown)
  const shownDetails = details.filter((detail): detail is string => !!detail)

  return (
    <Pressable
      accessibilityRole="button"
      // 화면엔 숫자만 보여서, 읽어 줄 때는 사용 가능이라는 뜻을 붙임
      accessibilityLabel={[
        title,
        ...shownDetails,
        `사용 가능 ${availableChargers}/${totalChargers}`,
      ].join(', ')}
      onPress={onPress}
      className={`min-h-[56px] flex-row items-center gap-2 px-4 py-3 active:bg-bg-subtle ${
        isFirst ? '' : 'border-t border-border-default'
      }`}
    >
      <View className="min-w-0 flex-1 gap-0.5">
        <Text numberOfLines={1} className="font-bold text-[16px] text-text-primary">
          {title}
        </Text>
        {/* 정보가 있을 때만 이름 아래 한 줄. 추천 카드 요약처럼 칸 사이를 세로선으로 나눔 */}
        {shownDetails.length > 0 && (
          <View className="flex-row items-center gap-2">
            {shownDetails.map((detail, index) => (
              <Fragment key={detail}>
                {/* 첫 칸 앞에는 선을 긋지 않음 */}
                {index > 0 && <SummaryDivider />}
                <Text numberOfLines={1} className="shrink font-medium text-xs text-text-secondary">
                  {detail}
                </Text>
              </Fragment>
            ))}
          </View>
        )}
      </View>
      {/* 사용 가능/전체. 글자 크기는 이름과 같은 16 */}
      <Text className="font-medium text-[16px] text-text-secondary">
        <Text className={`font-bold ${AVAILABILITY_TONE_CLASS[tone]}`}>{availableChargers}</Text>/
        {totalChargers}
      </Text>
      <ChevronRight size={18} strokeWidth={2} color={COLORS['text-secondary']} />
    </Pressable>
  )
}
