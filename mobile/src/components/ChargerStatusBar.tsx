import { View } from 'react-native'
import { Text } from './Text'
import {
  CHARGER_STATUS_GROUP_LABEL,
  countChargerStatusGroups,
  type ChargerStatusGroup,
} from '@ev-flow/core/lib/charger'
import type { ChargerStatus } from '@ev-flow/core/types/station'

/** 막대 순서 */
const GROUPS: ChargerStatusGroup[] = ['available', 'charging', 'offline', 'unknown']

// 충전기 행(ChargerRow) 상태 글자색과 같은 색
const GROUP_CLASS: Record<ChargerStatusGroup, string> = {
  available: 'bg-congestion-free',
  charging: 'bg-status-charging',
  offline: 'bg-status-warning',
  unknown: 'bg-congestion-unknown',
}

type ChargerStatusBarProps = {
  statuses: ChargerStatus[]
}

/** 충전기 1대 = 1칸으로 나눈 상태 막대와 범례. 상세 화면 "지금 사용 가능"에서 씀. 칸 모양은 대기 막대(WaitRangeBar)와 같음 */
export function ChargerStatusBar({ statuses }: ChargerStatusBarProps) {
  const counts = countChargerStatusGroups(statuses)
  // 0대인 묶음은 막대 · 범례에서 뺌
  const groups = GROUPS.filter((group) => counts[group] > 0)
  // 묶음 순서대로 대수만큼 칸을 늘어놓음 (사용 가능 → 충전 중 → 점검 → 확인 불가). 도심 충전소는 최대 15대라 칸 수 상한은 두지 않음
  const blocks = groups.flatMap((group) => Array.from({ length: counts[group] }, () => group))

  return (
    <View className="w-full gap-2">
      <View className="flex-row gap-[3px]">
        {blocks.map((group, index) => (
          <View key={index} className={`h-3 flex-1 rounded-[3px] ${GROUP_CLASS[group]}`} />
        ))}
      </View>
      <View className="flex-row flex-wrap gap-x-4 gap-y-1.5">
        {groups.map((group) => (
          <View key={group} className="flex-row items-center gap-1.5">
            <View className={`size-2 rounded-full ${GROUP_CLASS[group]}`} />
            <Text className="font-medium text-[14px] text-text-secondary">
              {CHARGER_STATUS_GROUP_LABEL[group]} {counts[group]}대
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
}
