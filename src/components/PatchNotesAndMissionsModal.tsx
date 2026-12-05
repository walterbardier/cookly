// Es el motor de misiones y recompensas que desbloquea los marcos e insignias
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Sparkles,
  Trophy,
  Lock,
  Check,
  ArrowLeft,
  ChevronLeft,
  BookOpen,
  RefreshCw,
  Award,
  CalendarClock,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { PATCH_NOTES, PatchNoteArticle, LocalizedText } from "../data/patchnotes";
import {
  FrameId,
  getFrameDefinition,
  getFrameName,
} from "../data/profileFrames";
import {
  BADGE_MILESTONES,
  BadgeMilestone,
} from "../data/profileBadges";

export type { FrameId, FrameShapeKind, FrameDefinition } from "../data/profileFrames";
export {
  PROFILE_FRAMES,
  getFrameDefinition,
  getFrameName,
  getAvatarFrameWrapperStyle,
  AvatarFrameOverlay,
} from "../data/profileFrames";
export { BADGE_MILESTONES, getBadgeById } from "../data/profileBadges";
export type { BadgeMilestone } from "../data/profileBadges";

const iosEase = [0.22, 1, 0.36, 1] as const;
const iosSpring = { type: "spring", stiffness: 360, damping: 32, mass: 0.9 } as const;
const iosSwitchSpring = {
  type: "spring",
  stiffness: 420,
  damping: 29,
  mass: 0.85,
} as const;
const MODAL_HEIGHT = "91dvh";

type ScrollViewKey = "news" | "frames" | "weekly";

export type MissionMetricKey =
  | "publicRecipes"
  | "likesGiven"
  | "followingCount"
  | "followersCount"
  | "savedCount";

export type MissionItem = {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  goal: number;
  metricKey: MissionMetricKey;
  rewardFrameId: FrameId;
};

export type WeeklyMissionItem = {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  goal: number;
  metricKey: MissionMetricKey;
  points: number;
  icon: string;
};

export const WEEKLY_POINTS_PER_MISSION = 10;
export const WEEKLY_MAX_POINTS = WEEKLY_POINTS_PER_MISSION * 3;

export const WEEKLY_MISSIONS: WeeklyMissionItem[] = [
  {
    id: "weekly-cook-share-2",
    title: {
      es: "Publicá 1 receta esta semana",
      en: "Publish 1 recipe this week",
    },
    description: {
      es: "Compartí 1 receta pública durante esta semana.",
      en: "Share 1 public recipe this week.",
    },
    goal: 1,
    metricKey: "publicRecipes",
    points: WEEKLY_POINTS_PER_MISSION,
    icon: "🍳",
  },
  {
    id: "weekly-community-likes-8",
    title: {
      es: "Dale me gusta a 8 recetas",
      en: "Like 8 recipes",
    },
    description: {
      es: "Apoyá a la comunidad dando 8 me gusta esta semana.",
      en: "Support the community with 8 likes this week.",
    },
    goal: 8,
    metricKey: "likesGiven",
    points: WEEKLY_POINTS_PER_MISSION,
    icon: "❤️",
  },
  {
    id: "weekly-save-5",
    title: {
      es: "Guardá 5 recetas para cocinar",
      en: "Save 5 recipes to cook",
    },
    description: {
      es: "Guardá 5 recetas en tu colección esta semana.",
      en: "Save 5 recipes to your collection this week.",
    },
    goal: 5,
    metricKey: "savedCount",
    points: WEEKLY_POINTS_PER_MISSION,
    icon: "🔖",
  },
];

function getCurrentMondayDate(date = new Date()): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 = domingo, 1 = lunes
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return d;
}

