import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { translations } from "../utils/translations";

const iosEase = [0.22, 1, 0.36, 1] as const;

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
  const [loading, setLoading] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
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
    loadComments();
  }, [recipe.id, user?.id]);

  async function loadComments() {
    if (!user?.id) return;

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
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!newComment.trim() || !user) return;

    setLoading(true);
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
      loadComments();
    }
    setLoading(false);
  }

  async function toggleCommentLike(commentId: string, likedByMe: boolean) {
    if (!user) return;

    if (likedByMe) {
      await supabase
        .from("comment_likes")
        .delete()
        .eq("comment_id", commentId)
        .eq("user_id", user.id);
    } else {
      await supabase
        .from("comment_likes")
        .insert({ comment_id: commentId, user_id: user.id });
    }

    loadComments();
  }

  async function handleDeleteComment(commentId: string) {
    const { error } = await supabase.from("comments").delete().eq("id", commentId);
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
          <div
            style={{
              background: `linear-gradient(to bottom, ${headerTopColor} 0%, ${headerMidColor} 65%, transparent 100%)`,
            }}
            className="pointer-events-none absolute inset-x-0 top-0 h-[196px]"
          />

          <div className="pointer-events-auto relative z-10 flex items-center justify-between px-5 pb-3 pt-1">
            <h3 className="m-0 text-[21px] font-black tracking-[-0.4px]">
              {t.title}
            </h3>
            <motion.button
              type="button"
              aria-label="Cerrar"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              onClick={onClose}
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-primary)",
                borderColor: "var(--border-subtle)",
              }}
              className="flex h-9 w-9 cursor-pointer select-none items-center justify-center rounded-full border text-sm font-extrabold shadow-xs backdrop-blur-md transition-colors duration-200"
            >
              ✕
            </motion.button>
          </div>

          {/* Hero / Preview */}
          <div className="pointer-events-auto relative z-10 px-4">
            <div className="group/hero relative flex h-[126px] w-full flex-col justify-end overflow-hidden rounded-[24px] bg-zinc-900 shadow-[0_10px_24px_rgba(0,0,0,0.14)]">
              <img
                src={recipe.image}
                alt={recipe.title}
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover opacity-65 transition-transform duration-500 ease-out group-hover/hero:scale-[1.03]"
              />

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15" />

              <div className="relative z-10 flex items-center justify-between gap-3 px-4 pb-3 pt-2">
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
            </div>
          </div>
        </div>

        {/* LISTADO DE COMENTARIOS */}
        <div
          style={{ backgroundColor: "var(--bg-surface)" }}
          className="relative z-10 flex-1 overflow-y-auto overscroll-y-contain pb-24 pt-[196px]"
        >
          {comments.length === 0 ? (
            <div
              style={{ color: "var(--text-muted)" }}
              className="flex h-full flex-col items-center justify-center px-6 text-center text-sm"
            >
              <p className="m-0 font-semibold">{t.empty}</p>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {comments.map((comment, index) => (
                <motion.article
                  key={comment.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{
                    duration: 0.26,
                    ease: iosEase,
                    delay: Math.min(index * 0.03, 0.2),
                  }}
                  style={{ borderColor: "var(--border-subtle)" }}
                  className="group/row relative flex gap-3 border-b px-5 py-3.5 transition-colors duration-200 ease-out last:border-b-0"
                >
                  {comment.user?.avatar ? (
                    <img
                      src={comment.user.avatar}
                      alt={comment.user?.name}
                      draggable={false}
                      onContextMenu={(e) => e.preventDefault()}
                      className="pointer-events-none mt-0.5 h-9 w-9 shrink-0 select-none rounded-full object-cover transition-transform duration-200 ease-out group-hover/row:scale-[1.03]"
                    />
                  ) : (
                    <div
                      style={{
                        backgroundColor: "var(--bg-pill)",
                        color: "var(--text-secondary)",
                      }}
                      className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-transform duration-200 ease-out group-hover/row:scale-[1.03]"
                    >
                      {comment.user?.name?.[0] || "?"}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-baseline gap-1.5">
                        <span className="truncate text-[13px] font-extrabold">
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
                          {new Date(comment.created_at).toLocaleTimeString([], {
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
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.88 }}
                        onClick={() =>
                          toggleCommentLike(comment.id, !!comment.liked_by_me)
                        }
                        className="group/like flex cursor-pointer select-none items-center gap-1.5 rounded-full border-none bg-transparent px-1.5 py-0.5 transition-colors duration-200 hover:bg-[#FF2D55]/[0.07]"
                      >
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill={comment.liked_by_me ? "#FF2D55" : "none"}
                          stroke={
                            comment.liked_by_me
                              ? "#FF2D55"
                              : "var(--text-muted)"
                          }
                          strokeWidth="2"
                          className="transition-all duration-200 group-hover/like:stroke-[#FF2D55]"
                        >
                          <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                        </svg>
                        <span
                          style={{
                            color: comment.liked_by_me
                              ? "#FF2D55"
                              : "var(--text-muted)",
                          }}
                          className="text-xs font-semibold transition-colors duration-200"
                        >
                          {comment.likes_count || 0}
                        </span>
                      </motion.button>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveMenuId(
                              activeMenuId === comment.id ? null : comment.id
                            )
                          }
                          style={{ color: "var(--text-muted)" }}
                          className="flex h-7 w-7 cursor-pointer select-none items-center justify-center rounded-full border-none bg-transparent text-xs transition-all duration-200 hover:opacity-80"
                        >
                          •••
                        </button>

                        <AnimatePresence>
                          {activeMenuId === comment.id && (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.94, y: 4 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.94, y: 4 }}
                              transition={{ duration: 0.18, ease: iosEase }}
                              style={{
                                backgroundColor: "var(--bg-surface)",
                                borderColor: "var(--border-subtle)",
                              }}
                              className="absolute bottom-8 right-0 z-20 min-w-[112px] overflow-hidden rounded-2xl border py-1 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
                            >
                              {comment.user_id === user?.id ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(comment.id)}
                                  className="w-full cursor-pointer border-none bg-transparent px-3.5 py-2 text-left text-xs font-bold text-red-500 transition-colors duration-150 hover:bg-red-500/10"
                                >
                                  {t.delete}
                                </button>
                              ) : (
                                <div
                                  style={{ color: "var(--text-muted)" }}
                                  className="px-3.5 py-2 text-[11px] italic"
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
              ))}
            </AnimatePresence>
          )}
        </div>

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
              whileHover={loading || !newComment.trim() ? undefined : { scale: 1.03 }}
              whileTap={loading || !newComment.trim() ? undefined : { scale: 0.94 }}
              disabled={loading || !newComment.trim()}
              style={
                loading || !newComment.trim()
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
                loading || !newComment.trim() ? "cursor-not-allowed" : ""
              }`}
            >
              {loading ? t.sending : t.submit}
            </motion.button>
          </form>
        </div>
      </motion.div>
    </motion.div>
  );
}