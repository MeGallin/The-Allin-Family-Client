import type { ReactNode } from 'react'
import { FamilyBrand } from '../brand/FamilyBrand'
import { CockatielMascot } from '../mascot/CockatielMascot'
import { HearthLandscape } from '../ui/hearth-landscape/HearthLandscape'
import './AuthCard.css'

export function AuthCard({
  titleId,
  title,
  description,
  compact = false,
  children,
}: {
  titleId: string
  title: string
  description: string
  compact?: boolean
  children: ReactNode
}) {
  return (
    <section className="auth-card" data-compact={compact || undefined} aria-labelledby={titleId}>
      <div className="auth-card__scene">
        <HearthLandscape />
      </div>
      <div className="auth-card__body">
        <CockatielMascot className="auth-card__mascot" />
        <div className="auth-card__brand">
          <FamilyBrand size="medium" />
        </div>
        <h1 id={titleId}>{title}</h1>
        <p className="auth-card__intro">{description}</p>
        {children}
      </div>
    </section>
  )
}
