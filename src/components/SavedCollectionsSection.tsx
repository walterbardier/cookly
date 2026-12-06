import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  Trash2,
  X,
  Lock,
  ChevronLeft,
  ChevronUp,
  FolderPlus,
} from "lucide-react";

import { Recipe } from "../data/mockData";
import { useCollections, RecipeCollection } from "../context/CollectionsContext";

const iosEase = [0.22, 1, 0.36, 1] as const;
const iosSoftSpring = {
  type: "spring",
  stiffness: 340,
  damping: 32,
  mass: 0.9,
} as const;
const FOLDER_EMOJIS = ["📌", "🍰", "🥗", "🍝", "🔥", "🥑", "☕️", "🍋"];
const LONG_PRESS_MS = 420;

interface SavedCollectionsSectionProps {
  savedList: Recipe[];
  lang: "es" | "en";
  onOpenRecipe: (recipe: Recipe) => void;
}

export default function SavedCollectionsSection({
  savedList,
  lang,
  onOpenRecipe,
}: SavedCollectionsSectionProps) {
  const collectionsCtx = useCollections() as any;
  const { collections, createCollection, toggleRecipeInCollection } =
    collectionsCtx;
  const deleteCollectionFn:
    | ((id: string) => Promise<void> | void)
    | undefined =
    collectionsCtx.deleteCollection ??
    collectionsCtx.removeCollection ??
    collectionsCtx.deleteFolder;

  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(
    null
  );
  const [hiddenCollectionIds, setHiddenCollectionIds] = useState<Set<string>>(
    () => new Set()
  );
  const [showCreateBox, setShowCreateBox] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [folderEmoji, setFolderEmoji] = useState("📌");

  // Selección de recetas dentro de una carpeta
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedRecipeIds, setSelectedRecipeIds] = useState<Set<string>>(
    () => new Set()
  );

  // Selección de carpetas + confirmación de borrado
  const [isFolderSelectionMode, setIsFolderSelectionMode] = useState(false);
  const [selectedFolderIds, setSelectedFolderIds] = useState<Set<string>>(
    () => new Set()
  );
  const [showDeleteFoldersConfirm, setShowDeleteFoldersConfirm] =
    useState(false);
  const [isDeletingFolders, setIsDeletingFolders] = useState(false);

  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  const folderLongPressTimerRef = useRef<number | null>(null);
  const folderLongPressTriggeredRef = useRef(false);

  const clearLongPressTimer = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const clearFolderLongPressTimer = useCallback(() => {
    if (folderLongPressTimerRef.current !== null) {
      window.clearTimeout(folderLongPressTimerRef.current);
      folderLongPressTimerRef.current = null;
    }
  }, []);

  const exitSelectionMode = useCallback(() => {
    clearLongPressTimer();
    setIsSelectionMode(false);
    setSelectedRecipeIds(new Set());
  }, [clearLongPressTimer]);

  const exitFolderSelectionMode = useCallback(() => {
    clearFolderLongPressTimer();
    setIsFolderSelectionMode(false);
    setSelectedFolderIds(new Set());
    setShowDeleteFoldersConfirm(false);
  }, [clearFolderLongPressTimer]);

  useEffect(() => {
    exitSelectionMode();
  }, [activeCollectionId, exitSelectionMode]);

  useEffect(() => {
    return () => {
      clearLongPressTimer();
      clearFolderLongPressTimer();
    };
  }, [clearLongPressTimer, clearFolderLongPressTimer]);

  const visibleCollections: RecipeCollection[] = useMemo(
    () =>
      (collections as RecipeCollection[]).filter(
        (c) => !hiddenCollectionIds.has(String(c.id))
      ),
    [collections, hiddenCollectionIds]
  );

  const recipesById = useMemo(() => {
    const map = new Map<string, Recipe>();
    savedList.forEach((r) => map.set(String(r.id), r));
    return map;
  }, [savedList]);

  const activeCollection: RecipeCollection | null = useMemo(() => {
    if (!activeCollectionId) return null;
    return (
      visibleCollections.find(
        (c) => String(c.id) === String(activeCollectionId)
      ) || null
    );
  }, [activeCollectionId, visibleCollections]);

  const allRecipeIdsInCollections = useMemo(() => {
    const set = new Set<string>();
    visibleCollections.forEach((c) =>
      c.recipeIds.forEach((id) => set.add(String(id)))
    );
    return set;
  }, [visibleCollections]);

  const uncollectedSaved = useMemo(
    () => savedList.filter((r) => !allRecipeIdsInCollections.has(String(r.id))),
    [allRecipeIdsInCollections, savedList]
  );

  const collectedSaved = useMemo(
    () => savedList.filter((r) => allRecipeIdsInCollections.has(String(r.id))),
    [allRecipeIdsInCollections, savedList]
  );

  const orderedBottomSaved = useMemo(
    () => [...uncollectedSaved, ...collectedSaved],
    [collectedSaved, uncollectedSaved]
  );

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    await createCollection(folderName, folderEmoji);
    setFolderName("");
    setFolderEmoji("📌");
    setShowCreateBox(false);
  };

  // --- Recetas dentro de carpeta ---
  const toggleSelectRecipe = useCallback((recipeId: string) => {
    setSelectedRecipeIds((prev) => {
      const next = new Set(prev);
      if (next.has(recipeId)) {
        next.delete(recipeId);
      } else {
        next.add(recipeId);
      }
      return next;
    });
  }, []);

  const handlePointerDownRecipe = useCallback(
    (recipeId: string) => {
      longPressTriggeredRef.current = false;
      clearLongPressTimer();

      longPressTimerRef.current = window.setTimeout(() => {
        longPressTriggeredRef.current = true;
        setIsSelectionMode(true);
        setSelectedRecipeIds((prev) => {
          const next = new Set(prev);
          next.add(recipeId);
          return next;
        });
      }, LONG_PRESS_MS);
    },
    [clearLongPressTimer]
  );

  const handlePointerEndRecipe = useCallback(() => {
    clearLongPressTimer();
  }, [clearLongPressTimer]);

  const handleClickRecipeInFolder = useCallback(
    (recipe: Recipe) => {
      const recipeKey = String(recipe.id);

      if (longPressTriggeredRef.current) {
        longPressTriggeredRef.current = false;
        return;
      }

      if (isSelectionMode) {
        toggleSelectRecipe(recipeKey);
        return;
      }

      onOpenRecipe(recipe);
    },
    [isSelectionMode, onOpenRecipe, toggleSelectRecipe]
  );

  const handleDeleteSelectedFromFolder = async () => {
    if (!activeCollection || selectedRecipeIds.size === 0) return;

    const idsToRemove = activeCollection.recipeIds.filter((id) =>
      selectedRecipeIds.has(String(id))
    );

    for (const id of idsToRemove) {
      await toggleRecipeInCollection(activeCollection.id, id);
    }

    exitSelectionMode();
  };

  // --- Carpetas ---
  const toggleSelectFolder = useCallback((folderId: string) => {
    setSelectedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  }, []);

  const handlePointerDownFolder = useCallback(
    (folderId: string) => {
      folderLongPressTriggeredRef.current = false;
      clearFolderLongPressTimer();

      folderLongPressTimerRef.current = window.setTimeout(() => {
        folderLongPressTriggeredRef.current = true;
        setShowCreateBox(false);
        setIsFolderSelectionMode(true);
        setSelectedFolderIds((prev) => {
          const next = new Set(prev);
          next.add(folderId);
          return next;
        });
      }, LONG_PRESS_MS);
    },
    [clearFolderLongPressTimer]
  );

  const handlePointerEndFolder = useCallback(() => {
    clearFolderLongPressTimer();
  }, [clearFolderLongPressTimer]);

  const handleClickFolder = useCallback(
    (folderId: string) => {
      const key = String(folderId);

      if (folderLongPressTriggeredRef.current) {
        folderLongPressTriggeredRef.current = false;
        return;
      }

      if (isFolderSelectionMode) {
        toggleSelectFolder(key);
        return;
      }

      setActiveCollectionId(key);
    },
    [isFolderSelectionMode, toggleSelectFolder]
  );

  const handleConfirmDeleteSelectedFolders = async () => {
    if (selectedFolderIds.size === 0 || isDeletingFolders) return;

    setIsDeletingFolders(true);
    try {
      const idsToDelete = Array.from(selectedFolderIds);

      if (typeof deleteCollectionFn === "function") {
        for (const id of idsToDelete) {
          await deleteCollectionFn(id);
        }
      } else {
        setHiddenCollectionIds((prev) => {
          const next = new Set(prev);
          idsToDelete.forEach((id) => next.add(id));
          return next;
        });
      }

      exitFolderSelectionMode();
    } finally {
      setIsDeletingFolders(false);
    }
  };

  if (activeCollection) {
    const folderRecipes = activeCollection.recipeIds
      .map((id) => recipesById.get(String(id)))
      .filter(Boolean) as Recipe[];

    const selectedCount = selectedRecipeIds.size;

    return (
      <motion.div
        key={`collection-detail-${activeCollection.id}`}
        initial={{ opacity: 0, y: 12, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.99 }}
        transition={{ duration: 0.28, ease: iosEase }}
        className="pt-1"
      >
        <div className="mb-4 flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <motion.button
              type="button"
              aria-label={
                isSelectionMode
                  ? lang === "en"
                    ? "Cancel selection"
                    : "Cancelar selección"
                  : lang === "en"
                    ? "Back"
                    : "Volver"
              }
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.9 }}
              transition={{ type: "spring", stiffness: 460, damping: 28 }}
              onClick={() => {
                if (isSelectionMode) {
                  exitSelectionMode();
                } else {
                  setActiveCollectionId(null);
                }
              }}
              style={{
                backgroundColor: isSelectionMode
                  ? "var(--bg-pill)"
                  : "var(--bg-surface)",
                color: "var(--text-primary)",
                borderColor: "var(--border-subtle)",
              }}
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border shadow-[0_3px_12px_rgba(0,0,0,0.05)] backdrop-blur-md transition-colors"
            >
              <AnimatePresence mode="wait" initial={false}>
                {isSelectionMode ? (
                  <motion.span
                    key="cancel-selection-x"
                    initial={{ opacity: 0, scale: 0.72, rotate: -45 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.72, rotate: 45 }}
                    transition={{ duration: 0.18, ease: iosEase }}
                    className="flex items-center justify-center"
                  >
                    <X size={18} strokeWidth={2.5} />
                  </motion.span>
                ) : (
                  <motion.span
                    key="back-chevron"
                    initial={{ opacity: 0, scale: 0.72, x: -4 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.72, x: 4 }}
                    transition={{ duration: 0.18, ease: iosEase }}
                    className="flex items-center justify-center"
                  >
                    <ChevronLeft size={19} strokeWidth={2.5} />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>

            <div className="min-w-0">
              <p className="m-0 flex items-center gap-1.5 truncate text-[15px] font-black tracking-[-0.2px]">
                <span>{activeCollection.emoji}</span>
                <span>{activeCollection.name}</span>
              </p>
              <p
                style={{ color: "var(--text-muted)" }}
                className="m-0 text-[11px] font-bold"
              >
                {isSelectionMode
                  ? lang === "en"
                    ? `${selectedCount} selected`
                    : `${selectedCount} seleccionadas`
                  : `${folderRecipes.length} ${
                      lang === "en" ? "recipes" : "recetas"
                    }`}
              </p>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {isSelectionMode && (
              <motion.button
                key="delete-selected-trash-btn"
                type="button"
                aria-label={
                  lang === "en"
                    ? "Remove selected recipes"
                    : "Quitar recetas seleccionadas"
                }
                disabled={selectedCount === 0}
                initial={{ opacity: 0, scale: 0.82 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.82 }}
                whileHover={selectedCount > 0 ? { scale: 1.06 } : undefined}
                whileTap={selectedCount > 0 ? { scale: 0.92 } : undefined}
                transition={{ type: "spring", stiffness: 460, damping: 28 }}
                onClick={handleDeleteSelectedFromFolder}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-none bg-[#FF3B30] text-white shadow-[0_6px_16px_rgba(255,59,48,0.28)] transition-opacity disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Trash2 size={16} strokeWidth={2.35} />
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {folderRecipes.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: iosEase }}
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="rounded-[28px] border px-6 py-11 text-center shadow-[0_4px_18px_rgba(0,0,0,0.03)]"
          >
            <p className="m-0 text-sm font-extrabold">
              {lang === "en"
                ? "This collection is empty"
                : "Esta carpeta está vacía"}
            </p>
            <p
              style={{ color: "var(--text-muted)" }}
              className="m-0 mt-1 text-xs font-medium"
            >
              {lang === "en"
                ? "Long-press Save or tap the folder icon on any recipe to add it"
                : "Mantené apretado Guardar o tocá el ícono de carpeta en una receta para sumarla"}
            </p>
          </motion.div>
        ) : (
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: {
                transition: {
                  staggerChildren: 0.03,
                  delayChildren: 0.03,
                },
              },
            }}
            className="grid grid-cols-3 gap-2 lg:grid-cols-4 lg:gap-3"
          >
            {folderRecipes.map((recipe) => {
              const recipeKey = String(recipe.id);
              const isSelected = selectedRecipeIds.has(recipeKey);

              return (
                <motion.button
                  key={recipe.id}
                  type="button"
                  variants={{
                    hidden: { opacity: 0, y: 10, scale: 0.96 },
                    visible: {
                      opacity: 1,
                      y: 0,
                      scale: 1,
                      transition: iosSoftSpring,
                    },
                  }}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  onPointerDown={() => handlePointerDownRecipe(recipeKey)}
                  onPointerUp={handlePointerEndRecipe}
                  onPointerLeave={handlePointerEndRecipe}
                  onPointerCancel={handlePointerEndRecipe}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    longPressTriggeredRef.current = true;
                    setIsSelectionMode(true);
                    setSelectedRecipeIds((prev) => {
                      const next = new Set(prev);
                      next.add(recipeKey);
                      return next;
                    });
                  }}
                  onClick={() => handleClickRecipeInFolder(recipe)}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: isSelected
                      ? "var(--accent-primary)"
                      : "var(--border-subtle)",
                    boxShadow: isSelected
                      ? "0 0 0 2px var(--accent-ring)"
                      : undefined,
                  }}
                  className="group relative aspect-square cursor-pointer overflow-hidden rounded-[22px] border p-0 shadow-[0_4px_14px_rgba(0,0,0,0.04)] transition-all duration-200"
                >
                  <img
                    src={recipe.image}
                    alt={recipe.title}
                    draggable={false}
                    className={`h-full w-full object-cover transition-transform duration-300 ease-out ${
                      isSelected
                        ? "scale-95 brightness-75"
                        : "group-hover:scale-105"
                    }`}
                  />

                  <AnimatePresence initial={false}>
                    {isSelectionMode && (
                      <motion.span
                        key={`check-${recipeKey}`}
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.7 }}
                        transition={{ duration: 0.16, ease: iosEase }}
                        style={
                          isSelected
                            ? {
                                background: "var(--accent-gradient)",
                                color: "var(--accent-on-primary)",
                                borderColor: "transparent",
                              }
                            : {
                                backgroundColor: "rgba(0, 0, 0, 0.35)",
                                color: "rgba(255, 255, 255, 0.85)",
                                borderColor: "rgba(255, 255, 255, 0.75)",
                              }
                        }
                        className="pointer-events-none absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full border backdrop-blur-md transition-colors"
                      >
                        {isSelected && <Check size={13} strokeWidth={3} />}
                      </motion.span>
                    )}
                  </AnimatePresence>

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                  <p className="pointer-events-none absolute inset-x-2.5 bottom-2.5 m-0 line-clamp-2 text-left text-[11px] font-extrabold leading-[1.25] text-white">
                    {recipe.title}
                  </p>
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </motion.div>
    );
  }

  const selectedFolderCount = selectedFolderIds.size;

  return (
    <div className="space-y-6 pt-2">
      <div>
        <div className="mb-3 flex items-center justify-between px-0.5">
          <span
            style={{ color: "var(--text-muted)" }}
            className="text-[11px] font-extrabold uppercase tracking-[0.07em]"
          >
            {isFolderSelectionMode
              ? lang === "en"
                ? `${selectedFolderCount} selected`
                : `${selectedFolderCount} seleccionadas`
              : lang === "en"
                ? "Collections"
                : "Carpetas"}
          </span>

          <div className="flex items-center gap-2">
            <AnimatePresence initial={false}>
              {isFolderSelectionMode && (
                <motion.button
                  key="cancel-folder-selection-x"
                  type="button"
                  aria-label={
                    lang === "en"
                      ? "Cancel folder selection"
                      : "Cancelar selección de carpetas"
                  }
                  initial={{ opacity: 0, scale: 0.72, x: 8 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.72, x: 8 }}
                  transition={{ type: "spring", stiffness: 460, damping: 28 }}
                  whileHover={{ scale: 1.07 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={exitFolderSelectionMode}
                  style={{
                    backgroundColor: "var(--bg-pill)",
                    color: "var(--text-primary)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border shadow-[0_3px_12px_rgba(0,0,0,0.05)] backdrop-blur-xl transition-colors"
                >
                  <X size={18} strokeWidth={2.5} />
                </motion.button>
              )}
            </AnimatePresence>

            {isFolderSelectionMode ? (
              <motion.button
                key="delete-selected-folders-trash"
                type="button"
                aria-label={
                  lang === "en"
                    ? "Delete selected folders"
                    : "Borrar carpetas seleccionadas"
                }
                disabled={selectedFolderCount === 0}
                initial={{ opacity: 0, scale: 0.78 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.78 }}
                whileHover={
                  selectedFolderCount > 0 ? { scale: 1.07 } : undefined
                }
                whileTap={
                  selectedFolderCount > 0 ? { scale: 0.9 } : undefined
                }
                transition={{ type: "spring", stiffness: 480, damping: 28 }}
                onClick={() => {
                  if (selectedFolderCount > 0) {
                    setShowDeleteFoldersConfirm(true);
                  }
                }}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-none bg-[#FF3B30] text-white shadow-[0_6px_16px_rgba(255,59,48,0.28)] transition-opacity disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Trash2 size={17} strokeWidth={2.35} />
              </motion.button>
            ) : (
              <motion.button
                key="toggle-create-folder-btn"
                type="button"
                aria-label={
                  showCreateBox
                    ? lang === "en"
                      ? "Collapse new collection"
                      : "Cerrar nueva carpeta"
                    : lang === "en"
                      ? "New collection"
                      : "Nueva carpeta"
                }
                whileHover={{ scale: 1.07 }}
                whileTap={{ scale: 0.9 }}
                transition={{ type: "spring", stiffness: 480, damping: 28 }}
                onClick={() => setShowCreateBox((prev) => !prev)}
                style={{
                  backgroundColor: showCreateBox
                    ? "var(--bg-pill)"
                    : "var(--accent-soft)",
                  color: showCreateBox
                    ? "var(--text-primary)"
                    : "var(--accent-text)",
                  borderColor: "var(--border-subtle)",
                }}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border shadow-[0_3px_12px_rgba(0,0,0,0.05)] backdrop-blur-xl transition-colors"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {showCreateBox ? (
                    <motion.span
                      key="folder-chevron-up"
                      initial={{ opacity: 0, y: 4, scale: 0.85 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.85 }}
                      transition={{ duration: 0.2, ease: iosEase }}
                      className="flex items-center justify-center"
                    >
                      <ChevronUp size={18} strokeWidth={2.5} />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="folder-plus-icon"
                      initial={{ opacity: 0, y: -4, scale: 0.85 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.85 }}
                      transition={{ duration: 0.2, ease: iosEase }}
                      className="flex items-center justify-center"
                    >
                      <FolderPlus size={18} strokeWidth={2.35} />
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            )}
          </div>
        </div>

        <AnimatePresence initial={false}>
          {showCreateBox && !isFolderSelectionMode && (
            <motion.form
              onSubmit={handleCreateFolder}
              initial={{ opacity: 0, height: 0, marginBottom: 0, scale: 0.98 }}
              animate={{
                opacity: 1,
                height: "auto",
                marginBottom: 14,
                scale: 1,
              }}
              exit={{ opacity: 0, height: 0, marginBottom: 0, scale: 0.98 }}
              transition={{ duration: 0.28, ease: iosEase }}
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
              className="overflow-hidden rounded-[24px] border p-3.5 shadow-[0_6px_22px_rgba(0,0,0,0.05)] backdrop-blur-xl"
            >
              <div className="mb-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
                {FOLDER_EMOJIS.map((em) => {
                  const selected = folderEmoji === em;
                  return (
                    <motion.button
                      key={em}
                      type="button"
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.9 }}
                      transition={{
                        type: "spring",
                        stiffness: 480,
                        damping: 26,
                      }}
                      onClick={() => setFolderEmoji(em)}
                      style={{
                        backgroundColor: selected
                          ? "var(--accent-soft)"
                          : "var(--bg-subtle)",
                        borderColor: selected
                          ? "var(--accent-primary)"
                          : "transparent",
                      }}
                      className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border text-sm transition-colors"
                    >
                      {em}
                    </motion.button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  placeholder={
                    lang === "en"
                      ? "Folder name (e.g. Weekend)"
                      : "Nombre (ej. Finde, Postres)..."
                  }
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    color: "var(--text-primary)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="min-w-0 flex-1 rounded-full border px-3 py-1.5 text-[11px] font-bold outline-none transition-colors focus:border-[var(--accent-primary)] placeholder:text-[11px]"
                />
                <motion.button
                  type="submit"
                  aria-label={lang === "en" ? "Create folder" : "Crear carpeta"}
                  disabled={!folderName.trim()}
                  whileHover={folderName.trim() ? { scale: 1.06 } : undefined}
                  whileTap={folderName.trim() ? { scale: 0.9 } : undefined}
                  transition={{ type: "spring", stiffness: 480, damping: 28 }}
                  style={{
                    background: "var(--accent-gradient)",
                    color: "var(--accent-on-primary)",
                  }}
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-none shadow-xs transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Check size={16} strokeWidth={2.8} />
                </motion.button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {visibleCollections.length > 0 && (
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: {
                transition: {
                  staggerChildren: 0.035,
                  delayChildren: 0.03,
                },
              },
            }}
            className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
          >
            {visibleCollections.map((col) => {
              const folderKey = String(col.id);
              const isSelected = selectedFolderIds.has(folderKey);
              const thumbs = col.recipeIds
                .map((id) => recipesById.get(String(id))?.image)
                .filter(Boolean)
                .slice(0, 3) as string[];

              return (
                <motion.button
                  key={col.id}
                  type="button"
                  variants={{
                    hidden: { opacity: 0, y: 10, scale: 0.97 },
                    visible: {
                      opacity: 1,
                      y: 0,
                      scale: 1,
                      transition: iosSoftSpring,
                    },
                  }}
                  whileHover={{ y: -3, scale: 1.012 }}
                  whileTap={{ scale: 0.97 }}
                  transition={iosSoftSpring}
                  onPointerDown={() => handlePointerDownFolder(folderKey)}
                  onPointerUp={handlePointerEndFolder}
                  onPointerLeave={handlePointerEndFolder}
                  onPointerCancel={handlePointerEndFolder}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    folderLongPressTriggeredRef.current = true;
                    setShowCreateBox(false);
                    setIsFolderSelectionMode(true);
                    setSelectedFolderIds((prev) => {
                      const next = new Set(prev);
                      next.add(folderKey);
                      return next;
                    });
                  }}
                  onClick={() => handleClickFolder(folderKey)}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: isSelected
                      ? "var(--accent-primary)"
                      : "var(--border-subtle)",
                    boxShadow: isSelected
                      ? "0 0 0 2px var(--accent-ring)"
                      : undefined,
                  }}
                  className="group relative flex cursor-pointer flex-col overflow-hidden rounded-[24px] border p-2 text-left shadow-[0_4px_18px_rgba(0,0,0,0.04)] transition-all duration-200 hover:border-[var(--accent-primary)] hover:shadow-[0_10px_26px_rgba(0,0,0,0.08)]"
                >
                  <AnimatePresence initial={false}>
                    {isFolderSelectionMode && (
                      <motion.span
                        key={`folder-check-${folderKey}`}
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.7 }}
                        transition={{ duration: 0.16, ease: iosEase }}
                        style={
                          isSelected
                            ? {
                                background: "var(--accent-gradient)",
                                color: "var(--accent-on-primary)",
                                borderColor: "transparent",
                              }
                            : {
                                backgroundColor: "rgba(0, 0, 0, 0.35)",
                                color: "rgba(255, 255, 255, 0.85)",
                                borderColor: "rgba(255, 255, 255, 0.75)",
                              }
                        }
                        className="pointer-events-none absolute right-3 top-3 z-10 flex h-6 w-6 items-center justify-center rounded-full border backdrop-blur-md transition-colors"
                      >
                        {isSelected && <Check size={13} strokeWidth={3} />}
                      </motion.span>
                    )}
                  </AnimatePresence>

                  <div
                    style={{ backgroundColor: "var(--bg-subtle)" }}
                    className={`grid h-24 w-full grid-cols-3 gap-1 overflow-hidden rounded-[17px] transition-transform duration-200 ${
                      isSelected ? "scale-[0.97] brightness-85" : ""
                    }`}
                  >
                    {[0, 1, 2].map((slot) => (
                      <div
                        key={slot}
                        style={{ backgroundColor: "var(--bg-pill)" }}
                        className="flex h-full w-full items-center justify-center overflow-hidden"
                      >
                        {thumbs[slot] ? (
                          <img
                            src={thumbs[slot]}
                            alt={col.name}
                            draggable={false}
                            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                          />
                        ) : slot === 0 ? (
                          <span className="text-lg transition-transform duration-200 group-hover:scale-110">
                            {col.emoji}
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-1.5 px-1 pb-0.5">
                    <span className="truncate text-xs font-black tracking-[-0.15px]">
                      {col.emoji} {col.name}
                    </span>
                    <span
                      style={{ color: "var(--text-muted)" }}
                      className="shrink-0 text-[10px] font-bold tabular-nums"
                    >
                      {col.recipeIds.length}
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </div>

      <AnimatePresence>
        {showDeleteFoldersConfirm && (
          <motion.div
            key="delete-folders-confirm-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: iosEase }}
            onClick={() => {
              if (!isDeletingFolders) setShowDeleteFoldersConfirm(false);
            }}
            className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/45 px-5 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 10 }}
              transition={{ type: "spring", stiffness: 460, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
              className="w-full max-w-[320px] rounded-[28px] border p-5 text-center shadow-[0_18px_42px_rgba(0,0,0,0.25)] backdrop-blur-2xl"
            >
              <p className="m-0 text-base font-black tracking-[-0.2px]">
                {lang === "en"
                  ? selectedFolderCount === 1
                    ? "Delete folder?"
                    : `Delete ${selectedFolderCount} folders?`
                  : selectedFolderCount === 1
                    ? "¿Borrar carpeta?"
                    : `¿Borrar ${selectedFolderCount} carpetas?`}
              </p>
              <p
                style={{ color: "var(--text-muted)" }}
                className="m-0 mt-1.5 text-xs font-medium leading-[1.45]"
              >
                {lang === "en"
                  ? "The selected folders will be removed. Your saved recipes will stay."
                  : "Se borrarán las carpetas seleccionadas. Tus recetas guardadas se mantienen."}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isDeletingFolders}
                  onClick={() => setShowDeleteFoldersConfirm(false)}
                  style={{
                    backgroundColor: "var(--bg-pill)",
                    color: "var(--text-primary)",
                  }}
                  className="cursor-pointer rounded-full border-none py-2.5 text-xs font-extrabold transition-opacity disabled:opacity-50"
                >
                  {lang === "en" ? "Cancel" : "Cancelar"}
                </button>
                <button
                  type="button"
                  disabled={isDeletingFolders}
                  onClick={handleConfirmDeleteSelectedFolders}
                  className="cursor-pointer rounded-full border-none bg-[#FF3B30] py-2.5 text-xs font-extrabold text-white shadow-[0_6px_16px_rgba(255,59,48,0.28)] transition-opacity disabled:opacity-50"
                >
                  {lang === "en" ? "Delete" : "Borrar"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div>
        <div className="mb-3 flex items-center justify-between px-0.5">
          <span
            style={{ color: "var(--text-muted)" }}
            className="text-[11px] font-extrabold uppercase tracking-[0.07em]"
          >
            {lang === "en" ? "Saved recipes" : "Recetas guardadas"}
          </span>
          <span
            style={{ color: "var(--text-muted)" }}
            className="text-[11px] font-bold tabular-nums"
          >
            {orderedBottomSaved.length}
          </span>
        </div>

        {orderedBottomSaved.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: iosEase }}
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="flex flex-col items-center justify-center rounded-[28px] border px-6 py-11 text-center shadow-[0_4px_18px_rgba(0,0,0,0.03)]"
          >
            <div
              style={{ backgroundColor: "var(--bg-pill)" }}
              className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-full text-2xl"
            >
              🔖
            </div>
            <p className="m-0 text-sm font-extrabold">
              {lang === "en" ? "No saved recipes" : "Sin guardadas"}
            </p>
            <p
              style={{ color: "var(--text-muted)" }}
              className="m-0 mt-1 text-xs font-medium"
            >
              {lang === "en"
                ? "Save recipes you like"
                : "Guardá recetas que te gusten"}
            </p>
          </motion.div>
        ) : (
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: {
                transition: {
                  staggerChildren: 0.03,
                  delayChildren: 0.04,
                },
              },
            }}
            className="grid grid-cols-3 gap-2 lg:grid-cols-4 lg:gap-3"
          >
            {orderedBottomSaved.map((recipe) => (
              <motion.button
                key={recipe.id}
                type="button"
                variants={{
                  hidden: { opacity: 0, y: 10, scale: 0.96 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    transition: iosSoftSpring,
                  },
                }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => onOpenRecipe(recipe)}
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
                className="group relative aspect-square cursor-pointer overflow-hidden rounded-[22px] border p-0 shadow-[0_3px_12px_rgba(0,0,0,0.04)] transition-shadow hover:shadow-[0_8px_20px_rgba(0,0,0,0.08)]"
              >
                <img
                  src={recipe.image}
                  alt={recipe.title}
                  draggable={false}
                  className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                />
                {recipe.is_public === false && (
                  <span className="pointer-events-none absolute right-2 top-2 z-[2] flex h-6 w-6 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white shadow-xs backdrop-blur-md">
                    <Lock size={12} strokeWidth={2.5} />
                  </span>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                <p className="pointer-events-none absolute inset-x-2.5 bottom-2.5 m-0 line-clamp-2 text-left text-[11px] font-extrabold leading-[1.25] text-white">
                  {recipe.title}
                </p>
              </motion.button>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  );
}