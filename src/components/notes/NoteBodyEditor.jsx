import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { partById, partsOf } from '../../utils/parts'
import { searchParts } from '../../utils/searchParts'
import { inlineReferenceToken, parseNoteBody, referencesInNoteBody } from '../../utils/noteContent'

const MAX_BODY_LENGTH = 20_000
const MAX_REFERENCES = 20
const REGION_IDS = ['head-and-neck', 'chest-and-upper-back', 'abdomen-and-lower-back', 'arm-and-hand', 'leg-and-foot']
const REGION_NAMES = {
  'head-and-neck': 'Head & Neck',
  'chest-and-upper-back': 'Chest & Upper Back',
  'abdomen-and-lower-back': 'Abdomen & Lower Back',
  'arm-and-hand': 'Arm & Hand',
  'leg-and-foot': 'Leg & Foot',
}

function serializeNode(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.nodeValue ?? ''
  if (node.nodeType !== Node.ELEMENT_NODE) return ''
  if (node.dataset.noteReferenceSystem && node.dataset.noteReferencePartId) {
    return inlineReferenceToken(node.dataset.noteReferenceSystem, node.dataset.noteReferencePartId)
  }
  if (node.tagName === 'BR') return '\n'
  const children = Array.from(node.childNodes, serializeNode).join('')
  return ['DIV', 'P'].includes(node.tagName) ? `${children}\n` : children
}

function serializeEditor(editor) {
  if (editor.childNodes.length === 1 && editor.firstChild?.nodeName === 'BR') return ''
  return Array.from(editor.childNodes, serializeNode).join('')
}

function visibleLength(body) {
  return parseNoteBody(body).reduce((length, segment) => {
    if (segment.type === 'text') return length + segment.text.length
    return length + (partById(segment.system, segment.partId)?.label.length ?? segment.token.length)
  }, 0)
}

function enrichBodyReferences(body) {
  return referencesInNoteBody(body).flatMap((reference) => {
    const part = partById(reference.system, reference.partId)
    return part ? [{ ...reference, regionId: part.region, label: part.label }] : []
  })
}

function renderBody(editor, body, focusPart) {
  editor.replaceChildren()
  let segments
  try { segments = parseNoteBody(body) } catch {
    editor.append(document.createTextNode(body))
    return
  }
  for (const segment of segments) {
    if (segment.type === 'text') {
      editor.append(document.createTextNode(segment.text))
      continue
    }
    const part = partById(segment.system, segment.partId)
    if (!part) {
      editor.append(document.createTextNode(segment.token))
      continue
    }
    const mention = document.createElement('button')
    mention.type = 'button'
    mention.contentEditable = 'false'
    mention.className = 'notebook-inline-reference'
    mention.dataset.noteReferenceSystem = segment.system
    mention.dataset.noteReferencePartId = String(segment.partId)
    mention.textContent = part.label
    mention.setAttribute('aria-label', `${part.label}, focus in the anatomy model`)
    mention.addEventListener('click', () => focusPart({ system: segment.system, partId: segment.partId }))
    editor.append(mention)
  }
}

function insertPlainText(text) {
  const selection = window.getSelection()
  if (!selection?.rangeCount) return
  const range = selection.getRangeAt(0)
  range.deleteContents()
  const parts = text.replace(/[\uE000\uE001]/g, '').replace(/\r\n?/g, '\n').split('\n')
  const fragment = document.createDocumentFragment()
  parts.forEach((part, index) => {
    if (index) fragment.append(document.createElement('br'))
    fragment.append(document.createTextNode(part))
  })
  const last = fragment.lastChild
  range.insertNode(fragment)
  if (last) {
    range.setStartAfter(last)
    range.collapse(true)
    selection.removeAllRanges()
    selection.addRange(range)
  }
}

