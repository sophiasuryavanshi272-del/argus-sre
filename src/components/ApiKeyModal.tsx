import React, { useEffect, useRef, useState } from 'react';
import { KeyRound, X } from 'lucide-react';

interface ApiKeyModalProps {
  open: boolean;
  onClose: () => void;
  onSaveKey: (key: string) => Promise<void>;
}

/**
 * Accessible modal dialog for configuring an optional Google Gemini API key.
 */
export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({ open, onClose, onSaveKey }) => {
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gemini-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div id="gemini-modal-title" className="flex items-center gap-2 text-base font-bold text-white">
            <KeyRound className="h-5 w-5 text-cyan-400" aria-hidden="true" />
            <span>Gemini Forensic Engine (Optional)</span>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-3 text-xs leading-relaxed text-slate-300">
          ARGUS already works 100% locally with real Git diffs and deterministic forensics. Paste a free Google Gemini API key from{' '}
          <span className="font-bold text-cyan-300">aistudio.google.com</span> to also enable live LLM reasoning on every incident.
        </p>

        <label htmlFor="gemini-key-input" className="mb-1.5 block text-xs font-semibold text-slate-300">
          Gemini API Key
        </label>
        <input
          ref={inputRef}
          id="gemini-key-input"
          type="password"
          value={apiKeyDraft}
          onChange={(e) => setApiKeyDraft(e.target.value)}
          placeholder="AIza..."
          className="mb-4 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
        />

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={async () => {
              await onSaveKey('');
              setApiKeyDraft('');
              onClose();
            }}
            className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
          >
            Use Local Core
          </button>
          <button
            type="button"
            onClick={async () => {
              await onSaveKey(apiKeyDraft);
              onClose();
            }}
            className="rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2 text-xs font-bold text-white"
          >
            Save Key
          </button>
        </div>
      </div>
    </div>
  );
};

