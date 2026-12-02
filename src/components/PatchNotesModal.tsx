import { motion, AnimatePresence } from "framer-motion";
import { X, Sparkles, CheckCircle2 } from "lucide-react";

const iosEase = [0.22, 1, 0.36, 1] as const;

export type PatchNote = {
  id: string;
  version: string;
  title: string;
  summary: string;
  changes: string[];
  published_at: string;
};

type Props = {
  note: PatchNote | null;
  onClose: () => void;
};

export function PatchNotesModal({ note, onClose }: Props) {
  return (
    <AnimatePresence>
      {note && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: iosEase }}
          onClick={onClose}
          className="fixed inset-0 z-[120] flex touch-none items-end justify-center bg-black/50 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ y: "100%", scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: "100%", scale: 0.98 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            style={{
              backgroundColor: "var(--bg-subtle)",
              color: "var(--text-primary)",
            }}
            className="max-h-[85dvh] w-full max-w-[460px] touch-pan-y overflow-y-auto overscroll-contain rounded-t-[32px] p-5 shadow-[0_24px_64px_rgba(0,0,0,0.28)] sm:rounded-[34px]"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <span
                  style={{
                    backgroundColor: "var(--accent-soft)",
                    color: "var(--accent-text)",
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black"
                >
                  <Sparkles size={13} />
                  v{note.version}
                </span>
                <h2 className="m-0 mt-2 text-[22px] font-black tracking-[-0.4px]">
                  {note.title}
                </h2>
                <p
                  style={{ color: "var(--text-muted)" }}
                  className="m-0 mt-0.5 text-xs font-semibold"
                >
                  {new Date(note.published_at).toLocaleDateString()}
                </p>
              </div>

              <button
                type="button"
                aria-label="Cerrar"
                onClick={onClose}
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-primary)",
                  borderColor: "var(--border-subtle)",
                }}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border"
              >
                <X size={17} />
              </button>
            </div>

            <div
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
              className="mb-4 rounded-[22px] border p-4 text-sm leading-relaxed"
            >
              {note.summary}
            </div>

            <div className="flex flex-col gap-2.5 pb-2">
              {note.changes.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="flex items-start gap-3 rounded-[18px] border p-3.5"
                >
                  <CheckCircle2
                    size={17}
                    style={{ color: "var(--accent-text)" }}
                    className="mt-0.5 shrink-0"
                  />
                  <span className="text-sm font-semibold leading-snug">
                    {item}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}