import { Info } from 'lucide-react-native'
import { type ComponentRef, useRef, useState } from 'react'
import { Modal, Pressable, useWindowDimensions, View } from 'react-native'
import { Text } from './Text'
import { COLORS } from '@ev-flow/core/lib/theme'
import { createShadow } from '../lib/shadow'

const SHADOW = createShadow(4, 16, 0.16)

/** 화면 가장자리 · 아이콘과 말풍선 사이 여백 */
const EDGE = 16
const GAP = 6

/** 시점마다 보여 줄 설명 (2026-11-22 결정: 15 · 30분은 그때 도착 기준) */
const HORIZON_HELP = [
  { label: '지금 출발', body: '현재 충전소 상태를 보고 추천해요' },
  {
    label: '15분 후 · 30분 후',
    body: '15분 · 30분 뒤 충전소에 도착할 때의\n예상 혼잡도로 추천해요',
  },
]

/** 추천 시트 제목 옆 정보 버튼. 누르면 아이콘 위에 시점 설명 말풍선이 뜨고 밖을 누르면 닫힘 */
export function HorizonInfoButton() {
  const buttonRef = useRef<ComponentRef<typeof View>>(null)
  const { width: windowWidth } = useWindowDimensions()
  // 아이콘의 화면 위치. null이면 닫힘
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null)
  // 말풍선 높이. 재기 전엔 위치를 몰라 투명하게 둠
  const [bubbleHeight, setBubbleHeight] = useState<number | null>(null)

  // 아이콘 위치를 재서 말풍선을 그 위에 띄움 (시트가 화면 아래에 있어 위쪽 지도 위가 늘 비어 있음)
  const open = () => {
    buttonRef.current?.measureInWindow((x, y) => {
      setBubbleHeight(null)
      setAnchor({ x, y })
    })
  }

  // 말풍선 왼쪽 위치. 아이콘보다 조금 왼쪽에서 시작하고 화면 왼쪽 끝 여백 안으로는 안 들어가게 함
  const bubbleLeft = anchor ? Math.max(EDGE, anchor.x - EDGE) : EDGE
  return (
    <>
      <Pressable
        ref={buttonRef}
        accessibilityRole="button"
        accessibilityLabel="예측 시점 설명"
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
          accessibilityLabel="예측 시점 설명 닫기"
          onPress={() => setAnchor(null)}
          className="flex-1"
        >
          {anchor && (
            <View
              onLayout={(event) => setBubbleHeight(event.nativeEvent.layout.height)}
              style={[
                SHADOW,
                {
                  position: 'absolute',
                  // 아이콘보다 조금 왼쪽에서 시작하되 화면 밖으로 나가지 않게 함
                  left: bubbleLeft,
                  // 시작 위치에서 오른쪽 화면 끝 여백까지만 넓어지게 해서 오른쪽으로도 넘치지 않음
                  maxWidth: windowWidth - bubbleLeft - EDGE,
                  top: bubbleHeight === null ? 0 : anchor.y - bubbleHeight - GAP,
                  opacity: bubbleHeight === null ? 0 : 1,
                },
              ]}
              className="gap-3 rounded-md bg-bg-page px-4 py-3"
            >
              {HORIZON_HELP.map(({ label, body }) => (
                <View key={label} className="gap-0.5">
                  <Text className="font-bold text-[15px] text-text-primary">{label}</Text>
                  <Text className="font-medium text-[14px] leading-5 text-text-secondary">
                    {body}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </Pressable>
      </Modal>
    </>
  )
}
