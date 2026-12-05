import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Pencil,
  Check,
  Trash2,
  X,
  Lock,
  Share,
  ChevronLeft,
  Repeat2,
  ArrowUp,
  MoreHorizontal,
} from "lucide-react";

import { CATEGORIES, Recipe } from "../data/mockData";
import RecipeModal from "./RecipeModal";
import ConfigurationModal from "./ConfigurationModal";
import FramedAvatar from "./FramedAvatar";
import ProfileBadgesShowcase from "./ProfileBadgesShowcase";
import { PROFILE_FRAMES } from "../data/profileFrames";
import { BADGE_MILESTONES } from "../data/profileBadges";
import { useLanguage } from "../context/LanguageContext";
import { translations } from "../utils/translations";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { useRecipes } from "../context/RecipesContext";
import { useSaves } from "../context/SavesContext";
import { useTheme, ThemeMode } from "../context/ThemeContext";
import { getAppOrigin, normalizeUsername } from "../utils/shareLinks";

const iosEase = [0.22, 1, 0.36, 1] as const;
const iosSoftSpring = {
  type: "spring",
  stiffness: 340,
  damping: 32,
  mass: 0.9,
} as const;
const iosSwitchSpring = {
  type: "spring",
  stiffness: 420,
  damping: 29,
  mass: 0.85,
} as const;
const BIO_MAX_LENGTH = 80;
const FEED_POST_MAX_LENGTH = 180;
const MAX_EQUIPPED_BADGES = 3;

type FeedPostItem = {
  id: string;
  kind: "post";
  content: string;
  created_at: string;
  actor_name: string;
  actor_username: string;
  actor_avatar: string | null;
};

type FeedRepostItem = {
  id: string;
  kind: "repost";
  quote_text: string | null;
  created_at: string;
  actor_name: string;
  actor_username: string;
  actor_avatar: string | null;
  recipe: Recipe;
};

type FeedEntry = FeedPostItem | FeedRepostItem;

function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function getCategoryTagStyle(
  cat: { color: string; bgColor: string },
  mode: ThemeMode,
  selected = true
) {
  if (!selected) {
    return {
      backgroundColor: "var(--bg-pill)",
      color: "var(--text-muted)",
      borderColor: "transparent",
    };
  }

  if (mode === "dark") {
    return {
      backgroundColor: `${cat.color}26`,
      color: cat.color,
      borderColor: `${cat.color}55`,
    };
  }

  return {
    backgroundColor: cat.bgColor,
    color: cat.color,
    borderColor: `${cat.color}33`,
  };
}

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

