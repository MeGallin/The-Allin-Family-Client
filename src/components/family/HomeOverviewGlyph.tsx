import type { ReactNode } from 'react'
import type { HomeOverviewEntry } from '../../features/family/useHomeOverview'
import { WidgetGlyph } from '../widgets/WidgetGlyph'
import './HomeOverviewGlyph.css'

type OverviewGlyph = HomeOverviewEntry['kind'] | 'fuel'

// The compact artwork uses fixed Store colours. Calendar, photos and fuel
// use their own fixed colours so account accents cannot change their identity.
const artwork = {
  where: (
    <>
      <path
        d="M12 2a7.6 7.6 0 0 0-7.6 7.7c0 4.2 5.2 9.8 7.6 12.3 2.4-2.5 7.6-8.1 7.6-12.3A7.6 7.6 0 0 0 12 2Z"
        fill="#e8b66b"
      />
      <path d="M12 2v20c-2.4-2.5-7.6-8.1-7.6-12.3A7.6 7.6 0 0 1 12 2Z" fill="#ffe3b0" />
      <circle cx="12" cy="9.4" r="3.15" fill="#71451c" />
    </>
  ),
  plans: (
    <>
      <rect x="2.5" y="4.5" width="19" height="17" rx="3" fill="#ffe3dd" />
      <path d="M2.5 7.5a3 3 0 0 1 3-3h13a3 3 0 0 1 3 3v2h-19Z" fill="#d96980" />
      <path d="M7 2.4v4M17 2.4v4" stroke="#ffc2b8" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M7 13h1m3.5 0h1m3.5 0h1M7 17.3h1m3.5 0h1"
        stroke="#9b4c66"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  polls: (
    <>
      <path d="m7 3.8 8-2.3 2.6 9.3-8 2.3Z" fill="#ece8ff" />
      <path
        d="m10 6.8 1.6.9 2.2-2.9"
        stroke="#403a8e"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M5 12h14v7.4a2.6 2.6 0 0 1-2.6 2.6H7.6A2.6 2.6 0 0 1 5 19.4Z" fill="#a7a1ef" />
      <path d="M3.8 13.5 6.3 9.7h11.4l2.5 3.8Z" fill="#d7d3ff" />
      <path d="M9 11.9h6" stroke="#403a8e" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M9.4 17.7h5.2" stroke="#403a8e" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  shopping: (
    <>
      <path
        d="m7.5 10 3-6.3m6 6.3-3-6.3"
        stroke="#c1efd8"
        strokeWidth="2.15"
        strokeLinecap="round"
      />
      <path d="m3.8 10 2.1 9.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.6l2.1-9.2Z" fill="#78c7b7" />
      <path d="M3.6 10h16.8" stroke="#c1efd8" strokeWidth="2.5" strokeLinecap="round" />
      <path
        d="M8.2 13.5l.7 3.7m3.1-3.7v3.7m3.8-3.7-.7 3.7"
        stroke="#154e45"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </>
  ),
  jobs: (
    <>
      <path
        d="M5 10.5 12 5l7 5.5v9.4a1.6 1.6 0 0 1-1.6 1.6H6.6A1.6 1.6 0 0 1 5 19.9Z"
        fill="#f6faf2"
      />
      <path d="m2.5 11 9.5-8 9.5 8-2 2L12 6.8 4.5 13Z" fill="#72bbc4" />
      <path
        d="m8 14 1.1 1 1.6-1.8M8 18l1.1 1 1.6-1.8m2.5-2.7h2.7m-2.7 4h2.7"
        stroke="#205664"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  memories: (
    <>
      <rect x="6" y="2.5" width="15.8" height="14.8" rx="2.4" fill="#87a8d6" />
      <rect x="2.5" y="6.5" width="16.2" height="15" rx="2.4" fill="#d9ecfa" />
      <circle cx="7.5" cy="11.4" r="1.6" fill="#eba75d" />
      <path d="m4.6 18.9 4-4.1 2.4 2 3.3-4 2.3 3.7v2.4Z" fill="#4776ac" />
    </>
  ),
  fuel: (
    <>
      <path
        d="M15 16.7v1a2 2 0 0 0 4 0v-5.5l-1.4-1.5V7.5L20 9.9v3"
        stroke="#f4b771"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M4.5 5.5a2 2 0 0 1 2-2H13a2 2 0 0 1 2 2v15H4.5Z" fill="#6bd9eb" />
      <rect x="6.5" y="5.7" width="6.5" height="5.2" rx="1" fill="#145775" />
      <path d="M7.5 7h4.5" stroke="#baf2f8" strokeWidth="1.25" strokeLinecap="round" />
      <path d="M3.4 20.6h13" stroke="#baf2f8" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
} satisfies Record<Exclude<OverviewGlyph, 'meals'>, ReactNode>

export function HomeOverviewGlyph({ kind }: { kind: OverviewGlyph }) {
  if (kind === 'meals') {
    return (
      <span className="home-overview__glyph home-overview__glyph--meals" aria-hidden="true">
        <WidgetGlyph id="dinner" />
      </span>
    )
  }

  return (
    <span className="home-overview__glyph" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" focusable="false">
        {artwork[kind]}
      </svg>
    </span>
  )
}
