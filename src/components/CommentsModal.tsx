import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { translations } from "../utils/translations";
import RecipeModal from "./RecipeModal";
import UserProfile from "./UserProfile";

const iosEase = [0.22, 1, 0.36, 1] as const;
const smoothFade = { duration: 0.18, ease: iosEase } as const;
const iosMorphSpring = {
  type: "spring",
  stiffness: 380,
  damping: 30,
  mass: 0.85,
} as const;
const iosPopoverSpring = {
  type: "spring",
  stiffness: 460,
  damping: 24,
  mass: 0.8,
} as const;
const heartSpring = {
  type: "spring",
  stiffness: 520,
  damping: 22,
  mass: 0.7,
} as const;

const LONG_PRESS_MS = 420;
const COMPACT_PILL_STORAGE_KEY = "comments_recipe_card_compact";

function readInitialCompactPill(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(COMPACT_PILL_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

type Comment = {
  id: string;
  recipe_id: string;
  user_id: string;
  content: string;
  created_at: string;
  user?: {
    id: string;
    name: string;
    username: string;
    avatar: string;
  };
  likes_count?: number;
  liked_by_me?: boolean;
};

function CommentsSkeleton() {
  return (
    <motion.div
      key="comments-skeleton"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={smoothFade}
      className="flex flex-col"
    >
      {[0, 1, 2, 3, 4].map((idx) => (
        <div
          key={idx}
          style={{ borderColor: "var(--border-subtle)" }}
          className="flex gap-3.5 border-b px-5 py-3.5 last:border-b-0"
        >
          <div
            style={{ backgroundColor: "var(--bg-pill)" }}
            className="mt-0.5 h-11 w-11 shrink-0 animate-pulse rounded-full"
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <div
                style={{ backgroundColor: "var(--bg-pill)" }}
                className="h-3.5 w-24 animate-pulse rounded-full"
              />
              <div
                style={{ backgroundColor: "var(--bg-pill)" }}
                className="h-3 w-16 animate-pulse rounded-full"
              />
            </div>

            <div
              style={{ backgroundColor: "var(--bg-pill)" }}
              className="mt-2 h-3.5 w-[88%] animate-pulse rounded-full"
            />
            {idx % 2 === 0 && (
              <div
                style={{ backgroundColor: "var(--bg-pill)" }}
                className="mt-1.5 h-3.5 w-[56%] animate-pulse rounded-full"
              />
            )}

            <div className="mt-2.5 flex items-center justify-between">
              <div
                style={{ backgroundColor: "var(--bg-pill)" }}
                className="h-4 w-9 animate-pulse rounded-full"
              />
              <div
                style={{ backgroundColor: "var(--bg-pill)" }}
                className="h-4 w-5 animate-pulse rounded-full"
              />
            </div>
          </div>
        </div>
      ))}
    </motion.div>
  );
}

export default function CommentsModal({
  recipe,
  onClose,
}: {
  recipe: any;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { mode } = useTheme();
  const t = translations[language].comments;

  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [isLoadingComments, setIsLoadingComments] = useState(true);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [openRecipeModal, setOpenRecipeModal] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [likingIds, setLikingIds] = useState<Set<string>>(() => new Set());
  const [isCompactPill, setIsCompactPill] = useState<boolean>(
    readInitialCompactPill
  );

  const activeMenuRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  const [vvRect, setVvRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  }>(() => ({
    top: 0,
    left: 0,
    width: typeof window !== "undefined" ? window.innerWidth : 390,
    height: typeof window !== "undefined" ? window.innerHeight : 844,
  }));

  // Recordar la última forma de la card de receta entre aperturas y recetas
  useEffect(() => {
    try {
      window.localStorage.setItem(
        COMPACT_PILL_STORAGE_KEY,
        String(isCompactPill)
      );
    } catch {
      // Ignorar errores de almacenamiento (ej. modo privado restringido)
    }
  }, [isCompactPill]);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearLongPressTimer();
    };
  }, []);

  const startLongPress = (targetCompactState: boolean) => {
    clearLongPressTimer();
    longPressTriggeredRef.current = false;

    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setIsCompactPill(targetCompactState);
    }, LONG_PRESS_MS);
  };

  const handleHeroPointerDown = () => {
    if (isCompactPill) return;
    startLongPress(true);
  };

  const handleHeroPointerUp = () => {
    const triggered = longPressTriggeredRef.current;
    clearLongPressTimer();
    if (!triggered && !isCompactPill) {
      setOpenRecipeModal(true);
    }
  };

  const handleHeroPointerCancel = () => {
    clearLongPressTimer();
    longPressTriggeredRef.current = false;
  };

  const handlePillPointerDown = () => {
    startLongPress(false);
  };

  const handlePillPointerUp = () => {
    clearLongPressTimer();
    longPressTriggeredRef.current = false;
  };

  const handlePillPointerCancel = () => {
    clearLongPressTimer();
    longPressTriggeredRef.current = false;
  };

  // Cerrar el globito de opciones al tocar en cualquier lado fuera del menú
  useEffect(() => {
    if (!activeMenuId) return;

    const handlePointerDownOutside = (e: PointerEvent) => {
      if (
        activeMenuRef.current &&
        !activeMenuRef.current.contains(e.target as Node)
      ) {
        setActiveMenuId(null);
      }
    };

    document.addEventListener("pointerdown", handlePointerDownOutside);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDownOutside);
    };
  }, [activeMenuId]);

  useEffect(() => {
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyPosition = document.body.style.position;
    const prevBodyWidth = document.body.style.width;

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.width = "100%";

    const vv = window.visualViewport;
    const syncViewport = () => {
      if (vv) {
        setVvRect({
          top: vv.offsetTop,
          left: vv.offsetLeft,
          width: vv.width,
          height: vv.height,
        });
      } else {
        setVvRect({
          top: 0,
          left: 0,
          width: window.innerWidth,
          height: window.innerHeight,
        });
      }
      window.scrollTo(0, 0);
    };

    syncViewport();
    vv?.addEventListener("resize", syncViewport);
    vv?.addEventListener("scroll", syncViewport);
    window.addEventListener("resize", syncViewport);

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.position = prevBodyPosition;
      document.body.style.width = prevBodyWidth;
      vv?.removeEventListener("resize", syncViewport);
      vv?.removeEventListener("scroll", syncViewport);
      window.removeEventListener("resize", syncViewport);
    };
  }, []);

  useEffect(() => {
    loadComments(true);
  }, [recipe.id, user?.id]);

  async function loadComments(showSkeleton = false) {
    if (!user?.id) return;
    if (showSkeleton) setIsLoadingComments(true);

    try {
      const { data: commentsData, error } = await supabase
        .from("comments")
        .select(`
          *,
          user:profiles!comments_user_id_fkey(id, name, username, avatar)
        `)
        .eq("recipe_id", recipe.id)
        .order("created_at", { ascending: true });

      if (error) {
        console.error("Error cargando comentarios:", error);
        return;
      }

      if (!commentsData) return;

      const commentIds = commentsData.map((c) => c.id);
      let userLikes: string[] = [];

      if (commentIds.length > 0) {
        const { data: likesData } = await supabase
          .from("comment_likes")
          .select("comment_id")
          .eq("user_id", user.id)
          .in("comment_id", commentIds);

        userLikes = likesData?.map((l) => l.comment_id) || [];
      }

      const formattedComments = await Promise.all(
        commentsData.map(async (comment) => {
          const { count } = await supabase
            .from("comment_likes")
            .select("*", { count: "exact", head: true })
            .eq("comment_id", comment.id);

          return {
            ...comment,
            likes_count: count || 0,
            liked_by_me: userLikes.includes(comment.id),
          };
        })
      );

      setComments(formattedComments);
    } finally {
      if (showSkeleton) setIsLoadingComments(false);
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!newComment.trim() || !user) return;

    setSubmitting(true);
    const { error } = await supabase.from("comments").insert({
      recipe_id: recipe.id,
      user_id: user.id,
      content: newComment.trim(),
    });

    if (error) {
      console.error("Error al publicar comentario:", error);
      alert(t.errorPrefix + error.message);
    } else {
      setNewComment("");
      await loadComments(false);
    }
    setSubmitting(false);
  }

  async function toggleCommentLike(commentId: string, currentlyLiked: boolean) {
    if (!user) return;
    if (likingIds.has(commentId)) return;

    setLikingIds((prev) => {
      const next = new Set(prev);
      next.add(commentId);
      return next;
    });

    setComments((prev) =>
      prev.map((c) => {
        if (c.id !== commentId) return c;
        const currentCount = c.likes_count || 0;
        return {
          ...c,
          liked_by_me: !currentlyLiked,
          likes_count: currentlyLiked
            ? Math.max(0, currentCount - 1)
            : currentCount + 1,
        };
      })
    );

    try {
      if (currentlyLiked) {
        const { error } = await supabase
          .from("comment_likes")
          .delete()
          .eq("comment_id", commentId)
          .eq("user_id", user.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("comment_likes")
          .insert({ comment_id: commentId, user_id: user.id });

        if (error) throw error;
      }
    } catch (err) {
      console.error("Error actualizando like del comentario:", err);
      setComments((prev) =>
        prev.map((c) => {
          if (c.id !== commentId) return c;
          const currentCount = c.likes_count || 0;
          return {
            ...c,
            liked_by_me: currentlyLiked,
            likes_count: currentlyLiked
              ? currentCount + 1
              : Math.max(0, currentCount - 1),
          };
        })
      );
    } finally {
      setLikingIds((prev) => {
        const next = new Set(prev);
        next.delete(commentId);
        return next;
      });
    }
  }

  async function handleDeleteComment(commentId: string) {
    const { error } = await supabase
      .from("comments")
      .delete()
      .eq("id", commentId);
    if (!error) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    }
    setActiveMenuId(null);
  }

  const headerTopColor =
    mode === "dark" ? "rgba(24, 24, 30, 0.96)" : "rgba(255, 255, 255, 0.96)";
  const headerMidColor =
    mode === "dark" ? "rgba(24, 24, 30, 0.80)" : "rgba(255, 255, 255, 0.80)";

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.28, ease: iosEase }}
        style={{
          position: "fixed",
          top: `${vvRect.top}px`,
          left: `${vvRect.left}px`,
          width: `${vvRect.width}px`,
          height: `${vvRect.height}px`,
          transform: "translate3d(0, 0, 0)",
        }}
        onClick={onClose}
        className="z-[100] flex select-none items-end justify-center bg-black/45 backdrop-blur-md sm:items-center sm:p-5"
      >
        <motion.div
          onClick={(e) => e.stopPropagation()}
          initial={{ y: 24, scale: 0.98, opacity: 0 }}
          animate={{ y: 0, scale: 1, opacity: 1 }}
          exit={{ y: 24, scale: 0.98, opacity: 0 }}
          transition={{ type: "spring", stiffness: 340, damping: 32 }}
          style={{
            backgroundColor: "var(--bg-pill)",
            color: "var(--text-primary)",
          }}
          className="relative flex h-[92%] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[34px] shadow-[0_24px_64px_rgba(0,0,0,0.22)] sm:h-[84vh] sm:max-h-[820px] sm:rounded-[34px]"
        >
          {/* HEADER SUPERIOR DENTRO DEL CONTENEDOR */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col pt-3">
            <motion.div
              animate={{ height: isCompactPill ? 92 : 196 }}
              transition={iosMorphSpring}
              style={{
                background: `linear-gradient(to bottom, ${headerTopColor} 0%, ${headerMidColor} 65%, transparent 100%)`,
              }}
              className="pointer-events-none absolute inset-x-0 top-0"
            />

            <div className="pointer-events-auto relative z-10 flex min-h-[44px] items-center justify-between gap-3 px-5 pb-2 pt-1">
              <div className="relative flex min-w-0 flex-1 items-center">
                <AnimatePresence mode="wait" initial={false}>
                  {isCompactPill ? (
                    <motion.div
                      key="recipe-compact-pill"
                      initial={{ opacity: 0, scale: 0.94, y: -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.94, y: -4 }}
                      transition={iosMorphSpring}
                      whileTap={{ scale: 0.96 }}
                      onPointerDown={handlePillPointerDown}
                      onPointerUp={handlePillPointerUp}
                      onPointerLeave={handlePillPointerCancel}
                      onPointerCancel={handlePillPointerCancel}
                      title={recipe.title}
                      className="relative flex h-10 max-w-full cursor-pointer items-center overflow-hidden rounded-full bg-zinc-900/90 px-4 shadow-[0_6px_18px_rgba(0,0,0,0.18)] ring-1 ring-white/20"
                    >
                      <img
                        src={recipe.image}
                        alt={recipe.title}
                        draggable={false}
                        onContextMenu={(e) => e.preventDefault()}
                        className="pointer-events-none absolute inset-0 h-full w-full scale-110 select-none object-cover opacity-55 blur-[6px]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-black/35" />
                      <span className="relative z-10 truncate text-[13px] font-extrabold tracking-[-0.2px] text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]">
                        {recipe.title}
                      </span>
                    </motion.div>
                  ) : (
                    <motion.h3
                      key="comments-heading"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18, ease: iosEase }}
                      className="m-0 truncate text-[21px] font-black tracking-[-0.4px]"
                    >
                      {t.title}
                    </motion.h3>
                  )}
                </AnimatePresence>
              </div>

              {/* Botón de cerrar estilo iOS 26 */}
              <motion.button
                type="button"
                aria-label="Cerrar"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.9 }}
                transition={{ type: "spring", stiffness: 460, damping: 28 }}
                onClick={onClose}
                style={{
                  backgroundColor:
                    mode === "dark"
                      ? "rgba(38, 34, 32, 0.78)"
                      : "rgba(255, 255, 255, 0.88)",
                  color: "var(--text-primary)",
                  borderColor:
                    mode === "dark"
                      ? "rgba(255, 255, 255, 0.14)"
                      : "rgba(0, 0, 0, 0.08)",
                }}
                className="flex h-10 w-10 shrink-0 cursor-pointer select-none items-center justify-center rounded-full border shadow-[0_6px_18px_rgba(0,0,0,0.12)] backdrop-blur-xl transition-colors duration-200"
              >
                <X size={18} strokeWidth={2.5} />
              </motion.button>
            </div>

            {/* Hero / Preview: se oculta con animación fluida al convertirse en píldora */}
            <AnimatePresence initial={false}>
              {!isCompactPill && (
                <motion.div
                  key="recipe-hero-card"
                  initial={{ opacity: 0, scale: 0.96, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: -12 }}
                  transition={iosMorphSpring}
                  className="pointer-events-auto relative z-10 px-4"
                >
                  <motion.div
                    role="button"
                    tabIndex={0}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.985 }}
                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                    onPointerDown={handleHeroPointerDown}
                    onPointerUp={handleHeroPointerUp}
                    onPointerLeave={handleHeroPointerCancel}
                    onPointerCancel={handleHeroPointerCancel}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setOpenRecipeModal(true);
                      }
                    }}
                    aria-label={recipe.title}
                    className="group/hero relative flex h-[126px] w-full cursor-pointer flex-col justify-end overflow-hidden rounded-[24px] bg-zinc-900 p-0 text-left shadow-[0_10px_24px_rgba(0,0,0,0.14)]"
                  >
                    <img
                      src={recipe.image}
                      alt={recipe.title}
                      draggable={false}
                      onContextMenu={(e) => e.preventDefault()}
                      className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover opacity-65 transition-transform duration-500 ease-out group-hover/hero:scale-[1.04]"
                    />

                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15" />

                    <div className="relative z-10 flex w-full items-center justify-between gap-3 px-4 pb-3 pt-2">
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <h2 className="m-0 line-clamp-1 text-[15px] font-extrabold leading-snug text-white drop-shadow-[0_1px_5px_rgba(0,0,0,0.6)]">
                          {recipe.title}
                        </h2>

                        <div className="flex items-center gap-2">
                          {recipe.author?.avatar ? (
                            <img
                              src={recipe.author.avatar}
                              alt={recipe.author?.name}
                              draggable={false}
                              onContextMenu={(e) => e.preventDefault()}
                              className="pointer-events-none h-6 w-6 shrink-0 select-none rounded-full border border-white/45 object-cover"
                            />
                          ) : (
                            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/25 text-[10px] font-bold text-white backdrop-blur-sm">
                              {recipe.author?.name?.[0]}
                            </div>
                          )}
                          <span className="truncate text-xs font-bold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.55)]">
                            {recipe.author?.name}
                          </span>
                          <span className="truncate text-[11px] font-medium text-white/80">
                            @{recipe.author?.username}
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* LISTADO DE COMENTARIOS */}
          <motion.div
            animate={{ paddingTop: isCompactPill ? 76 : 196 }}
            transition={iosMorphSpring}
            style={{ backgroundColor: "var(--bg-surface)" }}
            className="relative z-10 flex-1 overflow-y-auto overscroll-y-contain pb-24"
          >
            <AnimatePresence mode="wait" initial={false}>
              {isLoadingComments ? (
                <CommentsSkeleton />
              ) : comments.length === 0 ? (
                <motion.div
                  key="comments-empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={smoothFade}
                  style={{ color: "var(--text-muted)" }}
                  className="flex h-full flex-col items-center justify-center px-6 text-center text-sm"
                >
                  <p className="m-0 font-semibold">{t.empty}</p>
                </motion.div>
              ) : (
                <motion.div
                  key="comments-list"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={smoothFade}
                >
                  <AnimatePresence initial={false}>
                    {comments.map((comment) => {
                      const isMenuOpen = activeMenuId === comment.id;
                      const commentAuthorId =
                        comment.user?.id || comment.user_id;

                      return (
                        <motion.article
                          key={comment.id}
                          layout
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={smoothFade}
                          style={{ borderColor: "var(--border-subtle)" }}
                          className="group/row relative flex gap-3.5 border-b px-5 py-3.5 transition-colors duration-200 ease-out last:border-b-0"
                        >
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() => {
                              if (commentAuthorId) {
                                setSelectedUserId(commentAuthorId);
                              }
                            }}
                            aria-label={comment.user?.name || "Ver perfil"}
                            className="mt-0.5 shrink-0 cursor-pointer border-none bg-transparent p-0"
                          >
                            {comment.user?.avatar ? (
                              <img
                                src={comment.user.avatar}
                                alt={comment.user?.name}
                                draggable={false}
                                onContextMenu={(e) => e.preventDefault()}
                                className="pointer-events-none h-11 w-11 select-none rounded-full object-cover shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition-transform duration-200 ease-out group-hover/row:scale-[1.03]"
                              />
                            ) : (
                              <div
                                style={{
                                  backgroundColor: "var(--bg-pill)",
                                  color: "var(--text-secondary)",
                                }}
                                className="flex h-11 w-11 items-center justify-center rounded-full text-sm font-extrabold shadow-[0_2px_8px_rgba(0,0,0,0.06)] transition-transform duration-200 ease-out group-hover/row:scale-[1.03]"
                              >
                                {comment.user?.name?.[0] || "?"}
                              </div>
                            )}
                          </motion.button>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-baseline gap-1.5">
                                <span className="truncate text-[13.5px] font-extrabold">
                                  {comment.user?.name}
                                </span>
                                <span
                                  style={{ color: "var(--text-muted)" }}
                                  className="truncate text-xs font-medium"
                                >
                                  @{comment.user?.username}
                                </span>
                                <span
                                  style={{ color: "var(--text-muted)" }}
                                  className="shrink-0 text-[11px] opacity-80"
                                >
                                  ·{" "}
                                  {new Date(
                                    comment.created_at
                                  ).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                              </div>
                            </div>

                            <p
                              style={{ color: "var(--text-primary)" }}
                              className="m-0 mt-1 break-words text-[14px] leading-[1.45] opacity-95"
                            >
                              {comment.content}
                            </p>

                            <div className="mt-2.5 flex items-center justify-between">
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.06 }}
                                whileTap={{ scale: 0.84 }}
                                transition={heartSpring}
                                onClick={() =>
                                  toggleCommentLike(
                                    comment.id,
                                    !!comment.liked_by_me
                                  )
                                }
                                style={{
                                  backgroundColor: comment.liked_by_me
                                    ? "rgba(255, 45, 85, 0.1)"
                                    : "transparent",
                                }}
                                className="group/like flex cursor-pointer select-none items-center gap-1.5 rounded-full border-none px-2 py-1 transition-colors duration-200 hover:bg-[#FF2D55]/[0.08]"
                              >
                                <motion.div
                                  animate={
                                    comment.liked_by_me
                                      ? { scale: [1, 1.32, 0.94, 1] }
                                      : { scale: 1 }
                                  }
                                  transition={{
                                    duration: 0.34,
                                    ease: iosEase,
                                  }}
                                  className="flex items-center justify-center"
                                >
                                  <svg
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill={
                                      comment.liked_by_me ? "#FF2D55" : "none"
                                    }
                                    stroke={
                                      comment.liked_by_me
                                        ? "#FF2D55"
                                        : "var(--text-muted)"
                                    }
                                    strokeWidth="2.1"
                                    className="transition-colors duration-200 group-hover/like:stroke-[#FF2D55]"
                                  >
                                    <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                                  </svg>
                                </motion.div>

                                <motion.span
                                  key={`${comment.id}-${comment.likes_count || 0}`}
                                  initial={{ opacity: 0.6, y: -2 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ duration: 0.18, ease: iosEase }}
                                  style={{
                                    color: comment.liked_by_me
                                      ? "#FF2D55"
                                      : "var(--text-muted)",
                                  }}
                                  className="text-xs font-bold tabular-nums transition-colors duration-200"
                                >
                                  {comment.likes_count || 0}
                                </motion.span>
                              </motion.button>

                              {/* Menú 3 puntitos estilo iOS 26 */}
                              <div
                                ref={isMenuOpen ? activeMenuRef : null}
                                className="relative"
                              >
                                <motion.button
                                  type="button"
                                  whileTap={{ scale: 0.88 }}
                                  transition={iosPopoverSpring}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveMenuId(
                                      isMenuOpen ? null : comment.id
                                    );
                                  }}
                                  style={{
                                    color: isMenuOpen
                                      ? "var(--text-primary)"
                                      : "var(--text-muted)",
                                    backgroundColor: isMenuOpen
                                      ? "var(--bg-pill)"
                                      : "transparent",
                                  }}
                                  className="flex h-7 w-7 cursor-pointer select-none items-center justify-center rounded-full border-none text-xs transition-all duration-200 hover:bg-black/5 hover:opacity-90"
                                >
                                  •••
                                </motion.button>

                                <AnimatePresence>
                                  {isMenuOpen && (
                                    <motion.div
                                      initial={{ opacity: 0, scale: 0.88, y: 8 }}
                                      animate={{ opacity: 1, scale: 1, y: 0 }}
                                      exit={{ opacity: 0, scale: 0.9, y: 6 }}
                                      transition={iosPopoverSpring}
                                      style={{
                                        transformOrigin: "bottom right",
                                        backgroundColor:
                                          mode === "dark"
                                            ? "rgba(34, 34, 42, 0.84)"
                                            : "rgba(255, 255, 255, 0.88)",
                                        borderColor:
                                          mode === "dark"
                                            ? "rgba(255, 255, 255, 0.14)"
                                            : "rgba(0, 0, 0, 0.08)",
                                      }}
                                      className="absolute bottom-9 right-0 z-20 min-w-[132px] overflow-hidden rounded-[20px] border p-1 shadow-[0_12px_30px_rgba(0,0,0,0.18)] ring-1 ring-black/5 backdrop-blur-2xl backdrop-saturate-[180%]"
                                    >
                                      {comment.user_id === user?.id ? (
                                        <motion.button
                                          type="button"
                                          whileTap={{ scale: 0.96 }}
                                          onClick={() =>
                                            handleDeleteComment(comment.id)
                                          }
                                          className="flex w-full cursor-pointer items-center justify-between rounded-[14px] border-none bg-transparent px-3.5 py-2.5 text-left text-[13px] font-extrabold text-[#FF3B30] transition-colors duration-150 hover:bg-[#FF3B30]/12"
                                        >
                                          <span>{t.delete}</span>
                                        </motion.button>
                                      ) : (
                                        <div
                                          style={{ color: "var(--text-muted)" }}
                                          className="px-3.5 py-2.5 text-[12px] font-semibold italic"
                                        >
                                          {t.noOptions}
                                        </div>
                                      )}
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* BARRA FLOTANTE DE COMENTARIO DENTRO DEL CONTENEDOR */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col justify-end px-4 pb-4 pt-8">
            <form
              onSubmit={handleAddComment}
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
              className="pointer-events-auto flex items-center gap-2 rounded-full border p-1.5 pl-4 shadow-[0_10px_28px_rgba(0,0,0,0.12)] backdrop-blur-xl"
            >
              <input
                type="text"
                placeholder={t.placeholder}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                style={{ color: "var(--text-primary)" }}
                className="flex-1 select-text border-none bg-transparent py-2 text-[15px] outline-none placeholder:text-[var(--text-muted)]"
              />
              <motion.button
                type="submit"
                whileHover={
                  submitting || !newComment.trim() ? undefined : { scale: 1.03 }
                }
                whileTap={
                  submitting || !newComment.trim() ? undefined : { scale: 0.94 }
                }
                disabled={submitting || !newComment.trim()}
                style={
                  submitting || !newComment.trim()
                    ? {
                        backgroundColor: "var(--bg-pill)",
                        color: "var(--text-muted)",
                      }
                    : {
                        background: "var(--accent-gradient)",
                        color: "var(--accent-on-primary)",
                        boxShadow: "0 4px 12px var(--accent-ring)",
                      }
                }
                className={`cursor-pointer select-none rounded-full border-none px-5 py-2.5 text-xs font-bold transition-all duration-200 ${
                  submitting || !newComment.trim() ? "cursor-not-allowed" : ""
                }`}
              >
                {submitting ? t.sending : t.submit}
              </motion.button>
            </form>
          </div>
        </motion.div>
      </motion.div>

      {/* Modal de la receta al tocar la card superior */}
      <AnimatePresence>
        {openRecipeModal && (
          <RecipeModal
            recipe={recipe}
            onClose={() => setOpenRecipeModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Perfil del usuario al tocar su avatar en un comentario */}
      <AnimatePresence>
        {selectedUserId && (
          <UserProfile
            userId={selectedUserId}
            onClose={() => setSelectedUserId(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}