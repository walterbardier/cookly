import { getBadgeById } from "../data/profileBadges";

type Props = {
  badgeIds?: string[] | null;
  lang: "es" | "en";
  maxBadges?: number;
  className?: string;
};

export default function ProfileBadgesShowcase({
  badgeIds,
  lang,
  maxBadges = 3,
  className = "",
}: Props) {
  if (!Array.isArray(badgeIds) || badgeIds.length === 0) {
    return null;
  }

  const badges = badgeIds
    .slice(0, maxBadges)
    .map((id) => getBadgeById(id))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));

  if (badges.length === 0) {
    return null;
  }

  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-2 ${className}`}
    >
      {badges.map((badge) => (
        <div
          key={badge.badgeId}
          style={{
            backgroundColor: badge.surfaceTint,
            borderColor: `${badge.accentColor}77`,
            boxShadow: badge.ringCss,
            color: "var(--text-primary)",
          }}
          className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-black tracking-[-0.15px] backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5"
        >
          <span className="text-sm leading-none">{badge.emoji}</span>
          <span>{badge.badgeName[lang]}</span>
        </div>
      ))}
    </div>
  );
}