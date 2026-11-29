import { useEffect, type ReactNode } from "react"
import { IconClose } from "./Icons"

interface ModalProps {
  open: boolean
  title: string
  subtitle?: string
  size?: "md" | "lg"
  onClose: () => void
  footer?: ReactNode
  children: ReactNode
}

export function Modal({
  open,
  title,
  subtitle,
  size = "md",
  onClose,
  footer,
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={e => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
    >
      <div className={`modal-dialog ${size === "lg" ? "modal-dialog-lg" : ""}`}>
        <header className="modal-header">
          <div className="modal-header-text">
            <h3>{title}</h3>
            {subtitle && <p className="hint">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="btn-icon-ghost modal-close-btn"
            aria-label="關閉視窗"
            title="關閉 (Esc)"
            onClick={onClose}
          >
            <IconClose size={18} />
          </button>
        </header>

        <div className="modal-body">{children}</div>

        {footer && <footer className="modal-footer">{footer}</footer>}
      </div>
    </div>
  )
}
