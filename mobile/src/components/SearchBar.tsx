import { Search, SlidersHorizontal } from 'lucide-react-native'
import { Pressable, View } from 'react-native'
import { Text } from './Text'
import { COLORS } from '@ev-flow/core/lib/theme'
import { createShadow } from '../lib/shadow'

type SearchBarProps = {
  onSearchPress: () => void
  onFilterPress: () => void
  /** 적용 중인 필터 조건 수. 0이면 숫자 배지를 숨김 */
  activeFilterCount: number
  /** 필터 패널이 열려 있는지. 열려 있으면 필터 버튼을 회색 배경으로 */
  isFilterOpen: boolean
}

/** 웹 그림자(0 2px 8px 12%)를 RN 그림자 속성으로 옮김 */
const SHADOW = createShadow(2, 8, 0.12)

/** 지도 홈 상단 검색창. 왼쪽은 검색 화면으로 이동, 오른쪽 필터는 지도 위 필터 패널을 엶 */
export function SearchBar({
  onSearchPress,
  onFilterPress,
  activeFilterCount,
  isFilterOpen,
}: SearchBarProps) {
  return (
    <View style={SHADOW} className="w-full flex-row items-center rounded-md bg-bg-page">
      <Pressable
        accessibilityRole="search"
        onPress={onSearchPress}
        className="min-w-0 flex-1 flex-row items-center gap-2 py-4 pl-4"
      >
        <Search size={20} strokeWidth={2} color={COLORS['text-secondary']} />
        <Text numberOfLines={1} className="flex-1 font-medium text-[17px] text-text-secondary">
          충전소 이름 · 주소 검색
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={activeFilterCount > 0 ? `필터, ${activeFilterCount}개 적용 중` : '필터'}
        accessibilityState={{ expanded: isFilterOpen }}
        onPress={onFilterPress}
        hitSlop={4}
        className={`mx-2 rounded-sm p-2 ${isFilterOpen ? 'bg-bg-subtle' : ''}`}
      >
        <SlidersHorizontal size={22} strokeWidth={2} color={COLORS['text-primary']} />
        {/* 적용 중인 조건 수는 아이콘 오른쪽 위 작은 배지로 */}
        {activeFilterCount > 0 && (
          <View className="absolute top-0.5 right-0.5 h-4 min-w-4 items-center justify-center rounded-full bg-text-primary px-1">
            <Text className="font-bold text-[10px] text-text-on-brand">{activeFilterCount}</Text>
          </View>
        )}
      </Pressable>
    </View>
  )
}
