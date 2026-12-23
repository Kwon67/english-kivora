'use client'

import { useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode, type Ref } from 'react'
import { isUnfolding, unfold } from '@/lib/unfold'

interface UnfoldProps extends Omit<HTMLAttributes<HTMLElement>, 'hidden' | 'inert' | 'children'> {
  open: boolean
  as?: 'div' | 'section' | 'article' | 'ul' | 'p'
  /** Keep the content in the page while closed, instead of mounting it on the first opening. */
  keepMounted?: boolean
  /** A function is only called while there is something to show, for lists that are long to put together. */
  children: ReactNode | (() => ReactNode)
}

/** A block that opens and closes in place. See `@/lib/unfold` for how it moves. */
export default function Unfold({ open, as: Tag = 'div', keepMounted = false, children, ...props }: UnfoldProps) {
  const box = useRef<HTMLElement>(null)
  const [startsHidden] = useState(!open)
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)

  useLayoutEffect(() => {
    const element = box.current
    if (!element || (!isUnfolding(element) && element.hidden === !open)) return
    // Rows brought in by a tap are already there when the block opens; they must not rise again one by one.
    element.dataset.ownMotion = ''
    element.hidden = false
    unfold(element, open, {
      onClosed: () => { element.hidden = true; setMounted(false) },
    })
  }, [open])

  const content = keepMounted || open || mounted ? (typeof children === 'function' ? children() : children) : null
  return <Tag {...props} ref={box as Ref<never>} hidden={startsHidden} inert={!open}>{content}</Tag>
}
