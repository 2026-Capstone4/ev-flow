import { Check, ChevronDown } from 'lucide-react-native'
import { type ComponentRef, useRef, useState } from 'react'
import { Modal, Pressable, useWindowDimensions, View } from 'react-native'
import { Text } from './Text'
import { COLORS } from '@ev-flow/core/lib/theme'
import { createShadow } from '../lib/shadow'

type SortDropdownProps<T extends string> = {
  options: { label: string; value: T }[]
  value: T
  onChange: (value: T) => void
}

const SHADOW = createShadow(4, 16, 0.16)

/** 지금 정렬 이름을 누르면 바로 아래에 정렬 목록이 뜨는 드롭다운. 목록 밖을 누르면 닫힘 */
export function SortDropdown<T extends string>({ options, value, onChange }: SortDropdownProps<T>) {
  const buttonRef = useRef<ComponentRef<typeof View>>(null)
  const { width: windowWidth } = useWindowDimensions()
  // 목록을 띄울 화면 위치 (버튼 오른쪽 아래). null이면 닫힘
  const [anchor, setAnchor] = useState<{ top: number; right: number } | null>(null)
  const current = options.find((option) => option.value === value)

  // 버튼의 화면 위치를 재서 목록을 버튼 바로 아래 오른쪽 끝에 맞춤
  const open = () => {
    buttonRef.current?.measureInWindow((x, y, width, height) => {
      // right는 화면 오른쪽 끝에서 버튼 오른쪽 끝까지 거리
      setAnchor({ top: y + height + 4, right: windowWidth - (x + width) })
    })
  }

  return (
    <>
      <Pressable
        ref={buttonRef}
        accessibilityRole="button"
        accessibilityLabel={`정렬, ${current?.label ?? ''}`}
        accessibilityState={{ expanded: anchor !== null }}
        onPress={open}
        hitSlop={8}
        className="flex-row items-center gap-0.5"
      >
        <Text className="font-bold text-[16px] text-text-primary">{current?.label}</Text>
        <ChevronDown size={18} strokeWidth={2} color={COLORS['text-primary']} />
      </Pressable>
      <Modal
        visible={anchor !== null}
        transparent
        // Android에서 모달도 상태바 아래까지 그려야 measureInWindow 좌표와 맞음
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setAnchor(null)}
      >
        <Pressable
          accessibilityLabel="정렬 닫기"
          onPress={() => setAnchor(null)}
          className="flex-1"
        >
          {anchor && (
            <View
              style={[SHADOW, { position: 'absolute', top: anchor.top, right: anchor.right }]}
              className="min-w-[140px] rounded-md bg-bg-page py-1"
            >
              {options.map((option) => (
                <Pressable
                  key={option.value}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: option.value === value }}
                  onPress={() => {
                    onChange(option.value)
                    setAnchor(null)
                  }}
                  className="flex-row items-center justify-between gap-3 px-4 py-3"
                >
                  <Text
                    className={`text-[16px] text-text-primary ${
                      option.value === value ? 'font-bold' : 'font-medium'
                    }`}
                  >
                    {option.label}
                  </Text>
                  {option.value === value && (
                    <Check size={16} strokeWidth={2.5} color={COLORS['text-primary']} />
                  )}
                </Pressable>
              ))}
            </View>
          )}
        </Pressable>
      </Modal>
    </>
  )
}
