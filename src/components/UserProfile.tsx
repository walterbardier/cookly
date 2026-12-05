import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Repeat2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { CATEGORIES } from '../data/mockData';
import type { Recipe } from '../data/mockData';
import RecipeModal from './RecipeModal';
import FramedAvatar from './FramedAvatar';
import ProfileBadgesShowcase from './ProfileBadgesShowcase';
import { useLanguage } from '../context/LanguageContext';
import { useTheme, ThemeMode } from '../context/ThemeContext';
import { useLikes } from '../context/LikesContext';
import { translations } from '../utils/translations';
import {
  getProfileShareUrl,
  setProfileUrl,
  clearDeepLinkFromUrl,
} from '../utils/shareLinks';

const iosEase = [0.22, 1, 0.36, 1] as const;
const iosSoftSpring = {
  type: 'spring',
  stiffness: 340,
  damping: 32,
  mass: 0.9,
} as const;
const iosSwitchSpring = {
  type: 'spring',
  stiffness: 420,
  damping: 29,
  mass: 0.85,
} as const;
const smoothFadeTransition = { duration: 0.18, ease: iosEase } as const;
const MAX_EQUIPPED_BADGES = 3;

type UserFeedPostItem = {
  id: string;
  kind: 'post';
  content: string;
  created_at: string;
  actor_name: string;
  actor_username: string;
  actor_avatar: string | null;
};

type UserFeedRepostItem = {
  id: string;
  kind: 'repost';
  quote_text: string | null;
  created_at: string;
  actor_name: string;
  actor_username: string;
  actor_avatar: string | null;
  recipe: Recipe;
};

type UserFeedEntry = UserFeedPostItem | UserFeedRepostItem;

function parseEquippedBadges(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of raw) {
    if (typeof item === 'string' && item.trim() && !seen.has(item)) {
      seen.add(item);
      result.push(item);
      if (result.length >= MAX_EQUIPPED_BADGES) break;
    }
  }

  return result;
}

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function getCategoryTagStyle(
  cat: { color: string; bgColor: string },
  mode: ThemeMode
) {
  if (mode === 'dark') {
    return {
      backgroundColor: `${cat.color}26`,
      borderColor: `${cat.color}55`,
      color: cat.color,
    };
  }

  return {
    backgroundColor: cat.bgColor,
    borderColor: `${cat.color}33`,
    color: cat.color,
  };
}

function formatEntryTime(dateStr: string, lang: 'es' | 'en'): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString(lang === 'en' ? 'en-US' : 'es-AR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }

  return date.toLocaleDateString(lang === 'en' ? 'en-US' : 'es-AR', {
    day: 'numeric',
    month: 'short',
  });
}

