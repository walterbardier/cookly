import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useShoppingList } from "../context/ShoppingListContext";
import { useLanguage } from "../context/LanguageContext";

const iosEase = [0.22, 1, 0.36, 1] as const;
const LONG_PRESS_MS = 420;

export default function FloatingShoppingBasket() {
  const {
    items,
    uncheckedCount,
    isBasketHidden,
    setIsBasketHidden,
    isShoppingOpen,
    setIsShoppingOpen,
    basketBounceKey,
    lastAddedRecipeTitle,
    toggleItem,
    removeItem,
    clearCheckedItems,
    clearAllItems,
  } = useShoppingList();

  const { language } = useLanguage();
  const [showAddedPill, setShowAddedPill] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [isExitingToEdge, setIsExitingToEdge] = useState(false);

  const swipeStartX = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const didLongPressRef = useRef(false);

  useEffect(() => {
    if (basketBounceKey <= 0 || !lastAddedRecipeTitle) return;
    setShowAddedPill(true);
    const timer = window.setTimeout(() => setShowAddedPill(false), 1800);
    return () => window.clearTimeout(timer);
  }, [basketBounceKey, lastAddedRecipeTitle]);

  useEffect(() => {
    if (!isBasketHidden) {
      setIsExitingToEdge(false);
      setIsShaking(false);
    }
  }, [isBasketHidden]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const triggerHideToRightEdge = () => {
    clearLongPressTimer();
    setIsShaking(false);
    setIsExitingToEdge(true);
    hideTimerRef.current = window.setTimeout(() => {
      setIsExitingToEdge(false);
      setIsBasketHidden(true);
    }, 260);
  };

  const handlePointerDown = () => {
    if (isExitingToEdge) return;
    didLongPressRef.current = false;
    clearLongPressTimer();

    longPressTimerRef.current = window.setTimeout(() => {
      didLongPressRef.current = true;
      setIsShaking(true);
    }, LONG_PRESS_MS);
  };

  const handlePointerUpOrLeave = () => {
    clearLongPressTimer();
    if (isShaking) {
      triggerHideToRightEdge();
    }
  };

  const handleBasketClick = () => {
    if (didLongPressRef.current || isShaking || isExitingToEdge) {
      didLongPressRef.current = false;
      return;
    }
    setIsShoppingOpen(true);
  };

  const groupedByRecipe = items.reduce<
    Record<
      string,
      {
        recipeId: string;
        recipeTitle: string;
        recipeImage?: string;
        entries: typeof items;
      }
    >
  >((acc, item) => {
    if (!acc[item.recipeId]) {
      acc[item.recipeId] = {
        recipeId: item.recipeId,
        recipeTitle: item.recipeTitle,
        recipeImage: item.recipeImage,
        entries: [],
      };
    }
    acc[item.recipeId].entries.push(item);
    return acc;
  }, {});

  const recipeGroups = Object.values(groupedByRecipe);
  const hasChecked = items.some((i) => i.checked);

  return (
    <>
      {!isShoppingOpen && (
        <>
          {isBasketHidden ? (
            <motion.div
              key="basket-edge-handle"
              initial={{ x: 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 40, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              onTouchStart={(e) => {
                swipeStartX.current = e.touches[0].clientX;
              }}
              onTouchEnd={(e) => {
                if (swipeStartX.current === null) return;
                const deltaX = e.changedTouches[0].clientX - swipeStartX.current;
                if (deltaX < -24) {
                  setIsBasketHidden(false);
                }
                swipeStartX.current = null;
              }}
              onClick={() => setIsBasketHidden(false)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setIsBasketHidden(false);
                }
              }}
              aria-label={
                language === "en" ? "Show shopping basket" : "Mostrar canasto"
              }
              className="fixed right-0 bottom-[114px] z-[45] flex h-12 w-7 cursor-pointer select-none items-center justify-center rounded-l-2xl border border-r-0 border-black/[0.06] bg-white/90 text-[#FF6B35] shadow-[-4px_6px_18px_rgba(0,0,0,0.12)] backdrop-blur-xl"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </motion.div>
          ) : (
            <div className="fixed right-4 bottom-[110px] z-[45] flex select-none flex-col items-end gap-2">
              <AnimatePresence>
                {showAddedPill && lastAddedRecipeTitle && !isExitingToEdge && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.94 }}
                    transition={{ duration: 0.22, ease: iosEase }}
                    className="max-w-[210px] truncate rounded-full border border-black/[0.05] bg-white/95 px-3 py-1.5 text-[11px] font-extrabold text-[#1C1C1E] shadow-[0_6px_18px_rgba(0,0,0,0.12)] backdrop-blur-xl"
                  >
                    🛒 +{lastAddedRecipeTitle}
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button
                key={`basket-bounce-${basketBounceKey}`}
                type="button"
                onPointerDown={handlePointerDown}
                onPointerUp={handlePointerUpOrLeave}
                onPointerCancel={handlePointerUpOrLeave}
                onPointerLeave={handlePointerUpOrLeave}
                onContextMenu={(e) => e.preventDefault()}
                onClick={handleBasketClick}
                aria-label={
                  language === "en"
                    ? "Open shopping list (hold to hide)"
                    : "Abrir lista de compras (mantener para ocultar)"
                }
                initial={
                  basketBounceKey > 0 ? { y: -16, scale: 1.18, x: 0, rotate: 0 } : false
                }
                animate={
                  isExitingToEdge
                    ? {
                        x: 86,
                        opacity: 0,
                        scale: 0.86,
                        rotate: 0,
                        transition: { duration: 0.25, ease: iosEase },
                      }
                    : isShaking
                    ? {
                        x: [0, -4, 4, -4, 4, -2, 0],
                        rotate: [0, -6, 6, -5, 5, -2, 0],
                        scale: 1.06,
                        transition: {
                          duration: 0.36,
                          repeat: Infinity,
                          ease: "easeInOut",
                        },
                      }
                    : {
                        y: 0,
                        x: 0,
                        rotate: 0,
                        scale: 1,
                        opacity: 1,
                        transition: { type: "spring", stiffness: 520, damping: 22 },
                      }
                }
                whileHover={!isShaking && !isExitingToEdge ? { scale: 1.05 } : undefined}
                whileTap={!isShaking && !isExitingToEdge ? { scale: 0.92 } : undefined}
                className="relative flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border border-white/60 bg-gradient-to-br from-[#FF6B35] to-[#FF9A5C] text-white shadow-[0_10px_26px_rgba(255,107,53,0.45)]"
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                </svg>

                {uncheckedCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full border-2 border-white bg-[#1C1C1E] px-1.5 text-[11px] font-black text-white shadow-xs">
                    {uncheckedCount}
                  </span>
                )}
              </motion.button>
            </div>
          )}
        </>
      )}

      {/* Pestaña / Vista por encima: Lista de compras inteligente */}
      <AnimatePresence>
        {isShoppingOpen && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.25, ease: iosEase }}
            className="fixed inset-0 z-[120] flex select-none flex-col bg-[#F2F2F7]"
          >
            <header className="flex items-center justify-between border-b border-black/[0.05] bg-white/90 px-5 pb-4 pt-[calc(env(safe-area-inset-top,14px)+14px)] backdrop-blur-xl">
              <div>
                <h1 className="m-0 text-[24px] font-black tracking-[-0.5px] text-[#1C1C1E]">
                  {language === "en" ? "Shopping List" : "Lista de compras"}
                </h1>
                <p className="m-0 mt-0.5 text-xs font-semibold text-[#8E8E93]">
                  {uncheckedCount > 0
                    ? language === "en"
                      ? `${uncheckedCount} items to buy`
                      : `${uncheckedCount} ingredientes por comprar`
                    : items.length > 0
                    ? language === "en"
                      ? "All done!"
                      : "¡Todo listo!"
                    : language === "en"
                    ? "Add ingredients from any recipe"
                    : "Agregá ingredientes desde cualquier receta"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsShoppingOpen(false)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-black/[0.05] bg-[#F2F2F7] text-sm font-extrabold text-[#1C1C1E] transition-colors hover:bg-[#E5E5EA]"
              >
                ✕
              </button>
            </header>

            {items.length > 0 && (
              <div className="flex items-center justify-between gap-2 px-5 pt-3.5">
                <button
                  type="button"
                  disabled={!hasChecked}
                  onClick={clearCheckedItems}
                  className={`cursor-pointer rounded-full border-none px-3.5 py-1.5 text-xs font-extrabold transition-opacity ${
                    hasChecked
                      ? "bg-white text-[#1C1C1E] shadow-2xs hover:bg-[#FAFAFC]"
                      : "cursor-default bg-white/50 text-[#AEAEB2]"
                  }`}
                >
                  {language === "en" ? "Clear checked" : "Quitar marcados"}
                </button>

                <button
                  type="button"
                  onClick={clearAllItems}
                  className="cursor-pointer rounded-full border-none bg-[#FF3B30]/10 px-3.5 py-1.5 text-xs font-extrabold text-[#FF3B30] transition-colors hover:bg-[#FF3B30]/18"
                >
                  {language === "en" ? "Clear all" : "Vaciar lista"}
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 pb-10 pt-4">
              {items.length === 0 ? (
                <div className="mt-10 flex flex-col items-center justify-center rounded-[28px] border border-black/[0.04] bg-white px-6 py-12 text-center shadow-[0_6px_22px_rgba(0,0,0,0.04)]">
                  <span className="mb-3 text-4xl">🛒</span>
                  <h2 className="m-0 mb-1.5 text-[18px] font-extrabold text-[#1C1C1E]">
                    {language === "en"
                      ? "Your basket is empty"
                      : "Tu canasto está vacío"}
                  </h2>
                  <p className="m-0 max-w-[260px] text-[13px] font-medium leading-[1.45] text-[#8E8E93]">
                    {language === "en"
                      ? "Tap the add to basket button inside any recipe to automatically build your grocery list."
                      : "Tocá el botón de canasto dentro de cualquier receta para armar tu lista de compras al instante."}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {recipeGroups.map((group) => (
                    <section
                      key={group.recipeId}
                      className="overflow-hidden rounded-[26px] border border-black/[0.04] bg-white shadow-[0_6px_20px_rgba(0,0,0,0.04)]"
                    >
                      <div className="flex items-center gap-3 border-b border-black/[0.04] bg-[#FAFAFC] px-4 py-3">
                        {group.recipeImage && (
                          <img
                            src={group.recipeImage}
                            alt={group.recipeTitle}
                            className="h-9 w-9 shrink-0 rounded-xl object-cover"
                          />
                        )}
                        <h3 className="m-0 flex-1 truncate text-[14px] font-extrabold text-[#1C1C1E]">
                          {group.recipeTitle}
                        </h3>
                      </div>

                      <div className="divide-y divide-black/[0.04]">
                        {group.entries.map((entry) => (
                          <div
                            key={entry.id}
                            onClick={() => toggleItem(entry.id)}
                            className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#FAFAFC]"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-3">
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-black transition-colors ${
                                  entry.checked
                                    ? "border-[#FF6B35] bg-[#FF6B35] text-white"
                                    : "border-[#C7C7CC] bg-white text-transparent"
                                }`}
                              >
                                ✓
                              </span>

                              <div className="min-w-0 flex-1">
                                <p
                                  className={`m-0 truncate text-[14px] font-bold ${
                                    entry.checked
                                      ? "text-[#AEAEB2] line-through"
                                      : "text-[#1C1C1E]"
                                  }`}
                                >
                                  {entry.name}
                                </p>
                                {(entry.amount || entry.unit) && (
                                  <p className="m-0 text-[11.5px] font-semibold text-[#8E8E93]">
                                    {[entry.amount, entry.unit]
                                      .filter(Boolean)
                                      .join(" ")}
                                  </p>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeItem(entry.id);
                              }}
                              aria-label={
                                language === "en" ? "Remove item" : "Eliminar"
                              }
                              className="cursor-pointer border-none bg-transparent px-1.5 py-1 text-xs font-bold text-[#AEAEB2] transition-colors hover:text-[#FF3B30]"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}