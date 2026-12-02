// Es la fuente de datos y definición visual base de los marcos de avatar
import { LocalizedText } from "./patchnotes";

export type FrameId =
  | "chef-publico-3"
  | "chef-lima-10"
  | "chef-limon-10"
  | "popular-5"
  | "sabor-15"
  | "corona-25"
  | "hojas-10-guardadas";

export type FrameShapeKind = "circle" | "crown" | "leaves";

export type FrameDefinition = {
  id: FrameId;
  name: LocalizedText;
  color: string;
  accentSecondary: string;
  shape: FrameShapeKind;
  ringCss: string;
  outerBorderCss: string;
  badgeGradient: string;
  lightTextOnBadge?: boolean;
};

export const PROFILE_FRAMES: FrameDefinition[] = [
  {
    id: "chef-publico-3",
    name: {
      es: "Chef Público",
      en: "Public Chef",
    },
    color: "#FF6B35",
    accentSecondary: "#FF9A5C",
    shape: "circle",
    outerBorderCss: "3.5px solid #FF6B35",
    ringCss:
      "0 0 0 3px rgba(255, 107, 53, 0.28), 0 8px 22px rgba(255, 107, 53, 0.4)",
    badgeGradient: "linear-gradient(135deg, #FF6B35 0%, #FF9A5C 100%)",
  },
  {
    id: "chef-lima-10",
    name: {
      es: "Lima",
      en: "Lime",
    },
    color: "#84CC16",
    accentSecondary: "#A3E635",
    shape: "circle",
    outerBorderCss: "3.5px solid #84CC16",
    ringCss:
      "0 0 0 3px rgba(132, 204, 22, 0.32), 0 8px 22px rgba(132, 204, 22, 0.42)",
    badgeGradient: "linear-gradient(135deg, #84CC16 0%, #A3E635 100%)",
  },
  {
    id: "chef-limon-10",
    name: {
      es: "Limón",
      en: "Lemon",
    },
    color: "#D9F99D",
    accentSecondary: "#BEF264",
    shape: "circle",
    outerBorderCss: "3.5px solid #D9F99D",
    ringCss:
      "0 0 0 3px rgba(217, 249, 157, 0.36), 0 8px 22px rgba(217, 249, 157, 0.46)",
    badgeGradient: "linear-gradient(135deg, #BEF264 0%, #D9F99D 100%)",
    lightTextOnBadge: true,
  },
  {
    id: "popular-5",
    name: {
      es: "Aura Popular",
      en: "Popular Aura",
    },
    color: "#F59E0B",
    accentSecondary: "#EC4899",
    shape: "circle",
    outerBorderCss: "3.5px solid transparent",
    ringCss:
      "0 0 0 2.5px rgba(245, 158, 11, 0.55), 0 0 24px rgba(245, 158, 11, 0.55), 0 0 38px rgba(236, 72, 153, 0.32)",
    badgeGradient:
      "linear-gradient(135deg, #FBBF24 0%, #F97316 52%, #EC4899 100%)",
    lightTextOnBadge: true,
  },
  {
    id: "sabor-15",
    name: {
      es: "Pulso Esmeralda",
      en: "Emerald Pulse",
    },
    color: "#10B981",
    accentSecondary: "#06B6D4",
    shape: "circle",
    outerBorderCss: "3.5px solid transparent",
    ringCss:
      "0 0 0 2.5px rgba(16, 185, 129, 0.55), 0 0 24px rgba(16, 185, 129, 0.5), 0 0 38px rgba(6, 182, 212, 0.32)",
    badgeGradient: "linear-gradient(135deg, #10B981 0%, #06B6D4 100%)",
  },
  {
    id: "corona-25",
    name: {
      es: "Corona Real",
      en: "Royal Crown",
    },
    color: "#FACC15",
    accentSecondary: "#F59E0B",
    shape: "crown",
    outerBorderCss: "3.5px solid transparent",
    ringCss:
      "0 0 0 2.5px rgba(250, 204, 21, 0.65), 0 0 28px rgba(250, 204, 21, 0.6), 0 0 44px rgba(245, 158, 11, 0.38)",
    badgeGradient:
      "linear-gradient(135deg, #FEF08A 0%, #FACC15 48%, #EAB308 100%)",
    lightTextOnBadge: true,
  },
  {
    id: "hojas-10-guardadas",
    name: {
      es: "Hojas Botánicas",
      en: "Botanical Leaves",
    },
    color: "#22C55E",
    accentSecondary: "#A3E635",
    shape: "leaves",
    outerBorderCss: "3.5px solid transparent",
    ringCss:
      "0 0 0 2.5px rgba(34, 197, 94, 0.55), 0 0 24px rgba(34, 197, 94, 0.48), 0 0 38px rgba(163, 230, 53, 0.32)",
    badgeGradient: "linear-gradient(135deg, #22C55E 0%, #84CC16 100%)",
  },
];

