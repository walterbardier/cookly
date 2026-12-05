import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useShoppingList } from "../context/ShoppingListContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";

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
  const { mode } = useTheme();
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

  const topFadeColor =
    mode === "dark" ? "rgba(14, 14, 17, 1)" : "rgba(242, 242, 247, 1)";
  const midFadeColor =
    mode === "dark" ? "rgba(14, 14, 17, 0.72)" : "rgba(242, 242, 247, 0.72)";
  const bottomFadeColor =
    mode === "dark" ? "rgba(14, 14, 17, 0)" : "rgba(242, 242, 247, 0)";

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
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--accent-text)",
                borderColor: "var(--border-subtle)",
              }}
              className="fixed right-0 bottom-[114px] z-[45] flex h-12 w-7 cursor-pointer select-none items-center justify-center rounded-l-2xl border border-r-0 shadow-[-4px_6px_18px_rgba(0,0,0,0.12)] backdrop-blur-xl lg:bottom-7"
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
            <div className="fixed right-4 bottom-[110px] z-[45] flex select-none flex-col items-end gap-2 lg:bottom-7 lg:right-7">
              <AnimatePresence>
                {showAddedPill && lastAddedRecipeTitle && !isExitingToEdge && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.94 }}
                    transition={{ duration: 0.22, ease: iosEase }}
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-subtle)",
                    }}
                    className="max-w-[210px] truncate rounded-full border px-3 py-1.5 text-[11px] font-extrabold shadow-[0_6px_18px_rgba(0,0,0,0.12)] backdrop-blur-xl lg:max-w-[260px]"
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
                style={{
                  background: "var(--accent-gradient)",
                  color: "var(--accent-on-primary)",
                  boxShadow: "0 10px 26px var(--accent-ring)",
                }}
                className="relative flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border border-white/40"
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
                  <span
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-primary)",
                      borderColor: "var(--accent-primary)",
                    }}
                    className="absolute -right-1 -top-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full border-2 px-1.5 text-[11px] font-black shadow-xs"
                  >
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
            style={{
              backgroundColor: "var(--bg-app)",
              color: "var(--text-primary)",
              borderColor: "var(--border-subtle)",
            }}
            className="fixed inset-0 z-[120] flex select-none flex-col lg:inset-y-5 lg:right-5 lg:left-auto lg:w-[460px] lg:max-w-[calc(100vw-40px)] lg:overflow-hidden lg:rounded-[32px] lg:border lg:shadow-[0_24px_64px_rgba(0,0,0,0.22)]"
          >
            <header
              style={{
                backgroundColor:
                  mode === "dark"
                    ? "rgba(20, 20, 25, 0.9)"
                    : "rgba(255, 255, 255, 0.9)",
                borderColor: "var(--border-subtle)",
              }}
              className="z-20 flex items-center justify-between border-b px-5 pb-4 pt-[calc(env(safe-area-inset-top,14px)+14px)] backdrop-blur-xl lg:pt-5"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span
                    style={{
                      backgroundColor: "var(--accent-soft)",
                      color: "var(--accent-text)",
                    }}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                  >
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="9" cy="21" r="1" />
                      <circle cx="20" cy="21" r="1" />
                      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                    </svg>
                  </span>
                  <h1 className="m-0 text-[24px] font-black tracking-[-0.5px]">
                    {language === "en" ? "Shopping List" : "Lista de compras"}
                  </h1>
                </div>
                <p
                  style={{ color: "var(--text-muted)" }}
                  className="m-0 mt-1 text-xs font-semibold"
                >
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
                style={{
                  backgroundColor: "var(--bg-pill)",
                  color: "var(--text-primary)",
                  borderColor: "var(--border-subtle)",
                }}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border text-sm font-extrabold transition-opacity hover:opacity-85"
              >
                ✕
              </button>
            </header>

            <div className="relative flex-1 overflow-y-auto">
              {items.length > 0 && (
                <div
                  style={{
                    background: `linear-gradient(to bottom, ${topFadeColor} 0%, ${midFadeColor} 58%, ${bottomFadeColor} 100%)`,
                    WebkitMaskImage:
                      "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 65%, rgba(0,0,0,0) 100%)",
                    maskImage:
                      "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 65%, rgba(0,0,0,0) 100%)",
                  }}
                  className="sticky top-0 z-10 flex items-center justify-between gap-2 px-5 pb-5 pt-3.5 backdrop-blur-2xl backdrop-saturate-150"
                >
                  <button
                    type="button"
                    disabled={!hasChecked}
                    onClick={clearCheckedItems}
                    style={
                      hasChecked
                        ? {
                            backgroundColor: "var(--bg-surface)",
                            color: "var(--text-primary)",
                            borderColor: "var(--border-subtle)",
                          }
                        : {
                            backgroundColor: "var(--bg-surface)",
                            color: "var(--text-muted)",
                            borderColor: "var(--border-subtle)",
                          }
                    }
                    className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-extrabold shadow-xs backdrop-blur-xl transition-opacity ${
                      hasChecked ? "opacity-100" : "cursor-default opacity-60"
                    }`}
                  >
                    {language === "en" ? "Clear checked" : "Quitar marcados"}
                  </button>

                  <button
                    type="button"
                    onClick={clearAllItems}
                    className="cursor-pointer rounded-full border border-[#FF3B30]/20 bg-[#FF3B30]/14 px-3.5 py-1.5 text-xs font-extrabold text-[#FF3B30] shadow-xs backdrop-blur-xl transition-colors hover:bg-[#FF3B30]/22"
                  >
                    {language === "en" ? "Clear all" : "Vaciar lista"}
                  </button>
                </div>
              )}

              <div className="px-5 pb-10 pt-1 lg:pb-6">
                {items.length === 0 ? (
                  <div
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                    }}
                    className="mt-10 flex flex-col items-center justify-center rounded-[28px] border px-6 py-12 text-center shadow-[0_6px_22px_rgba(0,0,0,0.04)]"
                  >
                    <span className="mb-3 text-4xl">🛒</span>
                    <h2 className="m-0 mb-1.5 text-[18px] font-extrabold">
                      {language === "en"
                        ? "Your basket is empty"
                        : "Tu canasto está vacío"}
                    </h2>
                    <p
                      style={{ color: "var(--text-muted)" }}
                      className="m-0 max-w-[260px] text-[13px] font-medium leading-[1.45]"
                    >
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
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                        }}
                        className="overflow-hidden rounded-[26px] border shadow-[0_6px_20px_rgba(0,0,0,0.04)]"
                      >
                        <div
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            borderColor: "var(--border-subtle)",
                          }}
                          className="flex items-center gap-3 border-b px-4 py-3"
                        >
                          {group.recipeImage && (
                            <img
                              src={group.recipeImage}
                              alt={group.recipeTitle}
                              className="h-9 w-9 shrink-0 rounded-xl object-cover"
                            />
                          )}
                          <h3 className="m-0 flex-1 truncate text-[14px] font-extrabold">
                            {group.recipeTitle}
                          </h3>
                        </div>

                        <div
                          style={{ borderColor: "var(--border-subtle)" }}
                          className="divide-y divide-[var(--border-subtle)]"
                        >
                          {group.entries.map((entry) => (
                            <div
                              key={entry.id}
                              onClick={() => toggleItem(entry.id)}
                              className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition-colors"
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-3">
                                <span
                                  style={
                                    entry.checked
                                      ? {
                                          borderColor: "var(--accent-primary)",
                                          backgroundColor: "var(--accent-primary)",
                                          color: "var(--accent-on-primary)",
                                        }
                                      : {
                                          borderColor: "var(--text-muted)",
                                          backgroundColor: "transparent",
                                          color: "transparent",
                                        }
                                  }
                                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-black transition-colors"
                                >
                                  ✓
                                </span>

                                <div className="min-w-0 flex-1">
                                  <p
                                    style={{
                                      color: entry.checked
                                        ? "var(--text-muted)"
                                        : "var(--text-primary)",
                                    }}
                                    className={`m-0 truncate text-[14px] font-bold ${
                                      entry.checked ? "line-through" : ""
                                    }`}
                                  >
                                    {entry.name}
                                  </p>
                                  {(entry.amount || entry.unit) && (
                                    <p
                                      style={{ color: "var(--text-muted)" }}
                                      className="m-0 text-[11.5px] font-semibold"
                                    >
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
                                style={{ color: "var(--text-muted)" }}
                                className="cursor-pointer border-none bg-transparent px-1.5 py-1 text-xs font-bold transition-colors hover:text-[#FF3B30]"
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
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}