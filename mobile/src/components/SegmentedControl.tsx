import { Pressable, View } from 'react-native'
import { Text } from './Text'
import { createShadow } from '../lib/shadow'

/** 고른 칸만 살짝 띄움 (웹 0 1px 2px 10%) */
const SELECTED_SHADOW = createShadow(1, 2, 0.1)

type SegmentedControlProps<T extends string> = {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

/**
 * 회색 묶음 위에 고른 칸만 흰색으로 띄우는 선택 버튼 묶음 (휴게소 노선별 · 지역별, 노선 방향)
 * 쓰는 화면 바탕이 bg-subtle이라 묶음은 한 단계 진한 회색으로 둬서 추천 패널 시점 탭처럼 박스가 보이게 함
 * 높이는 시점 탭(HorizonSelector floating)과 같게 고정하지 않고 칸 여백 py-2.5 · 글자 15.5로 냄
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <View
      accessibilityRole="radiogroup"
      className="w-full flex-row gap-1 rounded-md bg-border-default p-1.5"
    >
      {options.map((option) => {
        const isSelected = option.value === value
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected }}
            onPress={() => onChange(option.value)}
            style={isSelected ? SELECTED_SHADOW : undefined}
            className={`flex-1 items-center justify-center rounded-sm py-2.5 ${isSelected ? 'bg-bg-page' : ''}`}
          >
            <Text
              className={`text-[15.5px] ${
                isSelected ? 'font-bold text-text-primary' : 'font-medium text-text-secondary'
              }`}
            >
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