export function getFrameDefinition(
  frameId?: string | null
): FrameDefinition | null {
  if (!frameId) return null;
  return PROFILE_FRAMES.find((f) => f.id === frameId) || null;
}

export function getFrameName(
  frame: FrameDefinition | null | undefined,
  lang: "es" | "en"
): string {
  if (!frame) return lang === "en" ? "Frame" : "Marco";
  return frame.name[lang];
}

export function getAvatarFrameWrapperStyle(frame: FrameDefinition | null) {
  if (!frame) return undefined;

  if (frame.id === "popular-5") {
    return {
      padding: "4px",
      background:
        "conic-gradient(from 140deg, #FBBF24, #F97316, #EC4899, #8B5CF6, #FBBF24)",
      boxShadow: frame.ringCss,
    };
  }

  if (frame.id === "sabor-15") {
    return {
      padding: "4px",
      background:
        "conic-gradient(from 45deg, #34D399, #10B981, #06B6D4, #2DD4BF, #34D399)",
      boxShadow: frame.ringCss,
    };
  }

  if (frame.id === "corona-25") {
    return {
      padding: "4px",
      background:
        "conic-gradient(from 30deg, #FEF08A, #FACC15, #F59E0B, #FDE047, #FEF08A)",
      boxShadow: frame.ringCss,
    };
  }

  if (frame.id === "hojas-10-guardadas") {
    return {
      padding: "4px",
      background:
        "conic-gradient(from 90deg, #4ADE80, #16A34A, #A3E635, #15803D, #4ADE80)",
      boxShadow: frame.ringCss,
    };
  }

  return {
    padding: "4px",
    border: frame.outerBorderCss,
    boxShadow: frame.ringCss,
  };
}

/**
 * Figura decorativa con luz sobre el avatar (corona superior o corona de hojas verdes).
 * Se coloca dentro del wrapper del avatar usando `pointer-events-none`.
 */
