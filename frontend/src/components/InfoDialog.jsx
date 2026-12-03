import { useId, useRef, useState } from 'react'

export default function InfoDialog({ title, label, children, onOpen }) {
  const dialog = useRef(null)
  const trigger = useRef(null)
  const heading = useId()
  const [opened, setOpened] = useState(false)

  function open() {
    setOpened(true)
    dialog.current.showModal()
    onOpen?.()
  }

  return <>
    <button ref={trigger} type="button" className="info-button" aria-label={label || `Details about ${title}`} aria-haspopup="dialog" title={label || `Details about ${title}`} onClick={open}>
      <span aria-hidden="true">i</span>
    </button>
    <dialog ref={dialog} className="vehicle-dialog review-dialog" aria-labelledby={heading} onClose={() => { setOpened(false); trigger.current?.focus() }}>
      <div className="vehicle-dialog-heading">
        <h2 id={heading}>{title}</h2>
        <button type="button" autoFocus onClick={() => dialog.current.close()} aria-label="Close details">×</button>
      </div>
      {opened && children}
    </dialog>
  </>
}
