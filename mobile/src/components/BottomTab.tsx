import type { BottomTabBarProps } from 'expo-router/tabs'
import { Menu, type LucideIcon } from 'lucide-react-native'
import { Platform, Pressable, View } from 'react-native'
import { Text } from './Text'
import { COLORS } from '@ev-flow/core/lib/theme'
import { tourTargetRef } from '../lib/tourTargets'
import { createShadow } from '../lib/shadow'

/** 탭 화면 파일 이름별 글자. 순서는 (tabs)/_layout.tsx의 Tabs.Screen 순서를 따름 */
const TAB_LABEL: Record<string, string> = {
  index: '도심 충전소',
  'service-areas': '고속도로 휴게소',
  more: '더보기',
}

/** 글자 대신 아이콘만 보여 주는 탭. 글자는 화면 읽기 프로그램용 이름으로만 씀 */
const TAB_ICON: Partial<Record<string, LucideIcon>> = {
  more: Menu,
}

/** 캡슐 높이. 예전 탭 줄 글자 칸 높이와 같게 둠 */
const CAPSULE_HEIGHT = 52

/** 캡슐 아래로 퍼지는 그림자. 흰 바탕 위에서 캡슐 테두리가 또렷하게 떠 보이게 함 */
const CAPSULE_SHADOW = createShadow(2, 12, 0.14)

/** 고른 탭 알약 배경. 캡슐(bg-subtle)보다 한 단계 짙은 회색이 되게 검정을 옅게 깔아 씀 */
const ACTIVE_PILL_BG = 'rgba(17, 24, 39, 0.08)'

/** iOS 홈 표시줄 칸을 이만큼 덜 비워서 탭 영역 전체(캡슐 · 글자)를 그만큼 아래로 내림 */
const BOTTOM_INSET_TRIM = 8

/**
 * Android 아래 여백 최솟값. 제스처 내비게이션이면 앱이 받는 여백은 15dp쯤인데,
 * 삼성 기기는 맨 아래 41dp쯤을 시스템 내비게이션 창이 덮어 그 안을 누르면 앱에 닿지 않음
 * 탭 글자 가운데가 그 위로 오게 여백을 이만큼은 둠. 버튼 3개 내비게이션(48dp)은 원래 여백이 더 커서 그대로
 */
const ANDROID_MIN_BOTTOM_INSET = 24

/** 탭 줄 아래 여백. iOS는 홈 표시줄 칸을 조금 덜고, Android는 시스템 내비게이션 창에 가리지 않을 만큼 둠 */
function getBottomInset(insetBottom: number) {
  // Android는 덜지 않고 최솟값만 맞춤
  if (Platform.OS === 'android') return Math.max(insetBottom, ANDROID_MIN_BOTTOM_INSET)
  return Math.max(insetBottom - BOTTOM_INSET_TRIM, 0)
}

/** 둥근 캡슐 안에 글자 탭 두 개 + 오른쪽 끝 더보기 아이콘. 고른 탭은 회색 알약으로 표시. 아래 여백은 getBottomInset 참고 */
export function BottomTab({ state, navigateToTab, insets }: BottomTabBarProps) {
  const bottomInset = getBottomInset(insets.bottom)
  return (
    // 캡슐 둘레에 흰 여백을 둬서 화면 내용과 떨어져 보이게 함. 아래는 홈 표시줄 · 시스템 내비게이션 여백만큼 더 비움
    <View className="bg-bg-page px-3 pt-1.5" style={{ paddingBottom: bottomInset }}>
      <View
        // 연회색 캡슐에 옅은 테두리를 둘러 흰 바탕과 경계를 분명하게 함
        className="flex-row rounded-full border border-border-default bg-bg-subtle p-1"
        style={{ ...CAPSULE_SHADOW, height: CAPSULE_HEIGHT }}
      >
        {state.routes.map((route, index) => {
          const isActive = index === state.index
          const label = TAB_LABEL[route.name] ?? route.name
          const Icon = TAB_ICON[route.name]
          return (
            <Pressable
              key={route.key}
              // 첫 방문 안내가 휴게소 탭 칸을 짚을 수 있게 이름을 붙여 둠
              ref={route.name === 'service-areas' ? tourTargetRef('service-areas-tab') : undefined}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: isActive }}
              onPress={() => navigateToTab(route.key)}
              // 탭 칸 전체가 알약이 되게 둥글게 두고, 고른 탭만 배경을 깖
              // 아이콘 탭은 좁게 두고, 남는 폭은 글자 탭이 나눠 씀
              className={`items-center justify-center rounded-full px-3 ${Icon ? 'w-16' : 'flex-1'}`}
              style={{ backgroundColor: isActive ? ACTIVE_PILL_BG : undefined }}
            >
              {/* 아이콘 탭이면 아이콘만, 아니면 글자 */}
              {Icon ? (
                <Icon
                  size={20}
                  strokeWidth={isActive ? 2.5 : 2}
                  color={isActive ? COLORS['brand-primary'] : COLORS['text-secondary']}
                />
              ) : (
                // 한 줄로 고정하고, 칸보다 길면 잘리지 않게 글자를 칸에 맞춰 줄임
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  className={`text-[15px] ${
                    isActive ? 'font-bold text-brand-primary' : 'font-medium text-text-secondary'
                  }`}
                >
                  {label}
                </Text>
              )}
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
