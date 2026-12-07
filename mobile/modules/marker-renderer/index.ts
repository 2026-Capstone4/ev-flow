import { requireOptionalNativeModule } from 'expo'

/** 알약 하나에 넣을 값. key는 파일 이름에도 쓰여서 영문 · 숫자 · '-'만 씀 */
export type PillSpec = {
  key: string
  text: string
  /** 알약 바탕색 '#rrggbb' */
  fill: string
  /** 글자색 '#rrggbb' */
  textColor: string
}

/** 모든 알약이 같이 쓰는 모양 값(pt). 값을 바꾸면 version도 바꿔야 예전 캐시 파일을 다시 그림 */
export type PillStyle = {
  version: string
  height: number
  padX: number
  border: number
  fontSize: number
  fontName: string
}

/** 그린 결과. uri는 file:// 경로, 크기는 pt */
export type RenderedPill = { key: string; uri: string; width: number; height: number }

type MarkerRendererModule = {
  renderPills(specs: PillSpec[], style: PillStyle): Promise<RenderedPill[]>
}

/**
 * 네이티브 모듈. 모듈이 들어가기 전에 만든 개발 빌드에서는 null이라, 부르는 쪽이 미리 만든 그림으로 대신함
 */
export const MarkerRenderer = requireOptionalNativeModule<MarkerRendererModule>('MarkerRenderer')