function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-5xl animate-pulse px-5 pt-1 lg:px-8 lg:pt-2">
      <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="lg:col-span-5">
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="mb-4 overflow-hidden rounded-[32px] border shadow-[0_8px_28px_rgba(0,0,0,0.05)]"
          >
            <div
              style={{ backgroundColor: "var(--bg-pill)" }}
              className="h-[132px] w-full"
            />

            <div className="px-5 pb-6">
              <div className="relative z-[2] -mt-[46px] mb-3.5 flex justify-center">
                <div
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--bg-surface)",
                  }}
                  className="h-[88px] w-[88px] rounded-full border-4"
                />
              </div>

              <div className="flex flex-col items-center">
                <div
                  style={{ backgroundColor: "var(--bg-pill)" }}
                  className="h-6 w-40 rounded-full"
                />
                <div
                  style={{ backgroundColor: "var(--bg-pill)" }}
                  className="mt-2 h-4 w-24 rounded-full opacity-75"
                />
                <div
                  style={{ backgroundColor: "var(--bg-pill)" }}
                  className="mt-3 h-3.5 w-56 rounded-full opacity-60"
                />
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2.5">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border-subtle)",
                    }}
                    className="flex flex-col items-center rounded-[20px] border px-2 py-3.5"
                  >
                    <div
                      style={{ backgroundColor: "var(--bg-pill)" }}
                      className="h-6 w-9 rounded-lg"
                    />
                    <div
                      style={{ backgroundColor: "var(--bg-pill)" }}
                      className="mt-2 h-3 w-14 rounded-full opacity-70"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="mb-4 rounded-[28px] border p-4 shadow-[0_6px_22px_rgba(0,0,0,0.04)]"
          >
            <div
              style={{ backgroundColor: "var(--bg-pill)" }}
              className="mb-3 h-3 w-20 rounded-full"
            />
            <div className="flex flex-wrap gap-2">
              {[68, 84, 76].map((w, i) => (
                <div
                  key={i}
                  style={{
                    backgroundColor: "var(--bg-pill)",
                    width: `${w}px`,
                  }}
                  className="h-7 rounded-full"
                />
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            className="mb-4 flex gap-2 rounded-full border p-1"
          >
            <div
              style={{ backgroundColor: "var(--bg-pill)" }}
              className="h-9 flex-1 rounded-full"
            />
            <div
              style={{ backgroundColor: "var(--bg-subtle)" }}
              className="h-9 flex-1 rounded-full"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 lg:grid-cols-4 lg:gap-3">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
                className="aspect-square rounded-[20px] border"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProfileTab() {
  const { language } = useLanguage();
  const { mode } = useTheme();
  const t = translations[language].profile as Record<string, any>;
  const { user } = useAuth();

  const lang: "es" | "en" = language === "en" ? "en" : "es";

  const { recipes } = useRecipes();
  const { savedRecipes } = useSaves();

  const [profile, setProfile] = useState<any>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);

  const [claimedFrameIds, setClaimedFrameIds] = useState<Set<string>>(
    () => new Set()
  );

  const [unlockedBadgeIds, setUnlockedBadgeIds] = useState<Set<string>>(
    () => new Set()
  );
  const [equippedBadges, setEquippedBadges] = useState<string[]>([]);

  const [interests, setInterests] = useState<string[]>([]);

  const [mainSection, setMainSection] = useState<"feed" | "recipes">("feed");
  const [activeTab, setActiveTab] = useState<"recipes" | "saved">("recipes");

  // Feed posts y reposts
  const [feedPosts, setFeedPosts] = useState<FeedPostItem[]>([]);
  const [feedReposts, setFeedReposts] = useState<FeedRepostItem[]>([]);
  const [newPostText, setNewPostText] = useState("");
  const [isPublishingPost, setIsPublishingPost] = useState(false);
  const [openEntryMenuId, setOpenEntryMenuId] = useState<string | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingEntryText, setEditingEntryText] = useState("");
  const [isSavingEntryEdit, setIsSavingEntryEdit] = useState(false);
  const composerTextareaRef = useRef<HTMLTextAreaElement>(null);

  const [openRecipe, setOpenRecipe] = useState<Recipe | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [editData, setEditData] = useState({
    name: "",
    username: "",
    bio: "",
    interests: [] as string[],
    equipped_frame_id: null as string | null,
    equipped_badges: [] as string[],
  });

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const badgesStorageKey = useMemo(() => {
    const uid = user?.id || "guest";
    return `cookly_unlocked_badges_${uid}`;
  }, [user?.id]);

  const equippedBadgesStorageKey = useMemo(() => {
    const uid = user?.id || "guest";
    return `cookly_equipped_badges_${uid}`;
  }, [user?.id]);

  const avatarPreviewUrl = useMemo(() => {
    if (!avatarFile) return null;
    return URL.createObjectURL(avatarFile);
  }, [avatarFile]);

  const bannerPreviewUrl = useMemo(() => {
    if (!bannerFile) return null;
    return URL.createObjectURL(bannerFile);
  }, [bannerFile]);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    };
  }, [avatarPreviewUrl]);

  useEffect(() => {
    return () => {
      if (bannerPreviewUrl) URL.revokeObjectURL(bannerPreviewUrl);
    };
  }, [bannerPreviewUrl]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 16);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const resizeComposer = useCallback(() => {
    const el = composerTextareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, []);

  useEffect(() => {
    resizeComposer();
  }, [newPostText, resizeComposer]);

  const showTemporaryToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3000);
  }, []);

  const actorDisplayName =
    profile?.name ||
    (user as any)?.user_metadata?.name ||
    profile?.username ||
    user?.email?.split("@")[0] ||
    (lang === "en" ? "You" : "Vos");

  const actorHandle =
    normalizeUsername(profile?.username || "") ||
    user?.email?.split("@")[0] ||
    "vos";

  const actorAvatar = profile?.avatar || null;

  const loadFeedData = useCallback(async () => {
    const postsKey = `cookly_feed_posts_${user?.id || "guest"}`;
    const repostsKey = `cookly_reposts_${user?.id || "guest"}`;

    let localPosts: FeedPostItem[] = [];
    let localReposts: FeedRepostItem[] = [];

    try {
      const rawP = JSON.parse(localStorage.getItem(postsKey) || "[]");
      if (Array.isArray(rawP)) {
        localPosts = rawP.map((p: any) => ({
          id: p.id,
          kind: "post" as const,
          content: p.content,
          created_at: p.created_at || new Date().toISOString(),
          actor_name: p.actor_name || actorDisplayName,
          actor_username: p.actor_username || actorHandle,
          actor_avatar: p.actor_avatar ?? actorAvatar,
        }));
      }
    } catch {}

    try {
      const rawR = JSON.parse(localStorage.getItem(repostsKey) || "[]");
      if (Array.isArray(rawR)) {
        localReposts = rawR
          .map((item: any) => {
            const matchedRecipe =
              item.recipe ||
              recipes.find((r) => String(r.id) === String(item.recipe_id));
            if (!matchedRecipe) return null;
            return {
              id: item.id || `repost-${item.recipe_id}-${item.created_at}`,
              kind: "repost" as const,
              quote_text: item.quote_text || null,
              created_at: item.created_at || new Date().toISOString(),
              actor_name: item.actor_name || actorDisplayName,
              actor_username: item.actor_username || actorHandle,
              actor_avatar: item.actor_avatar ?? actorAvatar,
              recipe: matchedRecipe,
            };
          })
          .filter(Boolean) as FeedRepostItem[];
      }
    } catch {}

    if (!user?.id) {
      setFeedPosts(localPosts);
      setFeedReposts(localReposts);
      return;
    }

    try {
      const { data: postsData, error: postsErr } = await supabase
        .from("feed_posts")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (!postsErr && Array.isArray(postsData)) {
        const mappedPosts: FeedPostItem[] = postsData.map((p: any) => ({
          id: p.id,
          kind: "post",
          content: p.content,
          created_at: p.created_at,
          actor_name: actorDisplayName,
          actor_username: actorHandle,
          actor_avatar: actorAvatar,
        }));
        setFeedPosts(mappedPosts);
        localStorage.setItem(postsKey, JSON.stringify(mappedPosts));
      } else {
        setFeedPosts(localPosts);
      }
    } catch {
      setFeedPosts(localPosts);
    }

    try {
      const { data: repostsData, error: repostsErr } = await supabase
        .from("recipe_reposts")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (!repostsErr && Array.isArray(repostsData)) {
        const mappedReposts: FeedRepostItem[] = repostsData
          .map((r: any) => {
            const matchedRecipe = recipes.find(
              (rec) => String(rec.id) === String(r.recipe_id)
            );
            if (!matchedRecipe) return null;
            return {
              id: r.id,
              kind: "repost",
              quote_text: r.quote_text || null,
              created_at: r.created_at,
              actor_name: actorDisplayName,
              actor_username: actorHandle,
              actor_avatar: actorAvatar,
              recipe: matchedRecipe,
            };
          })
          .filter(Boolean) as FeedRepostItem[];

        setFeedReposts(mappedReposts);
        localStorage.setItem(repostsKey, JSON.stringify(mappedReposts));
      } else {
        setFeedReposts(localReposts);
      }
    } catch {
      setFeedReposts(localReposts);
    }
  }, [actorAvatar, actorDisplayName, actorHandle, recipes, user?.id]);

  useEffect(() => {
    loadFeedData();
  }, [loadFeedData]);

  useEffect(() => {
    const onRepostCreated = (e: Event) => {
      const customEvent = e as CustomEvent<any>;
      const detail = customEvent.detail;
      if (!detail?.recipe) return;

      const entry: FeedRepostItem = {
        id: detail.id || `repost-${Date.now()}`,
        kind: "repost",
        quote_text: detail.quote_text || null,
        created_at: detail.created_at || new Date().toISOString(),
        actor_name: actorDisplayName,
        actor_username: actorHandle,
        actor_avatar: actorAvatar,
        recipe: detail.recipe,
      };

      setFeedReposts((prev) => {
        const deduped = prev.filter((item) => item.id !== entry.id);
        const next = [entry, ...deduped];
        try {
          localStorage.setItem(
            `cookly_reposts_${user?.id || "guest"}`,
            JSON.stringify(next)
          );
        } catch {}
        return next;
      });
    };

    window.addEventListener("cookly:repost-created", onRepostCreated);
    return () => {
      window.removeEventListener("cookly:repost-created", onRepostCreated);
    };
  }, [actorAvatar, actorDisplayName, actorHandle, user?.id]);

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
      if (user?.id) {
        const { data, error } = await supabase
          .from("feed_posts")
          .insert({
            user_id: user.id,
            content: trimmed,
          })
          .select()
          .single();

        if (!error && data) {
          postItem.id = data.id;
          postItem.created_at = data.created_at || postItem.created_at;
        }
      }

      const postsKey = `cookly_feed_posts_${user?.id || "guest"}`;
      const nextPosts = [postItem, ...feedPosts];
      setFeedPosts(nextPosts);
      localStorage.setItem(postsKey, JSON.stringify(nextPosts));
      setNewPostText("");
      if (composerTextareaRef.current) {
        composerTextareaRef.current.style.height = "auto";
      }

      window.dispatchEvent(
        new CustomEvent("cookly:feed-post-created", {
          detail: { ...postItem, user_id: user?.id },
        })
      );

      showTemporaryToast(lang === "en" ? "Posted" : "Publicado");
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

    // En posts normales no se permite guardar vacío; en citas de repost sí puede quedar sin cita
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
            `cookly_feed_posts_${user?.id || "guest"}`,
            JSON.stringify(nextPosts)
          );
        } catch {}

        if (user?.id && !entry.id.startsWith("post-")) {
          await supabase
            .from("feed_posts")
            .update({ content: trimmed })
            .eq("id", entry.id)
            .eq("user_id", user.id);
        }
        showTemporaryToast(lang === "en" ? "Post updated" : "Post editado");
      } else {
        const nextQuote = trimmed || null;
        const nextReposts = feedReposts.map((item) =>
          item.id === entry.id ? { ...item, quote_text: nextQuote } : item
        );
        setFeedReposts(nextReposts);
        try {
          localStorage.setItem(
            `cookly_reposts_${user?.id || "guest"}`,
            JSON.stringify(nextReposts)
          );
        } catch {}

        if (user?.id && !entry.id.startsWith("repost-")) {
          await supabase
            .from("recipe_reposts")
            .update({ quote_text: nextQuote })
            .eq("id", entry.id)
            .eq("user_id", user.id);
        }
        showTemporaryToast(lang === "en" ? "Quote updated" : "Cita editada");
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
          `cookly_feed_posts_${user?.id || "guest"}`,
          JSON.stringify(nextPosts)
        );
      } catch {}

      if (user?.id && !entry.id.startsWith("post-")) {
        await supabase
          .from("feed_posts")
          .delete()
          .eq("id", entry.id)
          .eq("user_id", user.id);
      }
      showTemporaryToast(lang === "en" ? "Post deleted" : "Post eliminado");
    } else {
      const nextReposts = feedReposts.filter((r) => r.id !== entry.id);
      setFeedReposts(nextReposts);
      try {
        localStorage.setItem(
          `cookly_reposts_${user?.id || "guest"}`,
          JSON.stringify(nextReposts)
        );
      } catch {}

      if (user?.id && !entry.id.startsWith("repost-")) {
        await supabase
          .from("recipe_reposts")
          .delete()
          .eq("id", entry.id)
          .eq("user_id", user.id);
      }
      showTemporaryToast(
        lang === "en" ? "Repost removed" : "Repost eliminado"
      );
    }
  };

  const combinedFeedEntries = useMemo<FeedEntry[]>(() => {
    return [...feedPosts, ...feedReposts].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [feedPosts, feedReposts]);

  const handleShareProfile = async () => {
    if (!profile?.username) return;
    const cleanHandle = normalizeUsername(profile.username);
    if (!cleanHandle) return;

    const shareUrl = `${getAppOrigin()}/${encodeURIComponent(cleanHandle)}`;
    const shareTitle = profile.name || `@${cleanHandle}`;
    const shareText = profile.bio
      ? `${shareTitle} — ${profile.bio}`
      : language === "en"
        ? `Check out @${cleanHandle} on Cookly`
        : `Mirá el perfil de @${cleanHandle} en Cookly`;

    try {
      if (isIosDevice() && typeof navigator.share === "function") {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      }

      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showTemporaryToast(
          language === "en" ? "Link copied" : "Enlace copiado"
        );
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showTemporaryToast(
          language === "en" ? "Link copied" : "Enlace copiado"
        );
      }
    }
  };

  const refreshClaimedFrames = useCallback(
    async (userId: string, fallbackEquippedFrameId?: string | null) => {
      const { data: claimsData, error } = await supabase
        .from("mission_claims")
        .select("reward_frame_id")
        .eq("user_id", userId);

      if (error) {
        console.error("Error cargando marcos reclamados:", error);
        return;
      }

      const frames = new Set<string>();
      (claimsData || []).forEach((row: any) => {
        if (row.reward_frame_id) frames.add(row.reward_frame_id);
      });
      if (fallbackEquippedFrameId) {
        frames.add(fallbackEquippedFrameId);
      }
      setClaimedFrameIds(frames);
    },
    []
  );

  const refreshUnlockedBadgesAndEquipped = useCallback(
    async (userId: string, profileEquipped?: unknown) => {
      const nextBadges = new Set<string>();

      const { data: badgeClaimsData, error } = await supabase
        .from("badge_claims")
        .select("badge_id")
        .eq("user_id", userId);

      if (!error && Array.isArray(badgeClaimsData)) {
        badgeClaimsData.forEach((row: any) => {
          if (row.badge_id) nextBadges.add(row.badge_id);
        });
      }

      if (nextBadges.size === 0) {
        try {
          const saved = localStorage.getItem(badgesStorageKey);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              parsed.forEach((id) => {
                if (typeof id === "string") nextBadges.add(id);
              });
            }
          }
        } catch {}
      }

      let initialEquipped: string[] = [];
      if (Array.isArray(profileEquipped)) {
        initialEquipped = profileEquipped
          .filter((id): id is string => typeof id === "string")
          .slice(0, MAX_EQUIPPED_BADGES);
      } else {
        try {
          const savedEq = localStorage.getItem(equippedBadgesStorageKey);
          if (savedEq) {
            const parsedEq = JSON.parse(savedEq);
            if (Array.isArray(parsedEq)) {
              initialEquipped = parsedEq
                .filter((id): id is string => typeof id === "string")
                .slice(0, MAX_EQUIPPED_BADGES);
            }
          }
        } catch {}
      }

      const filteredEquipped = initialEquipped.filter((id) =>
        nextBadges.has(id)
      );
      filteredEquipped.forEach((id) => nextBadges.add(id));

      setUnlockedBadgeIds(nextBadges);
      setEquippedBadges(filteredEquipped);

      return { nextBadges, filteredEquipped };
    },
    [badgesStorageKey, equippedBadgesStorageKey]
  );

  const loadProfileData = useCallback(async () => {
    if (!user) {
      setIsLoadingProfile(false);
      return;
    }

    setIsLoadingProfile(true);
    try {
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileError) {
        console.error(profileError);
        return;
      }

      setProfile(profileData);

      const { count: followersTotal, error: followersError } = await supabase
        .from("follows")
        .select("*", { count: "exact", head: true })
        .eq("following_id", user.id);

      if (!followersError) {
        setFollowersCount(followersTotal || 0);
      }

      const { count: followingTotal, error: followingError } = await supabase
        .from("follows")
        .select("*", { count: "exact", head: true })
        .eq("follower_id", user.id);

      if (!followingError) {
        setFollowingCount(followingTotal || 0);
      }

      await refreshClaimedFrames(user.id, profileData.equipped_frame_id);
      const { filteredEquipped } = await refreshUnlockedBadgesAndEquipped(
        user.id,
        profileData.equipped_badges
      );

      setEditData({
        name: profileData.name || "",
        username: profileData.username || "",
        bio: (profileData.bio || "").slice(0, BIO_MAX_LENGTH),
        interests: profileData.interests || [],
        equipped_frame_id: profileData.equipped_frame_id || null,
        equipped_badges: filteredEquipped,
      });

      setInterests(profileData.interests || []);
    } finally {
      setIsLoadingProfile(false);
    }
  }, [user, refreshClaimedFrames, refreshUnlockedBadgesAndEquipped]);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  const myRecipes = useMemo(
    () => recipes.filter((recipe) => recipe.author_id === user?.id),
    [recipes, user?.id]
  );

  const savedList = useMemo(
    () => recipes.filter((recipe) => savedRecipes.has(recipe.id)),
    [recipes, savedRecipes]
  );

  const startEditing = async () => {
    let latestEquipped = equippedBadges;
    if (user) {
      const res = await refreshUnlockedBadgesAndEquipped(
        user.id,
        profile?.equipped_badges
      );
      latestEquipped = res.filteredEquipped;
      await refreshClaimedFrames(user.id, profile?.equipped_frame_id);
    }

    setEditData({
      name: profile?.name || "",
      username: profile?.username || "",
      bio: (profile?.bio || "").slice(0, BIO_MAX_LENGTH),
      interests: profile?.interests || [],
      equipped_frame_id: profile?.equipped_frame_id || null,
      equipped_badges: latestEquipped,
    });

    setAvatarFile(null);
    setBannerFile(null);
    setIsEditing(true);
  };

  const cancelEditing = async () => {
    setAvatarFile(null);
    setBannerFile(null);
    setIsEditing(false);

    if (user) {
      const { data: freshProfile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (freshProfile) {
        setProfile(freshProfile);
        await refreshClaimedFrames(user.id, freshProfile.equipped_frame_id);
        const { filteredEquipped } = await refreshUnlockedBadgesAndEquipped(
          user.id,
          freshProfile.equipped_badges
        );
        setEditData({
          name: freshProfile.name || "",
          username: freshProfile.username || "",
          bio: (freshProfile.bio || "").slice(0, BIO_MAX_LENGTH),
          interests: freshProfile.interests || [],
          equipped_frame_id: freshProfile.equipped_frame_id || null,
          equipped_badges: filteredEquipped,
        });
      }
    }
  };

  const handleRemoveAvatar = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setAvatarFile(null);
    setProfile((prev: any) => ({ ...prev, avatar: null }));
  };

  const handleRemoveBanner = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setBannerFile(null);
    setProfile((prev: any) => ({ ...prev, banner: null }));
  };

  const handleBioChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextBio = e.target.value.slice(0, BIO_MAX_LENGTH);
    setEditData((prev) => ({
      ...prev,
      bio: nextBio,
    }));
  };

  const toggleEditInterest = (catId: string) => {
    setEditData((prev) => {
      const exists = prev.interests.includes(catId);
      return {
        ...prev,
        interests: exists
          ? prev.interests.filter((id) => id !== catId)
          : [...prev.interests, catId],
      };
    });
  };

  const handleSelectFrameInEdit = (frameId: string | null) => {
    if (frameId !== null && !claimedFrameIds.has(frameId)) return;
    setEditData((prev) => ({
      ...prev,
      equipped_frame_id: frameId,
    }));
  };

  const handleToggleBadgeInEdit = (badgeId: string) => {
    if (!unlockedBadgeIds.has(badgeId)) return;
    setEditData((prev) => {
      const exists = prev.equipped_badges.includes(badgeId);
      if (exists) {
        return {
          ...prev,
          equipped_badges: prev.equipped_badges.filter((id) => id !== badgeId),
        };
      }
      if (prev.equipped_badges.length >= MAX_EQUIPPED_BADGES) {
        return prev;
      }
      return {
        ...prev,
        equipped_badges: [...prev.equipped_badges, badgeId],
      };
    });
  };

  const saveProfile = async () => {
    if (!user || !profile || isSaving) return;

    setIsSaving(true);
    try {
      const cleanedBio = editData.bio.slice(0, BIO_MAX_LENGTH);
      const cleanedBadges = editData.equipped_badges
        .filter((id) => unlockedBadgeIds.has(id))
        .slice(0, MAX_EQUIPPED_BADGES);

      let avatarUrl = profile.avatar;
      let bannerUrl = profile.banner;

      if (avatarFile) {
        const fileName = `${user.id}-avatar-${Date.now()}`;
        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(fileName, avatarFile);

        if (!uploadError) {
          const { data } = supabase.storage
            .from("avatars")
            .getPublicUrl(fileName);
          avatarUrl = data.publicUrl;
        }
      } else if (profile.avatar === null) {
        avatarUrl = null;
      }

      if (bannerFile) {
        const fileName = `${user.id}-banner-${Date.now()}`;
        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(fileName, bannerFile);

        if (!uploadError) {
          const { data } = supabase.storage
            .from("avatars")
            .getPublicUrl(fileName);
          bannerUrl = data.publicUrl;
        }
      } else if (profile.banner === null) {
        bannerUrl = null;
      }

      const basePayload = {
        name: editData.name,
        username: editData.username.trim(),
        bio: cleanedBio,
        avatar: avatarUrl,
        banner: bannerUrl,
        interests: editData.interests,
        equipped_frame_id: editData.equipped_frame_id,
      };

      const { error } = await supabase
        .from("profiles")
        .update({
          ...basePayload,
          equipped_badges: cleanedBadges,
        })
        .eq("id", user.id);

      if (error) {
        console.error("Error actualizando perfil en Supabase:", error);
        showTemporaryToast(
          language === "en"
            ? "Could not save profile changes"
            : "No se pudieron guardar los cambios"
        );
        return;
      }

      try {
        localStorage.setItem(
          equippedBadgesStorageKey,
          JSON.stringify(cleanedBadges)
        );
      } catch {}

      setProfile({
        ...profile,
        ...basePayload,
        equipped_badges: cleanedBadges,
      });

      window.dispatchEvent(
        new CustomEvent("cookly:username-updated", {
          detail: { username: basePayload.username },
        })
      );

      setEquippedBadges(cleanedBadges);
      setInterests(editData.interests);
      setAvatarFile(null);
      setBannerFile(null);
      setIsEditing(false);

      showTemporaryToast(t.profileSaved);
    } finally {
      setIsSaving(false);
    }
  };

  const displayRecipes = activeTab === "recipes" ? myRecipes : savedList;
  const activeAvatarSrc = avatarPreviewUrl || profile?.avatar || null;
  const activeBannerSrc = bannerPreviewUrl || profile?.banner || null;
  const isBioAtLimit = editData.bio.length >= BIO_MAX_LENGTH;

  const previewFrameId = isEditing
    ? editData.equipped_frame_id
    : profile?.equipped_frame_id;

  const canSendPost = newPostText.trim().length > 0 && !isPublishingPost;

  return (
    <div
      style={{
        backgroundColor: "var(--bg-app)",
        color: "var(--text-primary)",
      }}
      className="min-h-screen select-none pb-[112px] transition-colors duration-300 lg:pb-16"
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -14, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -14, x: "-50%" }}
            transition={{ duration: 0.25, ease: iosEase }}
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-primary)",
              borderColor: "var(--border-subtle)",
            }}
            className="fixed left-1/2 top-6 z-[9999] flex select-none items-center gap-2 rounded-full border px-5 py-3 text-sm font-extrabold shadow-[0_12px_32px_rgba(0,0,0,0.14)] backdrop-blur-xl"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#34C759] text-xs text-white">
              ✓
            </span>
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <header
        style={{
          backgroundColor:
            mode === "dark"
              ? "rgba(14, 14, 17, 0.85)"
              : "rgba(242, 242, 247, 0.85)",
          WebkitMaskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.95) 64%, rgba(0,0,0,0) 100%)",
          maskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.95) 64%, rgba(0,0,0,0) 100%)",
        }}
        className="sticky top-0 z-30 select-none pb-7 pt-[calc(env(safe-area-inset-top,14px)+18px)] backdrop-blur-xl backdrop-saturate-150 transition-colors duration-300 lg:pb-5 lg:pt-6"
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 lg:px-8">
          <motion.h1
            animate={{
              color: isScrolled ? "var(--accent-text)" : "var(--text-primary)",
            }}
            transition={{ duration: 0.25, ease: iosEase }}
            className="m-0 text-[30px] font-black leading-[1.12] tracking-[-0.6px] lg:text-[36px]"
          >
            {t.title}
          </motion.h1>

          <div className="flex items-center gap-2">
            {isEditing ? (
              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  aria-label="Cancel editing"
                  disabled={isSaving}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: "spring", stiffness: 480, damping: 28 }}
                  onClick={cancelEditing}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-secondary)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border shadow-[0_2px_10px_rgba(0,0,0,0.05)] backdrop-blur-md transition-colors hover:text-[#FF3B30] disabled:opacity-50"
                >
                  <X size={18} strokeWidth={2.5} />
                </motion.button>

                <motion.button
                  type="button"
                  aria-label="Save profile"
                  disabled={isSaving}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: "spring", stiffness: 480, damping: 28 }}
                  onClick={saveProfile}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-none bg-[#34C759] text-white shadow-[0_6px_18px_rgba(52,199,89,0.35)] transition-shadow hover:shadow-[0_8px_22px_rgba(52,199,89,0.45)] disabled:opacity-60"
                >
                  <Check size={19} strokeWidth={3} />
                </motion.button>
              </div>
            ) : (
              <>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 480, damping: 28 }}
                  onClick={startEditing}
                  disabled={isLoadingProfile || !profile}
                  style={{
                    background: "var(--accent-gradient)",
                    color: "var(--accent-on-primary)",
                    boxShadow: "0 4px 14px var(--accent-ring)",
                  }}
                  className="flex cursor-pointer items-center gap-1.5 rounded-full border-none px-4 py-2 text-[13px] font-extrabold transition-shadow disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Pencil size={14} strokeWidth={2.4} />
                  <span>{t.editProfile}</span>
                </motion.button>

                <motion.button
                  type="button"
                  aria-label={language === "en" ? "Share profile" : "Compartir perfil"}
                  disabled={isLoadingProfile || !profile?.username}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: "spring", stiffness: 480, damping: 28 }}
                  onClick={handleShareProfile}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-primary)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border shadow-[0_2px_10px_rgba(0,0,0,0.05)] backdrop-blur-md transition-shadow hover:shadow-[0_6px_16px_rgba(0,0,0,0.08)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Share size={17} strokeWidth={2.2} />
                </motion.button>

                <motion.button
                  type="button"
                  aria-label="Settings"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: "spring", stiffness: 480, damping: 28 }}
                  onClick={() => setShowSettings(true)}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-primary)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border shadow-[0_2px_10px_rgba(0,0,0,0.05)] backdrop-blur-md transition-shadow hover:shadow-[0_6px_16px_rgba(0,0,0,0.08)]"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  >
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
                  </svg>
                </motion.button>
              </>
            )}
          </div>
        </div>
      </header>

      {isLoadingProfile || !profile ? (
        <ProfileSkeleton />
      ) : (
        <div className="mx-auto max-w-5xl px-5 pt-1 lg:px-8 lg:pt-2">
          <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
            <div className="lg:col-span-5">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, ease: iosEase }}
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
                className="mb-4 overflow-hidden rounded-[32px] border shadow-[0_8px_28px_rgba(0,0,0,0.05)] transition-colors duration-300"
              >
                <div
                  style={{
                    background: activeBannerSrc
                      ? `url(${activeBannerSrc}) center/cover no-repeat`
                      : "var(--accent-gradient)",
                  }}
                  className="group relative h-[132px] w-full"
                >
                  {isEditing && activeBannerSrc && (
                    <button
                      type="button"
                      onClick={handleRemoveBanner}
                      title={
                        t.removeBanner || t.removePhoto || "Eliminar portada"
                      }
                      className="absolute left-3.5 top-3.5 z-[3] flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-[#FF3B30]/90 text-white opacity-0 shadow-sm backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-[#FF3B30] active:scale-95 group-hover:opacity-100"
                    >
                      <Trash2 size={14} strokeWidth={2.4} />
                    </button>
                  )}

                  {isEditing && (
                    <label
                      title={t.changeBanner || "Cambiar banner"}
                      className="absolute right-3.5 top-3.5 z-[3] flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/45 text-white shadow-sm backdrop-blur-md transition-transform duration-200 hover:scale-105 active:scale-95"
                    >
                      <Pencil size={14} strokeWidth={2.4} />
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) =>
                          setBannerFile(e.target.files?.[0] ?? null)
                        }
                      />
                    </label>
                  )}

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/15 to-transparent" />
                </div>

                <div className="px-5 pb-6">
                  <div className="relative z-[2] -mt-[46px] mb-3.5 flex justify-center">
                    <FramedAvatar
                      frameId={previewFrameId}
                      src={activeAvatarSrc}
                      alt={profile?.name || "Avatar"}
                      size={88}
                      className="group"
                    >
                      {isEditing && activeAvatarSrc && (
                        <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={handleRemoveAvatar}
                            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-none bg-[#FF3B30] text-white shadow-md transition-transform hover:scale-105 active:scale-95"
                            title={t.removePhoto || "Eliminar foto"}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      )}
                    </FramedAvatar>

                    {isEditing && (
                      <label
                        style={{
                          borderColor: "var(--bg-surface)",
                          background: "var(--accent-gradient)",
                          color: "var(--accent-on-primary)",
                        }}
                        className="absolute bottom-0 right-[calc(50%-44px)] z-[5] flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 shadow-sm transition-transform duration-200 hover:scale-105 active:scale-95"
                      >
                        <Pencil size={12} strokeWidth={2.5} />
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={(e) =>
                            setAvatarFile(e.target.files?.[0] ?? null)
                          }
                        />
                      </label>
                    )}
                  </div>

                  <AnimatePresence initial={false}>
                    {isEditing && (
                      <motion.div
                        key="avatar-frame-picker"
                        initial={{
                          opacity: 0,
                          maxHeight: 0,
                          y: -6,
                          scale: 0.985,
                        }}
                        animate={{
                          opacity: 1,
                          maxHeight: 280,
                          y: 0,
                          scale: 1,
                        }}
                        exit={{
                          opacity: 0,
                          maxHeight: 0,
                          y: -4,
                          scale: 0.985,
                        }}
                        transition={{
                          duration: 0.32,
                          ease: iosEase,
                          opacity: { duration: 0.22, ease: iosEase },
                        }}
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          borderColor: "var(--border-subtle)",
                        }}
                        className="mb-3.5 overflow-hidden rounded-[22px] border text-center"
                      >
                        <div className="p-3">
                          <p
                            style={{ color: "var(--text-muted)" }}
                            className="m-0 mb-2 text-[11px] font-extrabold uppercase tracking-wider"
                          >
                            {language === "en"
                              ? "Avatar Frame"
                              : "Marco de foto de perfil"}
                          </p>

                          <motion.div
                            initial="hidden"
                            animate="visible"
                            variants={{
                              hidden: {},
                              visible: {
                                transition: {
                                  staggerChildren: 0.025,
                                  delayChildren: 0.04,
                                },
                              },
                            }}
                            className="flex flex-wrap items-center justify-center gap-2"
                          >
                            <motion.button
                              type="button"
                              variants={{
                                hidden: { opacity: 0, y: 5, scale: 0.96 },
                                visible: {
                                  opacity: 1,
                                  y: 0,
                                  scale: 1,
                                  transition: {
                                    duration: 0.22,
                                    ease: iosEase,
                                  },
                                },
                              }}
                              whileTap={{ scale: 0.96 }}
                              onClick={() => handleSelectFrameInEdit(null)}
                              style={
                                editData.equipped_frame_id === null
                                  ? {
                                      background: "var(--accent-gradient)",
                                      color: "var(--accent-on-primary)",
                                    }
                                  : {
                                      backgroundColor: "var(--bg-surface)",
                                      color: "var(--text-secondary)",
                                      borderColor: "var(--border-subtle)",
                                    }
                              }
                              className="cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition-colors"
                            >
                              {language === "en" ? "No frame" : "Sin marco"}
                            </motion.button>

                            {PROFILE_FRAMES.map((frame) => {
                              const isUnlocked = claimedFrameIds.has(frame.id);
                              const isSelected =
                                isUnlocked &&
                                editData.equipped_frame_id === frame.id;
                              const isLightLime =
                                frame.lightTextOnBadge ||
                                frame.color === "#D9F99D" ||
                                frame.color === "#A3E635";

                              if (!isUnlocked) {
                                return (
                                  <motion.button
                                    key={frame.id}
                                    type="button"
                                    disabled
                                    aria-disabled="true"
                                    variants={{
                                      hidden: { opacity: 0, y: 5, scale: 0.96 },
                                      visible: {
                                        opacity: 0.6,
                                        y: 0,
                                        scale: 1,
                                        transition: {
                                          duration: 0.22,
                                          ease: iosEase,
                                        },
                                      },
                                    }}
                                    style={{
                                      backgroundColor: "var(--bg-pill)",
                                      color: "var(--text-muted)",
                                      borderColor: "var(--border-subtle)",
                                    }}
                                    className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold"
                                  >
                                    <Lock size={12} />
                                    <span>{frame.name[lang]}</span>
                                  </motion.button>
                                );
                              }

                              return (
                                <motion.button
                                  key={frame.id}
                                  type="button"
                                  variants={{
                                    hidden: { opacity: 0, y: 5, scale: 0.96 },
                                    visible: {
                                      opacity: 1,
                                      y: 0,
                                      scale: 1,
                                      transition: {
                                        duration: 0.22,
                                        ease: iosEase,
                                      },
                                    },
                                  }}
                                  whileTap={{ scale: 0.96 }}
                                  onClick={() => handleSelectFrameInEdit(frame.id)}
                                  style={
                                    isSelected
                                      ? {
                                          background:
                                            frame.badgeGradient || frame.color,
                                          color: isLightLime
                                            ? "#18181B"
                                            : "#FFFFFF",
                                          borderColor: frame.color,
                                          boxShadow: frame.ringCss,
                                        }
                                      : {
                                          backgroundColor: "var(--bg-surface)",
                                          color: "var(--text-primary)",
                                          borderColor: frame.color,
                                        }
                                  }
                                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition-colors"
                                >
                                  <span
                                    style={{
                                      background:
                                        frame.badgeGradient || frame.color,
                                    }}
                                    className="h-2.5 w-2.5 rounded-full ring-2 ring-white"
                                  />
                                  <span>{frame.name[lang]}</span>
                                </motion.button>
                              );
                            })}
                          </motion.div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="text-center">
                    {isEditing ? (
                      <input
                        value={editData.name}
                        onChange={(e) =>
                          setEditData({
                            ...editData,
                            name: e.target.value,
                          })
                        }
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          color: "var(--text-primary)",
                          borderColor: "var(--border-subtle)",
                        }}
                        className="w-full select-text rounded-[16px] border px-3.5 py-2 text-center text-xl font-black outline-none transition-all focus:border-[var(--accent-primary)]"
                      />
                    ) : (
                      <h2 className="m-0 text-[23px] font-black tracking-[-0.4px]">
                        {profile?.name}
                      </h2>
                    )}

                    {isEditing ? (
                      <input
                        value={editData.username}
                        onChange={(e) =>
                          setEditData({
                            ...editData,
                            username: e.target.value,
                          })
                        }
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          color: "var(--text-secondary)",
                          borderColor: "var(--border-subtle)",
                        }}
                        className="mt-2 w-full select-text rounded-[16px] border px-3.5 py-2 text-center text-sm font-bold outline-none transition-all focus:border-[var(--accent-primary)]"
                      />
                    ) : (
                      <p
                        style={{ color: "var(--text-muted)" }}
                        className="m-0 mt-0.5 text-sm font-bold"
                      >
                        @{profile?.username}
                      </p>
                    )}

                    {isEditing ? (
                      <div className="mt-3 text-left">
                        <div
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            borderColor: isBioAtLimit
                              ? "#FF3B30"
                              : "var(--border-subtle)",
                            boxShadow: isBioAtLimit
                              ? "0 0 0 2px rgba(255, 59, 48, 0.16)"
                              : undefined,
                          }}
                          className="rounded-[18px] border p-2.5 transition-all duration-200"
                        >
                          <textarea
                            value={editData.bio}
                            onChange={handleBioChange}
                            maxLength={BIO_MAX_LENGTH}
                            style={{
                              color: "var(--text-primary)",
                            }}
                            className="w-full resize-none select-text bg-transparent p-0.5 text-center text-sm font-medium outline-none"
                            rows={3}
                          />
                          <div className="mt-1 flex items-center justify-end px-1">
                            <span
                              style={{
                                color: isBioAtLimit
                                  ? "#FF3B30"
                                  : "var(--text-muted)",
                              }}
                              className="text-[11px] font-bold transition-colors"
                            >
                              {editData.bio.length}/{BIO_MAX_LENGTH}
                            </span>
                          </div>
                        </div>

                        <AnimatePresence>
                          {isBioAtLimit && (
                            <motion.p
                              initial={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.18, ease: iosEase }}
                              className="m-0 mt-1.5 px-1 text-center text-[11.5px] font-bold text-[#FF3B30]"
                            >
                              {language === "en"
                                ? `Character limit reached (${BIO_MAX_LENGTH} max)`
                                : `Llegaste al límite de caracteres (${BIO_MAX_LENGTH} máx.)`}
                            </motion.p>
                          )}
                        </AnimatePresence>
                      </div>
                    ) : (
                      profile?.bio && (
                        <p
                          style={{ color: "var(--text-secondary)" }}
                          className="mx-auto mt-2.5 max-w-[320px] text-[13.5px] leading-[1.5]"
                        >
                          {profile.bio}
                        </p>
                      )
                    )}
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-2.5">
                    {[
                      {
                        value: myRecipes.length,
                        label: t.recipesCount,
                      },
                      {
                        value: followersCount,
                        label: t.followers,
                      },
                      {
                        value: followingCount,
                        label: t.following,
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          borderColor: "var(--border-subtle)",
                        }}
                        className="rounded-[20px] border px-2 py-3.5 text-center transition-transform duration-200 hover:-translate-y-0.5"
                      >
                        <div className="text-[22px] font-black tracking-[-0.3px]">
                          {stat.value}
                        </div>
                        <div
                          style={{ color: "var(--text-muted)" }}
                          className="mt-0.5 text-[11px] font-bold"
                        >
                          {stat.label}
                        </div>
                      </div>
                    ))}
                  </div>

                  <AnimatePresence initial={false}>
                    {isEditing && (
                      <motion.div
                        key="profile-badges-picker"
                        initial={{
                          opacity: 0,
                          maxHeight: 0,
                          y: -6,
                          scale: 0.985,
                        }}
                        animate={{
                          opacity: 1,
                          maxHeight: 340,
                          y: 0,
                          scale: 1,
                        }}
                        exit={{
                          opacity: 0,
                          maxHeight: 0,
                          y: -4,
                          scale: 0.985,
                        }}
                        transition={{
                          duration: 0.32,
                          ease: iosEase,
                          opacity: { duration: 0.22, ease: iosEase },
                        }}
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          borderColor: "var(--border-subtle)",
                        }}
                        className="mt-3.5 overflow-hidden rounded-[22px] border text-center"
                      >
                        <div className="p-3">
                          <div className="mb-2 flex items-center justify-between px-1">
                            <span
                              style={{ color: "var(--text-muted)" }}
                              className="text-[11px] font-extrabold uppercase tracking-wider"
                            >
                              {lang === "en"
                                ? "Showcase Badges (up to 3)"
                                : "Insignias en perfil (hasta 3)"}
                            </span>
                            <span
                              style={{ color: "var(--accent-text)" }}
                              className="text-[11px] font-black"
                            >
                              {editData.equipped_badges.length}/
                              {MAX_EQUIPPED_BADGES}
                            </span>
                          </div>

                          <motion.div
                            initial="hidden"
                            animate="visible"
                            variants={{
                              hidden: {},
                              visible: {
                                transition: {
                                  staggerChildren: 0.025,
                                  delayChildren: 0.05,
                                },
                              },
                            }}
                            className="flex flex-wrap items-center justify-center gap-2"
                          >
                            {BADGE_MILESTONES.map((badge) => {
                              const isUnlocked = unlockedBadgeIds.has(
                                badge.badgeId
                              );
                              const isSelected = editData.equipped_badges.includes(
                                badge.badgeId
                              );
                              const isMaxReached =
                                !isSelected &&
                                editData.equipped_badges.length >=
                                  MAX_EQUIPPED_BADGES;

                              if (!isUnlocked) {
                                return (
                                  <motion.button
                                    key={badge.badgeId}
                                    type="button"
                                    disabled
                                    aria-disabled="true"
                                    variants={{
                                      hidden: { opacity: 0, y: 5, scale: 0.96 },
                                      visible: {
                                        opacity: 0.55,
                                        y: 0,
                                        scale: 1,
                                        transition: {
                                          duration: 0.22,
                                          ease: iosEase,
                                        },
                                      },
                                    }}
                                    style={{
                                      backgroundColor: "var(--bg-pill)",
                                      color: "var(--text-muted)",
                                      borderColor: "var(--border-subtle)",
                                    }}
                                    className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold"
                                  >
                                    <Lock size={11} />
                                    <span>{badge.badgeName[lang]}</span>
                                  </motion.button>
                                );
                              }

                              return (
                                <motion.button
                                  key={badge.badgeId}
                                  type="button"
                                  variants={{
                                    hidden: { opacity: 0, y: 5, scale: 0.96 },
                                    visible: {
                                      opacity: 1,
                                      y: 0,
                                      scale: 1,
                                      transition: {
                                        duration: 0.22,
                                        ease: iosEase,
                                      },
                                    },
                                  }}
                                  whileTap={{ scale: 0.96 }}
                                  disabled={isMaxReached}
                                  onClick={() =>
                                    handleToggleBadgeInEdit(badge.badgeId)
                                  }
                                  style={
                                    isSelected
                                      ? {
                                          backgroundColor: `${badge.accentColor}24`,
                                          color: "var(--text-primary)",
                                          borderColor: badge.accentColor,
                                        }
                                      : {
                                          backgroundColor: "var(--bg-surface)",
                                          color: "var(--text-primary)",
                                          borderColor: "var(--border-subtle)",
                                        }
                                  }
                                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold transition-colors disabled:cursor-not-allowed disabled:opacity-45"
                                >
                                  <span>{badge.emoji}</span>
                                  <span>{badge.badgeName[lang]}</span>
                                  {isSelected && (
                                    <Check
                                      size={12}
                                      style={{ color: badge.accentColor }}
                                    />
                                  )}
                                </motion.button>
                              );
                            })}
                          </motion.div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {!isEditing && (
                    <ProfileBadgesShowcase
                      badgeIds={equippedBadges}
                      lang={lang}
                      maxBadges={MAX_EQUIPPED_BADGES}
                      className="mt-3.5"
                    />
                  )}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.34, ease: iosEase, delay: 0.04 }}
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
                className="mb-4 rounded-[28px] border p-4 shadow-[0_6px_22px_rgba(0,0,0,0.04)] transition-colors duration-300 lg:mb-0"
              >
                <p
                  style={{ color: "var(--text-muted)" }}
                  className="mb-3 mt-0 px-1 text-[11px] font-extrabold uppercase tracking-[0.06em]"
                >
                  {t.interests}
                </p>

                <div className="flex flex-wrap gap-2">
                  {isEditing
                    ? CATEGORIES.map((cat) => {
                        const isSelected = editData.interests.includes(cat.id);
                        const tagStyle = getCategoryTagStyle(
                          cat,
                          mode,
                          isSelected
                        );
                        return (
                          <motion.button
                            key={cat.id}
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => toggleEditInterest(cat.id)}
                            style={{
                              backgroundColor: tagStyle.backgroundColor,
                              color: tagStyle.color,
                              borderColor: tagStyle.borderColor,
                            }}
                            className="flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition-all duration-200"
                          >
                            <span>{cat.emoji}</span>
                            <span>{cat.name[language]}</span>
                          </motion.button>
                        );
                      })
                    : interests.map((id) => {
                        const cat = CATEGORIES.find((c) => c.id === id);
                        if (!cat) return null;
                        const tagStyle = getCategoryTagStyle(cat, mode, true);
                        return (
                          <div
                            key={cat.id}
                            style={{
                              backgroundColor: tagStyle.backgroundColor,
                              color: tagStyle.color,
                              borderColor: tagStyle.borderColor,
                            }}
                            className="flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition-all duration-200 hover:-translate-y-0.5"
                          >
                            <span>{cat.emoji}</span>
                            <span>{cat.name[language]}</span>
                          </div>
                        );
                      })}

                  {!isEditing && interests.length === 0 && (
                    <p
                      style={{ color: "var(--text-muted)" }}
                      className="m-0 px-1 text-xs font-semibold"
                    >
                      {t.noInterests ||
                        (language === "en"
                          ? "No interests selected yet"
                          : "Sin intereses seleccionados")}
                    </p>
                  )}
                </div>
              </motion.div>
            </div>

            <div className="lg:col-span-7">
              <AnimatePresence mode="wait" initial={false}>
                {!isEditing && (
                  <motion.div
                    key="profile-feed-and-recipes-section"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.28, ease: iosEase }}
                  >
                    <div className="mb-3 flex items-center">
                      <AnimatePresence initial={false}>
                        {mainSection === "recipes" && (
                          <motion.button
                            key="profile-back-chevron-btn"
                            type="button"
                            aria-label={
                              lang === "en" ? "Back to Feed" : "Volver a Feed"
                            }
                            initial={{
                              opacity: 0,
                              width: 0,
                              marginRight: 0,
                              scale: 0.72,
                              x: -8,
                            }}
                            animate={{
                              opacity: 1,
                              width: 44,
                              marginRight: 10,
                              scale: 1,
                              x: 0,
                            }}
                            exit={{
                              opacity: 0,
                              width: 0,
                              marginRight: 0,
                              scale: 0.72,
                              x: -8,
                            }}
                            transition={iosSwitchSpring}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() => setMainSection("feed")}
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              color: "var(--text-primary)",
                              borderColor: "var(--border-subtle)",
                            }}
                            className="flex h-[44px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border shadow-[0_4px_14px_rgba(0,0,0,0.06)]"
                          >
                            <ChevronLeft size={19} strokeWidth={2.5} />
                          </motion.button>
                        )}
                      </AnimatePresence>

                      <motion.div
                        layout
                        transition={iosSwitchSpring}
                        style={{
                          backgroundColor: "var(--bg-pill)",
                          borderColor: "var(--border-subtle)",
                        }}
                        className="relative flex flex-1 rounded-full border p-[5px] shadow-[0_4px_14px_rgba(0,0,0,0.06)]"
                      >
                        {mainSection === "feed" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setMainSection("feed")}
                              style={{ color: "var(--accent-on-primary)" }}
                              className="relative z-[1] flex-1 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold"
                            >
                              <motion.div
                                layoutId="profile-active-section-pill"
                                transition={iosSwitchSpring}
                                style={{
                                  background: "var(--accent-gradient)",
                                  boxShadow: "0 4px 12px var(--accent-ring)",
                                }}
                                className="absolute inset-0 -z-[1] rounded-full"
                              />
                              <span className="inline-flex items-center justify-center gap-1.5">
                                {/* <span>⚡</span> */}
                                <span>Feed</span>
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab("recipes");
                                setMainSection("recipes");
                              }}
                              style={{ color: "var(--text-muted)" }}
                              className="relative z-[1] flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold"
                            >
                              <span>👨‍🍳</span>
                              <span>{t.myRecipes}</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setActiveTab("recipes")}
                              style={{
                                color:
                                  activeTab === "recipes"
                                    ? "var(--accent-on-primary)"
                                    : "var(--text-muted)",
                              }}
                              className="relative z-[1] flex-1 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold"
                            >
                              {activeTab === "recipes" && (
                                <motion.div
                                  layoutId="profile-active-section-pill"
                                  transition={iosSwitchSpring}
                                  style={{
                                    background: "var(--accent-gradient)",
                                    boxShadow: "0 4px 12px var(--accent-ring)",
                                  }}
                                  className="absolute inset-0 -z-[1] rounded-full"
                                />
                              )}
                              <span className="inline-flex items-center justify-center gap-1.5">
                                <span>👨‍🍳</span>
                                <span>{t.myRecipes}</span>
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setActiveTab("saved")}
                              style={{
                                color:
                                  activeTab === "saved"
                                    ? "var(--accent-on-primary)"
                                    : "var(--text-muted)",
                              }}
                              className="relative z-[1] flex-1 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold"
                            >
                              {activeTab === "saved" && (
                                <motion.div
                                  layoutId="profile-active-section-pill"
                                  transition={iosSwitchSpring}
                                  style={{
                                    background: "var(--accent-gradient)",
                                    boxShadow: "0 4px 12px var(--accent-ring)",
                                  }}
                                  className="absolute inset-0 -z-[1] rounded-full"
                                />
                              )}
                              <span className="inline-flex items-center justify-center gap-1.5">
                                <span>🔖</span>
                                <span>{t.saved}</span>
                              </span>
                            </button>
                          </>
                        )}
                      </motion.div>
                    </div>

                    <AnimatePresence mode="wait" initial={false}>
                      {mainSection === "feed" ? (
                        <motion.div
                          key="feed-stream"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.22, ease: iosEase }}
                        >
                          <div
                            style={{
                              borderColor: "var(--border-subtle)",
                            }}
                            className="border-b py-3"
                          >
                            <div className="flex items-end gap-2.5">
                              <div
                                style={{
                                  backgroundColor: "var(--bg-surface)",
                                  borderColor: "var(--border-subtle)",
                                }}
                                className="flex min-h-[42px] flex-1 items-end gap-2 rounded-[22px] border px-3.5 py-2 backdrop-blur-md transition-colors focus-within:border-[var(--accent-primary)]"
                              >
                                <textarea
                                  ref={composerTextareaRef}
                                  rows={1}
                                  value={newPostText}
                                  maxLength={FEED_POST_MAX_LENGTH}
                                  onChange={(e) =>
                                    setNewPostText(
                                      e.target.value.slice(
                                        0,
                                        FEED_POST_MAX_LENGTH
                                      )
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
                                  style={{ color: "var(--text-primary)" }}
                                  className="max-h-[128px] w-full resize-none select-text bg-transparent text-[13px] font-medium leading-[1.38] outline-none placeholder:text-[13px]"
                                />

                                <CharProgressRing
                                  current={newPostText.length}
                                  max={FEED_POST_MAX_LENGTH}
                                />
                              </div>

                              <motion.button
                                type="button"
                                aria-label={
                                  lang === "en" ? "Send post" : "Enviar publicación"
                                }
                                disabled={!canSendPost}
                                whileHover={
                                  canSendPost ? { scale: 1.06 } : undefined
                                }
                                whileTap={
                                  canSendPost ? { scale: 0.9 } : undefined
                                }
                                transition={{
                                  type: "spring",
                                  stiffness: 500,
                                  damping: 28,
                                }}
                                onClick={() => handlePublishFeedPost()}
                                style={
                                  canSendPost
                                    ? {
                                        background: "var(--accent-gradient)",
                                        color: "var(--accent-on-primary)",
                                        boxShadow:
                                          "0 6px 16px var(--accent-ring)",
                                      }
                                    : {
                                        backgroundColor: "var(--bg-pill)",
                                        color: "var(--text-muted)",
                                      }
                                }
                                className="flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full border-none transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-55"
                              >
                                <ArrowUp size={19} strokeWidth={2.75} />
                              </motion.button>
                            </div>
                          </div>

                          {combinedFeedEntries.length === 0 ? (
                            <div className="py-12 text-center">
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
                            </div>
                          ) : (
                            <div
                              style={{ borderColor: "var(--border-subtle)" }}
                              className="divide-y divide-[var(--border-subtle)]"
                            >
                              {combinedFeedEntries.map((entry) => {
                                const isMenuOpen = openEntryMenuId === entry.id;
                                const isEditingThisEntry =
                                  editingEntryId === entry.id;

                                return (
                                  <motion.article
                                    key={entry.id}
                                    layout="position"
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -6 }}
                                    transition={iosSoftSpring}
                                    className="relative py-4"
                                  >
                                    {entry.kind === "repost" && (
                                      <div
                                        style={{ color: "var(--text-muted)" }}
                                        className="mb-1.5 flex items-center gap-1.5 pl-11 text-xs font-bold"
                                      >
                                        <Repeat2 size={14} strokeWidth={2.3} />
                                        <span>
                                          {lang === "en"
                                            ? "Reposted"
                                            : "Reposteaste"}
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
                                          {entry.actor_name
                                            .slice(0, 1)
                                            .toUpperCase()}
                                        </div>
                                      )}

                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                          <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
                                            <span className="truncate font-extrabold">
                                              {entry.actor_name}
                                            </span>
                                            <span
                                              style={{
                                                color: "var(--text-muted)",
                                              }}
                                              className="truncate text-xs font-semibold"
                                            >
                                              @{entry.actor_username}
                                            </span>
                                            <span
                                              style={{
                                                color: "var(--text-muted)",
                                              }}
                                              className="text-xs"
                                            >
                                              ·
                                            </span>
                                            <span
                                              style={{
                                                color: "var(--text-muted)",
                                              }}
                                              className="shrink-0 text-xs font-medium"
                                            >
                                              {formatEntryTime(
                                                entry.created_at,
                                                lang
                                              )}
                                            </span>
                                          </div>

                                          <div className="relative">
                                            <button
                                              type="button"
                                              aria-label="More options"
                                              onClick={() =>
                                                setOpenEntryMenuId((prev) =>
                                                  prev === entry.id
                                                    ? null
                                                    : entry.id
                                                )
                                              }
                                              style={{
                                                color: "var(--text-muted)",
                                              }}
                                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-none bg-transparent transition-colors hover:bg-[var(--bg-pill)]"
                                            >
                                              <MoreHorizontal size={16} />
                                            </button>

                                            <AnimatePresence>
                                              {isMenuOpen && (
                                                <motion.div
                                                  initial={{
                                                    opacity: 0,
                                                    scale: 0.92,
                                                    y: -4,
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
                                                  transition={{
                                                    duration: 0.16,
                                                    ease: iosEase,
                                                  }}
                                                  style={{
                                                    backgroundColor:
                                                      "var(--bg-surface)",
                                                    borderColor:
                                                      "var(--border-subtle)",
                                                  }}
                                                  className="absolute right-0 top-8 z-20 min-w-[142px] overflow-hidden rounded-[16px] border p-1 shadow-[0_10px_28px_rgba(0,0,0,0.16)] backdrop-blur-xl"
                                                >
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      handleStartEditEntry(entry)
                                                    }
                                                    style={{
                                                      color:
                                                        "var(--text-primary)",
                                                    }}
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
                                                    onClick={() =>
                                                      handleDeleteFeedEntry(
                                                        entry
                                                      )
                                                    }
                                                    className="flex w-full cursor-pointer items-center gap-2 rounded-[12px] border-none bg-transparent px-3 py-2 text-left text-xs font-extrabold text-[#FF3B30] transition-colors hover:bg-[#FF3B30]/10"
                                                  >
                                                    <Trash2 size={14} />
                                                    <span>
                                                      {lang === "en"
                                                        ? "Delete"
                                                        : "Eliminar"}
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
                                                backgroundColor:
                                                  "var(--bg-surface)",
                                                borderColor:
                                                  "var(--border-subtle)",
                                              }}
                                              className="rounded-[18px] border p-2.5 transition-colors focus-within:border-[var(--accent-primary)]"
                                            >
                                              <textarea
                                                rows={2}
                                                value={editingEntryText}
                                                maxLength={FEED_POST_MAX_LENGTH}
                                                onChange={(e) =>
                                                  setEditingEntryText(
                                                    e.target.value.slice(
                                                      0,
                                                      FEED_POST_MAX_LENGTH
                                                    )
                                                  )
                                                }
                                                placeholder={
                                                  entry.kind === "repost"
                                                    ? lang === "en"
                                                      ? "Add or edit a quote..."
                                                      : "Escribí o editá una cita..."
                                                    : undefined
                                                }
                                                style={{
                                                  color: "var(--text-primary)",
                                                }}
                                                className="w-full resize-none select-text bg-transparent text-[14px] font-medium leading-[1.45] outline-none"
                                              />
                                              <div className="mt-2 flex items-center justify-between gap-2">
                                                <CharProgressRing
                                                  current={
                                                    editingEntryText.length
                                                  }
                                                  max={FEED_POST_MAX_LENGTH}
                                                />
                                                <div className="flex items-center gap-1.5">
                                                  <button
                                                    type="button"
                                                    disabled={isSavingEntryEdit}
                                                    onClick={
                                                      handleCancelEditEntry
                                                    }
                                                    style={{
                                                      backgroundColor:
                                                        "var(--bg-pill)",
                                                      color:
                                                        "var(--text-secondary)",
                                                    }}
                                                    className="cursor-pointer rounded-full border-none px-3 py-1.5 text-xs font-extrabold transition-opacity disabled:opacity-50"
                                                  >
                                                    {lang === "en"
                                                      ? "Cancel"
                                                      : "Cancelar"}
                                                  </button>
                                                  <button
                                                    type="button"
                                                    disabled={
                                                      isSavingEntryEdit ||
                                                      (entry.kind === "post" &&
                                                        editingEntryText.trim()
                                                          .length === 0)
                                                    }
                                                    onClick={() =>
                                                      handleSaveEditEntry(entry)
                                                    }
                                                    style={{
                                                      background:
                                                        "var(--accent-gradient)",
                                                      color:
                                                        "var(--accent-on-primary)",
                                                    }}
                                                    className="cursor-pointer rounded-full border-none px-3.5 py-1.5 text-xs font-extrabold transition-opacity disabled:opacity-50"
                                                  >
                                                    {lang === "en"
                                                      ? "Save"
                                                      : "Guardar"}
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
                                              whileTap={{ scale: 0.985 }}
                                              onClick={() =>
                                                setOpenRecipe(entry.recipe)
                                              }
                                              style={{
                                                backgroundColor:
                                                  "var(--bg-surface)",
                                                borderColor:
                                                  "var(--border-subtle)",
                                              }}
                                              className="group flex w-full cursor-pointer items-center gap-3.5 overflow-hidden rounded-[22px] border p-2 text-left shadow-[0_4px_16px_rgba(0,0,0,0.04)] transition-colors hover:border-[var(--accent-primary)]"
                                            >
                                              {entry.recipe.image && (
                                                <div className="relative h-[74px] w-[74px] shrink-0 overflow-hidden rounded-[16px]">
                                                  <img
                                                    src={entry.recipe.image}
                                                    alt={entry.recipe.title}
                                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                  />
                                                </div>
                                              )}
                                              <div className="min-w-0 flex-1 pr-2">
                                                <p className="m-0 truncate text-sm font-black tracking-[-0.2px]">
                                                  {entry.recipe.title}
                                                </p>
                                                {entry.recipe.description && (
                                                  <p
                                                    style={{
                                                      color:
                                                        "var(--text-secondary)",
                                                    }}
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
                            </div>
                          )}
                        </motion.div>
                      ) : (
                        <motion.div
                          key={`grid-${activeTab}`}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.22, ease: iosEase }}
                        >
                          {displayRecipes.length === 0 ? (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.985 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ duration: 0.24, ease: iosEase }}
                              style={{
                                backgroundColor: "var(--bg-surface)",
                                borderColor: "var(--border-subtle)",
                              }}
                              className="flex flex-col items-center justify-center rounded-[28px] border px-6 py-12 text-center shadow-[0_4px_18px_rgba(0,0,0,0.03)]"
                            >
                              <div
                                style={{ backgroundColor: "var(--bg-pill)" }}
                                className="mb-2.5 flex h-14 w-14 items-center justify-center rounded-full text-[28px]"
                              >
                                {activeTab === "recipes" ? "🍳" : "🔖"}
                              </div>

                              <p className="m-0 text-[15px] font-extrabold">
                                {activeTab === "recipes"
                                  ? t.emptyRecipesTitle ||
                                    (language === "en"
                                      ? "No recipes yet"
                                      : "Aún no hay recetas")
                                  : t.emptySavedTitle ||
                                    (language === "en"
                                      ? "No saved recipes"
                                      : "Sin guardadas")}
                              </p>

                              <p
                                style={{ color: "var(--text-muted)" }}
                                className="m-0 mt-1 text-xs font-medium"
                              >
                                {activeTab === "recipes"
                                  ? t.emptyRecipesSubtitle ||
                                    (language === "en"
                                      ? "Share your first recipe"
                                      : "Comparte tu primera receta")
                                  : t.emptySavedSubtitle ||
                                    (language === "en"
                                      ? "Save recipes you like"
                                      : "Guarda recetas que te gusten")}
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
                                    delayChildren: 0.02,
                                  },
                                },
                              }}
                              className="grid grid-cols-3 gap-2 lg:grid-cols-4 lg:gap-3"
                            >
                              {displayRecipes.map((recipe) => (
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
                                  whileTap={{ scale: 0.96 }}
                                  onClick={() => setOpenRecipe(recipe)}
                                  style={{
                                    backgroundColor: "var(--bg-surface)",
                                    borderColor: "var(--border-subtle)",
                                  }}
                                  className="group relative aspect-square cursor-pointer overflow-hidden rounded-[20px] border p-0 shadow-[0_3px_12px_rgba(0,0,0,0.04)]"
                                >
                                  <img
                                    src={recipe.image}
                                    alt={recipe.title}
                                    draggable={false}
                                    className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                                  />

                                  {recipe.is_public === false && (
                                    <span
                                      aria-label={
                                        language === "en"
                                          ? "Private recipe"
                                          : "Receta privada"
                                      }
                                      className="pointer-events-none absolute right-2 top-2 z-[2] flex h-6 w-6 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white shadow-xs backdrop-blur-md"
                                    >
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
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      )}

      <ConfigurationModal
        open={showSettings}
        onClose={() => setShowSettings(false)}
      />

      <AnimatePresence>
        {openRecipe && (
          <RecipeModal
            recipe={openRecipe}
            onClose={() => setOpenRecipe(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}