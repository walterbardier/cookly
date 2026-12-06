import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Check, FolderPlus, FolderHeart, Plus, ChevronUp } from "lucide-react";
import type { Recipe } from "../data/mockData";
import { useCollections } from "../context/CollectionsContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { translations } from "../utils/translations";

const iosEase = [0.22, 1, 0.36, 1] as const;

const iosSpring = {
  type: "spring",
  stiffness: 430,
  damping: 32,
  mass: 0.85,
} as const;

const appleSheetSpring = {
  type: "spring",
  stiffness: 380,
  damping: 34,
  mass: 0.8,
} as const;

const COLLECTION_EMOJIS = ["📌", "🍰", "🥗", "🍝", "🔥", "🥑", "☕️", "🍋"];

interface CollectionPickerSheetProps {
  isOpen: boolean;
  recipe: Recipe;
  initialSelectedIds: string[];
  onClose: () => void;
  onSaved: (selectedIds: string[]) => void;
}

export default function CollectionPickerSheet({
  isOpen,
  recipe,
  initialSelectedIds,
  onClose,
  onSaved,
}: CollectionPickerSheetProps) {
  const { collections, createCollection, setRecipeCollections } = useCollections();
  const { language } = useLanguage();
  const { mode } = useTheme();
  const t = translations[language].recipeModal;

  const [selectedCollectionIds, setSelectedCollectionIds] = useState<string[]>(
    initialSelectedIds
  );
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [newCollectionEmoji, setNewCollectionEmoji] = useState("📌");
  const [isCreatingCollection, setIsCreatingCollection] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const collectionScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedCollectionIds(initialSelectedIds);
    setNewCollectionName("");
    setNewCollectionEmoji("📌");
    setShowCreateForm(collections.length === 0);
  }, [isOpen, initialSelectedIds, collections.length]);

  useEffect(() => {
    if (!isOpen) return;

    const handleWheelOrTouch = (e: Event) => {
      const target = e.target as Node | null;
      if (
        collectionScrollRef.current &&
        target &&
        collectionScrollRef.current.contains(target)
      ) {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    window.addEventListener("wheel", handleWheelOrTouch, { passive: false });
    window.addEventListener("touchmove", handleWheelOrTouch, { passive: false });

    return () => {
      window.removeEventListener("wheel", handleWheelOrTouch);
      window.removeEventListener("touchmove", handleWheelOrTouch);
    };
  }, [isOpen]);

  const handleCreateQuickCollection = async () => {
    if (!newCollectionName.trim() || isCreatingCollection) return;
    setIsCreatingCollection(true);
    try {
      const created = await createCollection(newCollectionName, newCollectionEmoji);
      if (created) {
        setSelectedCollectionIds((prev) =>
          prev.includes(created.id) ? prev : [...prev, created.id]
        );
        setNewCollectionName("");
        setShowCreateForm(false);
      }
    } finally {
      setIsCreatingCollection(false);
    }
  };

  const handleSaveSelection = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await setRecipeCollections(recipe.id, selectedCollectionIds);
      onSaved(selectedCollectionIds);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const sheetSolidColor = mode === "dark" ? "#16161A" : "#FFFFFF";
  const sheetFadeMask =
    "linear-gradient(to top, #000000 0%, #000000 38%, transparent 100%)";

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: iosEase }}
          onClick={onClose}
          className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/55 p-2.5 backdrop-blur-md sm:items-center sm:p-4"
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 48, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 36, scale: 0.97 }}
            transition={appleSheetSpring}
            style={{
              backgroundColor: sheetSolidColor,
              color: "var(--text-primary)",
              borderColor: "var(--border-subtle)",
              willChange: "transform, opacity",
            }}
            className="relative flex h-[72dvh] max-h-[540px] w-full max-w-[408px] flex-col overflow-hidden rounded-[34px] border shadow-[0_28px_76px_rgba(0,0,0,0.44)] sm:h-[490px]"
          >
            {/* Header fijo arriba con degradado a 0% transparencia en color y blur */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-28">
              <div
                aria-hidden="true"
                style={{
                  backgroundColor: sheetSolidColor,
                  maskImage:
                    "linear-gradient(to bottom, #000000 0%, #000000 42%, transparent 100%)",
                  WebkitMaskImage:
                    "linear-gradient(to bottom, #000000 0%, #000000 42%, transparent 100%)",
                }}
                className="h-full w-full backdrop-blur-2xl backdrop-saturate-150"
              />

              <div className="pointer-events-auto absolute inset-x-0 top-0 z-10 px-4 pt-3.5">
                <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-current opacity-20 sm:hidden" />

                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      style={{
                        background: "var(--accent-gradient)",
                        color: "var(--accent-on-primary)",
                        boxShadow: "0 8px 20px var(--accent-ring)",
                      }}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[18px]"
                    >
                      <FolderHeart size={20} strokeWidth={2.5} />
                    </div>
                    <div className="min-w-0">
                      <p className="m-0 text-[17px] font-black tracking-[-0.35px]">
                        {language === "en" ? "Save to folder" : "Guardar en carpeta"}
                      </p>
                      <p
                        style={{ color: "var(--text-muted)" }}
                        className="m-0 mt-0.5 truncate text-xs font-semibold"
                      >
                        {recipe.title}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <motion.button
                      type="button"
                      aria-label={
                        showCreateForm
                          ? language === "en"
                            ? "Close new folder form"
                            : "Cerrar crear carpeta"
                          : language === "en"
                          ? "New folder"
                          : "Nueva carpeta"
                      }
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.9 }}
                      transition={iosSpring}
                      onClick={() => setShowCreateForm((prev) => !prev)}
                      style={
                        showCreateForm
                          ? {
                              backgroundColor: "var(--accent-soft)",
                              color: "var(--accent-text)",
                            }
                          : {
                              backgroundColor: "var(--bg-pill)",
                              color: "var(--text-primary)",
                            }
                      }
                      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-none transition-colors"
                    >
                      <motion.span
                        animate={{ rotate: showCreateForm ? 180 : 0 }}
                        transition={iosSpring}
                        className="flex items-center justify-center"
                      >
                        {showCreateForm ? (
                          <ChevronUp size={18} strokeWidth={2.7} />
                        ) : (
                          <Plus size={18} strokeWidth={2.7} />
                        )}
                      </motion.span>
                    </motion.button>

                    <motion.button
                      type="button"
                      aria-label={t.cancel}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.9 }}
                      transition={iosSpring}
                      onClick={onClose}
                      style={{
                        backgroundColor: "var(--bg-pill)",
                        color: "var(--text-secondary)",
                      }}
                      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-none transition-opacity hover:opacity-85"
                    >
                      <X size={17} strokeWidth={2.6} />
                    </motion.button>
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {showCreateForm && (
                    <motion.div
                      key="create-collection-panel"
                      initial={{ opacity: 0, y: -8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      transition={{ duration: 0.22, ease: iosEase }}
                      className="mt-3.5"
                    >
                      <div
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          borderColor: "var(--border-subtle)",
                        }}
                        className="rounded-[22px] border p-3 shadow-md"
                      >
                        <div className="mb-2.5 flex items-center justify-between gap-1">
                          {COLLECTION_EMOJIS.map((em) => {
                            const active = newCollectionEmoji === em;
                            return (
                              <button
                                key={em}
                                type="button"
                                onClick={() => setNewCollectionEmoji(em)}
                                style={{
                                  backgroundColor: active
                                    ? "var(--accent-soft)"
                                    : "var(--bg-surface)",
                                  borderColor: active
                                    ? "var(--accent-primary)"
                                    : "transparent",
                                }}
                                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border text-sm transition-transform active:scale-90"
                              >
                                {em}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-2">
                          <div
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              borderColor: "var(--border-subtle)",
                            }}
                            className="flex flex-1 items-center gap-2 rounded-2xl border px-3 py-2 focus-within:border-[var(--accent-primary)]"
                          >
                            <span className="text-base leading-none">
                              {newCollectionEmoji}
                            </span>
                            <input
                              type="text"
                              value={newCollectionName}
                              onChange={(e) => setNewCollectionName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleCreateQuickCollection();
                                }
                              }}
                              placeholder={
                                language === "en"
                                  ? "Folder name (e.g. Desserts)..."
                                  : "Nombre (ej. Postres, Rápidas)..."
                              }
                              style={{ color: "var(--text-primary)" }}
                              className="w-full border-none bg-transparent text-xs font-bold outline-none placeholder:text-[var(--text-muted)]"
                            />
                          </div>

                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.93 }}
                            disabled={!newCollectionName.trim() || isCreatingCollection}
                            onClick={handleCreateQuickCollection}
                            style={
                              newCollectionName.trim()
                                ? {
                                    background: "var(--accent-gradient)",
                                    color: "var(--accent-on-primary)",
                                    boxShadow: "0 4px 12px var(--accent-ring)",
                                  }
                                : {
                                    backgroundColor: "var(--bg-pill)",
                                    color: "var(--text-muted)",
                                  }
                            }
                            className="flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-2xl border-none px-3 text-xs font-black disabled:cursor-default disabled:opacity-50"
                          >
                            <FolderPlus size={14} strokeWidth={2.5} />
                            <span>{language === "en" ? "Create" : "Crear"}</span>
                          </motion.button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Lista simple: solo foto y nombre, separada por línea discreta */}
            <div
              ref={collectionScrollRef}
              style={{
                maskImage:
                  "linear-gradient(to bottom, transparent 0%, #000 20px, #000 calc(100% - 28px), transparent 100%)",
                WebkitMaskImage:
                  "linear-gradient(to bottom, transparent 0%, #000 20px, #000 calc(100% - 28px), transparent 100%)",
              }}
              className={`h-full w-full touch-pan-y overflow-y-auto overscroll-contain px-4 pb-24 ${
                showCreateForm ? "pt-[214px]" : "pt-[92px]"
              }`}
            >
              {collections.length === 0 ? (
                <div
                  style={{ color: "var(--text-muted)" }}
                  className="py-10 text-center text-xs font-semibold"
                >
                  {language === "en"
                    ? "No folders yet"
                    : "Todavía no tenés carpetas"}
                </div>
              ) : (
                <div>
                  {collections.map((col, idx) => {
                    const colAny = col as any;
                    const folderPhoto =
                      colAny.coverImage || colAny.image || colAny.photo || null;
                    const isChecked = selectedCollectionIds.includes(col.id);
                    const isLast = idx === collections.length - 1;

                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() =>
                          setSelectedCollectionIds((prev) =>
                            prev.includes(col.id)
                              ? prev.filter((id) => id !== col.id)
                              : [...prev, col.id]
                          )
                        }
                        style={{
                          borderColor: isLast
                            ? "transparent"
                            : "var(--border-subtle)",
                        }}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 border-b bg-transparent py-3 text-left transition-opacity active:opacity-70"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {folderPhoto ? (
                            <img
                              src={folderPhoto}
                              alt={col.name}
                              className="h-10 w-10 shrink-0 rounded-xl object-cover"
                            />
                          ) : (
                            <span
                              style={{ backgroundColor: "var(--bg-pill)" }}
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base"
                            >
                              {col.emoji || "📁"}
                            </span>
                          )}

                          <span className="truncate text-[14px] font-bold">
                            {col.name}
                          </span>
                        </div>

                        <span
                          style={
                            isChecked
                              ? {
                                  background: "var(--accent-gradient)",
                                  color: "var(--accent-on-primary)",
                                }
                              : {
                                  color: "var(--text-muted)",
                                  opacity: 0.35,
                                }
                          }
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-all duration-150"
                        >
                          <Check size={14} strokeWidth={2.8} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer inferior: 0% opacidad arriba (color y blur) a 100% abajo */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-24">
              <div
                aria-hidden="true"
                style={{
                  backgroundColor: sheetSolidColor,
                  maskImage: sheetFadeMask,
                  WebkitMaskImage: sheetFadeMask,
                }}
                className="h-full w-full backdrop-blur-2xl backdrop-saturate-150"
              />

              <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-2.5 px-4 pb-4">
                <span
                  style={{ color: "var(--text-muted)" }}
                  className="pl-1 text-xs font-bold tabular-nums"
                >
                  {selectedCollectionIds.length}{" "}
                  {language === "en" ? "selected" : "seleccionadas"}
                </span>

                <motion.button
                  type="button"
                  aria-label={language === "en" ? "Save" : "Guardar"}
                  disabled={isSaving}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.92 }}
                  transition={iosSpring}
                  onClick={handleSaveSelection}
                  style={{
                    background: "var(--accent-gradient)",
                    color: "var(--accent-on-primary)",
                    boxShadow: "0 8px 20px var(--accent-ring)",
                  }}
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-none disabled:opacity-60"
                >
                  <Check size={19} strokeWidth={3} />
                </motion.button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}