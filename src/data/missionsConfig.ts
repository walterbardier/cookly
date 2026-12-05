import { LocalizedText } from "../data/patchnotes";
import { FrameId } from "../data/profileFrames";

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

export function getCurrentMondayDate(date = new Date()): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 = domingo, 1 = lunes
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return d;
}

export function getCurrentMondayWeekKey(date = new Date()): string {
  const d = getCurrentMondayDate(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const dayOfMonth = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${dayOfMonth}`;
}

export function getNextMondayLabel(lang: "es" | "en", date = new Date()): string {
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
    title: { es: "3 recetas públicas", en: "3 public recipes" },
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
    title: { es: "Dar 10 me gusta", en: "Give 10 likes" },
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
    title: { es: "Seguir a 10 personas", en: "Follow 10 people" },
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
    title: { es: "Popular", en: "Popular" },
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
    title: { es: "Maestro del Sabor", en: "Flavor Master" },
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
    title: { es: "Realeza de la Cocina", en: "Kitchen Royalty" },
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
    title: { es: "Coleccionista Verde", en: "Green Collector" },
    description: {
      es: "Guardá 10 recetas para desbloquear el marco Hojas Botánicas con brillo natural.",
      en: "Save 10 recipes to unlock the glowing Botanical Leaves frame.",
    },
    goal: 10,
    metricKey: "savedCount",
    rewardFrameId: "hojas-10-guardadas",
  },
];