import { NaverMapMarkerOverlay } from '@mj-studio/react-native-naver-map'
import { toZIndex } from '@ev-flow/core/lib/mapMarkers'
import type { Station } from '@ev-flow/core/types/station'
import { memo } from 'react'
import { DOT_IMAGES, DOT_SIZE, PILL_IMAGES, PILL_SHADOW, type MarkerColor } from './markerImages'
import {
  FILL_COLOR,
  getRenderedPill,
  TEXT_COLOR,
  toCountText,
  type RenderedPill,
} from './markerPills'

/** 충전소 마커 색 이름 전부. 그려 둔 알약을 색과 상관없이 찾을 때 씀 */
const MARKER_COLORS: MarkerColor[] = [
  'low',
  'medium',
  'high',
  'unknown',
  'unavailable',
  'recommended',
]

/** 알약 그림이 있는 글자 수 범위. 벗어나면 가장 가까운 그림을 씀 */
const MIN_TEXT_LENGTH = 3
const MAX_TEXT_LENGTH = 7

/**
 * 캡션 글자 크기. 실행 중에 그린 알약이 아직 없을 때(그리는 중 · 모듈이 없는 개발 빌드)만 씀
 * 알약 그림은 13pt 기준(generate-marker-images.py)으로 두고 글자만 키워 좌우 여백을 줄임. 가장 긴 7자(120/120)도 여백 약 5pt가 남음
 */
const CAPTION_TEXT_SIZE = 14

type StationMarkerProps = {
  station: Station
  isRecommended: boolean
  /** 숫자 대신 색 점으로 그릴지 (mapMarkers.isDotStation) */
  isDot: boolean
  /** 겹친 점 마커를 SDK가 숨기게 할지. 숫자 마커는 이 값과 상관없이 숨기지 않음 */
  isHideCollided: boolean
  /** 실행 중에 그려 둔 알약 (markerPills). 없으면 빈 알약 + SDK 캡션으로 그림 */
  pill: RenderedPill | undefined
  onTap: (station: Station) => void
}

type PillCounts = Pick<Station, 'availableChargers' | 'totalChargers'>

/**
 * 숫자 마커에 쓸 알약 그림. 실행 중에 그려 둔 알약이 있으면 그걸(hasText), 없으면 글자 수에 맞는 빈 알약을 고름
 * 빈 알약은 그리는 중이거나 모듈이 없는 개발 빌드일 때 잠깐 쓰고, 숫자는 SDK 캡션으로 얹음
 */
function pickPill(color: MarkerColor, station: PillCounts, rendered: RenderedPill | undefined) {
  const text = toCountText(station)
  // 그려 둔 알약이 있으면 숫자가 그림에 들어 있음
  if (rendered) return { ...rendered, text, hasText: true }
  const length = Math.min(Math.max(text.length, MIN_TEXT_LENGTH), MAX_TEXT_LENGTH)
  return { ...PILL_IMAGES[color][length], text, hasText: false }
}

/** 숫자 마커 알약 그림의 크기(그림자 뺀 크기). 첫 방문 안내가 마커 칸을 정확히 짚을 때 씀 */
export function getPillSize(station: PillCounts) {
  // 알약 폭 · 높이는 색과 상관없이 숫자로만 정해져서, 어느 색이든 그려 둔 알약이 있으면 그 크기를 씀
  const text = toCountText(station)
  const rendered = MARKER_COLORS.map((color) => getRenderedPill(color, text)).find(Boolean)
  const { width, height } = pickPill('low', station, rendered)
  return { width, height }
}

/**
 * 충전소 마커 하나. SDK 마커 + 그림이라 지도 엔진이 그림 (화면 요소를 겹치지 않음)
 * 숫자("사용 가능/전체")는 실행 중에 그린 알약에 들어 있음. 아직 없으면 빈 알약에 SDK 캡션으로 얹음
 * memo로 감싸 폴링으로 목록이 새로 와도 모양이 같은 마커는 다시 그리지 않음 (비교는 isSameMarker)
 */
export const StationMarker = memo(function StationMarker({
  station,
  isRecommended,
  isDot,
  isHideCollided,
  pill: rendered,
  onTap,
}: StationMarkerProps) {
  const color: MarkerColor = isRecommended ? 'recommended' : station.congestion
  const zIndex = toZIndex(isRecommended)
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

  const pill = pickPill(color, station, rendered)
  return (
    <NaverMapMarkerOverlay
      {...position}
      image={pill.image}
      // 그림자 여백(PILL_SHADOW, 지금은 0)이 있으면 그만큼 크게 잡음. 가운데가 알약 가운데라 anchor는 0.5
      width={pill.width + PILL_SHADOW * 2}
      height={pill.height + PILL_SHADOW * 2}
      anchor={{ x: 0.5, y: 0.5 }}
      // 숫자가 든 그림이면 캡션은 비움 (빈 글자면 SDK가 캡션을 그리지 않음)
      caption={{
        text: pill.hasText ? '' : pill.text,
        align: 'Center',
        textSize: CAPTION_TEXT_SIZE,
        color: TEXT_COLOR[color],
        // 캡션 테두리(halo)를 바탕색과 같게 둬서 글자 둘레에 흰 테두리가 생기지 않게 함
        haloColor: FILL_COLOR[color],
      }}
      zIndex={zIndex}
      // 숫자 마커는 겹쳐도 숨기지 않음. 숨기면 그 충전소를 지도에서 찾을 수 없고, 겹친 마커의 숫자 캡션까지 사라짐
      isHideCollidedMarkers={false}
      onTap={() => onTap(station)}
    />
  )
}, isSameMarker)

/**
 * 마커를 다시 그릴지 정하는 비교. 같으면 true (다시 그리지 않음)
 * 폴링 때 충전기 상태 · 예측처럼 마커 모양과 상관없는 값만 바뀌어도 충전소 객체가 새로 와서,
 * 기본 비교(객체 그대로)면 화면 안 마커 대부분이 1분마다 네이티브까지 다시 그려짐 → 모양에 쓰는 값만 봄
 * onTap에 넘기는 station은 예전 객체일 수 있지만, 지도 홈은 stationId만 써서 괜찮음
 */
function isSameMarker(prev: StationMarkerProps, next: StationMarkerProps) {
  const a = prev.station
  const b = next.station
  return (
    a.stationId === b.stationId &&
    a.lat === b.lat &&
    a.lng === b.lng &&
    a.availableChargers === b.availableChargers &&
    a.totalChargers === b.totalChargers &&
    a.congestion === b.congestion &&
    prev.isRecommended === next.isRecommended &&
    prev.isDot === next.isDot &&
    prev.isHideCollided === next.isHideCollided &&
    prev.pill === next.pill &&
    prev.onTap === next.onTap
  )
}
