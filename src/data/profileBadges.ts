export type LocalizedText = {
  es: string;
  en: string;
};

export type BadgeMilestone = {
  points: number;
  badgeId: string;
  badgeName: LocalizedText;
  badgeDescription: LocalizedText;
  accentColor: string;
  emoji: string;
  ringCss: string;
  surfaceTint: string;
};

export const BADGE_MILESTONES: BadgeMilestone[] = [
  {
    points: 30,
    badgeId: "badge-primer-fogon",
    badgeName: {
      es: "El Más Caliente",
      en: "The Hottest",
    },
    badgeDescription: {
      es: "Sumá 30 puntos encendiendo todo desde el primer momento.",
      en: "Reach 30 points and turn up the heat right from the start.",
    },
    accentColor: "#FF6B35",
    emoji: "🔥",
    ringCss:
      "0 0 0 1.5px rgba(255, 107, 53, 0.45), 0 6px 18px rgba(255, 107, 53, 0.2)",
    surfaceTint: "rgba(255, 107, 53, 0.14)",
  },
  {
    points: 100,
    badgeId: "badge-hada-exploradora",
    badgeName: {
      es: "Hada Exploradora",
      en: "Explorer Fairy",
    },
    badgeDescription: {
      es: "Llegá a 100 puntos descubriendo rincones y recetas con magia propia.",
      en: "Reach 100 points discovering spots and recipes with a touch of magic.",
    },
    accentColor: "#EC4899",
    emoji: "🧚",
    ringCss:
      "0 0 0 1.5px rgba(236, 72, 153, 0.45), 0 6px 18px rgba(236, 72, 153, 0.2)",
    surfaceTint: "rgba(236, 72, 153, 0.14)",
  },
  {
    points: 200,
    badgeId: "badge-explorador-citrico",
    badgeName: {
      es: "Ácida Habilidad",
      en: "Zesty Skill",
    },
    badgeDescription: {
      es: "Llegá a 200 puntos con un toque ácido, fresco y con carácter.",
      en: "Hit 200 points with a zesty, sharp twist full of character.",
    },
    accentColor: "#84CC16",
    emoji: "🍋",
    ringCss:
      "0 0 0 1.5px rgba(132, 204, 22, 0.45), 0 6px 18px rgba(132, 204, 22, 0.2)",
    surfaceTint: "rgba(132, 204, 22, 0.16)",
  },
  {
    points: 300,
    badgeId: "badge-sin-filtro",
    badgeName: {
      es: "Sin Filtro",
      en: "No Filter",
    },
    badgeDescription: {
      es: "Llegá a 300 puntos cocinando y compartiendo sin rodeos.",
      en: "Hit 300 points cooking and sharing with zero filter.",
    },
    accentColor: "#EF4444",
    emoji: "🌶️",
    ringCss:
      "0 0 0 1.5px rgba(239, 68, 68, 0.45), 0 6px 18px rgba(239, 68, 68, 0.2)",
    surfaceTint: "rgba(239, 68, 68, 0.14)",
  },
  {
    points: 400,
    badgeId: "badge-anfitrion-mesa",
    badgeName: {
      es: "Glotón",
      en: "Glutton",
    },
    badgeDescription: {
      es: "Alcanzá 400 puntos sin decirle que no a nada rico.",
      en: "Reach 400 points never saying no to something good.",
    },
    accentColor: "#38BDF8",
    emoji: "🍽️",
    ringCss:
      "0 0 0 1.5px rgba(56, 189, 248, 0.45), 0 6px 18px rgba(56, 189, 248, 0.2)",
    surfaceTint: "rgba(56, 189, 248, 0.15)",
  },
  {
    points: 500,
    badgeId: "badge-racha-imparable",
    badgeName: {
      es: "Estoy Frito",
      en: "I'm Fried",
    },
    badgeDescription: {
      es: "500 puntos... estoy frito.",
      en: "500 points... welp, I'm fried.",
    },
    accentColor: "#F97316",
    emoji: "🍳",
    ringCss:
      "0 0 0 1.5px rgba(249, 115, 22, 0.45), 0 6px 18px rgba(249, 115, 22, 0.2)",
    surfaceTint: "rgba(249, 115, 22, 0.15)",
  },
  {
    points: 700,
    badgeId: "badge-mesa-de-oro",
    badgeName: {
      es: "Manos Elegantes",
      en: "Classy Hands",
    },
    badgeDescription: {
      es: "Alcanzá 700 puntos con precisión, estilo y presencia fina en la mesa.",
      en: "Reach 700 points with finesse, poise, and classy presentation.",
    },
    accentColor: "#D9F99D",
    emoji: "🥂",
    ringCss:
      "0 0 0 1.5px rgba(217, 249, 157, 0.55), 0 7px 20px rgba(217, 249, 157, 0.25)",
    surfaceTint: "rgba(217, 249, 157, 0.18)",
  },
  {
    points: 1000,
    badgeId: "badge-maestro-sazon",
    badgeName: {
      es: "Chef Maestro",
      en: "Master Chef",
    },
    badgeDescription: {
      es: "Superá los 1000 puntos comandando la cocina con estilo propio.",
      en: "Pass 1000 points running the kitchen in your own style.",
    },
    accentColor: "#A855F7",
    emoji: "👨‍🍳",
    ringCss:
      "0 0 0 1.5px rgba(168, 85, 247, 0.5), 0 8px 22px rgba(168, 85, 247, 0.24)",
    surfaceTint: "rgba(168, 85, 247, 0.16)",
  },
];

export function getBadgeById(badgeId: string): BadgeMilestone | undefined {
  return BADGE_MILESTONES.find((b) => b.badgeId === badgeId);
}