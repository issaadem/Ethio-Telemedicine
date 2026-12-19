import Image from "next/image"

interface Props {
  size?: number
  alt?: string
  className?: string
  variant?: "auto" | "white"
}

export default function Logo({ size = 32, alt = "", className = "", variant = "auto" }: Props) {
  if (variant === "white") {
    return <Image src="/logo-mark-white.svg" alt={alt} width={size} height={size} unoptimized priority className={`shrink-0 ${className}`} />
  }
  return (
    <>
      <Image src="/logo.svg" alt={alt} width={size} height={size} unoptimized priority className={`logo-light shrink-0 ${className}`} />
      <Image src="/logo-mark-white.svg" alt="" aria-hidden="true" width={size} height={size} unoptimized className={`logo-dark shrink-0 ${className}`} />
    </>
  )
}