export default function NoteBodyEditor({ id, body, currentSystem, currentRegion, currentPart, onChange, onFocusPart, disabled = false }) {
  const editorRef = useRef(null)
  const searchRef = useRef(null)
  const pickerRef = useRef(null)
  const insertionRangeRef = useRef(null)
  const renderedBodyRef = useRef(null)
  const focusPartRef = useRef(onFocusPart)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [limitReached, setLimitReached] = useState(false)
  const [position, setPosition] = useState({ left: 8, top: 8 })
  const pickerId = useId()
  const searchId = useId()
  const currentPartId = currentPart?.id

  useLayoutEffect(() => { focusPartRef.current = onFocusPart }, [onFocusPart])

  useLayoutEffect(() => {
    if (!editorRef.current || renderedBodyRef.current === body) return
    renderBody(editorRef.current, body, (reference) => focusPartRef.current(reference))
    renderedBodyRef.current = body
  }, [body])

  const candidates = useMemo(() => {
    const systems = [currentSystem, currentSystem === 'skeletal' ? 'muscular' : 'skeletal']
    const regions = [currentRegion, ...REGION_IDS.filter((regionId) => regionId !== currentRegion)]
    const orderedPairs = [
      [currentSystem, currentRegion],
      [systems[1], currentRegion],
      ...regions.slice(1).flatMap((regionId) => systems.map((system) => [system, regionId])),
    ]
    const found = new Map()
    if (currentPartId !== undefined) {
      const part = partById(currentSystem, currentPartId)
      if (part) found.set(`${currentSystem}:${part.id}`, { ...part, system: currentSystem })
    }
    for (const [system, regionId] of orderedPairs) {
      if (!REGION_IDS.includes(regionId)) continue
      for (const part of partsOf(system, regionId, false)) found.set(`${system}:${part.id}`, { ...part, system })
    }
    return [...found.values()]
  }, [currentSystem, currentRegion, currentPartId])

  const matches = useMemo(() => {
    const results = query.trim()
      ? searchParts(candidates, query).slice(0, 8)
      : candidates.slice(0, 8)
    return results
  }, [candidates, query])

  useLayoutEffect(() => {
    if (!pickerOpen) return undefined
    const outsidePress = (event) => {
      if (!pickerRef.current?.contains(event.target) && !editorRef.current?.contains(event.target)) {
        setPickerOpen(false)
        insertionRangeRef.current = null
      }
    }
    document.addEventListener('pointerdown', outsidePress)
    return () => document.removeEventListener('pointerdown', outsidePress)
  }, [pickerOpen])

  useLayoutEffect(() => {
    if (pickerOpen && !disabled) requestAnimationFrame(() => searchRef.current?.focus({ preventScroll: true }))
  }, [pickerOpen, disabled])

  const publishBody = (nextBody) => {
    try {
      if (visibleLength(nextBody) > MAX_BODY_LENGTH) {
        setLimitReached(true)
        return false
      }
      const references = enrichBodyReferences(nextBody)
      if (references.length > MAX_REFERENCES) {
        setLimitReached(true)
        return false
      }
      renderedBodyRef.current = nextBody
      setLimitReached(false)
      onChange({ body: nextBody, references })
      return true
    } catch {
      setLimitReached(true)
      return false
    }
  }

  const restoreInsertionPoint = (range) => {
    const editor = editorRef.current
    if (!range || !editor) return
    editor.focus({ preventScroll: true })
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
  }

  const closePicker = (restore = false) => {
    const range = insertionRangeRef.current?.cloneRange()
    setPickerOpen(false)
    insertionRangeRef.current = null
    if (restore && range) requestAnimationFrame(() => restoreInsertionPoint(range))
  }

  const openPicker = () => {
    const editor = editorRef.current
    const selection = window.getSelection()
    if (!editor || !selection?.rangeCount || !editor.contains(selection.anchorNode)) return
    const range = selection.getRangeAt(0).cloneRange()
    insertionRangeRef.current = range
    const caret = range.cloneRange()
    caret.collapse(false)
    const caretRect = caret.getBoundingClientRect()
    const editorRect = editor.getBoundingClientRect()
    const popupWidth = Math.min(320, editorRect.width - 16)
    const popupHeight = Math.min(258, editorRect.height - 16)
    const caretTop = caretRect.height ? caretRect.top : editorRect.top + 8
    const caretBottom = caretRect.height ? caretRect.bottom : caretTop
    const left = Math.min(Math.max(8, caretRect.left - editorRect.left), Math.max(8, editorRect.width - popupWidth - 8))
    let top = caretBottom - editorRect.top + 6
    if (top + popupHeight > editorRect.height - 8) top = Math.max(8, caretTop - editorRect.top - popupHeight - 6)
    setPosition({ left, top })
    setQuery('')
    setActiveIndex(0)
    setLimitReached(false)
    setPickerOpen(true)
  }

  const insertMention = (part) => {
    const editor = editorRef.current
    const range = insertionRangeRef.current
    if (!editor || !range || !editor.contains(range.commonAncestorContainer)) return
    const existing = referencesInNoteBody(serializeEditor(editor))
    const alreadyReferenced = existing.some((reference) => reference.system === part.system && reference.partId === part.id)
    if (!alreadyReferenced && existing.length >= MAX_REFERENCES) {
      setLimitReached(true)
      return
    }
    const previousBody = serializeEditor(editor)

    range.deleteContents()
    const mention = document.createElement('button')
    mention.type = 'button'
    mention.contentEditable = 'false'
    mention.className = 'notebook-inline-reference'
    mention.dataset.noteReferenceSystem = part.system
    mention.dataset.noteReferencePartId = String(part.id)
    mention.textContent = part.label
    mention.setAttribute('aria-label', `${part.label}, focus in the anatomy model`)
    mention.addEventListener('click', () => focusPartRef.current({ system: part.system, partId: part.id }))
    range.insertNode(mention)

    const separator = mention.nextSibling
    const hasSeparator = separator?.nodeType === Node.TEXT_NODE && /^[\s.,;:!?)]/.test(separator.nodeValue ?? '')
    if (!hasSeparator) mention.after(document.createTextNode(' '))

    const afterMention = document.createRange()
    const nextNode = mention.nextSibling
    if (nextNode?.nodeType === Node.TEXT_NODE && !hasSeparator) afterMention.setStart(nextNode, 1)
    else afterMention.setStartAfter(mention)
    afterMention.collapse(true)
    editor.focus({ preventScroll: true })
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(afterMention)
    insertionRangeRef.current = null
    setPickerOpen(false)
    if (!publishBody(serializeEditor(editor))) {
      renderBody(editor, previousBody, (reference) => focusPartRef.current(reference))
      renderedBodyRef.current = previousBody
    }
  }

  const handleInput = () => {
    const editor = editorRef.current
    if (!editor) return
    const nextBody = serializeEditor(editor)
    if (!publishBody(nextBody)) {
      renderBody(editor, renderedBodyRef.current ?? '', (reference) => focusPartRef.current(reference))
    }
  }

  const removeAdjacentMention = (event) => {
    const editor = editorRef.current
    const selection = window.getSelection()
    if (!editor || !selection?.rangeCount || !selection.isCollapsed) return false
    if (event.target instanceof HTMLElement && event.target.matches('.notebook-inline-reference')) {
      const mention = event.target
      const range = document.createRange()
      range.setStartBefore(mention)
      range.collapse(true)
      mention.remove()
      editor.focus({ preventScroll: true })
      selection.removeAllRanges()
      selection.addRange(range)
      handleInput()
      return true
    }

    const range = selection.getRangeAt(0)
    let container = range.startContainer
    const backwards = event.key === 'Backspace'
    let adjacent
    let canClimb
    if (container.nodeType === Node.TEXT_NODE) {
      const atEdge = backwards ? range.startOffset === 0 : range.startOffset === container.nodeValue.length
      if (!atEdge) return false
      adjacent = backwards ? container.previousSibling : container.nextSibling
      canClimb = !adjacent
    } else {
      adjacent = container.childNodes[backwards ? range.startOffset - 1 : range.startOffset] ?? null
      canClimb = !adjacent && (backwards ? range.startOffset === 0 : range.startOffset === container.childNodes.length)
    }
    while (!adjacent && canClimb && container !== editor && container.parentNode) {
      const parent = container.parentNode
      const index = Array.prototype.indexOf.call(parent.childNodes, container)
      adjacent = parent.childNodes[backwards ? index - 1 : index + 1] ?? null
      canClimb = backwards ? index === 0 : index === parent.childNodes.length - 1
      container = parent
    }
    if (!(adjacent instanceof HTMLElement) || !adjacent.matches('.notebook-inline-reference')) return false
    event.preventDefault()
    adjacent.remove()
    handleInput()
    return true
  }

  const handleEditorKeyDown = (event) => {
    if (disabled || event.isComposing) return
    if (event.key === '@') {
      event.preventDefault()
      openPicker()
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      removeAdjacentMention(event)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const selection = window.getSelection()
      if (!selection?.rangeCount || !editorRef.current?.contains(selection.anchorNode)) return
      const range = selection.getRangeAt(0)
      range.deleteContents()
      const lineBreak = document.createElement('br')
      range.insertNode(lineBreak)
      range.setStartAfter(lineBreak)
      range.collapse(true)
      selection.removeAllRanges()
      selection.addRange(range)
      handleInput()
    }
  }

  const handlePaste = (event) => {
    if (disabled) return
    event.preventDefault()
    insertPlainText(event.clipboardData.getData('text/plain'))
    handleInput()
  }

  const handlePickerKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closePicker(true)
    } else if (event.key === 'ArrowDown' && matches.length) {
      event.preventDefault()
      setActiveIndex((index) => (index + 1) % matches.length)
    } else if (event.key === 'ArrowUp' && matches.length) {
      event.preventDefault()
      setActiveIndex((index) => (index + matches.length - 1) % matches.length)
    } else if (event.key === 'Enter' && matches[activeIndex]) {
      event.preventDefault()
      insertMention(matches[activeIndex])
    }
  }

  return (
    <div className="notebook-body-wrap">
      <label className="sr-only" htmlFor={id}>Note body</label>
      <div
        ref={editorRef}
        id={id}
        className="notebook-body-editor viewer-scrollbar"
        role="textbox"
        aria-multiline="true"
        aria-label="Note body"
        aria-describedby={`${id}-hint`}
        aria-disabled={disabled}
        contentEditable={disabled ? 'false' : 'plaintext-only'}
        suppressContentEditableWarning
        data-placeholder="Write what you want to remember…"
        spellCheck="true"
        onKeyDown={handleEditorKeyDown}
        onInput={handleInput}
        onPaste={handlePaste}
        onPointerDown={() => { if (pickerOpen) closePicker() }}
      />
      <div className="notebook-editor-hint" id={`${id}-hint`}>
        <span>Type @ to link an anatomy part.</span>
        {limitReached && <span role="status">A note can contain up to 20,000 characters and reference 20 unique parts.</span>}
      </div>
      {pickerOpen && !disabled && <div ref={pickerRef} className="notebook-mention-picker" style={position} id={pickerId}>
        <label className="sr-only" htmlFor={searchId}>Search anatomy parts to insert</label>
        <input
          ref={searchRef}
          id={searchId}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls={`${pickerId}-results`}
          aria-activedescendant={matches[activeIndex] ? `${pickerId}-option-${activeIndex}` : undefined}
          value={query}
          placeholder="Search anatomy parts"
          onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); setLimitReached(false) }}
          onKeyDown={handlePickerKeyDown}
          onBlur={(event) => {
            if (!pickerRef.current?.contains(event.relatedTarget) && !editorRef.current?.contains(event.relatedTarget)) {
              setPickerOpen(false)
              insertionRangeRef.current = null
            }
          }}
        />
        <ul className="notebook-mention-results viewer-scrollbar" id={`${pickerId}-results`} role="listbox" aria-label="Anatomy parts">
          {matches.map((part, index) => <li key={`${part.system}:${part.id}`}>
            <button
              type="button"
              id={`${pickerId}-option-${index}`}
              role="option"
              aria-selected={activeIndex === index}
              tabIndex={-1}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => insertMention(part)}
            >
              <span>{part.label}<small>{REGION_NAMES[part.region]} · {part.system}</small></span>
              <span className="notebook-mention-enter">↵</span>
            </button>
          </li>)}
          {!matches.length && <li className="notebook-no-results">No anatomy parts match “{query.trim()}”.</li>}
        </ul>
        <p className="notebook-mention-help">Choose a part to insert its underlined name.</p>
      </div>}
    </div>
  )
}
