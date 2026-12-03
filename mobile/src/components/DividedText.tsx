import { Fragment } from 'react'
import { View } from 'react-native'
import { SummaryDivider } from './SummaryDivider'
import { Text } from './Text'

type DividedTextProps = {
  /** 늘어놓을 칸 글자 */
  items: string[]
  /** 칸 글자에 붙일 글꼴 · 크기 · 색 */
  textClassName: string
}

/** 칸 사이를 가운데 점 대신 얇은 세로선으로 나눈 한 줄. 마지막 칸만 줄여 끝을 자름 */
export function DividedText({ items, textClassName }: DividedTextProps) {
  return (
    <View className="min-w-0 flex-row items-center gap-2">
      {items.map((item, index) => (
        <Fragment key={`${index}-${item}`}>
          {/* 첫 칸 앞에는 선을 긋지 않음 */}
          {index > 0 && <SummaryDivider />}
          <Text
            numberOfLines={1}
            className={`${index === items.length - 1 ? 'min-w-0 shrink' : 'shrink-0'} ${textClassName}`}
          >
            {item}
          </Text>
        </Fragment>
      ))}
    </View>
  )
}
