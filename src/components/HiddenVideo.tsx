import React from 'react'

interface HiddenVideoProps {
  videoRef: React.RefObject<HTMLVideoElement | null>
}

export function HiddenVideo({ videoRef }: HiddenVideoProps) {
  return (
    <video
      ref={videoRef}
      playsInline
      autoPlay
      muted
      style={{ display: 'none' }}
    />
  )
}
