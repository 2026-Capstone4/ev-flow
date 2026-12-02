import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Text } from './Text'
import { CONNECTOR_LABEL } from '@ev-flow/core/lib/charger'
import type {
  ConnectorType,
  RecommendationFilters,
  StatusFilter,
} from '@ev-flow/core/types/station'
import { FilterChip } from './FilterChip'

// 급속 · 초급속은 FLT-002 속도 필터의 100 · 200kW 기준, 모두는 속도 조건 없음
const CAPACITY_OPTIONS: { label: string; value: 100 | 200 | null }[] = [
  { label: '모두', value: null },
  { label: '급속', value: 100 },
  { label: '초급속', value: 200 },
]
const STATUS_OPTIONS: { label: string; value: StatusFilter }[] = [
  { label: '모두', value: 'all' },
  { label: '사용 가능만', value: 'available_only' },
  { label: '혼잡 제외', value: 'exclude_high' },
]
const CONNECTOR_OPTIONS = Object.keys(CONNECTOR_LABEL) as ConnectorType[]

type StationFilterOptionsProps = {
  filters: RecommendationFilters
  onChange: (filters: RecommendationFilters) => void
}

/** 충전 속도 · 커넥터 · 상태 필터 칩 묶음. 검색 화면과 지도 홈 필터 패널이 함께 씀 */
export function StationFilterOptions({ filters, onChange }: StationFilterOptionsProps) {
  // 바뀐 항목만 받아 나머지 조건은 그대로 두고 넘김
  const update = (next: Partial<RecommendationFilters>) => onChange({ ...filters, ...next })
  // 커넥터는 여러 개 고를 수 있어서 이미 골랐으면 빼고, 아니면 더함
  // 같은 선택이 늘 같은 배열이 되게 칩 순서(CONNECTOR_OPTIONS)대로 다시 담음
  const toggleConnector = (type: ConnectorType) => {
    const isSelected = filters.connectorTypes.includes(type)
    update({
      connectorTypes: CONNECTOR_OPTIONS.filter((option) =>
        option === type ? !isSelected : filters.connectorTypes.includes(option),
      ),
    })
  }

  return (
    <>
      <FilterRow label="충전 속도">
        {CAPACITY_OPTIONS.map(({ label, value }) => (
          <FilterChip
            key={label}
            label={label}
            isSelected={filters.minCapacityKw === value}
            // 셋 중 하나만 고름, 속도 조건을 끄려면 모두를 누름
            onPress={() => update({ minCapacityKw: value })}
          />
        ))}
      </FilterRow>
      <FilterRow label="커넥터">
        {/* 고른 커넥터가 없으면 켜지고, 누르면 고른 커넥터를 다 풂 */}
        <FilterChip
          label="모두"
          isSelected={filters.connectorTypes.length === 0}
          onPress={() => update({ connectorTypes: [] })}
        />
        {CONNECTOR_OPTIONS.map((type) => (
          <FilterChip
            key={type}
            label={CONNECTOR_LABEL[type]}
            isSelected={filters.connectorTypes.includes(type)}
            onPress={() => toggleConnector(type)}
          />
        ))}
      </FilterRow>
      <FilterRow label="상태">
        {STATUS_OPTIONS.map(({ label, value }) => (
          <FilterChip
            key={value}
            label={label}
            isSelected={filters.statusFilter === value}
            // 셋 중 하나만 고름, 상태 조건을 끄려면 모두를 누름
            onPress={() => update({ statusFilter: value })}
          />
        ))}
      </FilterRow>
    </>
  )
}

/** 왼쪽에 항목 이름, 오른쪽에 칩을 줄바꿈하며 늘어놓는 한 줄 */
export function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="w-full flex-row items-start gap-2">
      {/* 칩 시작 위치를 맞추려고 이름 칸 폭은 고정하고, 글꼴을 키워 넘치면 한 줄 안에서 글자를 줄임 */}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        className="w-[72px] flex-shrink-0 py-2 font-bold text-[16px] text-text-secondary"
      >
        {label}
      </Text>
      <View className="flex-1 flex-row flex-wrap gap-2">{children}</View>
    </View>
  )
}
