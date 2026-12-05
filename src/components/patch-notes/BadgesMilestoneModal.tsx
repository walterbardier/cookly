import { useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Lock, Check } from "lucide-react";
import { BADGE_MILESTONES, BadgeMilestone } from "../../data/profileBadges";
import {
  clampScrollBounds,
  useStrictScrollGuard,
} from "../../hooks/useStrictScrollGuard";

const iosEase = [0.22, 1, 0.36, 1] as const;
const iosSpring = { type: "spring", stiffness: 360, damping: 32, mass: 0.9 } as const;

type Props = {
  open: boolean;
  onClose: () => void;
  lang: "es" | "en";
  mode: string;
  totalPoints: number;
  unlockedBadgeIds: Set<string>;
  claimingBadgeId: string | null;
  onClaimBadge: (milestone: BadgeMilestone) => void;
};

export default function BadgesMilestoneModal({
  open,
  onClose,
  lang,
  mode,
  totalPoints,
  unlockedBadgeIds,
  claimingBadgeId,
  onClaimBadge,
}: Props) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  useStrictScrollGuard(open, scrollRef, [totalPoints, unlockedBadgeIds.size]);

  const topFadeMask =
    "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 52%, rgba(0,0,0,0) 100%)";
  const bottomFadeMask =
    "linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0.92) 55%, rgba(0,0,0,0) 100%)";
  const closeAriaLabel = lang === "en" ? "Close" : "Cerrar";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: iosEase }}
          onClick={onClose}
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[140] flex touch-none items-end justify-center overscroll-none bg-black/55 p-3 backdrop-blur-md sm:items-center sm:p-5"
        >
          <motion.div
            ref={scrollRef}
            onScroll={(e) => clampScrollBounds(e.currentTarget)}
            onWheel={(e) => {
              e.stopPropagation();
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
                    {lang === "en" ? "Milestones & Badges" : "Metas e Insignias"}
                  </h3>
                </div>

                <motion.button
                  type="button"
                  aria-label={closeAriaLabel}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={onClose}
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
                          {milestone.points} {lang === "en" ? "pts" : "puntos"}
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
                            onClick={() => onClaimBadge(milestone)}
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
  );
}