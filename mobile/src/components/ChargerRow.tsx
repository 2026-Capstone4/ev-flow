import { View } from 'react-native'
import { Text } from './Text'
import {
  CHARGER_STATUS_LABEL,
  formatChargerSpec,
  formatChargingElapsed,
} from '@ev-flow/core/lib/charger'
import type { ChargerDetail, ChargerStatus } from '@ev-flow/core/types/station'
import { KoreanText } from './KoreanText'

// 웹 ChargerRow와 같은 상태 글자색
const STATUS_CLASS: Record<ChargerStatus, string> = {
  available: 'text-congestion-free',
  charging: 'text-status-charging',
  stopped: 'text-status-warning',
  maintenance: 'text-status-warning',
  unknown: 'text-congestion-unknown',
}

type ChargerRowProps = {
  charger: ChargerDetail
  now: Date
  /** 목록 마지막 줄이면 아래 구분선을 뺌 (RN에는 last: 선택자가 없음) */
  isLast: boolean
}

export function ChargerRow({ charger, now, isLast }: ChargerRowProps) {
  const elapsed = formatChargingElapsed(charger.chargingStartedAt, now)
  return (
    <View
      className={`flex-row items-center justify-between gap-2 px-4 py-4 ${
        isLast ? '' : 'border-b border-border-default'
      }`}
    >
      {/* 커넥터가 여럿인 충전기는 한 줄에 안 들어가서 줄바꿈. 한글 단어 중간은 끊지 않음 */}
      <KoreanText className="min-w-0 flex-shrink font-medium text-[16px] text-text-primary">
        {/* 목록이 모두 급속이고 번호는 현장 표시와 맞는다는 보장이 없어 사양만 보여 줌 */}
        {formatChargerSpec(charger.connectorTypes, charger.capacityKw)}
      </KoreanText>
      <Text className={`flex-shrink-0 font-bold text-[16px] ${STATUS_CLASS[charger.status]}`}>
        {CHARGER_STATUS_LABEL[charger.status]}
        {elapsed && ` · ${elapsed}`}
      </Text>
    </View>
  )
}
