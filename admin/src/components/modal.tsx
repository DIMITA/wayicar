'use client';

import { useEffect, useId, useRef } from 'react';

/** Fenêtre native : le clavier y reste, Échap la ferme. */
export function Modal({ title, large, onClose, children }: { title: string; large?: boolean; onClose: () => void; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} className={large ? 'large' : undefined} aria-labelledby={id} onClose={onClose}>
      <h2 id={id}>{title}</h2>
      {children}
    </dialog>
  );
}
