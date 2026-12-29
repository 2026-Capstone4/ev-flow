type PhoneFrameProps = {
  image: string
  alt: string
  /** 폭 · 위치 · 그림자 */
  className?: string
  /** 화면을 내려야 보이는 그림이면 그때 받음 */
  lazy?: boolean
}

/** 앱 화면 그림을 흰 휴대폰 테두리에 담음. 아래쪽은 바깥 상자가 잘라서 보여 줌 */
export function PhoneFrame({ image, alt, className = '', lazy = false }: PhoneFrameProps) {
  return (
    <div className={`overflow-hidden rounded-[44px] border-8 border-white bg-white ${className}`}>
      <img
        src={image}
        alt={alt}
        width={640}
        height={1391}
        loading={lazy ? 'lazy' : 'eager'}
        className="h-auto w-full rounded-[36px]"
      />
    </div>
  )
}
