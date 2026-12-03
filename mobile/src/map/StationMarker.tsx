import { NaverMapMarkerOverlay } from '@mj-studio/react-native-naver-map'
import { toZIndex } from '@ev-flow/core/lib/mapMarkers'
import { COLORS } from '@ev-flow/core/lib/theme'
import type { Station } from '@ev-flow/core/types/station'
import { memo } from 'react'
import {
  DOT_IMAGES,
  DOT_SIZE,
  MAX_BAKED_TOTAL,
  NUMBER_PILL_IMAGES,
  PILL_IMAGES,
  PILL_SHADOW,
  type MarkerColor,
} from './markerImages'

/** 알약 그림이 있는 글자 수 범위. 벗어나면 가장 가까운 그림을 씀 */
const MIN_TEXT_LENGTH = 3
const MAX_TEXT_LENGTH = 7

/**
 * 캡션 글자 크기. 전체가 MAX_BAKED_TOTAL대를 넘어 숫자를 구워 둔 그림이 없을 때만 씀
 * 알약 그림은 13pt 기준(generate-marker-images.py)으로 두고 글자만 키워 좌우 여백을 줄임. 가장 긴 7자(120/120)도 여백 약 5pt가 남음
 */
const CAPTION_TEXT_SIZE = 14

/** 캡션 글자색. 웹 StationMarker와 같이 혼잡도 바탕엔 흰 글자, 추천엔 추천 글자색 */
const TEXT_COLOR: Record<MarkerColor, string> = {
  low: COLORS['text-on-brand'],
  medium: COLORS['text-on-brand'],
  high: COLORS['text-on-brand'],
  unknown: COLORS['text-on-brand'],
  unavailable: COLORS['text-on-brand'],
  recommended: COLORS['marker-recommended-text'],
}

/** 캡션 테두리(halo)를 바탕색과 같게 둬서 글자 둘레에 흰 테두리가 생기지 않게 함 */
const HALO_COLOR: Record<MarkerColor, string> = {
  low: COLORS['congestion-free'],
  medium: COLORS['congestion-normal'],
  high: COLORS['congestion-busy'],
  unknown: COLORS['congestion-unknown'],
  unavailable: COLORS['congestion-unavailable'],
  recommended: COLORS['marker-recommended'],
}

type StationMarkerProps = {
  station: Station
  isRecommended: boolean
  /** 숫자 대신 색 점으로 그릴지 (mapMarkers.isDotStation) */
  isDot: boolean
  /** 겹친 점 마커를 SDK가 숨기게 할지. 숫자 마커는 이 값과 상관없이 숨기지 않음 */
  isHideCollided: boolean
  onTap: (station: Station) => void
}

type PillCounts = Pick<Station, 'availableChargers' | 'totalChargers'>

/**
 * 숫자 마커에 쓸 알약 그림. 숫자를 구워 둔 그림이 있으면 그걸(hasText), 없으면 글자 수에 맞는 빈 알약을 고름
 * 다음 업데이트에 실행 중 그리기로 바꿀 때 이 함수만 바꾸면 됨
 */
function pickPill(color: MarkerColor, station: PillCounts) {
  const text = `${station.availableChargers}/${station.totalChargers}`
  // 전체가 상한 이하면 구운 그림. 상한 안인데 그림이 없는 값(사용 가능 > 전체 등)은 빈 알약으로 넘어감
  const baked =
    station.totalChargers <= MAX_BAKED_TOTAL ? NUMBER_PILL_IMAGES[color][text] : undefined
  if (baked) return { ...baked, text, hasText: true }
  const length = Math.min(Math.max(text.length, MIN_TEXT_LENGTH), MAX_TEXT_LENGTH)
  return { ...PILL_IMAGES[color][length], text, hasText: false }
}

/** 숫자 마커 알약 그림의 크기(그림자 뺀 크기). 첫 방문 안내가 마커 칸을 정확히 짚을 때 씀 */
export function getPillSize(station: PillCounts) {
  // 알약 폭 · 높이는 색과 상관없이 숫자로만 정해져서 여유 색 그림 크기를 씀
  const { width, height } = pickPill('low', station)
  return { width, height }
}

/**
 * 충전소 마커 하나. SDK 마커 + 미리 만든 그림이라 지도 엔진이 그림 (화면 요소를 겹치지 않음)
 * 숫자("사용 가능/전체")는 그림에 구워 둠. 전체가 많아 구운 그림이 없으면 빈 알약에 SDK 캡션으로 얹음
 * memo로 감싸 폴링으로 목록이 새로 와도 모양이 같은 마커는 다시 그리지 않음
 */
export const StationMarker = memo(function StationMarker({
  station,
  isRecommended,
  isDot,
  isHideCollided,
  onTap,
}: StationMarkerProps) {
  const color: MarkerColor = isRecommended ? 'recommended' : station.congestion
  const zIndex = toZIndex(station, isRecommended)
  const position = { latitude: station.lat, longitude: station.lng }

  // 점이면 숫자 없이 색 점만
  if (isDot) {
    return (
      <NaverMapMarkerOverlay
        {...position}
        image={DOT_IMAGES[color]}
        width={DOT_SIZE}
        height={DOT_SIZE}
        anchor={{ x: 0.5, y: 0.5 }}
        zIndex={zIndex}
        // 겹친 점끼리는 SDK가 하나만 남김 (추천은 점이 되지 않음)
        isHideCollidedMarkers={isHideCollided}
        onTap={() => onTap(station)}
      />
    )
  }

  const pill = pickPill(color, station)
  return (
    <NaverMapMarkerOverlay
      {...position}
      image={pill.image}
      // 그림자 여백(PILL_SHADOW, 지금은 0)이 있으면 그만큼 크게 잡음. 가운데가 알약 가운데라 anchor는 0.5
      width={pill.width + PILL_SHADOW * 2}
      height={pill.height + PILL_SHADOW * 2}
      anchor={{ x: 0.5, y: 0.5 }}
      // 숫자를 구운 그림이면 캡션은 비움 (빈 글자면 SDK가 캡션을 그리지 않음)
      caption={{
        text: pill.hasText ? '' : pill.text,
        align: 'Center',
        textSize: CAPTION_TEXT_SIZE,
        color: TEXT_COLOR[color],
        haloColor: HALO_COLOR[color],
      }}
      zIndex={zIndex}
      // 숫자 마커는 겹쳐도 숨기지 않음. 숨기면 그 충전소를 지도에서 찾을 수 없고, 겹친 마커의 숫자 캡션까지 사라짐
      isHideCollidedMarkers={false}
      onTap={() => onTap(station)}
    />
  )
})
