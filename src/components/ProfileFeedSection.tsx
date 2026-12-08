import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Pencil,
  Trash2,
  Repeat2,
  ArrowUp,
  MoreHorizontal,
} from "lucide-react";

import { Recipe } from "../data/mockData";
import { supabase } from "../lib/supabase";

const iosEase = [0.22, 1, 0.36, 1] as const;

// Resorte vivo tipo iOS: rápido, con rebote sutil y nada de efecto "chicle" lento
const iosComposerSpring = {
  type: "spring" as const,
  stiffness: 520,
  damping: 32,
  mass: 0.72,
};

const iosListSpring = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.82,
};

const FEED_POST_MAX_LENGTH = 180;

export type FeedPostItem = {
  id: string;
  kind: "post";
  content: string;
  created_at: string;
  actor_name: string;
  actor_username: string;
  actor_avatar: string | null;
};

export type FeedRepostItem = {
  id: string;
  kind: "repost";
  quote_text: string | null;
  created_at: string;
  actor_name: string;
  actor_username: string;
  actor_avatar: string | null;
  recipe: Recipe;
};

export type FeedEntry = FeedPostItem | FeedRepostItem;

function formatEntryTime(dateStr: string, lang: "es" | "en"): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString(lang === "en" ? "en-US" : "es-AR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }

  return date.toLocaleDateString(lang === "en" ? "en-US" : "es-AR", {
    day: "numeric",
    month: "short",
  });
}

function CharProgressRing({
  current,
  max,
}: {
  current: number;
  max: number;
}) {
  const ratio = Math.min(1, Math.max(0, current / max));
  const remaining = max - current;
  const radius = 8.5;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ratio);

  const ringColor =
    current >= max
      ? "#FF3B30"
      : remaining <= 20
      ? "#FF9500"
      : "var(--accent-primary)";

  return (
    <div className="relative flex h-6 w-6 shrink-0 items-center justify-center">
      <svg className="h-6 w-6 -rotate-90" viewBox="0 0 22 22">
        <circle
          cx="11"
          cy="11"
          r={radius}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth="2.2"
        />
        <circle
          cx="11"
          cy="11"
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-[stroke-dashoffset,stroke] duration-150 ease-out"
        />
      </svg>
      {remaining <= 20 && (
        <span
          style={{
            color: current >= max ? "#FF3B30" : "var(--text-secondary)",
          }}
          className="pointer-events-none absolute text-[9px] font-black leading-none tabular-nums"
        >
          {remaining}
        </span>
      )}
    </div>
  );
}

interface ProfileFeedSectionProps {
  entries: FeedEntry[];
  feedPosts: FeedPostItem[];
  feedReposts: FeedRepostItem[];
  setFeedPosts: React.Dispatch<React.SetStateAction<FeedPostItem[]>>;
  setFeedReposts: React.Dispatch<React.SetStateAction<FeedRepostItem[]>>;
  userId?: string;
  actorDisplayName: string;
  actorHandle: string;
  actorAvatar: string | null;
  lang: "es" | "en";
  onOpenRecipe: (recipe: Recipe) => void;
  onShowToast: (message: string) => void;
}

