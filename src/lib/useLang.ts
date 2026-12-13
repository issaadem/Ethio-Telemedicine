"use client"
import { useSyncExternalStore } from "react"

export type Lang = "am" | "en"
const KEY = "lang"
const EVENT = "lang-change"

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange)
  window.addEventListener(EVENT, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(EVENT, onChange)
  }
}

function getSnapshot(): Lang {
  try {
    return localStorage.getItem(KEY) === "en" ? "en" : "am"
  } catch {
    return "am"
  }
}

export function setLang(lang: Lang) {
  try {
    localStorage.setItem(KEY, lang)
  } catch {
    return
  }
  window.dispatchEvent(new Event(EVENT))
}

export function useLang() {
  const lang = useSyncExternalStore(subscribe, getSnapshot, (): Lang => "am")
  const t = (en: string, am: string) => (lang === "am" ? am : en)
  return { lang, t }
}