function UserProfileSkeletonContent({ mode }: { mode: ThemeMode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header
        style={{
          backgroundColor:
            mode === 'dark'
              ? 'rgba(14, 14, 17, 0.9)'
              : 'rgba(242, 242, 247, 0.9)',
          WebkitMaskImage:
            'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.94) 64%, rgba(0,0,0,0) 100%)',
          maskImage:
            'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.94) 64%, rgba(0,0,0,0) 100%)',
        }}
        className="sticky top-0 z-30 flex select-none items-center justify-between px-5 pb-7 pt-[calc(env(safe-area-inset-top,44px)+12px)] backdrop-blur-[20px] backdrop-saturate-[180%] lg:mx-auto lg:w-full lg:max-w-5xl lg:px-8 lg:pb-5 lg:pt-6"
      >
        <div
          style={{ backgroundColor: 'var(--bg-pill)' }}
          className="h-6 w-36 animate-pulse rounded-full"
        />
        <div className="flex items-center gap-2">
          <div
            style={{ backgroundColor: 'var(--bg-pill)' }}
            className="h-10 w-24 animate-pulse rounded-full"
          />
          <div
            style={{ backgroundColor: 'var(--bg-pill)' }}
            className="h-10 w-10 animate-pulse rounded-full"
          />
        </div>
      </header>

      <div className="mx-auto w-full max-w-[520px] px-4 pt-1 lg:max-w-5xl lg:px-8 lg:pt-2">
        <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
          <div className="lg:col-span-5">
            <div
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="mb-4 overflow-hidden rounded-[32px] border shadow-[0_8px_24px_rgba(0,0,0,0.04)]"
            >
              <div
                style={{ backgroundColor: 'var(--bg-pill)' }}
                className="h-[135px] w-full animate-pulse"
              />

              <div className="px-5 pb-6 text-center">
                <div className="relative z-[2] -mt-[46px] mb-3 flex justify-center">
                  <div
                    style={{
                      backgroundColor: 'var(--bg-pill)',
                      borderColor: 'var(--bg-surface)',
                    }}
                    className="h-[84px] w-[84px] animate-pulse rounded-full border-4 shadow-[0_8px_20px_rgba(0,0,0,0.12)]"
                  />
                </div>

                <div className="flex flex-col items-center">
                  <div
                    style={{ backgroundColor: 'var(--bg-pill)' }}
                    className="mb-2 h-6 w-40 animate-pulse rounded-full"
                  />
                  <div
                    style={{ backgroundColor: 'var(--bg-pill)' }}
                    className="mb-3 h-4 w-24 animate-pulse rounded-full"
                  />
                  <div
                    style={{ backgroundColor: 'var(--bg-pill)' }}
                    className="mb-1.5 h-3.5 w-60 animate-pulse rounded-full"
                  />
                  <div
                    style={{ backgroundColor: 'var(--bg-pill)' }}
                    className="mb-4 h-3.5 w-44 animate-pulse rounded-full"
                  />
                </div>

                <div
                  style={{ backgroundColor: 'var(--bg-pill)' }}
                  className="mb-4 h-11 w-full animate-pulse rounded-[20px]"
                />

                <div className="grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border-subtle)',
                      }}
                      className="flex flex-col items-center rounded-[18px] border px-1 py-2.5"
                    >
                      <div
                        style={{ backgroundColor: 'var(--bg-pill)' }}
                        className="h-5 w-8 animate-pulse rounded-full"
                      />
                      <div
                        style={{ backgroundColor: 'var(--bg-pill)' }}
                        className="mt-1.5 h-3 w-14 animate-pulse rounded-full"
                      />
                    </div>
                  ))}
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
                  {[24, 28, 22].map((w, idx) => (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: 'var(--bg-pill)',
                        width: `${w * 4}px`,
                      }}
                      className="h-7 animate-pulse rounded-full"
                    />
                  ))}
                </div>
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="mb-4 rounded-[32px] border p-5 shadow-[0_8px_24px_rgba(0,0,0,0.04)] lg:mb-0"
            >
              <div
                style={{ backgroundColor: 'var(--bg-pill)' }}
                className="mb-3 h-3 w-20 animate-pulse rounded-full"
              />
              <div className="flex flex-wrap gap-2">
                {[24, 28, 20, 24].map((w, idx) => (
                  <div
                    key={idx}
                    style={{
                      backgroundColor: 'var(--bg-pill)',
                      width: `${w * 4}px`,
                    }}
                    className="h-8 animate-pulse rounded-[20px]"
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div
              style={{ backgroundColor: 'var(--bg-pill)' }}
              className="mb-3 h-11 w-full animate-pulse rounded-full"
            />
            <div className="flex flex-col gap-3">
              {[0, 1, 2].map((index) => (
                <div
                  key={index}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="h-24 w-full animate-pulse rounded-[22px] border"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

type Props = {
  userId: string;
  onClose: () => void;
};

export default function UserProfile({ userId, onClose }: Props) {
  const { user: currentUser } = useAuth();
  const currentUserId = currentUser?.id ?? null;
  const { language } = useLanguage();
  const { mode } = useTheme();
  const t = translations[language];
  const lang: 'es' | 'en' = language === 'en' ? 'en' : 'es';

  const [profile, setProfile] = useState<any>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [feedPosts, setFeedPosts] = useState<UserFeedPostItem[]>([]);
  const [feedReposts, setFeedReposts] = useState<UserFeedRepostItem[]>([]);
  const [activeSection, setActiveSection] = useState<'feed' | 'recipes'>('feed');
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [openRecipe, setOpenRecipe] = useState<Recipe | null>(null);
  const [toast, setToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const { initializeLikes } = useLikes();
  const initializeLikesRef = useRef(initializeLikes);
  initializeLikesRef.current = initializeLikes;

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const equippedBadges = useMemo(
    () => parseEquippedBadges(profile?.equipped_badges),
    [profile?.equipped_badges]
  );

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPosition = body.style.position;
    const prevBodyWidth = body.style.width;
    const prevBodyTop = body.style.top;
    const scrollYPos = window.scrollY;

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.width = '100%';
    body.style.top = `-${scrollYPos}px`;

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.position = prevBodyPosition;
      body.style.width = prevBodyWidth;
      body.style.top = prevBodyTop;
      window.scrollTo(0, scrollYPos);
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    async function loadUserProfile() {
      setLoading(true);
      try {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select(
            'id, name, username, bio, avatar, banner, interests, equipped_frame_id, equipped_badges'
          )
          .eq('id', userId)
          .single();

        if (profileError) throw profileError;
        if (!active) return;

        setProfile(profileData);

        if (profileData?.username) {
          setProfileUrl(profileData.username);
        }

        const actorName =
          profileData?.name || profileData?.username || 'Usuario';
        const actorHandle = profileData?.username || 'usuario';
        const actorAvatar = profileData?.avatar || null;

        const { data: recipeData, error: recipeError } = await supabase
          .from('recipes')
          .select(`
            *,
            author:profiles!recipes_author_id_fkey(
              id,
              username,
              name,
              avatar
            )
          `)
          .eq('author_id', userId)
          .neq('is_public', false)
          .order('created_at', { ascending: false });

        if (!active) return;

        const safeRecipes = !recipeError && recipeData ? recipeData : [];
        setRecipes(safeRecipes);
        initializeLikesRef.current(safeRecipes);

        let mappedPosts: UserFeedPostItem[] = [];
        try {
          const { data: postsRows, error: postsErr } = await supabase
            .from('feed_posts')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

          if (!postsErr && Array.isArray(postsRows)) {
            mappedPosts = postsRows.map((p: any) => ({
              id: p.id,
              kind: 'post',
              content: p.content,
              created_at: p.created_at,
              actor_name: actorName,
              actor_username: actorHandle,
              actor_avatar: actorAvatar,
            }));
          }
        } catch {}

        let mappedReposts: UserFeedRepostItem[] = [];
        try {
          const { data: repostsRows, error: repostsErr } = await supabase
            .from('recipe_reposts')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

          if (!repostsErr && Array.isArray(repostsRows)) {
            const missingIds = repostsRows
              .map((r: any) => r.recipe_id)
              .filter(
                (rid: any) =>
                  rid &&
                  !safeRecipes.some((sr) => String(sr.id) === String(rid))
              );

            const extraRecipesMap = new Map<string, Recipe>();
            if (missingIds.length > 0) {
              const { data: extraRecipes } = await supabase
                .from('recipes')
                .select(`
                  *,
                  author:profiles!recipes_author_id_fkey(
                    id,
                    username,
                    name,
                    avatar
                  )
                `)
                .in('id', missingIds)
                .neq('is_public', false);

              (extraRecipes || []).forEach((rec: any) => {
                extraRecipesMap.set(String(rec.id), rec);
              });
            }

            mappedReposts = repostsRows
              .map((r: any) => {
                const matched =
                  safeRecipes.find(
                    (sr) => String(sr.id) === String(r.recipe_id)
                  ) || extraRecipesMap.get(String(r.recipe_id));
                if (!matched) return null;
                return {
                  id: r.id,
                  kind: 'repost' as const,
                  quote_text: r.quote_text || null,
                  created_at: r.created_at,
                  actor_name: actorName,
                  actor_username: actorHandle,
                  actor_avatar: actorAvatar,
                  recipe: matched,
                };
              })
              .filter(Boolean) as UserFeedRepostItem[];
          }
        } catch {}

        if (!active) return;

        setFeedPosts(mappedPosts);
        setFeedReposts(mappedReposts);

        const { count: followersTotal } = await supabase
          .from('follows')
          .select('*', { count: 'exact', head: true })
          .eq('following_id', userId);
        if (!active) return;
        setFollowersCount(followersTotal || 0);

        const { count: followingTotal } = await supabase
          .from('follows')
          .select('*', { count: 'exact', head: true })
          .eq('follower_id', userId);
        if (!active) return;
        setFollowingCount(followingTotal || 0);

        if (currentUserId && currentUserId !== userId) {
          const { data: followCheck } = await supabase
            .from('follows')
            .select('*')
            .eq('follower_id', currentUserId)
            .eq('following_id', userId)
            .maybeSingle();

          if (!active) return;
          setIsFollowing(!!followCheck);
        }
      } catch (err) {
        console.error('Error cargando perfil de usuario:', err);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadUserProfile();

    return () => {
      active = false;
      clearDeepLinkFromUrl();
    };
  }, [userId, currentUserId]);

  const combinedFeedEntries = useMemo<UserFeedEntry[]>(() => {
    return [...feedPosts, ...feedReposts].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [feedPosts, feedReposts]);

  const handleCloseProfile = () => {
    clearDeepLinkFromUrl();
    onCloseRef.current();
  };

  const showTemporaryToast = (message: string) => {
    setToastMessage(message);
    setToast(true);
    window.setTimeout(() => setToast(false), 1600);
  };

  const handleShareProfile = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!profile?.username) return;

    const shareUrl = getProfileShareUrl(profile.username);
    const cleanHandle = `@${String(profile.username).replace(/^@/, '')}`;
    const shareText =
      language === 'en'
        ? `Check out ${cleanHandle}'s recipes on Cookly`
        : `Mirá las recetas de ${cleanHandle} en Cookly`;

    try {
      if (isIosDevice() && typeof navigator.share === 'function') {
        await navigator.share({
          title: profile.name || cleanHandle,
          text: shareText,
          url: shareUrl,
        });
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showTemporaryToast(
          language === 'en' ? 'Profile link copied' : 'Enlace del perfil copiado'
        );
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showTemporaryToast(
          language === 'en' ? 'Profile link copied' : 'Enlace del perfil copiado'
        );
      }
    }
  };

  const toggleFollow = async () => {
    if (!currentUserId || currentUserId === userId) return;

    if (isFollowing) {
      await supabase
        .from('follows')
        .delete()
        .eq('follower_id', currentUserId)
        .eq('following_id', userId);

      setIsFollowing(false);
      setFollowersCount((prev) => Math.max(0, prev - 1));
    } else {
      await supabase.from('follows').insert({
        follower_id: currentUserId,
        following_id: userId,
      });

      setIsFollowing(true);
      setFollowersCount((prev) => prev + 1);
    }
  };

  const shareLabel =
    (t.profile as any)?.share || (language === 'en' ? 'Share' : 'Compartir');

  const hasInterests =
    Array.isArray(profile?.interests) && profile.interests.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={smoothFadeTransition}
      style={{
        backgroundColor: 'var(--bg-app)',
        color: 'var(--text-primary)',
      }}
      className="fixed inset-0 z-[100] flex h-dvh w-screen select-none flex-col overflow-y-auto overscroll-none pb-12 transition-colors duration-300 lg:pb-16"
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.95 }}
            transition={{ duration: 0.25, ease: iosEase }}
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
            }}
            className="fixed left-1/2 top-12 z-[99999] -translate-x-1/2 rounded-full border px-5 py-3 text-xs font-extrabold shadow-[0_12px_30px_rgba(0,0,0,0.14)] backdrop-blur-2xl"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <UserProfileSkeletonContent mode={mode} />
      ) : !profile ? (
        <div className="flex-1" />
      ) : (
        <div className="flex flex-1 flex-col">
          <header
            style={{
              backgroundColor:
                mode === 'dark'
                  ? 'rgba(14, 14, 17, 0.9)'
                  : 'rgba(242, 242, 247, 0.9)',
              WebkitMaskImage:
                'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.94) 64%, rgba(0,0,0,0) 100%)',
              maskImage:
                'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.94) 64%, rgba(0,0,0,0) 100%)',
            }}
            className="sticky top-0 z-30 flex select-none items-center justify-between px-5 pb-7 pt-[calc(env(safe-area-inset-top,44px)+12px)] backdrop-blur-[20px] backdrop-saturate-[180%] lg:mx-auto lg:w-full lg:max-w-5xl lg:px-8 lg:pb-5 lg:pt-6"
          >
            <h2 className="m-0 text-[22px] font-extrabold tracking-[-0.4px] lg:text-[28px]">
              {profile.name}
            </h2>

            <div className="flex items-center gap-2">
              {profile.username && (
                <motion.button
                  type="button"
                  aria-label={shareLabel}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={handleShareProfile}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="flex h-10 cursor-pointer select-none items-center gap-1.5 rounded-full border px-3.5 text-xs font-extrabold shadow-[0_2px_8px_rgba(0,0,0,0.06)] transition-opacity hover:opacity-85"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                    <polyline points="16 6 12 2 8 6" />
                    <line x1="12" y1="2" x2="12" y2="15" />
                  </svg>
                  <span>{shareLabel}</span>
                </motion.button>
              )}

              <motion.button
                type="button"
                aria-label="Cerrar"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.92 }}
                onClick={handleCloseProfile}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  borderColor: 'var(--border-subtle)',
                }}
                className="flex h-10 w-10 cursor-pointer select-none items-center justify-center rounded-full border text-sm font-extrabold shadow-[0_2px_8px_rgba(0,0,0,0.06)] transition-opacity hover:opacity-85"
              >
                ✕
              </motion.button>
            </div>
          </header>

          <div className="mx-auto w-full max-w-[520px] px-4 pt-1 lg:max-w-5xl lg:px-8 lg:pt-2">
            <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
              <div className="lg:col-span-5">
                <div
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="mb-4 overflow-hidden rounded-[32px] border shadow-[0_8px_24px_rgba(0,0,0,0.04)]"
                >
                  <div
                    style={{
                      background: profile.banner
                        ? `url(${profile.banner}) center/cover no-repeat`
                        : 'var(--accent-gradient)',
                    }}
                    className="relative h-[135px] w-full"
                  >
                    <div className="absolute bottom-0 left-0 right-0 h-6 bg-gradient-to-t from-black/15 to-transparent" />
                  </div>

                  <div className="px-5 pb-6 text-center">
                    <div className="relative z-[2] -mt-[46px] mb-3 flex justify-center">
                      <FramedAvatar
                        frameId={profile.equipped_frame_id}
                        src={profile.avatar}
                        alt={profile.name || 'Usuario'}
                        size={84}
                      />
                    </div>

                    <h1 className="m-0 mb-0.5 text-[22px] font-extrabold tracking-[-0.4px]">
                      {profile.name}
                    </h1>
                    <p
                      style={{ color: 'var(--text-muted)' }}
                      className="m-0 mb-2 text-[13px] font-semibold"
                    >
                      @{profile.username}
                    </p>
                    {profile.bio && (
                      <p
                        style={{ color: 'var(--text-secondary)' }}
                        className="mx-auto mb-4 max-w-[300px] text-[13px] leading-[1.5]"
                      >
                        {profile.bio}
                      </p>
                    )}

                    {currentUserId && currentUserId !== userId && (
                      <motion.button
                        type="button"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={toggleFollow}
                        style={
                          isFollowing
                            ? {
                                backgroundColor: 'var(--bg-pill)',
                                color: 'var(--text-primary)',
                              }
                            : {
                                background: 'var(--accent-gradient)',
                                color: 'var(--accent-on-primary)',
                                boxShadow: '0 4px 14px var(--accent-ring)',
                              }
                        }
                        className="mb-4 w-full cursor-pointer select-none rounded-[20px] border-none py-3 text-[14px] font-extrabold transition-all duration-200 hover:brightness-105"
                      >
                        {isFollowing ? t.friends.following : t.friends.follow}
                      </motion.button>
                    )}

                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { value: recipes.length, label: t.profile.recipesCount },
                        { value: followersCount, label: t.profile.followers },
                        { value: followingCount, label: t.profile.following },
                      ].map((stat) => (
                        <div
                          key={stat.label}
                          style={{
                            backgroundColor: 'var(--bg-subtle)',
                            borderColor: 'var(--border-subtle)',
                          }}
                          className="rounded-[18px] border px-1 py-2.5 text-center shadow-[0_2px_8px_rgba(0,0,0,0.03)] transition-transform duration-200 hover:-translate-y-0.5"
                        >
                          <div className="text-[18px] font-extrabold">
                            {stat.value}
                          </div>
                          <div
                            style={{ color: 'var(--text-muted)' }}
                            className="mt-0.5 text-[11px] font-semibold"
                          >
                            {stat.label}
                          </div>
                        </div>
                      ))}
                    </div>

                    <ProfileBadgesShowcase
                      badgeIds={equippedBadges}
                      lang={lang}
                      maxBadges={MAX_EQUIPPED_BADGES}
                      className="mt-3.5"
                    />
                  </div>
                </div>

                {hasInterests && (
                  <div
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="mb-4 rounded-[32px] border p-5 shadow-[0_8px_24px_rgba(0,0,0,0.04)] lg:mb-0"
                  >
                    <p
                      style={{ color: 'var(--text-muted)' }}
                      className="mb-3 mt-0 text-xs font-extrabold uppercase tracking-[0.5px]"
                    >
                      {t.profile.interests}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {profile.interests.map((catId: string) => {
                        const cat = CATEGORIES.find((c) => c.id === catId);
                        if (!cat) return null;
                        const tagStyle = getCategoryTagStyle(cat, mode);
                        return (
                          <div
                            key={cat.id}
                            style={{
                              backgroundColor: tagStyle.backgroundColor,
                              borderColor: tagStyle.borderColor,
                            }}
                            className="flex items-center gap-1.5 rounded-[20px] border-[1.5px] px-3 py-1.5 transition-all duration-200 hover:-translate-y-0.5"
                          >
                            <span>{cat.emoji}</span>
                            <span
                              style={{ color: tagStyle.color }}
                              className="text-xs font-bold"
                            >
                              {cat.name[language]}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="lg:col-span-7">
                <div
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="relative mb-3 flex rounded-full border p-[5px] shadow-[0_4px_14px_rgba(0,0,0,0.06)]"
                >
                  <button
                    type="button"
                    onClick={() => setActiveSection('feed')}
                    style={{
                      color:
                        activeSection === 'feed'
                          ? 'var(--accent-on-primary)'
                          : 'var(--text-muted)',
                    }}
                    className="relative z-[1] flex-1 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold"
                  >
                    {activeSection === 'feed' && (
                      <motion.div
                        layoutId="user-profile-active-pill"
                        transition={iosSwitchSpring}
                        style={{
                          background: 'var(--accent-gradient)',
                          boxShadow: '0 4px 12px var(--accent-ring)',
                        }}
                        className="absolute inset-0 -z-[1] rounded-full"
                      />
                    )}
                    <span>Feed</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSection('recipes')}
                    style={{
                      color:
                        activeSection === 'recipes'
                          ? 'var(--accent-on-primary)'
                          : 'var(--text-muted)',
                    }}
                    className="relative z-[1] flex-1 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold"
                  >
                    {activeSection === 'recipes' && (
                      <motion.div
                        layoutId="user-profile-active-pill"
                        transition={iosSwitchSpring}
                        style={{
                          background: 'var(--accent-gradient)',
                          boxShadow: '0 4px 12px var(--accent-ring)',
                        }}
                        className="absolute inset-0 -z-[1] rounded-full"
                      />
                    )}
                    {/* <span>👨‍🍳 </span> */}
                    <span>{t.profile.publicRecipes}</span>
                  </button>
                </div>

                {activeSection === 'feed' ? (
                  <div>
                    {combinedFeedEntries.length === 0 ? (
                      <div className="py-12 text-center">
                        <p className="m-0 text-sm font-extrabold">
                          {lang === 'en'
                            ? 'Nothing in feed yet'
                            : 'Todavía no hay publicaciones en su feed'}
                        </p>
                        <p
                          style={{ color: 'var(--text-muted)' }}
                          className="m-0 mt-1 text-xs font-medium"
                        >
                          {lang === 'en'
                            ? 'Posts and reposts will appear here'
                            : 'Sus posts y reposts aparecerán acá'}
                        </p>
                      </div>
                    ) : (
                      <div
                        style={{ borderColor: 'var(--border-subtle)' }}
                        className="divide-y divide-[var(--border-subtle)]"
                      >
                        {combinedFeedEntries.map((entry) => (
                          <motion.article
                            key={entry.id}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={iosSoftSpring}
                            className="py-4"
                          >
                            {entry.kind === 'repost' && (
                              <div
                                style={{ color: 'var(--text-muted)' }}
                                className="mb-1.5 flex items-center gap-1.5 pl-11 text-xs font-bold"
                              >
                                <Repeat2 size={14} strokeWidth={2.3} />
                                <span>
                                  {lang === 'en' ? 'Reposted' : 'Reposteó'}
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
                                    backgroundColor: 'var(--bg-pill)',
                                    color: 'var(--text-secondary)',
                                  }}
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-black"
                                >
                                  {entry.actor_name
                                    .slice(0, 1)
                                    .toUpperCase()}
                                </div>
                              )}

                              <div className="min-w-0 flex-1">
                                <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
                                  <span className="truncate font-extrabold">
                                    {entry.actor_name}
                                  </span>
                                  <span
                                    style={{ color: 'var(--text-muted)' }}
                                    className="truncate text-xs font-semibold"
                                  >
                                    @{entry.actor_username}
                                  </span>
                                  <span
                                    style={{ color: 'var(--text-muted)' }}
                                    className="text-xs"
                                  >
                                    ·
                                  </span>
                                  <span
                                    style={{ color: 'var(--text-muted)' }}
                                    className="shrink-0 text-xs font-medium"
                                  >
                                    {formatEntryTime(entry.created_at, lang)}
                                  </span>
                                </div>

                                {entry.kind === 'post' ? (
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
                                        backgroundColor: 'var(--bg-surface)',
                                        borderColor: 'var(--border-subtle)',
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
                                              color: 'var(--text-secondary)',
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
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mb-5 lg:mb-0">
                    {recipes.length === 0 ? (
                      <div
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                        }}
                        className="rounded-[32px] border py-10 text-center"
                      >
                        <p className="m-0 text-sm font-bold">
                          {lang === 'en'
                            ? 'No public recipes'
                            : 'Sin recetas públicas'}
                        </p>
                        <p
                          style={{ color: 'var(--text-muted)' }}
                          className="mt-0.5 text-xs"
                        >
                          {lang === 'en'
                            ? "This user hasn't shared recipes yet."
                            : 'Este usuario aún no ha compartido recetas.'}
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-[2px] overflow-hidden rounded-[24px] shadow-[0_8px_24px_rgba(0,0,0,0.04)] lg:flex-col lg:gap-3 lg:overflow-visible lg:rounded-none lg:shadow-none">
                        {recipes.map((recipe, index) => {
                          const isFirst = index === 0;
                          const isLast = index === recipes.length - 1;
                          const isSingle = recipes.length === 1;

                          const itemRadiusClass = isSingle
                            ? 'rounded-[24px]'
                            : isFirst
                              ? 'rounded-t-[24px] rounded-b-[6px] lg:rounded-[24px]'
                              : isLast
                                ? 'rounded-t-[6px] rounded-b-[24px] lg:rounded-[24px]'
                                : 'rounded-[6px] lg:rounded-[24px]';

                          return (
                            <motion.button
                              key={recipe.id}
                              type="button"
                              whileHover={{ x: 2 }}
                              whileTap={{ scale: 0.985 }}
                              onClick={() => setOpenRecipe(recipe)}
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--text-primary)',
                                borderColor: 'var(--border-subtle)',
                              }}
                              className={`group flex w-full cursor-pointer select-none items-center gap-3.5 border-none p-3 text-left transition-colors duration-200 lg:border lg:shadow-[0_6px_20px_rgba(0,0,0,0.04)] ${itemRadiusClass}`}
                            >
                              <div
                                style={{ backgroundColor: 'var(--bg-pill)' }}
                                className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[14px]"
                              >
                                <img
                                  src={recipe.image}
                                  alt={recipe.title}
                                  draggable={false}
                                  onContextMenu={(e) => e.preventDefault()}
                                  className="pointer-events-none h-full w-full select-none object-cover transition-transform duration-200 ease-out group-hover:scale-105"
                                />
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="m-0 truncate text-[15px] font-extrabold">
                                  {recipe.title}
                                </p>
                                {recipe.description && (
                                  <p
                                    style={{ color: 'var(--text-muted)' }}
                                    className="m-0 mt-0.5 line-clamp-1 text-xs font-medium"
                                  >
                                    {recipe.description}
                                  </p>
                                )}
                              </div>

                              <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="var(--text-muted)"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                              >
                                <polyline points="9 18 15 12 9 6" />
                              </svg>
                            </motion.button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <AnimatePresence>
        {openRecipe && (
          <RecipeModal
            recipe={openRecipe}
            onClose={() => {
              setOpenRecipe(null);
              if (profile?.username) {
                setProfileUrl(profile.username);
              }
            }}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}