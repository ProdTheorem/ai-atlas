// Inline glossary (issue #163): glossary terms in a text get a dotted underline; hover or keyboard
// focus shows the one-line definition, and Escape closes it. Definitions come from content/glossary.
import { useId, useState } from 'react'
import { glossary } from '../core/content.ts'
import { splitTerms, type GlossaryEntry } from '../core/glossary.ts'
import './term.css'

function Term({ word, entry }: { word: string; entry: GlossaryEntry }) {
  const id = useId()
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const open = (hover || focus) && !dismissed
  return (
    <span
      className="term"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => (setHover(false), setDismissed(false))}
    >
      <span
        className="term-word"
        tabIndex={0}
        aria-describedby={id}
        onFocus={() => setFocus(true)}
        onBlur={() => (setFocus(false), setDismissed(false))}
        onKeyDown={(e) => e.key === 'Escape' && open && (setDismissed(true), e.stopPropagation())}
      >
        {word}
      </span>
      <span id={id} role="tooltip" className="term-tip" hidden={!open}>
        {entry.definition}
      </span>
    </span>
  )
}

/** Text with its glossary terms (first use of each) made hoverable and focusable. */
export function GlossText({ text }: { text: string }) {
  const segs = splitTerms(text, glossary)
  if (segs.length === 1 && !segs[0].entry) return <>{text}</>
  return (
    <>
      {segs.map((s, i) =>
        s.entry ? <Term key={i} word={s.text} entry={s.entry} /> : <span key={i}>{s.text}</span>,
      )}
    </>
  )
}