function getCurrentMondayWeekKey(date = new Date()): string {
  const d = getCurrentMondayDate(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const dayOfMonth = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${dayOfMonth}`;
}

function getNextMondayLabel(lang: "es" | "en", date = new Date()): string {
  const nextMonday = new Date(date);
  nextMonday.setHours(0, 0, 0, 0);
  const day = nextMonday.getDay();
  const daysUntilMonday = day === 0 ? 1 : 8 - day;
  nextMonday.setDate(nextMonday.getDate() + daysUntilMonday);

  return nextMonday.toLocaleDateString(lang === "en" ? "en-US" : "es-UY", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export const ACTIVE_MISSIONS: MissionItem[] = [
  {
    id: "public-recipes-3",
    title: {
      es: "3 recetas públicas",
      en: "3 public recipes",
    },
    description: {
      es: "Tené al menos 3 recetas públicas para reclamar este marco.",
      en: "Publish at least 3 public recipes to claim this frame.",
    },
    goal: 3,
    metricKey: "publicRecipes",
    rewardFrameId: "chef-publico-3",
  },
  {
    id: "likes-given-10",
    title: {
      es: "Dar 10 me gusta",
      en: "Give 10 likes",
    },
    description: {
      es: "Dale me gusta a 10 recetas para reclamar el marco tema Lima.",
      en: "Like 10 recipes to claim the Lime theme frame.",
    },
    goal: 10,
    metricKey: "likesGiven",
    rewardFrameId: "chef-lima-10",
  },
  {
    id: "following-10",
    title: {
      es: "Seguir a 10 personas",
      en: "Follow 10 people",
    },
    description: {
      es: "Seguí a 10 personas en la comunidad para reclamar el marco tema Limón.",
      en: "Follow 10 people in the community to claim the Lemon theme frame.",
    },
    goal: 10,
    metricKey: "followingCount",
    rewardFrameId: "chef-limon-10",
  },
  {
    id: "popular-5",
    title: {
      es: "Popular",
      en: "Popular",
    },
    description: {
      es: "Conseguí 5 seguidores para desbloquear el marco luminoso Aura Popular.",
      en: "Gain 5 followers to unlock the glowing Popular Aura frame.",
    },
    goal: 5,
    metricKey: "followersCount",
    rewardFrameId: "popular-5",
  },
  {
    id: "sabor-15",
    title: {
      es: "Maestro del Sabor",
      en: "Flavor Master",
    },
    description: {
      es: "Publicá 15 recetas públicas para desbloquear el marco luminoso Pulso Esmeralda.",
      en: "Publish 15 public recipes to unlock the glowing Emerald Pulse frame.",
    },
    goal: 15,
    metricKey: "publicRecipes",
    rewardFrameId: "sabor-15",
  },
  {
    id: "corona-25",
    title: {
      es: "Realeza de la Cocina",
      en: "Kitchen Royalty",
    },
    description: {
      es: "Alcanzá 25 seguidores para desbloquear la Corona Real con luz dorada.",
      en: "Reach 25 followers to unlock the glowing Royal Crown frame.",
    },
    goal: 25,
    metricKey: "followersCount",
    rewardFrameId: "corona-25",
  },
  {
    id: "hojas-10-guardadas",
    title: {
      es: "Coleccionista Verde",
      en: "Green Collector",
    },
    description: {
      es: "Guardá 10 recetas para desbloquear el marco Hojas Botánicas con brillo natural.",
      en: "Save 10 recipes to unlock the glowing Botanical Leaves frame.",
    },
    goal: 10,
    metricKey: "savedCount",
    rewardFrameId: "hojas-10-guardadas",
  },
];

type Props = {
  open: boolean;
  onClose: () => void;
  publicRecipesCount: number;
  claimedMissionIds: Set<string>;
  onMissionClaimed: (missionId: string, frameId: FrameId) => void;
  initialArticle?: PatchNoteArticle | null;
};

export default function PatchNotesAndMissionsModal({
  open,
  onClose,
  publicRecipesCount,
  claimedMissionIds,
  onMissionClaimed,
  initialArticle = null,
}: Props) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { mode } = useTheme();

  const lang: "es" | "en" = language === "en" ? "en" : "es";

  const [tab, setTab] = useState<"news" | "missions">("news");
  const [missionCategory, setMissionCategory] = useState<"frames" | "weekly">(
    "frames"
  );
  const [badgesModalOpen, setBadgesModalOpen] = useState(false);

  const modalScrollRef = useRef<HTMLDivElement | null>(null);
  const badgesScrollRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const badgesTouchStartYRef = useRef<number | null>(null);
  const activeScrollKeyRef = useRef<ScrollViewKey>("news");
  const scrollPositionsRef = useRef<Record<ScrollViewKey, number>>({
    news: 0,
    frames: 0,
    weekly: 0,
  });

  const clampScrollBounds = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const maxScrollTop = Math.max(0, el.scrollHeight - el.clientHeight);
    if (el.scrollTop < 0) {
      el.scrollTop = 0;
    } else if (el.scrollTop > maxScrollTop) {
      el.scrollTop = maxScrollTop;
    }
  }, []);

  const currentScrollKey: ScrollViewKey = useMemo(() => {
    if (tab === "news") return "news";
    return missionCategory;
  }, [tab, missionCategory]);

  const handleSelectScrollView = useCallback(
    (nextKey: ScrollViewKey) => {
      const container = modalScrollRef.current;
      if (container) {
        clampScrollBounds(container);
        scrollPositionsRef.current[activeScrollKeyRef.current] =
          container.scrollTop;
      }

      if (nextKey === "news") {
        setTab("news");
      } else {
        setTab("missions");
        setMissionCategory(nextKey);
      }

      activeScrollKeyRef.current = nextKey;

      requestAnimationFrame(() => {
        const el = modalScrollRef.current;
        if (!el) return;
        const maxScrollTop = Math.max(0, el.scrollHeight - el.clientHeight);
        const targetTop = Math.min(
          maxScrollTop,
          Math.max(0, scrollPositionsRef.current[nextKey] ?? 0)
        );
        el.scrollTop = targetTop;
      });
    },
    [clampScrollBounds]
  );

  const [selectedArticle, setSelectedArticle] =
    useState<PatchNoteArticle | null>(initialArticle);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimingWeeklyId, setClaimingWeeklyId] = useState<string | null>(null);
  const [claimingBadgeId, setClaimingBadgeId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const [iosToast, setIosToast] = useState<string | null>(null);

  const [localClaimedIds, setLocalClaimedIds] = useState<Set<string>>(
    () => new Set(claimedMissionIds)
  );

  const [weekKey, setWeekKey] = useState<string>(() => getCurrentMondayWeekKey());
  const [weeklyClaimedIds, setWeeklyClaimedIds] = useState<Set<string>>(
    () => new Set()
  );
  const [totalPoints, setTotalPoints] = useState<number>(0);
  const [unlockedBadgeIds, setUnlockedBadgeIds] = useState<Set<string>>(
    () => new Set()
  );

  // Métricas totales (para misiones permanentes de marcos)
  const [metrics, setMetrics] = useState<Record<MissionMetricKey, number>>({
    publicRecipes: publicRecipesCount,
    likesGiven: 0,
    followingCount: 0,
    followersCount: 0,
    savedCount: 0,
  });

  // Métricas estrictamente desde el lunes 00:00:00 de la semana actual
  const [weeklyMetrics, setWeeklyMetrics] = useState<
    Record<MissionMetricKey, number>
  >({
    publicRecipes: 0,
    likesGiven: 0,
    followingCount: 0,
    followersCount: 0,
    savedCount: 0,
  });

  const weeklyStorageKey = useMemo(() => {
    const uid = user?.id || "guest";
    return `cookly_weekly_missions_${uid}_${weekKey}`;
  }, [user?.id, weekKey]);

  const pointsStorageKey = useMemo(() => {
    const uid = user?.id || "guest";
    return `cookly_mission_points_${uid}`;
  }, [user?.id]);

  const badgesStorageKey = useMemo(() => {
    const uid = user?.id || "guest";
    return `cookly_unlocked_badges_${uid}`;
  }, [user?.id]);

  const triggerIosToast = useCallback((message: string) => {
    setIosToast(message);
  }, []);

  useEffect(() => {
    if (!iosToast) return;
    const timer = window.setTimeout(() => setIosToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [iosToast]);

  // Revisar periódicamente si cambió el lunes para reiniciar las misiones semanales
  useEffect(() => {
    const checkMondayReset = () => {
      const currentKey = getCurrentMondayWeekKey();
      setWeekKey((prev) => {
        if (prev !== currentKey) {
          setWeeklyClaimedIds(new Set());
          setWeeklyMetrics({
            publicRecipes: 0,
            likesGiven: 0,
            followingCount: 0,
            followersCount: 0,
            savedCount: 0,
          });
          return currentKey;
        }
        return prev;
      });
    };

    checkMondayReset();
    const intervalId = window.setInterval(checkMondayReset, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  // Cargar estado semanal, puntos e insignias locales como respaldo rápido
  useEffect(() => {
    if (!open) return;

    try {
      const savedWeekly = localStorage.getItem(weeklyStorageKey);
      if (savedWeekly) {
        const parsed = JSON.parse(savedWeekly);
        if (Array.isArray(parsed)) {
          setWeeklyClaimedIds(new Set(parsed));
        }
      } else {
        setWeeklyClaimedIds(new Set());
      }
    } catch {
      setWeeklyClaimedIds(new Set());
    }

    try {
      const savedPts = localStorage.getItem(pointsStorageKey);
      if (savedPts !== null) {
        const num = Number(savedPts);
        if (!Number.isNaN(num)) {
          setTotalPoints(num);
        }
      }
    } catch {
      // ignorar error de storage
    }

    try {
      const savedBadges = localStorage.getItem(badgesStorageKey);
      if (savedBadges) {
        const parsed = JSON.parse(savedBadges);
        if (Array.isArray(parsed)) {
          setUnlockedBadgeIds(new Set(parsed));
        }
      }
    } catch {
      // ignorar error de storage
    }
  }, [open, weeklyStorageKey, pointsStorageKey, badgesStorageKey]);

  useEffect(() => {
    setLocalClaimedIds(new Set(claimedMissionIds));
  }, [claimedMissionIds]);

  const syncModalState = useCallback(async () => {
    if (!user) return;
    const userId = user.id;
    const mondayStartIso = getCurrentMondayDate(new Date()).toISOString();
    setIsSyncing(true);

    try {
      const [
        { data: claimsData, error: claimsError },
        { data: weeklyClaimsData, error: weeklyClaimsError },
        { data: badgeClaimsData, error: badgeClaimsError },
        { count: publicRecipesDbCount, error: publicRecipesError },
        { count: weeklyPublicRecipesCount, error: weeklyPublicRecipesError },
        { count: likesCount, error: likesError },
        { count: weeklyLikesCount, error: weeklyLikesError },
        { count: followsCount, error: followsError },
        { count: followersCount, error: followersError },
        { count: savedCount, error: savedError },
        { count: weeklySavedCount, error: weeklySavedError },
      ] = await Promise.all([
        supabase
          .from("mission_claims")
          .select("mission_id")
          .eq("user_id", userId),
        supabase
          .from("weekly_mission_claims")
          .select("mission_id, week_key, points_earned")
          .eq("user_id", userId),
        supabase
          .from("badge_claims")
          .select("badge_id")
          .eq("user_id", userId),
        supabase
          .from("recipes")
          .select("*", { count: "exact", head: true })
          .eq("author_id", userId)
          .eq("is_public", true),
        supabase
          .from("recipes")
          .select("*", { count: "exact", head: true })
          .eq("author_id", userId)
          .eq("is_public", true)
          .gte("created_at", mondayStartIso),
        supabase
          .from("liked_recipes")
          .select("recipe_id", { count: "exact", head: true })
          .eq("user_id", userId),
        supabase
          .from("liked_recipes")
          .select("recipe_id", { count: "exact", head: true })
          .eq("user_id", userId)
          .gte("created_at", mondayStartIso),
        supabase
          .from("follows")
          .select("*", { count: "exact", head: true })
          .eq("follower_id", userId),
        supabase
          .from("follows")
          .select("*", { count: "exact", head: true })
          .eq("following_id", userId),
        supabase
          .from("saved_recipes")
          .select("recipe_id", { count: "exact", head: true })
          .eq("user_id", userId),
        supabase
          .from("saved_recipes")
          .select("recipe_id", { count: "exact", head: true })
          .eq("user_id", userId)
          .gte("created_at", mondayStartIso),
      ]);

      if (claimsError) {
        console.error("Error consultando mission_claims:", claimsError);
        setLocalClaimedIds(new Set(claimedMissionIds));
      } else {
        const dbClaimed = new Set<string>();
        (claimsData || []).forEach((row: any) => {
          if (row.mission_id) dbClaimed.add(row.mission_id);
        });
        setLocalClaimedIds(dbClaimed);
      }

      if (!weeklyClaimsError && Array.isArray(weeklyClaimsData)) {
        const currentWeekClaims = new Set<string>();
        let pointsSum = 0;

        weeklyClaimsData.forEach((row: any) => {
          const pts =
            typeof row.points_earned === "number"
              ? row.points_earned
              : WEEKLY_POINTS_PER_MISSION;
          pointsSum += pts;
          if (row.week_key === weekKey && row.mission_id) {
            currentWeekClaims.add(row.mission_id);
          }
        });

        setWeeklyClaimedIds(currentWeekClaims);
        setTotalPoints(pointsSum);
        try {
          localStorage.setItem(pointsStorageKey, String(pointsSum));
          localStorage.setItem(
            weeklyStorageKey,
            JSON.stringify(Array.from(currentWeekClaims))
          );
        } catch {
          // ignorar error de storage
        }
      }

      if (!badgeClaimsError && Array.isArray(badgeClaimsData)) {
        const dbBadges = new Set<string>();
        badgeClaimsData.forEach((row: any) => {
          if (row.badge_id) dbBadges.add(row.badge_id);
        });
        setUnlockedBadgeIds(dbBadges);
        try {
          localStorage.setItem(badgesStorageKey, JSON.stringify(Array.from(dbBadges)));
        } catch {
          // ignorar error de storage
        }
      }

      if (publicRecipesError) {
        console.error("Error consultando recetas públicas:", publicRecipesError);
      }
      if (weeklyPublicRecipesError) {
        console.error(
          "Error consultando recetas públicas de la semana:",
          weeklyPublicRecipesError
        );
      }
      if (likesError) {
        console.error("Error consultando liked_recipes:", likesError);
      }
      if (weeklyLikesError) {
        console.error(
          "Error consultando liked_recipes de la semana:",
          weeklyLikesError
        );
      }
      if (followsError) {
        console.error("Error consultando follows:", followsError);
      }
      if (followersError) {
        console.error("Error consultando seguidores:", followersError);
      }
      if (savedError) {
        console.error("Error consultando saved_recipes:", savedError);
      }
      if (weeklySavedError) {
        console.error(
          "Error consultando saved_recipes de la semana:",
          weeklySavedError
        );
      }

      const resolvedPublicRecipes =
        typeof publicRecipesDbCount === "number"
          ? publicRecipesDbCount
          : publicRecipesCount;

      setMetrics({
        publicRecipes: resolvedPublicRecipes,
        likesGiven: likesCount || 0,
        followingCount: followsCount || 0,
        followersCount: followersCount || 0,
        savedCount: savedCount || 0,
      });

      setWeeklyMetrics({
        publicRecipes: weeklyPublicRecipesCount || 0,
        likesGiven: weeklyLikesCount || 0,
        followingCount: 0,
        followersCount: 0,
        savedCount: weeklySavedCount || 0,
      });
    } finally {
      setIsSyncing(false);
    }
  }, [
    user,
    publicRecipesCount,
    claimedMissionIds,
    weekKey,
    pointsStorageKey,
    weeklyStorageKey,
    badgesStorageKey,
  ]);

  useEffect(() => {
    if (!open) return;
    syncModalState();
  }, [open, syncModalState]);

  useEffect(() => {
    if (initialArticle) {
      setTab("news");
      setSelectedArticle(initialArticle);
    }
  }, [initialArticle]);

  useEffect(() => {
    if (!open) {
      setSelectedArticle(null);
      setBadgesModalOpen(false);
      scrollPositionsRef.current = { news: 0, frames: 0, weekly: 0 };
      activeScrollKeyRef.current = "news";
    }
  }, [open]);

  // Bloquear scroll del fondo mientras está abierto
  useEffect(() => {
    if (!open) return;
    const scrollY = window.scrollY;
    const prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyPosition = document.body.style.position;
    const prevBodyTop = document.body.style.top;
    const prevBodyWidth = document.body.style.width;

    document.documentElement.style.overscrollBehavior = "none";
    document.body.style.overscrollBehavior = "none";
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";

    return () => {
      document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.position = prevBodyPosition;
      document.body.style.top = prevBodyTop;
      document.body.style.width = prevBodyWidth;
      window.scrollTo(0, scrollY);
    };
  }, [open]);

  // Listeners nativos { passive: false } para evitar overscroll / rebote más allá de los límites en mobile
  useEffect(() => {
    if (!open) return;

    const attachStrictScrollGuard = (
      el: HTMLElement | null,
      startYRef: { current: number | null }
    ) => {
      if (!el) return () => {};

      const handleTouchStart = (e: TouchEvent) => {
        startYRef.current = e.touches[0]?.clientY ?? null;
      };

      const handleTouchMove = (e: TouchEvent) => {
        const startY = startYRef.current;
        const currentY = e.touches[0]?.clientY;
        if (startY === null || currentY === undefined) return;

        const deltaY = currentY - startY;
        const maxScrollTop = Math.max(0, el.scrollHeight - el.clientHeight);

        if (maxScrollTop <= 0) {
          el.scrollTop = 0;
          if (e.cancelable) e.preventDefault();
          return;
        }

        if (deltaY > 0 && el.scrollTop <= 0) {
          el.scrollTop = 0;
          if (e.cancelable) e.preventDefault();
        } else if (deltaY < 0 && el.scrollTop >= maxScrollTop) {
          el.scrollTop = maxScrollTop;
          if (e.cancelable) e.preventDefault();
        }
      };

      el.addEventListener("touchstart", handleTouchStart, { passive: true });
      el.addEventListener("touchmove", handleTouchMove, { passive: false });

      return () => {
        el.removeEventListener("touchstart", handleTouchStart);
        el.removeEventListener("touchmove", handleTouchMove);
      };
    };

    const cleanupModal = attachStrictScrollGuard(
      modalScrollRef.current,
      touchStartYRef
    );
    const cleanupBadges = badgesModalOpen
      ? attachStrictScrollGuard(badgesScrollRef.current, badgesTouchStartYRef)
      : () => {};

    return () => {
      cleanupModal();
      cleanupBadges();
    };
  }, [open, badgesModalOpen, tab, missionCategory, selectedArticle]);

  // Inserta una única notificación al reclamar el marco o la insignia
  const insertRewardNotification = useCallback(
    async (patchKey: string) => {
      if (!user) return;
      const { error } = await supabase.from("notifications").insert({
        recipient_id: user.id,
        sender_id: user.id,
        type: "reward_unlocked",
        read: false,
        patch_id: patchKey,
      });

      if (error) {
        console.error("Error insertando notificación de recompensa:", error);
      }
    },
    [user]
  );

  const isMissionClaimed = (missionId: string) => localClaimedIds.has(missionId);

  const handleClaimMission = async (mission: MissionItem) => {
    if (!user) return;
    if (isMissionClaimed(mission.id)) return;

    const currentValue = metrics[mission.metricKey] || 0;
    if (currentValue < mission.goal) return;

    setClaimingId(mission.id);
    try {
      const { error } = await supabase.from("mission_claims").insert({
        user_id: user.id,
        mission_id: mission.id,
        reward_frame_id: mission.rewardFrameId,
        claimed_at: new Date().toISOString(),
      });

      if (error) throw error;

      await insertRewardNotification(`reward:frame:${mission.rewardFrameId}`);

      setLocalClaimedIds((prev) => {
        const next = new Set(prev);
        next.add(mission.id);
        return next;
      });
      onMissionClaimed(mission.id, mission.rewardFrameId);
    } catch (err) {
      console.error("Error al reclamar misión:", err);
    } finally {
      setClaimingId(null);
    }
  };

  const handleClaimWeeklyMission = async (mission: WeeklyMissionItem) => {
    if (!user) return;
    if (weeklyClaimedIds.has(mission.id)) return;
    const currentValue = weeklyMetrics[mission.metricKey] || 0;
    if (currentValue < mission.goal) return;

    setClaimingWeeklyId(mission.id);
    try {
      const { error } = await supabase.from("weekly_mission_claims").insert({
        user_id: user.id,
        mission_id: mission.id,
        week_key: weekKey,
        points_earned: mission.points,
        claimed_at: new Date().toISOString(),
      });

      if (error) {
        console.error("Error guardando misión semanal en Supabase:", error);
        return;
      }

      const nextSet = new Set(weeklyClaimedIds);
      nextSet.add(mission.id);
      setWeeklyClaimedIds(nextSet);

      const nextPoints = totalPoints + mission.points;
      setTotalPoints(nextPoints);

      try {
        localStorage.setItem(weeklyStorageKey, JSON.stringify(Array.from(nextSet)));
        localStorage.setItem(pointsStorageKey, String(nextPoints));
      } catch {
        // ignorar error de storage
      }
    } finally {
      setClaimingWeeklyId(null);
    }
  };

  const handleClaimBadgeMilestone = async (milestone: BadgeMilestone) => {
    if (!user) return;
    if (unlockedBadgeIds.has(milestone.badgeId)) return;
    if (totalPoints < milestone.points) return;

    setClaimingBadgeId(milestone.badgeId);
    try {
      const { error } = await supabase.from("badge_claims").insert({
        user_id: user.id,
        badge_id: milestone.badgeId,
        points_required: milestone.points,
        claimed_at: new Date().toISOString(),
      });

      if (error) {
        console.error("Error guardando insignia en Supabase:", error);
        return;
      }

      await insertRewardNotification(`reward:badge:${milestone.badgeId}`);

      const nextBadges = new Set(unlockedBadgeIds);
      nextBadges.add(milestone.badgeId);
      setUnlockedBadgeIds(nextBadges);

      try {
        localStorage.setItem(badgesStorageKey, JSON.stringify(Array.from(nextBadges)));
      } catch {
        // ignorar error de storage
      }

      triggerIosToast(
        lang === "en"
          ? `Unlocked ${milestone.badgeName.en}`
          : `Desbloqueaste ${milestone.badgeName.es}`
      );
    } finally {
      setClaimingBadgeId(null);
    }
  };

  const topFadeMask =
    "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 52%, rgba(0,0,0,0) 100%)";

  const bottomFadeMask =
    "linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0.92) 55%, rgba(0,0,0,0) 100%)";

  const horizontalEdgeFadeMask =
    "linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 7%, rgba(0,0,0,1) 93%, rgba(0,0,0,0) 100%)";

  const closeAriaLabel = lang === "en" ? "Close" : "Cerrar";
  const maxMilestone = BADGE_MILESTONES[BADGE_MILESTONES.length - 1].points; // 1000
  const milestoneBarPct =
    totalPoints <= 0
      ? 0
      : Math.min(100, Math.max(2, (totalPoints / maxMilestone) * 100));
  const weeklyEarnedPoints = weeklyClaimedIds.size * WEEKLY_POINTS_PER_MISSION;
  const nextResetLabel = getNextMondayLabel(lang);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: iosEase }}
          onClick={onClose}
          className="fixed inset-0 z-[120] flex touch-none items-end justify-center overscroll-none bg-black/50 backdrop-blur-md sm:items-center sm:p-4"
        >
          {/* Mensaje emergente arriba estilo iOS al desbloquear insignia */}
          <AnimatePresence>
            {iosToast && (
              <motion.div
                initial={{ opacity: 0, y: -18, x: "-50%", scale: 0.95 }}
                animate={{ opacity: 1, y: 0, x: "-50%", scale: 1 }}
                exit={{ opacity: 0, y: -16, x: "-50%", scale: 0.95 }}
                transition={{ duration: 0.25, ease: iosEase }}
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-primary)",
                  borderColor: "var(--border-subtle)",
                }}
                className="fixed left-1/2 top-5 z-[9999] flex select-none items-center gap-2.5 rounded-full border px-5 py-3 text-xs font-extrabold shadow-[0_14px_34px_rgba(0,0,0,0.22)] backdrop-blur-2xl"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#34C759] text-[11px] text-white">
                  ✓
                </span>
                <span>{iosToast}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div
            ref={modalScrollRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              clampScrollBounds(el);
              scrollPositionsRef.current[currentScrollKey] = el.scrollTop;
            }}
            onWheel={(e) => {
              const el = e.currentTarget;
              const maxScrollTop = Math.max(0, el.scrollHeight - el.clientHeight);
              if (e.deltaY < 0 && el.scrollTop <= 0) {
                el.scrollTop = 0;
                e.preventDefault();
              } else if (e.deltaY > 0 && el.scrollTop >= maxScrollTop) {
                el.scrollTop = maxScrollTop;
                e.preventDefault();
              }
            }}
            onTouchStart={(e) => {
              touchStartYRef.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchMove={(e) => {
              const el = e.currentTarget;
              const currentY = e.touches[0]?.clientY;
              const startY = touchStartYRef.current;
              if (currentY === undefined || startY === null) return;

              const deltaY = currentY - startY;
              const maxScrollTop = Math.max(0, el.scrollHeight - el.clientHeight);

              if (deltaY > 0 && el.scrollTop <= 0) {
                el.scrollTop = 0;
                if (e.cancelable) e.preventDefault();
              } else if (deltaY < 0 && el.scrollTop >= maxScrollTop) {
                el.scrollTop = maxScrollTop;
                if (e.cancelable) e.preventDefault();
              }
            }}
            onClick={(e) => e.stopPropagation()}
            initial={{ y: "100%", scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: "100%", scale: 0.98 }}
            transition={iosSpring}
            style={{
              backgroundColor: "var(--bg-subtle)",
              color: "var(--text-primary)",
              height: MODAL_HEIGHT,
              maxHeight: MODAL_HEIGHT,
            }}
            className="flex w-full max-w-[480px] touch-pan-y flex-col overflow-y-auto overscroll-none rounded-t-[34px] shadow-[0_24px_64px_rgba(0,0,0,0.28)] sm:rounded-[34px]"
          >
            {/* Header sticky: fondo con blur y máscara 100% -> 0% atrás, controles al 100% delante */}
            <div className="sticky top-0 z-20 shrink-0 rounded-t-[34px] px-5 pb-6 pt-3">
              <div
                aria-hidden="true"
                style={{
                  backgroundColor:
                    mode === "dark"
                      ? "rgba(24, 24, 30, 0.92)"
                      : "rgba(247, 247, 250, 0.92)",
                  WebkitMaskImage: topFadeMask,
                  maskImage: topFadeMask,
                }}
                className="pointer-events-none absolute inset-0 -z-[1] rounded-t-[34px] backdrop-blur-2xl backdrop-saturate-[180%]"
              />

              <div className="relative z-10 mx-auto mb-2.5 h-1 w-9 rounded-full bg-black/15 sm:hidden" />

              {selectedArticle ? (
                <motion.div
                  key="article-header"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: iosEase }}
                  className="relative z-10 flex items-center justify-between gap-2 opacity-100"
                >
                  <motion.button
                    type="button"
                    aria-label={
                      lang === "en" ? "Back to News" : "Volver a Novedades"
                    }
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.9 }}
                    transition={iosSpring}
                    onClick={() => setSelectedArticle(null)}
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-subtle)",
                    }}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border opacity-100 shadow-[0_2px_10px_rgba(0,0,0,0.08)]"
                  >
                    <ArrowLeft size={16} strokeWidth={2.4} />
                  </motion.button>

                  <motion.button
                    type="button"
                    aria-label={closeAriaLabel}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.9 }}
                    transition={iosSpring}
                    onClick={onClose}
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-secondary)",
                      borderColor: "var(--border-subtle)",
                    }}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border opacity-100 shadow-[0_2px_10px_rgba(0,0,0,0.08)]"
                  >
                    <X size={16} strokeWidth={2.4} />
                  </motion.button>
                </motion.div>
              ) : (
                <motion.div
                  key="main-header"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: iosEase }}
                  className="relative z-10 opacity-100"
                >
                  <div className="mb-3 flex items-center justify-between opacity-100">
                    <div className="flex items-center gap-2 opacity-100">
                      <Sparkles
                        size={19}
                        style={{ color: "var(--accent-text)" }}
                      />
                      <h2 className="m-0 text-[20px] font-black tracking-[-0.35px]">
                        {tab === "missions"
                          ? lang === "en"
                            ? "Missions"
                            : "Misiones"
                          : lang === "en"
                          ? "News"
                          : "Novedades"}
                      </h2>
                      {isSyncing && (
                        <RefreshCw
                          size={14}
                          style={{ color: "var(--text-muted)" }}
                          className="animate-spin"
                        />
                      )}
                    </div>

                    <motion.button
                      type="button"
                      aria-label={closeAriaLabel}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.9 }}
                      transition={iosSpring}
                      onClick={onClose}
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-secondary)",
                        borderColor: "var(--border-subtle)",
                      }}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border text-xs font-extrabold opacity-100 shadow-[0_2px_10px_rgba(0,0,0,0.08)]"
                    >
                      <X size={16} strokeWidth={2.4} />
                    </motion.button>
                  </div>

                  <div className="flex flex-col opacity-100">
                    <div className="flex items-center opacity-100">
                      <AnimatePresence initial={false}>
                        {tab === "missions" && (
                          <motion.button
                            key="back-chevron-btn"
                            type="button"
                            aria-label={
                              lang === "en"
                                ? "Back to News"
                                : "Volver a Novedades"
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
                            onClick={() => handleSelectScrollView("news")}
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
                        {tab === "news" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSelectScrollView("news")}
                              style={{
                                color: "var(--accent-on-primary)",
                              }}
                              className="relative z-[1] flex-1 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold transition-colors duration-200"
                            >
                              <motion.div
                                layoutId="patch-modal-active-tab"
                                transition={iosSwitchSpring}
                                style={{
                                  background: "var(--accent-gradient)",
                                  boxShadow: "0 4px 12px var(--accent-ring)",
                                }}
                                className="absolute inset-0 -z-[1] rounded-full"
                              />
                              {lang === "en" ? "News" : "Novedades"}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSelectScrollView("frames")}
                              style={{
                                color: "var(--text-muted)",
                              }}
                              className="relative z-[1] flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold transition-colors duration-200"
                            >
                              <span className="relative z-[1] inline-flex items-center gap-1.5">
                                <span>
                                  {lang === "en" ? "Missions" : "Misiones"}
                                </span>

                                <motion.span
                                  animate={{
                                    scale: [1, 1.06, 1],
                                    opacity: [0.9, 1, 0.9],
                                  }}
                                  transition={{
                                    duration: 2.2,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                  }}
                                  style={{
                                    backgroundColor: "var(--accent-soft)",
                                    color: "var(--accent-text)",
                                    boxShadow: "0 0 10px var(--accent-ring)",
                                  }}
                                  className="rounded-full px-1.5 py-[1px] text-[9px] font-black uppercase tracking-wider"
                                >
                                  {lang === "en" ? "New" : "Nuevo"}
                                </motion.span>
                              </span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSelectScrollView("frames")}
                              style={{
                                color:
                                  missionCategory === "frames"
                                    ? "var(--accent-on-primary)"
                                    : "var(--text-muted)",
                              }}
                              className="relative z-[1] flex-1 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold transition-colors duration-200"
                            >
                              {missionCategory === "frames" && (
                                <motion.div
                                  layoutId="patch-modal-active-tab"
                                  transition={iosSwitchSpring}
                                  style={{
                                    background: "var(--accent-gradient)",
                                    boxShadow: "0 4px 12px var(--accent-ring)",
                                  }}
                                  className="absolute inset-0 -z-[1] rounded-full"
                                />
                              )}
                              {lang === "en" ? "Frames" : "Marcos"}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSelectScrollView("weekly")}
                              style={{
                                color:
                                  missionCategory === "weekly"
                                    ? "var(--accent-on-primary)"
                                    : "var(--text-muted)",
                              }}
                              className="relative z-[1] flex-1 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold transition-colors duration-200"
                            >
                              {missionCategory === "weekly" && (
                                <motion.div
                                  layoutId="patch-modal-active-tab"
                                  transition={iosSwitchSpring}
                                  style={{
                                    background: "var(--accent-gradient)",
                                    boxShadow: "0 4px 12px var(--accent-ring)",
                                  }}
                                  className="absolute inset-0 -z-[1] rounded-full"
                                />
                              )}
                              {lang === "en" ? "Weekly" : "Semanales"}
                            </button>
                          </>
                        )}
                      </motion.div>
                    </div>

                    {/* Píldora de metas visible únicamente en Semanales */}
                    <AnimatePresence initial={false}>
                      {tab === "missions" && missionCategory === "weekly" && (
                        <motion.div
                          key="weekly-milestones-pill-wrapper"
                          initial={{ opacity: 0, y: -6, height: 0, marginTop: 0 }}
                          animate={{ opacity: 1, y: 0, height: "auto", marginTop: 14 }}
                          exit={{ opacity: 0, y: -6, height: 0, marginTop: 0 }}
                          transition={iosSwitchSpring}
                          className="overflow-hidden"
                        >
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.985 }}
                            onClick={() => setBadgesModalOpen(true)}
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-primary)",
                            }}
                            className="flex w-full cursor-pointer items-center gap-3 rounded-full border px-4 py-3.5 text-left shadow-[0_6px_18px_rgba(0,0,0,0.06)]"
                          >
                            <div className="flex shrink-0 items-center gap-1.5 pr-1">
                              <span
                                style={{
                                  backgroundColor: "var(--accent-soft)",
                                  color: "var(--accent-text)",
                                }}
                                className="flex h-7 w-7 items-center justify-center rounded-full"
                              >
                                <Award size={15} strokeWidth={2.5} />
                              </span>
                              <span className="text-xs font-black tracking-[-0.2px]">
                                {totalPoints} pts
                              </span>
                            </div>

                            <div
                              style={{
                                WebkitMaskImage: horizontalEdgeFadeMask,
                                maskImage: horizontalEdgeFadeMask,
                              }}
                              className="min-w-0 flex-1 overflow-x-auto px-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                            >
                              <div className="flex min-w-[440px] flex-col gap-2 px-3">
                                <div
                                  style={{ backgroundColor: "var(--bg-pill)" }}
                                  className="h-2.5 w-full overflow-hidden rounded-full"
                                >
                                  <div
                                    style={{
                                      width: `${milestoneBarPct}%`,
                                      background: "var(--accent-gradient)",
                                    }}
                                    className="h-full rounded-full transition-all duration-300"
                                  />
                                </div>
                                <div className="flex items-center justify-between gap-3 text-[11px] font-extrabold">
                                  {BADGE_MILESTONES.map((m) => {
                                    const reached = totalPoints >= m.points;
                                    return (
                                      <span
                                        key={m.points}
                                        style={{
                                          color: reached
                                            ? "var(--accent-text)"
                                            : "var(--text-muted)",
                                        }}
                                        className="shrink-0"
                                      >
                                        {m.emoji} {m.points}
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </motion.button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.div>
              )}
            </div>

            <div className="flex-1 px-5 pt-2 pb-8">
              <AnimatePresence mode="wait" initial={false}>
                {selectedArticle ? (
                  <motion.article
                    key={`article-${selectedArticle.id}-${lang}`}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25, ease: iosEase }}
                    className="flex flex-col gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          style={{
                            backgroundColor: "var(--accent-soft)",
                            color: "var(--accent-text)",
                          }}
                          className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black"
                        >
                          <BookOpen size={12} />v{selectedArticle.version}
                        </span>
                        <span
                          style={{ color: "var(--text-muted)" }}
                          className="text-xs font-semibold"
                        >
                          {selectedArticle.date}
                        </span>
                      </div>

                      <h1 className="m-0 mt-2.5 text-[24px] font-black leading-tight tracking-[-0.4px]">
                        {selectedArticle.title[lang]}
                      </h1>
                    </div>

                    <p
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-secondary)",
                      }}
                      className="m-0 rounded-[22px] border p-4 text-sm font-semibold leading-relaxed"
                    >
                      {selectedArticle.summary[lang]}
                    </p>

                    {selectedArticle.sections.map((sec, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.24,
                          ease: iosEase,
                          delay: Math.min(i * 0.04, 0.16),
                        }}
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                        }}
                        className="rounded-[22px] border p-4"
                      >
                        <h3 className="m-0 mb-2 text-base font-extrabold">
                          {sec.heading[lang]}
                        </h3>
                        <div className="flex flex-col gap-2">
                          {sec.paragraphs.map((p, j) => (
                            <p
                              key={j}
                              style={{ color: "var(--text-secondary)" }}
                              className="m-0 text-sm leading-relaxed"
                            >
                              {p[lang]}
                            </p>
                          ))}
                        </div>
                      </motion.div>
                    ))}
                  </motion.article>
                ) : tab === "news" ? (
                  <motion.div
                    key={`tab-news-${lang}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: iosEase }}
                    className="flex flex-col gap-3"
                  >
                    {PATCH_NOTES.map((note, idx) => (
                      <motion.button
                        key={note.id}
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.22,
                          ease: iosEase,
                          delay: Math.min(idx * 0.03, 0.15),
                        }}
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => setSelectedArticle(note)}
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-primary)",
                        }}
                        className="flex w-full cursor-pointer flex-col items-start rounded-[24px] border p-4 text-left shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span
                            style={{
                              backgroundColor: "var(--accent-soft)",
                              color: "var(--accent-text)",
                            }}
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-black"
                          >
                            v{note.version}
                          </span>
                          <span
                            style={{ color: "var(--text-muted)" }}
                            className="text-[11px] font-semibold"
                          >
                            {note.date}
                          </span>
                        </div>

                        <h3 className="m-0 mt-2 text-base font-black">
                          {note.title[lang]}
                        </h3>
                        <p
                          style={{ color: "var(--text-secondary)" }}
                          className="m-0 mt-1 line-clamp-2 text-xs leading-relaxed"
                        >
                          {note.summary[lang]}
                        </p>

                        <span
                          style={{ color: "var(--accent-text)" }}
                          className="mt-2.5 text-xs font-extrabold"
                        >
                          {lang === "en" ? "Read article →" : "Leer artículo →"}
                        </span>
                      </motion.button>
                    ))}
                  </motion.div>
                ) : missionCategory === "frames" ? (
                  <motion.div
                    key={`tab-missions-frames-${lang}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: iosEase }}
                    className="flex flex-col gap-3"
                  >
                    {ACTIVE_MISSIONS.map((mission, idx) => {
                      const isClaimed = isMissionClaimed(mission.id);
                      const rawCount = metrics[mission.metricKey] || 0;
                      const progress = Math.min(rawCount, mission.goal);
                      const canClaim = !isClaimed && rawCount >= mission.goal;
                      const pct = Math.round((progress / mission.goal) * 100);
                      const rewardFrame = getFrameDefinition(
                        mission.rewardFrameId
                      );
                      const frameColor = rewardFrame?.color || "#FF6B35";
                      const frameLabel = getFrameName(rewardFrame, lang);
                      const useDarkTextOnFrame = Boolean(
                        rewardFrame?.lightTextOnBadge ||
                          frameColor === "#D9F99D" ||
                          frameColor === "#A3E635"
                      );

                      return (
                        <motion.div
                          key={mission.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.22,
                            ease: iosEase,
                            delay: Math.min(idx * 0.04, 0.16),
                          }}
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            borderColor: "var(--border-subtle)",
                            boxShadow: canClaim
                              ? `0 6px 24px ${frameColor}28`
                              : "0 2px 10px rgba(0,0,0,0.03)",
                          }}
                          className="rounded-[24px] border p-4 transition-shadow"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  style={{
                                    background:
                                      rewardFrame?.badgeGradient || frameColor,
                                    boxShadow: `0 0 10px ${frameColor}88`,
                                  }}
                                  className="inline-block h-2.5 w-2.5 rounded-full"
                                />
                                <Trophy
                                  size={14}
                                  style={{ color: frameColor }}
                                />
                                <span
                                  style={{ color: frameColor }}
                                  className="text-[11px] font-extrabold uppercase tracking-wider"
                                >
                                  {frameLabel}
                                </span>
                              </div>

                              <h3 className="m-0 mt-1 text-base font-black">
                                {mission.title[lang]}
                              </h3>
                              <p
                                style={{ color: "var(--text-secondary)" }}
                                className="m-0 mt-1 text-xs leading-relaxed"
                              >
                                {mission.description[lang]}
                              </p>
                            </div>

                            {isClaimed ? (
                              <motion.span
                                initial={{ scale: 0.92, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={iosSpring}
                                style={{
                                  backgroundColor: "rgba(52, 199, 89, 0.14)",
                                  color: "#34C759",
                                }}
                                className="inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-xs font-black"
                              >
                                <Check size={14} />
                                {lang === "en" ? "Claimed" : "Reclamado"}
                              </motion.span>
                            ) : canClaim ? (
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.04 }}
                                whileTap={{ scale: 0.94 }}
                                transition={iosSpring}
                                disabled={claimingId === mission.id}
                                onClick={() => handleClaimMission(mission)}
                                style={{
                                  background:
                                    rewardFrame?.badgeGradient || frameColor,
                                  color: useDarkTextOnFrame
                                    ? "#18181B"
                                    : "#FFFFFF",
                                  boxShadow: `0 6px 20px ${frameColor}55`,
                                }}
                                className="shrink-0 cursor-pointer rounded-full border-none px-4 py-2 text-xs font-black disabled:opacity-60"
                              >
                                {claimingId === mission.id
                                  ? "..."
                                  : lang === "en"
                                  ? "Claim"
                                  : "Reclamar"}
                              </motion.button>
                            ) : (
                              <span
                                style={{
                                  backgroundColor: "var(--bg-pill)",
                                  color: "var(--text-muted)",
                                }}
                                className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold"
                              >
                                <Lock size={13} />
                                {progress}/{mission.goal}
                              </span>
                            )}
                          </div>

                          <div
                            style={{ backgroundColor: "var(--bg-pill)" }}
                            className="mt-3.5 h-2 w-full overflow-hidden rounded-full"
                          >
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: 0.45, ease: iosEase }}
                              style={{
                                background:
                                  rewardFrame?.badgeGradient || frameColor,
                                boxShadow:
                                  pct > 0 ? `0 0 10px ${frameColor}66` : undefined,
                              }}
                              className="h-full rounded-full"
                            />
                          </div>
                        </motion.div>
                      );
                    })}
                  </motion.div>
                ) : (
                  <motion.div
                    key={`tab-missions-weekly-${lang}-${weekKey}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: iosEase }}
                    className="flex flex-col gap-3"
                  >
                    {/* Resumen semanal: 10 pts c/u, 30 pts máx, reinicio cada lunes */}
                    <div
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                      className="flex items-center justify-between gap-2 rounded-[22px] border px-4 py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <CalendarClock
                            size={15}
                            style={{ color: "var(--accent-text)" }}
                          />
                          <span className="text-[13px] font-black">
                            {lang === "en"
                              ? `Weekly: ${weeklyEarnedPoints}/${WEEKLY_MAX_POINTS} pts`
                              : `Semanal: ${weeklyEarnedPoints}/${WEEKLY_MAX_POINTS} pts`}
                          </span>
                        </div>
                        <p
                          style={{ color: "var(--text-muted)" }}
                          className="m-0 mt-0.5 text-xs font-semibold"
                        >
                          {lang === "en"
                            ? `Resets Monday (${nextResetLabel})`
                            : `Reinicia el lunes (${nextResetLabel})`}
                        </p>
                      </div>

                      <span
                        style={{
                          backgroundColor: "var(--accent-soft)",
                          color: "var(--accent-text)",
                        }}
                        className="shrink-0 rounded-full px-3 py-1 text-xs font-black"
                      >
                        {weeklyClaimedIds.size}/{WEEKLY_MISSIONS.length}
                      </span>
                    </div>

                    {WEEKLY_MISSIONS.map((mission, idx) => {
                      const isClaimed = weeklyClaimedIds.has(mission.id);
                      const rawCount = weeklyMetrics[mission.metricKey] || 0;
                      const progress = Math.min(rawCount, mission.goal);
                      const canClaim = !isClaimed && rawCount >= mission.goal;
                      const pct = Math.round((progress / mission.goal) * 100);

                      return (
                        <motion.div
                          key={mission.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.22,
                            ease: iosEase,
                            delay: Math.min(idx * 0.04, 0.16),
                          }}
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            borderColor: "var(--border-subtle)",
                          }}
                          className="rounded-[24px] border p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm leading-none">
                                  {mission.icon}
                                </span>
                                <span
                                  style={{ color: "var(--accent-text)" }}
                                  className="text-xs font-extrabold uppercase tracking-wider"
                                >
                                  +{mission.points}{" "}
                                  {lang === "en" ? "pts" : "puntos"}
                                </span>
                              </div>

                              <h3 className="m-0 mt-1 text-base font-black">
                                {mission.title[lang]}
                              </h3>
                              <p
                                style={{ color: "var(--text-secondary)" }}
                                className="m-0 mt-1 text-[13px] leading-relaxed"
                              >
                                {mission.description[lang]}
                              </p>
                            </div>

                            {isClaimed ? (
                              <motion.span
                                initial={{ scale: 0.92, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={iosSpring}
                                style={{
                                  backgroundColor: "rgba(52, 199, 89, 0.14)",
                                  color: "#34C759",
                                }}
                                className="inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-xs font-black"
                              >
                                <Check size={14} />
                                {lang === "en" ? "Claimed" : "Reclamado"}
                              </motion.span>
                            ) : canClaim ? (
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.04 }}
                                whileTap={{ scale: 0.94 }}
                                transition={iosSpring}
                                disabled={claimingWeeklyId === mission.id}
                                onClick={() => handleClaimWeeklyMission(mission)}
                                style={{
                                  background: "var(--accent-gradient)",
                                  color: "var(--accent-on-primary)",
                                  boxShadow: "0 6px 18px var(--accent-ring)",
                                }}
                                className="shrink-0 cursor-pointer rounded-full border-none px-4 py-2 text-xs font-black disabled:opacity-60"
                              >
                                {claimingWeeklyId === mission.id
                                  ? "..."
                                  : lang === "en"
                                  ? "Claim"
                                  : "Reclamar"}
                              </motion.button>
                            ) : (
                              <span
                                style={{
                                  backgroundColor: "var(--bg-pill)",
                                  color: "var(--text-muted)",
                                }}
                                className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold"
                              >
                                <Lock size={13} />
                                {progress}/{mission.goal}
                              </span>
                            )}
                          </div>

                          <div
                            style={{ backgroundColor: "var(--bg-pill)" }}
                            className="mt-3.5 h-2 w-full overflow-hidden rounded-full"
                          >
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: 0.45, ease: iosEase }}
                              style={{
                                background: "var(--accent-gradient)",
                              }}
                              className="h-full rounded-full"
                            />
                          </div>
                        </motion.div>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Ventana superpuesta encima del modal con detalle de metas e insignias */}
            <AnimatePresence>
              {badgesModalOpen && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: iosEase }}
                  onClick={() => setBadgesModalOpen(false)}
                  onWheel={(e) => e.stopPropagation()}
                  onTouchMove={(e) => e.stopPropagation()}
                  className="fixed inset-0 z-[140] flex touch-none items-end justify-center overscroll-none bg-black/55 p-3 backdrop-blur-md sm:items-center sm:p-5"
                >
                  <motion.div
                    ref={badgesScrollRef}
                    onScroll={(e) => clampScrollBounds(e.currentTarget)}
                    onWheel={(e) => {
                      e.stopPropagation();
                      const el = e.currentTarget;
                      const maxScrollTop = Math.max(
                        0,
                        el.scrollHeight - el.clientHeight
                      );
                      if (e.deltaY < 0 && el.scrollTop <= 0) {
                        el.scrollTop = 0;
                        e.preventDefault();
                      } else if (e.deltaY > 0 && el.scrollTop >= maxScrollTop) {
                        el.scrollTop = maxScrollTop;
                        e.preventDefault();
                      }
                    }}
                    onTouchStart={(e) => {
                      e.stopPropagation();
                      badgesTouchStartYRef.current =
                        e.touches[0]?.clientY ?? null;
                    }}
                    onTouchMove={(e) => {
                      e.stopPropagation();
                      const el = e.currentTarget;
                      const currentY = e.touches[0]?.clientY;
                      const startY = badgesTouchStartYRef.current;
                      if (currentY === undefined || startY === null) return;

                      const deltaY = currentY - startY;
                      const maxScrollTop = Math.max(
                        0,
                        el.scrollHeight - el.clientHeight
                      );

                      if (deltaY > 0 && el.scrollTop <= 0) {
                        el.scrollTop = 0;
                        if (e.cancelable) e.preventDefault();
                      } else if (deltaY < 0 && el.scrollTop >= maxScrollTop) {
                        el.scrollTop = maxScrollTop;
                        if (e.cancelable) e.preventDefault();
                      }
                    }}
                    onClick={(e) => e.stopPropagation()}
                    initial={{ y: 24, opacity: 0, scale: 0.97 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    exit={{ y: 18, opacity: 0, scale: 0.97 }}
                    transition={iosSpring}
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-subtle)",
                    }}
                    className="relative max-h-[82dvh] w-full max-w-[440px] touch-pan-y overflow-y-auto overscroll-none rounded-[30px] border shadow-[0_24px_60px_rgba(0,0,0,0.35)]"
                  >
                    {/* Header sticky estilo iOS 26 con degradé y blur */}
                    <div className="sticky top-0 z-20 rounded-t-[30px] px-5 pb-4 pt-5">
                      <div
                        aria-hidden="true"
                        style={{
                          backgroundColor:
                            mode === "dark"
                              ? "rgba(24, 24, 30, 0.92)"
                              : "rgba(247, 247, 250, 0.92)",
                          WebkitMaskImage: topFadeMask,
                          maskImage: topFadeMask,
                        }}
                        className="pointer-events-none absolute inset-0 -z-[1] rounded-t-[30px] backdrop-blur-2xl backdrop-saturate-[180%]"
                      />

                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <div>
                          <span
                            style={{ color: "var(--accent-text)" }}
                            className="text-xs font-black uppercase tracking-wider"
                          >
                            {totalPoints} {lang === "en" ? "points" : "puntos"}
                          </span>
                          <h3 className="m-0 text-[19px] font-black tracking-[-0.3px]">
                            {lang === "en"
                              ? "Milestones & Badges"
                              : "Metas e Insignias"}
                          </h3>
                        </div>

                        <motion.button
                          type="button"
                          aria-label={closeAriaLabel}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => setBadgesModalOpen(false)}
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            color: "var(--text-primary)",
                            borderColor: "var(--border-subtle)",
                          }}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border shadow-xs"
                        >
                          <X size={16} strokeWidth={2.4} />
                        </motion.button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2.5 px-5 pb-8 pt-1">
                      {BADGE_MILESTONES.map((milestone) => {
                        const isClaimed = unlockedBadgeIds.has(milestone.badgeId);
                        const canClaimBadge =
                          !isClaimed && totalPoints >= milestone.points;

                        return (
                          <div
                            key={milestone.points}
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              borderColor: isClaimed
                                ? milestone.accentColor
                                : "var(--border-subtle)",
                            }}
                            className="flex items-start gap-3 rounded-[22px] border p-3.5"
                          >
                            <div
                              style={{
                                backgroundColor: `${milestone.accentColor}22`,
                              }}
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl"
                            >
                              {milestone.emoji}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  style={{ color: milestone.accentColor }}
                                  className="text-xs font-black"
                                >
                                  {milestone.points}{" "}
                                  {lang === "en" ? "pts" : "puntos"}
                                </span>

                                {isClaimed ? (
                                  <span
                                    style={{
                                      backgroundColor: "rgba(52, 199, 89, 0.14)",
                                      color: "#34C759",
                                    }}
                                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold"
                                  >
                                    <Check size={12} />
                                    {lang === "en" ? "Claimed" : "Reclamada"}
                                  </span>
                                ) : canClaimBadge ? (
                                  <motion.button
                                    type="button"
                                    whileHover={{ scale: 1.04 }}
                                    whileTap={{ scale: 0.94 }}
                                    disabled={claimingBadgeId === milestone.badgeId}
                                    onClick={() =>
                                      handleClaimBadgeMilestone(milestone)
                                    }
                                    style={{
                                      background: "var(--accent-gradient)",
                                      color: "var(--accent-on-primary)",
                                      boxShadow: "0 4px 14px var(--accent-ring)",
                                    }}
                                    className="cursor-pointer rounded-full border-none px-3 py-1 text-[11px] font-black disabled:opacity-60"
                                  >
                                    {claimingBadgeId === milestone.badgeId
                                      ? "..."
                                      : lang === "en"
                                      ? "Claim"
                                      : "Reclamar"}
                                  </motion.button>
                                ) : (
                                  <span
                                    style={{
                                      backgroundColor: "var(--bg-pill)",
                                      color: "var(--text-muted)",
                                    }}
                                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold"
                                  >
                                    <Lock size={11} />
                                    {lang === "en" ? "Locked" : "Bloqueada"}
                                  </span>
                                )}
                              </div>

                              <h4 className="m-0 mt-0.5 text-[15px] font-black">
                                {milestone.badgeName[lang]}
                              </h4>
                              <p
                                style={{ color: "var(--text-secondary)" }}
                                className="m-0 mt-1 text-[13px] leading-relaxed"
                              >
                                {milestone.badgeDescription[lang]}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Degradé inferior con blur estilo iOS 26 */}
                    <div
                      aria-hidden="true"
                      style={{
                        backgroundColor:
                          mode === "dark"
                            ? "rgba(24, 24, 30, 0.92)"
                            : "rgba(247, 247, 250, 0.92)",
                        WebkitMaskImage: bottomFadeMask,
                        maskImage: bottomFadeMask,
                      }}
                      className="pointer-events-none sticky bottom-0 z-20 h-7 w-full rounded-b-[30px] backdrop-blur-2xl backdrop-saturate-[180%]"
                    />
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}