import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Trophy } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { translations } from '../utils/translations';
import { getFrameDefinition, getFrameName, FrameId } from '../data/profileFrames';
import { getBadgeById } from '../data/profileBadges';
import UserProfile from './UserProfile';
import CommentsModal from './CommentsModal';

const iosEase = [0.22, 1, 0.36, 1] as const;

const topFadeMask =
  'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 52%, rgba(0,0,0,0) 100%)';

type Props = {
  onClose: () => void;
  onOpenPatchNote?: (patchId?: string) => void;
};

function parseRewardPatchId(patchId?: string | null): {
  kind: 'frame' | 'badge';
  id: string;
} | null {
  if (!patchId || !patchId.startsWith('reward:')) return null;
  const parts = patchId.split(':');
  if (parts.length < 3) return null;
  const kind = parts[1];
  const id = parts.slice(2).join(':');
  if (kind === 'frame' || kind === 'badge') {
    return { kind, id };
  }
  return null;
}

export default function NotificationsModal({ onClose, onOpenPatchNote }: Props) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { mode } = useTheme();
  const lang: 'es' | 'en' = language === 'en' ? 'en' : 'es';
  const t = translations[language].notifications;

  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [openCommentsRecipe, setOpenCommentsRecipe] = useState<any | null>(null);

  const sheetRef = useRef<HTMLDivElement>(null);
  const touchStartYRef = useRef<number | null>(null);

  // Bloquear scroll del Home atrás mientras está abierto el modal
  useEffect(() => {
    const scrollY = window.scrollY;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyPosition = document.body.style.position;
    const prevBodyTop = document.body.style.top;
    const prevBodyWidth = document.body.style.width;

    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.position = prevBodyPosition;
      document.body.style.top = prevBodyTop;
      document.body.style.width = prevBodyWidth;
      window.scrollTo(0, scrollY);
    };
  }, []);

  // Evitar que al deslizar hacia abajo estando ya arriba del todo se tire el sheet o se pase del límite
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length > 0) {
      touchStartYRef.current = e.touches[0].clientY;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const el = sheetRef.current;
    if (!el || touchStartYRef.current === null || e.touches.length === 0) return;

    const currentY = e.touches[0].clientY;
    const deltaY = currentY - touchStartYRef.current;

    if (el.scrollTop <= 0 && deltaY > 0) {
      el.scrollTop = 0;
      if (e.cancelable) {
        e.preventDefault();
      }
    }
  };

  const handleTouchEnd = () => {
    touchStartYRef.current = null;
  };

  useEffect(() => {
    if (!user) return;
    const userId = user.id;

    async function fetchNotifications() {
      try {
        const { data, error } = await supabase
          .from('notifications')
          .select(`
            *,
            sender:profiles!notifications_sender_id_fkey(
              id,
              name,
              username,
              avatar
            ),
            recipe:recipes(
              id,
              title,
              image,
              category,
              description,
              author_id,
              author:profiles!recipes_author_id_fkey(
                id,
                username,
                name,
                avatar
              )
            )
          `)
          .eq('recipient_id', userId)
          .order('created_at', { ascending: false });

        if (error) throw error;
        setNotifications(data || []);

        await supabase
          .from('notifications')
          .update({ read: true })
          .eq('recipient_id', userId)
          .eq('read', false);
      } catch (err) {
        console.error('Error cargando notificaciones:', err);
      } finally {
        setLoading(false);
      }
    }

    fetchNotifications();
  }, [user]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: iosEase }}
      onClick={onClose}
      className="fixed inset-0 z-[100] flex touch-none select-none items-end justify-center overscroll-none bg-black/45 backdrop-blur-md sm:items-center sm:p-4"
    >
      <motion.div
        ref={sheetRef}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        initial={{ y: '100%', scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: '100%', scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.9 }}
        style={{
          backgroundColor: 'var(--bg-subtle)',
          color: 'var(--text-primary)',
        }}
        className="max-h-[86vh] w-full max-w-[460px] touch-pan-y select-none overflow-y-auto overscroll-none rounded-t-[34px] shadow-[0_24px_64px_rgba(0,0,0,0.22)] sm:rounded-[34px] [-webkit-overflow-scrolling:auto]"
      >
        {/* Header Sticky iOS 26 con degradé y blur debajo del título y botón cerrar */}
        <div className="sticky top-0 z-20 rounded-t-[34px] px-5 pb-6 pt-3">
          <div
            aria-hidden="true"
            style={{
              backgroundColor:
                mode === 'dark'
                  ? 'rgba(24, 24, 30, 0.92)'
                  : 'rgba(247, 247, 250, 0.92)',
              WebkitMaskImage: topFadeMask,
              maskImage: topFadeMask,
            }}
            className="pointer-events-none absolute inset-0 -z-[1] rounded-t-[34px] backdrop-blur-2xl backdrop-saturate-[180%]"
          />

          <div className="relative z-10 mx-auto mb-2.5 h-1 w-9 rounded-full bg-black/15 sm:hidden" />

          <div className="relative z-10 flex items-center justify-between">
            <h2 className="m-0 text-[20px] font-black tracking-[-0.35px]">
              {t.title}
            </h2>

            <motion.button
              type="button"
              aria-label="Close"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.9 }}
              onClick={onClose}
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                borderColor: 'var(--border-subtle)',
              }}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border shadow-md backdrop-blur-xl transition-opacity duration-200 hover:opacity-90"
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </motion.button>
          </div>
        </div>

        <div className="px-5 pt-1.5 pb-8">
          {loading ? (
            <div className="flex select-none flex-col items-center justify-center gap-3 py-14">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 0.95, ease: 'linear' }}
                style={{
                  borderColor: 'var(--accent-soft)',
                  borderTopColor: 'var(--accent-primary)',
                }}
                className="h-8 w-8 rounded-full border-[3px]"
              />
            </div>
          ) : notifications.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.26, ease: iosEase }}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="flex flex-col items-center justify-center rounded-[24px] border px-6 py-12 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
            >
              <div
                style={{ backgroundColor: 'var(--bg-pill)' }}
                className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-full text-2xl"
              >
                🔔
              </div>
              <p className="m-0 text-sm font-extrabold">{t.emptyTitle}</p>
              <p
                style={{ color: 'var(--text-muted)' }}
                className="m-0 mt-1 text-xs font-medium"
              >
                {t.emptySubtitle}
              </p>
            </motion.div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {notifications.map((notif, index) => {
                const isComment = notif.type === 'comment';
                const isPatchNote = notif.type === 'patch_note';
                const isRewardUnlocked = notif.type === 'reward_unlocked';
                const isSystemCard = isPatchNote || isRewardUnlocked;
                const isUnread = !notif.read;

                const rewardParsed = isRewardUnlocked
                  ? parseRewardPatchId(notif.patch_id)
                  : null;

                let rewardTitle =
                  lang === 'en'
                    ? 'Reward unlocked'
                    : 'Recompensa desbloqueada';
                let rewardSubtitle =
                  lang === 'en'
                    ? 'You claimed a new reward.'
                    : 'Reclamaste una nueva recompensa.';
                let rewardAccent = 'var(--accent-primary)';
                let rewardBadgeEmoji: string | null = null;

                if (rewardParsed?.kind === 'frame') {
                  const frameDef = getFrameDefinition(rewardParsed.id as FrameId);
                  const frameName = getFrameName(frameDef, lang);
                  rewardAccent = frameDef?.color || 'var(--accent-primary)';
                  rewardTitle =
                    lang === 'en'
                      ? `Unlocked frame: ${frameName}`
                      : `Marco desbloqueado: ${frameName}`;
                  rewardSubtitle =
                    lang === 'en'
                      ? `Profile frame "${frameName}" added to your collection.`
                      : `Marco de perfil "${frameName}" disponible en tu colección.`;
                } else if (rewardParsed?.kind === 'badge') {
                  const badgeDef = getBadgeById(rewardParsed.id);
                  if (badgeDef) {
                    rewardAccent = badgeDef.accentColor;
                    rewardBadgeEmoji = badgeDef.emoji;
                    rewardTitle =
                      lang === 'en'
                        ? `Unlocked badge: ${badgeDef.badgeName.en}`
                        : `Insignia desbloqueada: ${badgeDef.badgeName.es}`;
                    rewardSubtitle = badgeDef.badgeDescription[lang];
                  }
                }

                const followBadgeBg =
                  mode === 'dark' ? '#27272A' : 'var(--text-primary)';

                return (
                  <motion.div
                    key={notif.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.26,
                      ease: iosEase,
                      delay: Math.min(index * 0.035, 0.18),
                    }}
                    whileHover={{ y: -1.5 }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => {
                      if (isPatchNote) {
                        onOpenPatchNote?.(notif.patch_id);
                      } else if (isRewardUnlocked) {
                        onOpenPatchNote?.();
                      } else if (isComment && notif.recipe) {
                        setOpenCommentsRecipe(notif.recipe);
                      } else if (notif.sender?.id) {
                        setSelectedUserId(notif.sender.id);
                      }
                    }}
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: isRewardUnlocked
                        ? rewardAccent
                        : isUnread
                        ? 'var(--accent-primary)'
                        : 'var(--border-subtle)',
                      boxShadow: isRewardUnlocked
                        ? `0 6px 20px ${rewardAccent}24`
                        : '0 2px 10px rgba(0,0,0,0.025)',
                    }}
                    className="flex cursor-pointer items-center gap-3 rounded-[22px] border p-3 transition-all duration-200"
                  >
                    <div className="relative h-12 w-12 shrink-0">
                      {isRewardUnlocked ? (
                        <div
                          style={{
                            backgroundColor: `${rewardAccent}22`,
                            color: rewardAccent,
                          }}
                          className="flex h-full w-full items-center justify-center rounded-full text-xl ring-2 ring-white/20"
                        >
                          {rewardBadgeEmoji ? (
                            <span>{rewardBadgeEmoji}</span>
                          ) : (
                            <Trophy size={20} strokeWidth={2.4} />
                          )}
                        </div>
                      ) : isPatchNote ? (
                        <div
                          style={{
                            backgroundColor:
                              mode === 'dark' ? '#27272A' : 'var(--accent-soft)',
                            color:
                              mode === 'dark'
                                ? '#FFFFFF'
                                : 'var(--accent-text)',
                          }}
                          className="flex h-full w-full items-center justify-center rounded-full ring-2 ring-white/20"
                        >
                          <Sparkles size={20} />
                        </div>
                      ) : (
                        <img
                          src={
                            notif.sender?.avatar ||
                            'https://via.placeholder.com/150'
                          }
                          alt={notif.sender?.name}
                          draggable={false}
                          onContextMenu={(e) => e.preventDefault()}
                          className="pointer-events-none h-full w-full select-none rounded-full object-cover ring-2 ring-white"
                        />
                      )}

                      {!isSystemCard && (
                        <div
                          style={
                            isComment
                              ? { background: 'var(--accent-gradient)' }
                              : {
                                  backgroundColor: followBadgeBg,
                                  color: '#FFFFFF',
                                }
                          }
                          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full text-white shadow-xs ring-2 ring-white/20"
                        >
                          {isComment ? (
                            <svg
                              width="10"
                              height="10"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" />
                            </svg>
                          ) : (
                            <svg
                              width="10"
                              height="10"
                              viewBox="0 0 24 24"
                              fill="#FFFFFF"
                            >
                              <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                            </svg>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      {isRewardUnlocked ? (
                        <>
                          <span
                            style={{
                              backgroundColor: `${rewardAccent}22`,
                              color: rewardAccent,
                            }}
                            className="inline-block rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider"
                          >
                            {rewardParsed?.kind === 'frame'
                              ? lang === 'en'
                                ? 'New Frame'
                                : 'Nuevo Marco'
                              : lang === 'en'
                              ? 'New Badge'
                              : 'Nueva Insignia'}
                          </span>
                          <p className="m-0 mt-1 truncate text-[13.5px] font-extrabold leading-[1.35]">
                            {rewardTitle}
                          </p>
                          <p
                            style={{ color: 'var(--text-secondary)' }}
                            className="m-0 mt-0.5 line-clamp-2 text-xs font-medium"
                          >
                            {rewardSubtitle}
                          </p>
                        </>
                      ) : isPatchNote ? (
                        <>
                          <p className="m-0 truncate text-[13.5px] font-extrabold leading-[1.35]">
                            {notif.title || 'Nueva nota del parche'}
                          </p>
                          {notif.body && (
                            <p
                              style={{ color: 'var(--text-secondary)' }}
                              className="m-0 mt-0.5 line-clamp-2 text-xs font-medium"
                            >
                              {notif.body}
                            </p>
                          )}
                        </>
                      ) : (
                        <>
                          <p className="m-0 text-[13.5px] leading-[1.35]">
                            <strong className="font-extrabold">
                              {notif.sender?.name}
                            </strong>{' '}
                            <span
                              style={{ color: 'var(--text-secondary)' }}
                              className="font-medium"
                            >
                              {isComment
                                ? t.commentedOnRecipe
                                : t.startedFollowing}
                            </span>
                          </p>

                          {isComment && notif.recipe?.title && (
                            <p className="m-0 mt-0.5 truncate text-xs font-bold opacity-85">
                              {notif.recipe.title}
                            </p>
                          )}
                        </>
                      )}

                      <span
                        style={{ color: 'var(--text-muted)' }}
                        className="mt-1 block text-[11px] font-semibold"
                      >
                        {new Date(notif.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {isComment && notif.recipe?.image && (
                        <img
                          src={notif.recipe.image}
                          alt={notif.recipe.title}
                          draggable={false}
                          className="h-11 w-11 rounded-[13px] object-cover shadow-2xs"
                        />
                      )}

                      {isUnread && (
                        <span
                          style={{ backgroundColor: 'var(--accent-primary)' }}
                          className="h-2 w-2 rounded-full"
                        />
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        <AnimatePresence>
          {selectedUserId && (
            <UserProfile
              userId={selectedUserId}
              onClose={() => setSelectedUserId(null)}
            />
          )}

          {openCommentsRecipe && (
            <CommentsModal
              recipe={openCommentsRecipe}
              onClose={() => setOpenCommentsRecipe(null)}
            />
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}