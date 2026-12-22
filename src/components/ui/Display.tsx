import { Children, cloneElement, isValidElement, type ComponentPropsWithRef, type CSSProperties, type ReactElement, type ReactNode } from 'react'

function plainText(node: ReactNode): string {
  return Children.toArray(node).map(child => typeof child === 'string' || typeof child === 'number' ? String(child)
    : isValidElement<{ children?: ReactNode }>(child) ? child.type === 'br' ? ' ' : plainText(child.props.children) : '').join('')
}

/** Wraps every word in a window and a rider, keeping the spaces and the <em> around them. */
function windows(node: ReactNode, count: { words: number }): ReactNode {
  return Children.map(node, child => {
    if (typeof child === 'string' || typeof child === 'number') {
      return String(child).split(/(\s+)/).map((piece, index) => !piece.trim() ? piece
        : <span key={index} className="k-word"><span style={{ '--w': count.words++ } as CSSProperties}>{piece}</span></span>)
    }
    if (!isValidElement<{ children?: ReactNode }>(child)) return child
    if (child.props.children === undefined) return child
    return cloneElement(child as ReactElement<{ children?: ReactNode }>, undefined, windows(child.props.children, count))
  })
}

/**
 * The large serif title of a signed-in page. Its words rise out of a mask one after another, like the home's greeting,
 * but in plain CSS (src/app/refined-motion.css): it plays on the first paint, before any script, and the text is in the
 * HTML. `base` swaps the type class where an area has its own (Blitz), and `as` its level where the page already has an h1. Works in server components. The accessible name is the whole sentence, not one word at a time.
 */
export default function Display({ children, className, base = 'gm-display', as: Heading = 'h1', 'aria-label': label, ...props }: ComponentPropsWithRef<'h1'> & { base?: string; as?: 'h1' | 'h2' }) {
  return <Heading {...props} aria-label={label ?? plainText(children).replace(/\s+/g, ' ').trim()} className={[base, 'k-display', className].filter(Boolean).join(' ')}>{windows(children, { words: 0 })}</Heading>
}