export default function ProfileFeedSection({
  entries,
  feedPosts,
  feedReposts,
  setFeedPosts,
  setFeedReposts,
  userId,
  actorDisplayName,
  actorHandle,
  actorAvatar,
  lang,
  onOpenRecipe,
  onShowToast,
}: ProfileFeedSectionProps) {
  const [newPostText, setNewPostText] = useState("");
  const [isPublishingPost, setIsPublishingPost] = useState(false);
  const [openEntryMenuId, setOpenEntryMenuId] = useState<string | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingEntryText, setEditingEntryText] = useState("");
  const [isSavingEntryEdit, setIsSavingEntryEdit] = useState(false);
  const composerTextareaRef = useRef<HTMLTextAreaElement>(null);

  const resizeComposer = useCallback(() => {
    const el = composerTextareaRef.current;
    if (!el) return;
    if (!el.value) {
      el.style.height = "22px";
      return;
    }
    el.style.height = "22px";
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 22), 128)}px`;
  }, []);

  useEffect(() => {
    resizeComposer();
  }, [newPostText, resizeComposer]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      resizeComposer();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [resizeComposer]);

  const handlePublishFeedPost = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newPostText.trim().slice(0, FEED_POST_MAX_LENGTH);
    if (!trimmed || isPublishingPost) return;

    setIsPublishingPost(true);
    const postItem: FeedPostItem = {
      id: `post-${Date.now()}`,
      kind: "post",
      content: trimmed,
      created_at: new Date().toISOString(),
      actor_name: actorDisplayName,
      actor_username: actorHandle,
      actor_avatar: actorAvatar,
    };

    try {
      if (userId) {
        const { data, error } = await supabase
          .from("feed_posts")
          .insert({
            user_id: userId,
            content: trimmed,
          })
          .select()
          .single();

        if (!error && data) {
          postItem.id = data.id;
          postItem.created_at = data.created_at || postItem.created_at;
        }
      }

      const postsKey = `cookly_feed_posts_${userId || "guest"}`;
      const nextPosts = [postItem, ...feedPosts];
      setFeedPosts(nextPosts);
      try {
        localStorage.setItem(postsKey, JSON.stringify(nextPosts));
      } catch {}

      setNewPostText("");
      if (composerTextareaRef.current) {
        composerTextareaRef.current.style.height = "22px";
      }

      window.dispatchEvent(
        new CustomEvent("cookly:feed-post-created", {
          detail: { ...postItem, user_id: userId },
        })
      );

      onShowToast(lang === "en" ? "Posted" : "Publicado");
    } finally {
      setIsPublishingPost(false);
    }
  };

  const handleStartEditEntry = (entry: FeedEntry) => {
    setOpenEntryMenuId(null);
    setEditingEntryId(entry.id);
    setEditingEntryText(
      entry.kind === "post" ? entry.content : entry.quote_text || ""
    );
  };

  const handleCancelEditEntry = () => {
    setEditingEntryId(null);
    setEditingEntryText("");
  };

  const handleSaveEditEntry = async (entry: FeedEntry) => {
    if (isSavingEntryEdit) return;
    const trimmed = editingEntryText.trim().slice(0, FEED_POST_MAX_LENGTH);

    if (entry.kind === "post" && !trimmed) return;

    setIsSavingEntryEdit(true);
    try {
      if (entry.kind === "post") {
        const nextPosts = feedPosts.map((item) =>
          item.id === entry.id ? { ...item, content: trimmed } : item
        );
        setFeedPosts(nextPosts);
        try {
          localStorage.setItem(
            `cookly_feed_posts_${userId || "guest"}`,
            JSON.stringify(nextPosts)
          );
        } catch {}

        if (userId && !entry.id.startsWith("post-")) {
          await supabase
            .from("feed_posts")
            .update({ content: trimmed })
            .eq("id", entry.id)
            .eq("user_id", userId);
        }
        onShowToast(lang === "en" ? "Post updated" : "Post editado");
      } else {
        const nextQuote = trimmed || null;
        const nextReposts = feedReposts.map((item) =>
          item.id === entry.id ? { ...item, quote_text: nextQuote } : item
        );
        setFeedReposts(nextReposts);
        try {
          localStorage.setItem(
            `cookly_reposts_${userId || "guest"}`,
            JSON.stringify(nextReposts)
          );
        } catch {}

        if (userId && !entry.id.startsWith("repost-")) {
          await supabase
            .from("recipe_reposts")
            .update({ quote_text: nextQuote })
            .eq("id", entry.id)
            .eq("user_id", userId);
        }
        onShowToast(lang === "en" ? "Quote updated" : "Cita editada");
      }

      setEditingEntryId(null);
      setEditingEntryText("");
    } finally {
      setIsSavingEntryEdit(false);
    }
  };

  const handleDeleteFeedEntry = async (entry: FeedEntry) => {
    setOpenEntryMenuId(null);
    if (editingEntryId === entry.id) {
      setEditingEntryId(null);
      setEditingEntryText("");
    }

    if (entry.kind === "post") {
      const nextPosts = feedPosts.filter((p) => p.id !== entry.id);
      setFeedPosts(nextPosts);
      try {
        localStorage.setItem(
          `cookly_feed_posts_${userId || "guest"}`,
          JSON.stringify(nextPosts)
        );
      } catch {}

      if (userId && !entry.id.startsWith("post-")) {
        await supabase
          .from("feed_posts")
          .delete()
          .eq("id", entry.id)
          .eq("user_id", userId);
      }
      onShowToast(lang === "en" ? "Post deleted" : "Post eliminado");
    } else {
      const nextReposts = feedReposts.filter((r) => r.id !== entry.id);
      setFeedReposts(nextReposts);
      try {
        localStorage.setItem(
          `cookly_reposts_${userId || "guest"}`,
          JSON.stringify(nextReposts)
        );
      } catch {}

      if (userId && !entry.id.startsWith("repost-")) {
        await supabase
          .from("recipe_reposts")
          .delete()
          .eq("id", entry.id)
          .eq("user_id", userId);
      }
      onShowToast(lang === "en" ? "Repost removed" : "Repost eliminado");
    }
  };

  const hasText = newPostText.trim().length > 0;
  const canSendPost = hasText && !isPublishingPost;

  return (
    <div key="feed-stream" className="relative z-10">
      <div
        style={{
          borderColor: "var(--border-subtle)",
        }}
        className="border-b py-3"
      >
        <div className="flex items-end">
          <motion.div
            layout
            transition={iosComposerSpring}
            onClick={() => composerTextareaRef.current?.focus()}
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: hasText
                ? "var(--accent-primary)"
                : "var(--border-subtle)",
            }}
            className="flex min-h-[42px] min-w-0 flex-1 cursor-text items-center gap-2 rounded-[22px] border px-3.5 py-2 shadow-[0_2px_12px_rgba(0,0,0,0.03)] transition-colors duration-200 focus-within:border-[var(--accent-primary)]"
          >
            <textarea
              ref={composerTextareaRef}
              rows={1}
              value={newPostText}
              maxLength={FEED_POST_MAX_LENGTH}
              onChange={(e) =>
                setNewPostText(
                  e.target.value.slice(0, FEED_POST_MAX_LENGTH)
                )
              }
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  handlePublishFeedPost();
                }
              }}
              placeholder={
                lang === "en"
                  ? "What are you cooking?"
                  : "¿Qué estás cocinando?"
              }
              style={{
                color: "var(--text-primary)",
                height: "22px",
              }}
              className="relative z-10 max-h-[128px] min-h-[22px] w-full flex-1 resize-none touch-manipulation select-text bg-transparent text-[13px] font-medium leading-[22px] outline-none placeholder:text-[13px] placeholder:leading-[22px] placeholder:opacity-65"
            />

            <CharProgressRing
              current={newPostText.length}
              max={FEED_POST_MAX_LENGTH}
            />
          </motion.div>

          <AnimatePresence initial={false} mode="popLayout">
            {hasText && (
              <motion.div
                key="feed-send-slot"
                initial={{ width: 0, marginLeft: 0, opacity: 0 }}
                animate={{ width: 50, marginLeft: 8, opacity: 1 }}
                exit={{ width: 0, marginLeft: 0, opacity: 0 }}
                transition={iosComposerSpring}
                className="flex shrink-0 items-end justify-end overflow-visible"
              >
                <motion.button
                  type="button"
                  aria-label={
                    lang === "en" ? "Send post" : "Enviar publicación"
                  }
                  disabled={!canSendPost}
                  initial={{ scale: 0.35, x: 14, rotate: -22, opacity: 0 }}
                  animate={{ scale: 1, x: 0, rotate: 0, opacity: 1 }}
                  exit={{ scale: 0.35, x: 14, rotate: 22, opacity: 0 }}
                  transition={iosComposerSpring}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.88 }}
                  onClick={() => handlePublishFeedPost()}
                  style={{
                    background: "var(--accent-gradient)",
                    color: "var(--accent-on-primary)",
                    boxShadow: "0 6px 18px var(--accent-ring)",
                  }}
                  className="flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full border-none disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <ArrowUp size={19} strokeWidth={2.75} />
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {entries.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: iosEase }}
          className="py-12 text-center"
        >
          <p className="m-0 text-sm font-extrabold">
            {lang === "en"
              ? "Nothing in your feed yet"
              : "Todavía no hay nada en tu feed"}
          </p>
          <p
            style={{ color: "var(--text-muted)" }}
            className="m-0 mt-1 text-xs font-medium"
          >
            {lang === "en"
              ? "Write a post above or repost a recipe"
              : "Escribí algo arriba o reposteá una receta"}
          </p>
        </motion.div>
      ) : (
        <div
          style={{ borderColor: "var(--border-subtle)" }}
          className="divide-y divide-[var(--border-subtle)]"
        >
          <AnimatePresence initial={false}>
            {entries.map((entry) => {
              const isMenuOpen = openEntryMenuId === entry.id;
              const isEditingThisEntry = editingEntryId === entry.id;

              return (
                <motion.article
                  key={entry.id}
                  layout="position"
                  initial={{ opacity: 0, y: -12, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.16, ease: iosEase } }}
                  transition={iosListSpring}
                  className="relative py-4"
                >
                  {entry.kind === "repost" && (
                    <div
                      style={{ color: "var(--text-muted)" }}
                      className="mb-1.5 flex items-center gap-1.5 pl-11 text-xs font-bold"
                    >
                      <Repeat2 size={14} strokeWidth={2.3} />
                      <span>
                        {lang === "en" ? "Reposted" : "Reposteaste"}
                      </span>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    {entry.actor_avatar ? (
                      <img
                        src={entry.actor_avatar}
                        alt={entry.actor_name}
                        className="h-9 w-9 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div
                        style={{
                          backgroundColor: "var(--bg-pill)",
                          color: "var(--text-secondary)",
                        }}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-black"
                      >
                        {entry.actor_name.slice(0, 1).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
                          <span className="truncate font-extrabold">
                            {entry.actor_name}
                          </span>
                          <span
                            style={{ color: "var(--text-muted)" }}
                            className="truncate text-xs font-semibold"
                          >
                            @{entry.actor_username}
                          </span>
                          <span
                            style={{ color: "var(--text-muted)" }}
                            className="text-xs"
                          >
                            ·
                          </span>
                          <span
                            style={{ color: "var(--text-muted)" }}
                            className="shrink-0 text-xs font-medium"
                          >
                            {formatEntryTime(entry.created_at, lang)}
                          </span>
                        </div>

                        <div className="relative">
                          <motion.button
                            type="button"
                            aria-label="More options"
                            whileTap={{ scale: 0.88 }}
                            transition={iosComposerSpring}
                            onClick={() =>
                              setOpenEntryMenuId((prev) =>
                                prev === entry.id ? null : entry.id
                              )
                            }
                            style={{ color: "var(--text-muted)" }}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-none bg-transparent transition-colors hover:bg-[var(--bg-pill)]"
                          >
                            <MoreHorizontal size={16} />
                          </motion.button>

                          <AnimatePresence>
                            {isMenuOpen && (
                              <motion.div
                                initial={{
                                  opacity: 0,
                                  scale: 0.9,
                                  y: -6,
                                }}
                                animate={{
                                  opacity: 1,
                                  scale: 1,
                                  y: 0,
                                }}
                                exit={{
                                  opacity: 0,
                                  scale: 0.92,
                                  y: -4,
                                }}
                                transition={iosComposerSpring}
                                style={{
                                  backgroundColor: "var(--bg-surface)",
                                  borderColor: "var(--border-subtle)",
                                }}
                                className="absolute right-0 top-8 z-20 min-w-[142px] overflow-hidden rounded-[16px] border p-1 shadow-[0_10px_28px_rgba(0,0,0,0.16)] backdrop-blur-xl"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleStartEditEntry(entry)}
                                  style={{ color: "var(--text-primary)" }}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-[12px] border-none bg-transparent px-3 py-2 text-left text-xs font-extrabold transition-colors hover:bg-[var(--bg-pill)]"
                                >
                                  <Pencil size={13} />
                                  <span>
                                    {entry.kind === "repost"
                                      ? lang === "en"
                                        ? "Edit quote"
                                        : "Editar cita"
                                      : lang === "en"
                                        ? "Edit"
                                        : "Editar"}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteFeedEntry(entry)}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-[12px] border-none bg-transparent px-3 py-2 text-left text-xs font-extrabold text-[#FF3B30] transition-colors hover:bg-[#FF3B30]/10"
                                >
                                  <Trash2 size={14} />
                                  <span>
                                    {lang === "en" ? "Delete" : "Eliminar"}
                                  </span>
                                </button>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>

                      {isEditingThisEntry ? (
                        <div className="mt-2">
                          <div
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              borderColor: "var(--border-subtle)",
                            }}
                            className="rounded-[18px] border p-2.5 transition-colors focus-within:border-[var(--accent-primary)]"
                          >
                            <textarea
                              rows={2}
                              value={editingEntryText}
                              maxLength={FEED_POST_MAX_LENGTH}
                              onChange={(e) =>
                                setEditingEntryText(
                                  e.target.value.slice(0, FEED_POST_MAX_LENGTH)
                                )
                              }
                              placeholder={
                                entry.kind === "repost"
                                  ? lang === "en"
                                    ? "Add or edit a quote..."
                                    : "Escribí o editá una cita..."
                                  : undefined
                              }
                              style={{ color: "var(--text-primary)" }}
                              className="w-full resize-none select-text bg-transparent text-[14px] font-medium leading-[1.45] outline-none"
                            />
                            <div className="mt-2 flex items-center justify-between gap-2">
                              <CharProgressRing
                                current={editingEntryText.length}
                                max={FEED_POST_MAX_LENGTH}
                              />
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isSavingEntryEdit}
                                  onClick={handleCancelEditEntry}
                                  style={{
                                    backgroundColor: "var(--bg-pill)",
                                    color: "var(--text-secondary)",
                                  }}
                                  className="cursor-pointer rounded-full border-none px-3 py-1.5 text-xs font-extrabold transition-opacity disabled:opacity-50"
                                >
                                  {lang === "en" ? "Cancel" : "Cancelar"}
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    isSavingEntryEdit ||
                                    (entry.kind === "post" &&
                                      editingEntryText.trim().length === 0)
                                  }
                                  onClick={() => handleSaveEditEntry(entry)}
                                  style={{
                                    background: "var(--accent-gradient)",
                                    color: "var(--accent-on-primary)",
                                  }}
                                  className="cursor-pointer rounded-full border-none px-3.5 py-1.5 text-xs font-extrabold transition-opacity disabled:opacity-50"
                                >
                                  {lang === "en" ? "Save" : "Guardar"}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : entry.kind === "post" ? (
                        <p className="m-0 mt-1 break-words text-[14.5px] font-medium leading-[1.48]">
                          {entry.content}
                        </p>
                      ) : (
                        <div className="mt-1">
                          {entry.quote_text && (
                            <p className="m-0 mb-2.5 break-words text-[14.5px] font-medium leading-[1.48]">
                              {entry.quote_text}
                            </p>
                          )}

                          <motion.button
                            type="button"
                            whileHover={{ scale: 1.008 }}
                            whileTap={{ scale: 0.985 }}
                            transition={iosComposerSpring}
                            onClick={() => onOpenRecipe(entry.recipe)}
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              borderColor: "var(--border-subtle)",
                            }}
                            className="group flex w-full cursor-pointer items-center gap-3.5 overflow-hidden rounded-[22px] border p-2 text-left shadow-[0_4px_16px_rgba(0,0,0,0.04)] transition-colors hover:border-[var(--accent-primary)]"
                          >
                            {entry.recipe.image && (
                              <div className="relative h-[74px] w-[74px] shrink-0 overflow-hidden rounded-[16px]">
                                <img
                                  src={entry.recipe.image}
                                  alt={entry.recipe.title}
                                  loading="eager"
                                  decoding="async"
                                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                />
                              </div>
                            )}
                            <div className="min-w-0 flex-1 pr-2">
                              <p className="m-0 truncate text-sm font-black tracking-[-0.2px]">
                                {entry.recipe.title}
                              </p>
                              {entry.recipe.description && (
                                <p
                                  style={{ color: "var(--text-secondary)" }}
                                  className="m-0 mt-1 line-clamp-2 text-xs font-medium leading-[1.4]"
                                >
                                  {entry.recipe.description}
                                </p>
                              )}
                            </div>
                          </motion.button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}