import { X } from 'lucide-react';
import { useEffect, useId } from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  role?: 'dialog' | 'alertdialog';
  describedBy?: string;
}

let openModalCount = 0;
let previousOverflow = '';

export function Modal({ open, onClose, title, children, size = 'md', role = 'dialog', describedBy }: ModalProps) {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    if (openModalCount === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    openModalCount++;
    return () => {
      openModalCount--;
      if (openModalCount === 0) document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) return null;

  const sizeClasses = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-xl',
    xl: 'max-w-3xl',
  };

  return (
    <div className={`fixed inset-0 ${role === 'alertdialog' ? 'z-70' : 'z-50'} flex items-center justify-center p-4 animate-fade-in`}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div role={role} aria-modal="true" aria-labelledby={titleId} aria-describedby={describedBy}
        className={`relative bg-white rounded-2xl shadow-2xl w-full ${sizeClasses[size]} max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between p-5 border-b border-surface-100">
          <h2 id={titleId} className="text-base font-bold text-surface-800">{title}</h2>
          <button type="button" aria-label="بستن" onClick={onClose} className="p-1 rounded-lg text-surface-400 hover:bg-surface-100 transition-colors">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
