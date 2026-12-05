export type Category = {
  id: string;
  emoji: string;
  name: {
    en: string;
    es: string;
  }
  color: string;
  bgColor: string;
};

export type User = {
  id: string;
  name: string;
  username: string;
  avatar: string;
  bio: string;
  followers: number;
  following: number;
  recipesCount: number;
  isFollowing?: boolean;
};

export type Recipe = {
  id: string;

  title: string;
  description: string;
  image: string;

  category: string;

  duration: number;
  servings: number;

  ingredients: string[];
  steps: string[];
  tags: string[];

  likes: number;

  author_id: string;

  author: User;

  isLiked?: boolean;
  isSaved?: boolean;
  
  is_public?: boolean;
};

export const CATEGORIES: Category[] = [
  { id: 'healthy', emoji: '🥗',
    name: {
      en: 'Healthy', 
      es: 'Saludable',
    },
      color: '#34C759', bgColor: '#E8FAE8' },
  { id: 'protein', emoji: '💪',
    name: {
      en: 'Protein', 
      es: 'Proteina',
    },
    color: '#FF6B35', bgColor: '#FFF0EB' },
  {
    id: 'vegan',
    emoji: '🌱',
    name: {
      en: 'Vegan', 
      es: 'Vegano',
    },
    color: '#30B54A',
    bgColor: '#E5F9E9'
  },
  {
    id: 'dessert',
    emoji: '🍰',
    name: {
      en: 'Dessert', 
      es: 'Postres',
    },
    color: '#FF2D55',
    bgColor: '#FFE5EA'
  },
  {
    id: 'pasta',
    emoji: '🍝',
    name: {
      en: 'Pasta', 
      es: 'Pasta',
    },
    color: '#FF9500',
    bgColor: '#FFF4E0'
  },
  {
    id: 'seafood',
    emoji: '🐟',
    name: {
      en: 'Seafood', 
      es: 'Mariscos',
    },
    color: '#007AFF',
    bgColor: '#E5F2FF'
  },
  {
    id: 'breakfast',
    emoji: '☕',
    name: {
      en: 'Breakfast',
      es: 'Desayuno',
    },
    color: '#FFCC00',
    bgColor: '#FFF9D6'
  },
  {
    id: 'dinner',
    emoji: '🌙',
    name: {
      en: 'Dinner',
      es: 'Cena',
    },
    color: '#5856D6',
    bgColor: '#EEEEFF'
  },
  {
    id: 'bakery',
    emoji: '🥖',
    name: {
      es: 'Panadería',
      en: 'Bakery',
    },
    color: '#D97706',
    bgColor: 'rgba(217, 119, 6, 0.16)',
  },
  {
    id: 'drinks',
    emoji: '🧋',
    name: {
      es: 'Bebidas',
      en: 'Drinks',
    },
    color: '#06B6D4',
    bgColor: 'rgba(6, 182, 212, 0.16)',
  },
  {
    id: 'snacks',
    emoji: '🍿',
    name: {
      es: 'Snacks',
      en: 'Snacks',
    },
    color: '#F59E0B',
    bgColor: 'rgba(245, 158, 11, 0.16)',
  },
  {
    id: 'soups',
    emoji: '🍲',
    name: {
      es: 'Sopas',
      en: 'Soups',
    },
    color: '#EF4444',
    bgColor: 'rgba(239, 68, 68, 0.16)',
  },
];