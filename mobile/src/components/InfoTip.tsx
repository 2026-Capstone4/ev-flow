import { Info } from 'lucide-react-native'
import { type ComponentRef, type ReactNode, useRef, useState } from 'react'
import { Modal, Pressable, useWindowDimensions, View } from 'react-native'
import { Text } from './Text'
import { COLORS } from '@ev-flow/core/lib/theme'
import { createShadow } from '../lib/shadow'

type InfoTipProps = {
  /** 스크린 리더가 읽는 버튼 이름 (예: 혼잡 예측 설명 보기) */
  accessibilityLabel: string
  title: string
  children: ReactNode
}

const SHADOW = createShadow(4, 16, 0.16)
/** 말풍선 최대 너비와 화면 양옆 여백 */
const TIP_MAX_WIDTH = 320
const SCREEN_GUTTER = 16

/** 제목 옆 작은 i 아이콘. 누르면 아이콘 바로 아래에 설명 말풍선이 뜨고, 아무 곳이나 누르면 닫힘 */
export function InfoTip({ accessibilityLabel, title, children }: InfoTipProps) {
  const iconRef = useRef<ComponentRef<typeof View>>(null)
  const { width: windowWidth } = useWindowDimensions()
  // 말풍선을 띄울 화면 위치. null이면 닫힘
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(null)
  const tipWidth = Math.min(TIP_MAX_WIDTH, windowWidth - SCREEN_GUTTER * 2)

  // 아이콘 위치를 재서 말풍선 왼쪽을 아이콘에 맞추되, 화면 밖으로 나가지 않게 양옆 여백 안으로 당김
  const open = () => {
    iconRef.current?.measureInWindow((x, y, _width, height) => {
      const maxLeft = windowWidth - SCREEN_GUTTER - tipWidth
      setAnchor({ top: y + height + 6, left: Math.max(SCREEN_GUTTER, Math.min(x - 8, maxLeft)) })
    })
  }

  return (
    <>
      <Pressable
        ref={iconRef}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded: anchor !== null }}
        onPress={open}
        hitSlop={10}
      >
        <Info size={16} strokeWidth={2} color={COLORS['text-secondary']} />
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
          accessibilityLabel="설명 닫기"
          onPress={() => setAnchor(null)}
          className="flex-1"
        >
          {anchor && (
            <View
              style={[
                SHADOW,
                { position: 'absolute', top: anchor.top, left: anchor.left, width: tipWidth },
              ]}
              className="gap-2 rounded-md bg-bg-page px-4 py-3.5"
            >
              <Text className="font-bold text-[15px] text-text-primary">{title}</Text>
              {children}
            </View>
          )}
        </Pressable>
      </Modal>
    </>
  )
}

/** 말풍선 안의 작은 제목 + 설명 한 덩어리. 문장마다 한 줄 */
export function InfoTipSection({ heading, lines }: { heading?: string; lines: string[] }) {
  return (
    <View className="gap-0.5">
      {heading && <Text className="font-semibold text-[13px] text-text-primary">{heading}</Text>}
      <Text className="font-medium text-[13px] leading-[19px] text-text-secondary">
        {lines.join('\n')}
      </Text>
    </View>
  )
}
