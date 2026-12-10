import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A modal box, open for as long as it is rendered. */
export default function Popup({ title, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
    dialog.current!.querySelector("textarea")?.focus();
  }, []);

  // rendered outside the chat form, so that Enter in one of its fields doesn't send the request
  return createPortal(
    <dialog ref={dialog} className="popup wide" aria-label={title} onClose={onClose}>
      <h2>{title}</h2>
      {children}
    </dialog>,
    document.body,
  );
}
