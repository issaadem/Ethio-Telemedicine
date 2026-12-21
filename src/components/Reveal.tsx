"use client"
import { useEffect, useRef, useState, type ReactNode } from "react"

interface Props {
  children: ReactNode
  className?: string
  delay?: number
  variant?: "up" | "scale"
}

export default function Reveal({ children, className = "", delay = 0, variant = "up" }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches

    if (reduced || typeof IntersectionObserver === "undefined") {
      const id = window.setTimeout(() => setVisible(true), 0)
      return () => window.clearTimeout(id)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true)
            observer.disconnect()
            break
          }
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -32px 0px" }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const hiddenClass =
    variant === "scale" ? "opacity-0 scale-[0.97] translate-y-4" : "opacity-0 translate-y-6"

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`reveal-item transition-all duration-700 ease-out will-change-transform ${
        visible ? "opacity-100 translate-y-0 scale-100" : hiddenClass
      } ${className}`}
    >
      {children}
    </div>
  )
}
