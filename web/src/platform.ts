export type OS = 'ios' | 'android' | 'other'
export type Browser = 'safari' | 'chrome' | 'in-app' | 'other'
export type Platform = { os: OS; browser: Browser }

const IN_APP = /FBAN|FBAV|Instagram|Line\/|WhatsApp|Telegram|MicroMessenger|; wv\)/

export function detectPlatform(ua: string, maxTouchPoints: number): Platform {
  // iPadOS 13+ reports a Mac UA; real Macs have no multi-touch.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)
  const os: OS = ios ? 'ios' : /Android/.test(ua) ? 'android' : 'other'

  let browser: Browser
  if (IN_APP.test(ua)) browser = 'in-app'
  else if (/CriOS/.test(ua)) browser = 'chrome'
  else if (/FxiOS|EdgiOS|EdgA|SamsungBrowser|OPR\/|Firefox/.test(ua)) browser = 'other'
  else if (/Chrome\//.test(ua)) browser = 'chrome'
  else if (/Safari\//.test(ua)) browser = 'safari'
  // iOS WebViews (WKWebView in other apps) omit the "Safari/" token.
  else browser = os === 'ios' ? 'in-app' : 'other'

  return { os, browser }
}

export const platform = detectPlatform(navigator.userAgent, navigator.maxTouchPoints ?? 0)