export function AvatarFrameOverlay({
  frame,
}: {
  frame: FrameDefinition | null;
}) {
  if (!frame || frame.shape === "circle") return null;

  if (frame.shape === "crown") {
    return (
      <div
        aria-hidden="true"
        style={{
          filter:
            "drop-shadow(0 0 10px rgba(250, 204, 21, 0.9)) drop-shadow(0 4px 10px rgba(245, 158, 11, 0.55))",
        }}
        className="pointer-events-none absolute -top-5 left-1/2 z-[4] -translate-x-1/2"
      >
        <svg
          width="46"
          height="28"
          viewBox="0 0 48 30"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient
              id="royalCrownGrad"
              x1="6"
              y1="3"
              x2="42"
              y2="26"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="45%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#EA580C" />
            </linearGradient>
          </defs>
          <path
            d="M6 23L3.5 8.5L15 15.5L24 5L33 15.5L44.5 8.5L42 23H6Z"
            fill="url(#royalCrownGrad)"
            stroke="#FFFBEB"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <rect
            x="7"
            y="22.5"
            width="34"
            height="4"
            rx="2"
            fill="#FACC15"
            stroke="#FFFBEB"
            strokeWidth="1.2"
          />
          <circle cx="24" cy="16.5" r="2.2" fill="#FFFFFF" />
          <circle cx="14.5" cy="18.5" r="1.5" fill="#FEF08A" />
          <circle cx="33.5" cy="18.5" r="1.5" fill="#FEF08A" />
        </svg>
      </div>
    );
  }

  // shape === "leaves": racimo de hojas verdes alrededor del perímetro del avatar
  return (
    <div
      aria-hidden="true"
      style={{
        filter:
          "drop-shadow(0 0 9px rgba(34, 197, 94, 0.72)) drop-shadow(0 0 16px rgba(163, 230, 53, 0.42))",
      }}
      className="pointer-events-none absolute -inset-[8px] z-[4]"
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 112 112"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="leafMainGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#A3E635" />
            <stop offset="55%" stopColor="#22C55E" />
            <stop offset="100%" stopColor="#15803D" />
          </linearGradient>
        </defs>

        {/* Hoja superior izquierda */}
        <g transform="translate(22, 10) rotate(-38)">
          <path
            d="M0 7C0 2.5 5.5 0 11 0C16.5 0 22 2.5 22 7C22 11.5 16.5 14 11 14C5.5 14 0 11.5 0 7Z"
            fill="url(#leafMainGrad)"
            stroke="#DCFCE7"
            strokeWidth="1.2"
          />
          <path
            d="M3 7H19"
            stroke="#ECFCCB"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </g>

        {/* Hoja superior derecha */}
        <g transform="translate(73, 4) rotate(38)">
          <path
            d="M0 7C0 2.5 5.5 0 11 0C16.5 0 22 2.5 22 7C22 11.5 16.5 14 11 14C5.5 14 0 11.5 0 7Z"
            fill="url(#leafMainGrad)"
            stroke="#DCFCE7"
            strokeWidth="1.2"
          />
          <path
            d="M3 7H19"
            stroke="#ECFCCB"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </g>

        {/* Hoja lateral izquierda */}
        <g transform="translate(2, 52) rotate(-14)">
          <path
            d="M0 6.5C0 2.5 5 0 10 0C15 0 20 2.5 20 6.5C20 10.5 15 13 10 13C5 13 0 10.5 0 6.5Z"
            fill="url(#leafMainGrad)"
            stroke="#DCFCE7"
            strokeWidth="1.2"
          />
          <path
            d="M3 6.5H17"
            stroke="#ECFCCB"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </g>

        {/* Hoja lateral derecha */}
        <g transform="translate(90, 50) rotate(14)">
          <path
            d="M0 6.5C0 2.5 5 0 10 0C15 0 20 2.5 20 6.5C20 10.5 15 13 10 13C5 13 0 10.5 0 6.5Z"
            fill="url(#leafMainGrad)"
            stroke="#DCFCE7"
            strokeWidth="1.2"
          />
          <path
            d="M3 6.5H17"
            stroke="#ECFCCB"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </g>

        {/* Hoja inferior izquierda */}
        <g transform="translate(18, 89) rotate(32)">
          <path
            d="M0 6.5C0 2.5 5 0 10 0C15 0 20 2.5 20 6.5C20 10.5 15 13 10 13C5 13 0 10.5 0 6.5Z"
            fill="url(#leafMainGrad)"
            stroke="#DCFCE7"
            strokeWidth="1.2"
          />
          <path
            d="M3 6.5H17"
            stroke="#ECFCCB"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </g>

        {/* Hoja inferior derecha */}
        <g transform="translate(75, 93) rotate(-32)">
          <path
            d="M0 6.5C0 2.5 5 0 10 0C15 0 20 2.5 20 6.5C20 10.5 15 13 10 13C5 13 0 10.5 0 6.5Z"
            fill="url(#leafMainGrad)"
            stroke="#DCFCE7"
            strokeWidth="1.2"
          />
          <path
            d="M3 6.5H17"
            stroke="#ECFCCB"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}