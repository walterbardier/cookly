// Es el motor de misiones y recompensas que desbloquea los marcos
import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Sparkles,
  Trophy,
  Lock,
  Check,
  ArrowLeft,
  BookOpen,
  RefreshCw,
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

export type { FrameId, FrameShapeKind, FrameDefinition } from "../data/profileFrames";
export {
  PROFILE_FRAMES,
  getFrameDefinition,
  getFrameName,
  getAvatarFrameWrapperStyle,
  AvatarFrameOverlay,
} from "../data/profileFrames";

const iosEase = [0.22, 1, 0.36, 1] as const;
const iosSpring = { type: "spring", stiffness: 360, damping: 32, mass: 0.9 } as const;
const iosSwitchSpring = {
  type: "spring",
  stiffness: 420,
  damping: 29,
  mass: 0.85,
} as const;
const MODAL_HEIGHT = "91dvh";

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
  const [selectedArticle, setSelectedArticle] =
    useState<PatchNoteArticle | null>(initialArticle);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [localClaimedIds, setLocalClaimedIds] = useState<Set<string>>(
    () => new Set(claimedMissionIds)
  );

  const [metrics, setMetrics] = useState<Record<MissionMetricKey, number>>({
    publicRecipes: publicRecipesCount,
    likesGiven: 0,
    followingCount: 0,
    followersCount: 0,
    savedCount: 0,
  });

  useEffect(() => {
    setLocalClaimedIds(new Set(claimedMissionIds));
  }, [claimedMissionIds]);

  const syncModalState = useCallback(async () => {
    if (!user) return;
    const userId = user.id;
    setIsSyncing(true);

    try {
      const [
        { data: claimsData, error: claimsError },
        { count: publicRecipesDbCount, error: publicRecipesError },
        { count: likesCount, error: likesError },
        { count: followsCount, error: followsError },
        { count: followersCount, error: followersError },
        { count: savedCount, error: savedError },
      ] = await Promise.all([
        supabase
          .from("mission_claims")
          .select("mission_id")
          .eq("user_id", userId),
        supabase
          .from("recipes")
          .select("*", { count: "exact", head: true })
          .eq("author_id", userId)
          .eq("is_public", true),
        supabase
          .from("liked_recipes")
          .select("recipe_id", { count: "exact", head: true })
          .eq("user_id", userId),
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

      if (publicRecipesError) {
        console.error("Error consultando recetas públicas:", publicRecipesError);
      }
      if (likesError) {
        console.error("Error consultando liked_recipes:", likesError);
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
    } finally {
      setIsSyncing(false);
    }
  }, [user, publicRecipesCount, claimedMissionIds]);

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
    }
  }, [open]);

  // Bloquear scroll del fondo mientras está abierto
  useEffect(() => {
    if (!open) return;
    const scrollY = window.scrollY;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyPosition = document.body.style.position;
    const prevBodyTop = document.body.style.top;
    const prevBodyWidth = document.body.style.width;

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.position = prevBodyPosition;
      document.body.style.top = prevBodyTop;
      document.body.style.width = prevBodyWidth;
      window.scrollTo(0, scrollY);
    };
  }, [open]);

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

  const topFadeMask =
    "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 52%, rgba(0,0,0,0) 100%)";

  const closeAriaLabel = lang === "en" ? "Close" : "Cerrar";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: iosEase }}
          onClick={onClose}
          className="fixed inset-0 z-[120] flex touch-none items-end justify-center bg-black/50 backdrop-blur-md sm:items-center sm:p-4"
        >
          <motion.div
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
            className="flex w-full max-w-[480px] touch-pan-y flex-col overflow-y-auto overscroll-contain rounded-t-[34px] shadow-[0_24px_64px_rgba(0,0,0,0.28)] sm:rounded-[34px]"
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
                        {lang === "en" ? "News" : "Novedades"}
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

                  <div
                    style={{
                      backgroundColor: "var(--bg-pill)",
                      borderColor: "var(--border-subtle)",
                    }}
                    className="relative flex rounded-full border p-[5px] opacity-100 shadow-[0_4px_14px_rgba(0,0,0,0.06)]"
                  >
                    <button
                      type="button"
                      onClick={() => setTab("news")}
                      style={{
                        color:
                          tab === "news"
                            ? "var(--accent-on-primary)"
                            : "var(--text-muted)",
                      }}
                      className="relative z-[1] flex-1 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold opacity-100 transition-colors duration-200"
                    >
                      {tab === "news" && (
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
                      {lang === "en" ? "News" : "Novedades"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setTab("missions")}
                      style={{
                        color:
                          tab === "missions"
                            ? "var(--accent-on-primary)"
                            : "var(--text-muted)",
                      }}
                      className="relative z-[1] flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold opacity-100 transition-colors duration-200"
                    >
                      {tab === "missions" && (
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

                      <span className="relative z-[1] inline-flex items-center gap-1.5">
                        <span>{lang === "en" ? "Missions" : "Misiones"}</span>

                        {/* Chip sutil de novedad cuando no estás en Misiones */}
                        <motion.span
                          animate={
                            tab !== "missions"
                              ? {
                                  scale: [1, 1.06, 1],
                                  opacity: [0.9, 1, 0.9],
                                }
                              : { scale: 1, opacity: 0.85 }
                          }
                          transition={
                            tab !== "missions"
                              ? { duration: 2.2, repeat: Infinity, ease: "easeInOut" }
                              : { duration: 0.2 }
                          }
                          style={
                            tab === "missions"
                              ? {
                                  backgroundColor: "rgba(255, 255, 255, 0.24)",
                                  color: "var(--accent-on-primary)",
                                }
                              : {
                                  backgroundColor: "var(--accent-soft)",
                                  color: "var(--accent-text)",
                                  boxShadow: "0 0 10px var(--accent-ring)",
                                }
                          }
                          className="rounded-full px-1.5 py-[1px] text-[9px] font-black uppercase tracking-wider"
                        >
                          {lang === "en" ? "New" : "Nuevo"}
                        </motion.span>
                      </span>
                    </button>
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
                ) : (
                  <motion.div
                    key={`tab-missions-${lang}`}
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
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}