import { TriangleAlert } from 'lucide-react'
import type { ReactNode, Ref } from 'react'
import { Icon } from './Icon'
import './RecoveryCard.css'

export function RecoveryCard({
  title,
  headingRef,
  children,
}: {
  title: string
  headingRef?: Ref<HTMLHeadingElement>
  children: ReactNode
}) {
  return (
    <section className="content-surface recovery-card">
      <div className="recovery-card__icon">
        <Icon icon={TriangleAlert} />
      </div>
      <h1 className="page-title" ref={headingRef} tabIndex={headingRef ? -1 : undefined}>
        {title}
      </h1>
      {children}
    </section>
  )
}
