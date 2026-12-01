import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { translations } from '../utils/translations';
import UserProfile from './UserProfile';
import CommentsModal from './CommentsModal';

const iosEase = [0.22, 1, 0.36, 1] as const;

type Props = {
  onClose: () => void;
};

export default function NotificationsModal({ onClose }: Props) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { mode } = useTheme();
  const t = translations[language].notifications;

  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [openCommentsRecipe, setOpenCommentsRecipe] = useState<any | null>(null);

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
      className="fixed inset-0 z-[100] flex select-none items-end justify-center bg-black/45 backdrop-blur-md sm:items-center sm:p-4"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ y: '100%', scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: '100%', scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.9 }}
        style={{
          backgroundColor: 'var(--bg-subtle)',
          color: 'var(--text-primary)',
        }}
        className="max-h-[86vh] w-full max-w-[460px] select-none overflow-y-auto rounded-t-[34px] shadow-[0_24px_64px_rgba(0,0,0,0.22)] sm:rounded-[34px]"
      >
        {/* Header Glassmorphism Sticky iOS 26 */}
        <div
          style={{
            backgroundColor:
              mode === 'dark'
                ? 'rgba(24, 24, 30, 0.85)'
                : 'rgba(247, 247, 250, 0.85)',
            borderColor: 'var(--border-subtle)',
          }}
          className="sticky top-0 z-20 rounded-t-[34px] border-b px-5 pb-3.5 pt-3 backdrop-blur-2xl backdrop-saturate-[180%]"
        >
          <div className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-black/15 sm:hidden" />

          <div className="flex items-center justify-between">
            <h2 className="m-0 text-[20px] font-black tracking-[-0.35px]">
              {t.title}
            </h2>

            <motion.button
              type="button"
              aria-label="Close"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              onClick={onClose}
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
                borderColor: 'var(--border-subtle)',
              }}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border text-xs font-extrabold shadow-2xs transition-colors duration-200"
            >
              ✕
            </motion.button>
          </div>
        </div>

        <div className="px-5 pt-3.5 pb-8">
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
                const isUnread = !notif.read;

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
                      if (isComment && notif.recipe) {
                        setOpenCommentsRecipe(notif.recipe);
                      } else if (notif.sender?.id) {
                        setSelectedUserId(notif.sender.id);
                      }
                    }}
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: isUnread
                        ? 'var(--accent-primary)'
                        : 'var(--border-subtle)',
                    }}
                    className="flex cursor-pointer items-center gap-3 rounded-[22px] border p-3 shadow-[0_2px_10px_rgba(0,0,0,0.025)] transition-all duration-200"
                  >
                    <div className="relative h-12 w-12 shrink-0">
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

                      <div
                        style={
                          isComment
                            ? { background: 'var(--accent-gradient)' }
                            : { backgroundColor: 'var(--text-primary)' }
                        }
                        className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full text-white shadow-xs ring-2 ring-white"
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
                            fill="currentColor"
                          >
                            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                          </svg>
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="m-0 text-[13.5px] leading-[1.35]">
                        <strong className="font-extrabold">
                          {notif.sender?.name}
                        </strong>{' '}
                        <span
                          style={{ color: 'var(--text-secondary)' }}
                          className="font-medium"
                        >
                          {isComment ? t.commentedOnRecipe : t.startedFollowing}
                        </span>
                      </p>

                      {isComment && notif.recipe?.title && (
                        <p className="m-0 mt-0.5 truncate text-xs font-bold opacity-85">
                          {notif.recipe.title}
                        </p>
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