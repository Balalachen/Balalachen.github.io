import { useEffect, useState } from "react"

const THEME_STORAGE_KEY = "portfolio-color-theme"

function getInitialTheme() {
  if (typeof window === "undefined") return "light"
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === "dark" || saved === "light") return saved
  } catch (e) {
    // Ignore storage access errors
  }
  if (window.document.documentElement.classList.contains("dark")) {
    return "dark"
  }
  return "light"
}

export default function useDarkMode() {
  const [theme, setTheme] = useState(getInitialTheme)
  const colorTheme = theme === "light" ? "dark" : "light"

  useEffect(() => {
    const root = window.document.documentElement
    root.classList.remove(colorTheme)
    root.classList.add(theme)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch (e) {
      // Ignore storage access errors
    }
  }, [theme, colorTheme])

  return [colorTheme, setTheme]
}