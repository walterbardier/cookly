import { useState, useRef, useEffect, useCallback } from 'react';
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useMotionTemplate,
} from 'framer-motion';
import { Repeat2, X, Check, ArrowUp, FolderPlus, FolderHeart, Plus } from 'lucide-react';
import type { Recipe } from '../data/mockData';
import { CATEGORIES } from '../data/mockData';
import { useLanguage } from '../context/LanguageContext';
import { useTheme, ThemeMode } from '../context/ThemeContext';
import { translations } from '../utils/translations';
import { useLikes } from '../context/LikesContext';
import { useSaves } from '../context/SavesContext';
import { useCollections } from '../context/CollectionsContext';
import { useRecipes } from '../context/RecipesContext';
import { useShoppingList } from '../context/ShoppingListContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import {
  getRecipeShareUrl,
  setRecipeUrl,
  clearDeepLinkFromUrl,
} from '../utils/shareLinks';
import UserProfile from './UserProfile';
import CookingModeModal from './CookingModeModal';

const iosEase = [0.22, 1, 0.36, 1] as const;

const iosSpring = {
  type: 'spring',
  stiffness: 430,
  damping: 32,
  mass: 0.85,
} as const;

const LONG_PRESS_MS = 450;
const QUOTE_MAX_CHARS = 180;
const COLLECTION_EMOJIS = ['📌', '🍰', '🥗', '🍝', '🔥', '🥑', '☕️', '🍋'];

function getCategoryBadgeStyle(
  cat: { color: string; bgColor: string },
  mode: ThemeMode
) {
  if (mode === 'dark') {
    return {
      backgroundColor: 'rgba(20, 20, 24, 0.72)',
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

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

type Props = {
  recipe: Recipe;
  onClose: () => void;
  onNavigateToProfile?: () => void;
};

function getRecipeIngredientNames(recipe: Recipe): string[] {
  const raw = (recipe as any).ingredients;
  if (!Array.isArray(raw)) return [];

  return raw
    .map((ing: any) => {
      if (typeof ing === 'string') return ing.trim().toLowerCase();
      if (ing && typeof ing === 'object') {
        return String(ing.name || ing.ingredient || ing.title || '')
          .trim()
          .toLowerCase();
      }
      return '';
    })
    .filter(Boolean);
}

export default function RecipeModal({ recipe, onClose, onNavigateToProfile }: Props) {
  const { user } = useAuth();
  const { mode } = useTheme();
  const { deleteRecipe } = useRecipes();
  const { items, addRecipeToShoppingList } = useShoppingList();
  const {
    collections,
    createCollection,
    setRecipeCollections,
    getCollectionsForRecipe,
  } = useCollections();

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showCookingMode, setShowCookingMode] = useState(false);
  const [toast, setToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const [dbUsername, setDbUsername] = useState<string | null>(null);

  const [reposted, setReposted] = useState(false);
  const [reposting, setReposting] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [quoteText, setQuoteText] = useState('');
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  const [showCollectionSheet, setShowCollectionSheet] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedCollectionIds, setSelectedCollectionIds] = useState<string[]>([]);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newCollectionEmoji, setNewCollectionEmoji] = useState('📌');
  const [isCreatingCollection, setIsCreatingCollection] = useState(false);
  const saveLongPressTimerRef = useRef<number | null>(null);
  const saveLongPressTriggeredRef = useRef(false);

  const shareResetTimerRef = useRef<number | null>(null);

  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  const [title, setTitle] = useState(recipe.title);
  const [description, setDescription] = useState(recipe.description || '');
  const [category, setCategory] = useState(recipe.category);
  const [duration, setDuration] = useState(recipe.duration ? String(recipe.duration) : '');
  const [servings, setServings] = useState(recipe.servings ? String(recipe.servings) : '');
  const [ingredients, setIngredients] = useState<string[]>(
    recipe.ingredients?.length ? recipe.ingredients : ['', '']
  );
  const [steps, setSteps] = useState<string[]>(recipe.steps?.length ? recipe.steps : ['', '']);
  const [isPublic, setIsPublic] = useState<boolean>(recipe.is_public ?? true);
  const [photo, setPhoto] = useState<string | null>(recipe.image || null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const quoteBackdropRef = useRef<HTMLDivElement>(null);
  const touchStartYRef = useRef<number | null>(null);

  const { language } = useLanguage();
  const t = translations[language].recipeModal;
  const tAdd = translations[language].addRecipe;

  const [activeTab, setActiveTab] = useState<'ingredients' | 'steps'>('ingredients');

  const { isLiked, getLikes, toggleLike } = useLikes();
  const { isSaved, toggleSaved } = useSaves();

  const { scrollY } = useScroll({
    container: scrollContainerRef,
  });

  const heroBlurPx = useTransform(scrollY, [0, 190], [0, 15]);
  const heroFilter = useMotionTemplate`blur(${heroBlurPx}px)`;
  const heroImageScale = useTransform(scrollY, [-80, 0, 190], [1.08, 1, 1.06]);
  const heroOverlayOpacity = useTransform(scrollY, [0, 190], [0.55, 0.74]);

  const heroInfoOpacity = useTransform(scrollY, [0, 130], [1, 0]);
  const heroInfoY = useTransform(scrollY, [0, 130], [0, -16]);
  const categoryBadgeOpacity = useTransform(scrollY, [0, 95], [1, 0]);
  const categoryBadgeY = useTransform(scrollY, [0, 95], [0, -10]);

  const liked = isLiked(recipe.id);
  const saved = isSaved(recipe.id);
  const likes = getLikes(recipe.id);

  const recipeIngredientNames = getRecipeIngredientNames(recipe);
  const recipeBasketItems = items.filter(
    (item) => String(item.recipeId) === String(recipe.id)
  );
  const basketNamesSet = new Set(
    recipeBasketItems.map((item) => item.name.trim().toLowerCase())
  );

  const isAllIngredientsInBasket =
    recipeIngredientNames.length > 0
      ? recipeIngredientNames.every((name) => basketNamesSet.has(name))
      : recipeBasketItems.length > 0;

  const recipeAny = recipe as any;
  const isOwner = Boolean(user?.id && user.id === recipe.author_id);
  const currentCategory = CATEGORIES.find((c) => c.id === recipe.category);
  const categoryBadgeStyle = currentCategory
    ? getCategoryBadgeStyle(currentCategory, mode)
    : null;
  const authorId = recipe.author_id || recipe.author?.id || recipeAny.profiles?.id;

  const rawUsername =
    recipe.author?.username ||
    recipeAny.profiles?.username ||
    recipe.author?.name ||
    recipeAny.profiles?.name ||
    '';
  const formattedUsername = rawUsername ? `@${rawUsername.replace(/^@/, '')}` : '';

  const fetchCurrentUsername = useCallback(async (): Promise<string> => {
    if (!user?.id) {
      return language === 'en' ? 'You' : 'Vos';
    }
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', user.id)
        .single();

      if (!error && data?.username) {
        const clean = `@${String(data.username).replace(/^@/, '')}`;
        setDbUsername(clean);
        return clean;
      }
    } catch {}

    if (dbUsername) return dbUsername;
    return (
      (user as any)?.user_metadata?.username ||
      user?.email?.split('@')[0] ||
      (language === 'en' ? 'You' : 'Vos')
    );
  }, [dbUsername, language, user]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    supabase
      .from('profiles')
      .select('username')
      .eq('id', user.id)
      .single()
      .then(({ data, error }) => {
        if (active && !error && data?.username) {
          setDbUsername(`@${String(data.username).replace(/^@/, '')}`);
        }
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const servingsLabel =
    (t as any).servingsShort ||
    (t as any).servings ||
    (language === 'en' ? 'servings' : 'porciones');

  const minutesLabel =
    (t as any).minutesShort || (language === 'en' ? 'min' : 'min');

  const shareLabel =
    (t as any).share || (language === 'en' ? 'Share' : 'Compartir');

  const cookLabel =
    (t as any).cook ||
    (t as any).startCooking ||
    (language === 'en' ? 'Cook' : 'Cocinar');

  const visibilityLabel = isPublic
    ? tAdd.public || (language === 'en' ? 'Public' : 'Público')
    : tAdd.private || (language === 'en' ? 'Private' : 'Privado');

  const savedActiveStyle =
    mode === 'dark'
      ? {
          backgroundColor: 'rgba(255, 204, 0, 0.18)',
          color: '#FFD60A',
          boxShadow: '0 4px 16px rgba(255, 214, 10, 0.24)',
        }
      : {
          backgroundColor: 'rgba(255, 204, 0, 0.22)',
          color: '#B87B00',
          boxShadow: '0 4px 16px rgba(255, 204, 0, 0.28)',
        };

  const repostActiveStyle =
    mode === 'dark'
      ? {
          backgroundColor: 'rgba(52, 199, 89, 0.18)',
          color: '#34C759',
          boxShadow: '0 4px 16px rgba(52, 199, 89, 0.24)',
        }
      : {
          backgroundColor: 'rgba(52, 199, 89, 0.18)',
          color: '#15803D',
          boxShadow: '0 4px 16px rgba(52, 199, 89, 0.22)',
        };

  const showTemporaryToast = useCallback((message: string) => {
    setToastMessage(message);
    setToast(true);
    window.setTimeout(() => setToast(false), 1800);
  }, []);

  const triggerShareTick = useCallback(() => {
    setShareCopied(true);
    if (shareResetTimerRef.current) {
      window.clearTimeout(shareResetTimerRef.current);
    }
    shareResetTimerRef.current = window.setTimeout(() => {
      setShareCopied(false);
    }, 1000);
  }, []);

  useEffect(() => {
    return () => {
      if (shareResetTimerRef.current) {
        window.clearTimeout(shareResetTimerRef.current);
      }
      if (saveLongPressTimerRef.current) {
        window.clearTimeout(saveLongPressTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function checkRepost() {
      if (!user?.id) return;
      try {
        const { data } = await supabase
          .from('recipe_reposts')
          .select('id')
          .eq('user_id', user.id)
          .eq('recipe_id', recipe.id)
          .limit(1);
        if (active) {
          setReposted(Boolean(data && data.length > 0));
        }
      } catch {
        try {
          const cached = JSON.parse(
            localStorage.getItem(`cookly_reposts_${user.id}`) || '[]'
          );
          if (active && Array.isArray(cached)) {
            setReposted(
              cached.some(
                (item: any) => String(item.recipe_id) === String(recipe.id)
              )
            );
          }
        } catch {}
      }
    }
    checkRepost();
    return () => {
      active = false;
    };
  }, [user?.id, recipe.id]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  const openCollectionPicker = useCallback(() => {
    const currentIds = getCollectionsForRecipe(recipe.id).map((c) => c.id);
    setSelectedCollectionIds(currentIds);
    setNewCollectionName('');
    setNewCollectionEmoji('📌');
    setShowCreateForm(collections.length === 0);
    setShowCollectionSheet(true);
  }, [collections.length, getCollectionsForRecipe, recipe.id]);

  const removeRepost = useCallback(async () => {
    if (reposting) return;
    setReposting(true);
    try {
      if (user?.id) {
        const { error } = await supabase
          .from('recipe_reposts')
          .delete()
          .eq('user_id', user.id)
          .eq('recipe_id', recipe.id);

        if (error) throw error;
      }

      const storageKey = `cookly_reposts_${user?.id || 'guest'}`;
      try {
        const existing = JSON.parse(localStorage.getItem(storageKey) || '[]');
        if (Array.isArray(existing)) {
          const filtered = existing.filter(
            (item: any) => String(item.recipe_id) !== String(recipe.id)
          );
          localStorage.setItem(storageKey, JSON.stringify(filtered));
        }
      } catch {}

      setReposted(false);
      window.dispatchEvent(
        new CustomEvent('cookly:repost-removed', {
          detail: { recipe_id: recipe.id, user_id: user?.id || null },
        })
      );

      showTemporaryToast(
        language === 'en' ? 'Repost removed' : 'Reposteo eliminado'
      );
    } catch (err) {
      console.error('Error al quitar reposteo:', err);
      showTemporaryToast(
        language === 'en'
          ? 'Could not remove repost'
          : 'No se pudo quitar el reposteo'
      );
    } finally {
      setReposting(false);
    }
  }, [language, recipe.id, reposting, showTemporaryToast, user?.id]);

  const persistRepost = useCallback(
    async (quote: string | null) => {
      if (reposting) return;
      setReposting(true);
      const trimmedQuote = quote?.trim().slice(0, QUOTE_MAX_CHARS) || null;
      const actorHandle = await fetchCurrentUsername();

      const newEntry = {
        id: `repost-${Date.now()}`,
        user_id: user?.id || 'local-user',
        recipe_id: recipe.id,
        quote_text: trimmedQuote,
        created_at: new Date().toISOString(),
        actor_username: actorHandle.replace(/^@/, ''),
        recipe,
      };

      try {
        if (user?.id) {
          const { data, error } = await supabase
            .from('recipe_reposts')
            .insert({
              user_id: user.id,
              recipe_id: recipe.id,
              quote_text: trimmedQuote,
            })
            .select()
            .single();

          if (error) throw error;
          if (data) {
            newEntry.id = data.id;
          }
        }

        const storageKey = `cookly_reposts_${user?.id || 'guest'}`;
        try {
          const existing = JSON.parse(localStorage.getItem(storageKey) || '[]');
          const nextList = [
            newEntry,
            ...(Array.isArray(existing) ? existing : []),
          ];
          localStorage.setItem(storageKey, JSON.stringify(nextList));
        } catch {}

        setReposted(true);
        window.dispatchEvent(
          new CustomEvent('cookly:repost-created', { detail: newEntry })
        );

        showTemporaryToast(
          trimmedQuote
            ? language === 'en'
              ? `${actorHandle} quoted "${recipe.title}"`
              : `${actorHandle} citó "${recipe.title}"`
            : language === 'en'
            ? `${actorHandle} reposted "${recipe.title}"`
            : `${actorHandle} reposteó "${recipe.title}"`
        );
      } catch (err) {
        console.error('Error al repostear:', err);
        showTemporaryToast(
          language === 'en' ? 'Could not repost' : 'No se pudo repostear'
        );
      } finally {
        setReposting(false);
      }
    },
    [fetchCurrentUsername, language, recipe, reposting, showTemporaryToast, user?.id]
  );

  const handleRepostPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    longPressTriggeredRef.current = false;
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setQuoteText('');
      setShowQuoteModal(true);
    }, LONG_PRESS_MS);
  };

  const handleRepostPointerUp = async (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (!longPressTriggeredRef.current) {
      if (reposted) {
        await removeRepost();
      } else {
        await persistRepost(null);
      }
    }
  };

  const handleRepostPointerLeave = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleSubmitQuoteRepost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteText.trim() || reposting) return;
    await persistRepost(quoteText);
    setShowQuoteModal(false);
    setQuoteText('');
  };

  useEffect(() => {
    setRecipeUrl(recipe.id);
    return () => {
      clearDeepLinkFromUrl();
    };
  }, [recipe.id]);

  useEffect(() => {
    const preventBackgroundScroll = (e: Event) => {
      const target = e.target as Node | null;
      if (showQuoteModal || showCollectionSheet) {
        if (quoteBackdropRef.current && target && quoteBackdropRef.current.contains(target)) {
          if (e.cancelable) e.preventDefault();
        }
        return;
      }
      if (scrollContainerRef.current && target && scrollContainerRef.current.contains(target)) {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    window.addEventListener('wheel', preventBackgroundScroll, { passive: false });
    window.addEventListener('touchmove', preventBackgroundScroll, { passive: false });

    return () => {
      window.removeEventListener('wheel', preventBackgroundScroll);
      window.removeEventListener('touchmove', preventBackgroundScroll);
    };
  }, [showQuoteModal, showCollectionSheet]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length > 0) {
      touchStartYRef.current = e.touches[0].clientY;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (showQuoteModal || showCollectionSheet) return;
    const el = scrollContainerRef.current;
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

  const handleCloseModal = () => {
    clearDeepLinkFromUrl();
    onClose();
  };

  const handleAuthorClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!authorId) return;

    if (user && authorId === user.id) {
      if (onNavigateToProfile) {
        onNavigateToProfile();
      } else {
        window.dispatchEvent(new CustomEvent('navigate-to-profile'));
      }
      handleCloseModal();
    } else {
      setViewingUserId(authorId);
    }
  };

  const handleLike = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    await toggleLike(recipe.id);
  };

  const handleSavePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    saveLongPressTriggeredRef.current = false;
    if (saveLongPressTimerRef.current) {
      window.clearTimeout(saveLongPressTimerRef.current);
    }
    saveLongPressTimerRef.current = window.setTimeout(() => {
      saveLongPressTriggeredRef.current = true;
      openCollectionPicker();
    }, LONG_PRESS_MS);
  };

  const handleSavePointerUp = async (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (saveLongPressTimerRef.current) {
      window.clearTimeout(saveLongPressTimerRef.current);
      saveLongPressTimerRef.current = null;
    }
    if (!saveLongPressTriggeredRef.current) {
      await toggleSaved(recipe.id);
    }
  };

  const handleSavePointerLeave = () => {
    if (saveLongPressTimerRef.current) {
      window.clearTimeout(saveLongPressTimerRef.current);
      saveLongPressTimerRef.current = null;
    }
  };

  const handleCreateQuickCollection = async () => {
    if (!newCollectionName.trim() || isCreatingCollection) return;
    setIsCreatingCollection(true);
    try {
      const created = await createCollection(newCollectionName, newCollectionEmoji);
      if (created) {
        setSelectedCollectionIds((prev) =>
          prev.includes(created.id) ? prev : [...prev, created.id]
        );
        setNewCollectionName('');
        setShowCreateForm(false);
      }
    } finally {
      setIsCreatingCollection(false);
    }
  };

  const handleSaveCollectionSelection = async () => {
    await setRecipeCollections(recipe.id, selectedCollectionIds);
    setShowCollectionSheet(false);
    if (selectedCollectionIds.length > 0) {
      showTemporaryToast(
        language === 'en'
          ? `Added to ${selectedCollectionIds.length} ${
              selectedCollectionIds.length === 1 ? 'collection' : 'collections'
            }`
          : `Guardado en ${selectedCollectionIds.length} ${
              selectedCollectionIds.length === 1 ? 'carpeta' : 'carpetas'
            }`
      );
    } else {
      showTemporaryToast(
        language === 'en' ? 'Updated collections' : 'Carpetas actualizadas'
      );
    }
  };

  const handleShare = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const shareUrl = getRecipeShareUrl(recipe);
    const shareText =
      recipe.description ||
      (language === 'en'
        ? `Check out this recipe: ${recipe.title}`
        : `Mirá esta receta: ${recipe.title}`);

    try {
      if (isIosDevice() && typeof navigator.share === 'function') {
        await navigator.share({
          title: recipe.title,
          text: shareText,
          url: shareUrl,
        });
        triggerShareTick();
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        triggerShareTick();
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        triggerShareTick();
      }
    }
  };

  const handleAddToBasket = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    addRecipeToShoppingList(recipe);
    showTemporaryToast(
      language === 'en'
        ? 'Added to shopping list'
        : 'Agregado al canasto'
    );
  };

  const handleStartCooking = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setShowCookingMode(true);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setPhoto(url);
      setPhotoFile(file);
    }
  };

  const addIngredient = () => setIngredients((prev) => [...prev, '']);
  const addStep = () => setSteps((prev) => [...prev, '']);
  const removeIngredient = (i: number) =>
    setIngredients((prev) => prev.filter((_, idx) => idx !== i));
  const removeStep = (i: number) => setSteps((prev) => prev.filter((_, idx) => idx !== i));

  const canSave =
    title.trim() !== '' &&
    category !== '' &&
    duration.trim() !== '' &&
    servings.trim() !== '' &&
    ingredients.some((i) => i.trim() !== '') &&
    steps.some((s) => s.trim() !== '');

  async function handleDeleteRecipe() {
    try {
      setDeleting(true);
      await deleteRecipe(recipe.id);
      setShowDeleteModal(false);
      setToastMessage(t.recipeDeleted);
      setToast(true);
      setTimeout(() => {
        setToast(false);
        handleCloseModal();
      }, 1200);
    } catch (err) {
      console.error(err);
    } finally {
      setDeleting(false);
    }
  }

  async function handleUpdateRecipe() {
    if (!canSave || !user) return;
    try {
      setLoading(true);
      let imageUrl = recipe.image;

      if (photoFile) {
        const extension = photoFile.name.split('.').pop();
        const filePath = `${user.id}/${Date.now()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from('recipe-images')
          .upload(filePath, photoFile);

        if (uploadError) throw uploadError;

        const { data } = supabase.storage.from('recipe-images').getPublicUrl(filePath);
        imageUrl = data.publicUrl;
      }

      const { error: updateError } = await supabase
        .from('recipes')
        .update({
          title,
          description,
          category,
          duration: duration ? Number(duration) : null,
          servings: servings ? Number(servings) : null,
          image: imageUrl,
          ingredients: ingredients.filter((i) => i.trim() !== ''),
          steps: steps.filter((s) => s.trim() !== ''),
          is_public: isPublic,
        })
        .eq('id', recipe.id);

      if (updateError) throw updateError;

      setToastMessage(t.recipeUpdated);
      setToast(true);

      setTimeout(() => {
        setToast(false);
        handleCloseModal();
        window.location.reload();
      }, 1400);
    } catch (error) {
      console.error('Error actualizando receta:', error);
      alert(
        language === 'en' ? 'Could not update recipe' : 'No se pudo actualizar la receta'
      );
    } finally {
      setLoading(false);
    }
  }

  const quoteLength = quoteText.length;
  const quoteRemaining = QUOTE_MAX_CHARS - quoteLength;
  const quoteProgress = Math.min(quoteLength / QUOTE_MAX_CHARS, 1);
  const ringRadius = 9;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - quoteProgress);
  const isNearLimit = quoteRemaining <= 25 && quoteRemaining > 0;
  const isAtLimit = quoteRemaining <= 0;
  const canSendQuote = quoteText.trim().length > 0 && !isAtLimit && !reposting;

  const ringStrokeColor = isAtLimit
    ? '#FF3B30'
    : isNearLimit
    ? '#FF9500'
    : 'var(--accent-primary)';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: iosEase }}
      onClick={handleCloseModal}
      className="fixed inset-0 z-[100] flex touch-none select-none items-end justify-center overscroll-none bg-black/50 pt-11 backdrop-blur-md sm:items-center sm:p-4"
    >
      <motion.div
        ref={scrollContainerRef}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        initial={{ y: '100%', scale: 0.97, opacity: 0.85 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: '100%', scale: 0.97, opacity: 0.85 }}
        transition={{ type: 'spring', stiffness: 325, damping: 33, mass: 0.85 }}
        style={{
          backgroundColor: 'var(--bg-subtle)',
          color: 'var(--text-primary)',
        }}
        className={`relative max-h-[calc(100dvh-44px)] w-full max-w-[460px] overscroll-none rounded-t-[34px] shadow-[0_24px_64px_rgba(0,0,0,0.28)] sm:max-h-[88vh] sm:rounded-[36px] ${
          showQuoteModal || showCollectionSheet
            ? 'overflow-hidden touch-none'
            : 'touch-pan-y overflow-y-auto'
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-1/3 z-0 flex justify-center"
        >
          <motion.div
            animate={{
              scale: [1, 1.12, 0.96, 1],
              opacity: mode === 'dark' ? [0.12, 0.2, 0.12] : [0.09, 0.16, 0.09],
            }}
            transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              background: 'var(--accent-gradient)',
              filter: 'blur(78px)',
            }}
            className="h-52 w-52 rounded-full"
          />
        </div>

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -16, scale: 0.94, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -12, scale: 0.94, filter: 'blur(6px)' }}
              transition={{ duration: 0.24, ease: iosEase }}
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                borderColor: 'var(--border-subtle)',
              }}
              className="fixed left-1/2 top-12 z-[99999] -translate-x-1/2 rounded-full border px-5 py-3 text-xs font-extrabold shadow-[0_12px_30px_rgba(0,0,0,0.16)] backdrop-blur-2xl"
            >
              ✨ {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>

        {isEditing ? (
          <div
            style={{ backgroundColor: 'var(--bg-app)' }}
            className="relative z-10 min-h-full px-5 pb-28"
          >
            <div
              style={{
                backgroundColor:
                  mode === 'dark'
                    ? 'rgba(14, 14, 17, 0.85)'
                    : 'rgba(242, 242, 247, 0.85)',
                borderColor: 'var(--border-subtle)',
              }}
              className="sticky top-0 z-30 -mx-5 mb-5 flex items-center justify-between border-b px-5 pb-3.5 pt-4 backdrop-blur-2xl backdrop-saturate-150"
            >
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => setIsEditing(false)}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
                className="cursor-pointer rounded-full border-none px-4 py-2 text-xs font-bold shadow-xs transition-opacity hover:opacity-90"
              >
                {t.cancel}
              </motion.button>

              <span className="text-[15px] font-extrabold tracking-[-0.3px]">
                {tAdd.editTitle}
              </span>

              <motion.button
                type="button"
                whileTap={canSave && !loading ? { scale: 0.94 } : undefined}
                disabled={loading || !canSave}
                onClick={handleUpdateRecipe}
                style={
                  canSave
                    ? {
                        background: 'var(--accent-gradient)',
                        color: 'var(--accent-on-primary)',
                        boxShadow: '0 6px 16px var(--accent-ring)',
                      }
                    : {
                        backgroundColor: 'var(--bg-pill)',
                        color: 'var(--text-muted)',
                      }
                }
                className={`flex items-center gap-1 rounded-full border-none px-4 py-2 text-xs font-extrabold transition-all duration-200 ${
                  canSave ? 'cursor-pointer hover:brightness-105' : 'cursor-default'
                }`}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                {loading
                  ? language === 'en'
                    ? 'Saving...'
                    : 'Guardando...'
                  : t.saveChanges}
              </motion.button>
            </div>

            <div className="mb-5">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={() => fileRef.current?.click()}
                style={
                  photo
                    ? { backgroundColor: '#18181B' }
                    : {
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                      }
                }
                className={`relative flex h-[184px] w-full cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-[24px] transition-all ${
                  photo ? 'border-none shadow-[0_8px_24px_rgba(0,0,0,0.08)]' : 'border-2 border-dashed'
                }`}
              >
                {photo ? (
                  <>
                    <img
                      src={photo}
                      alt={title}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                    <div className="absolute bottom-3 right-3 rounded-full border border-white/25 bg-black/50 px-3.5 py-1.5 backdrop-blur-md">
                      <span className="text-[11px] font-bold text-white">
                        {tAdd.changePhoto}
                      </span>
                    </div>
                  </>
                ) : (
                  <span
                    style={{ color: 'var(--accent-text)' }}
                    className="text-sm font-bold"
                  >
                    {tAdd.addPhoto}
                  </span>
                )}
              </motion.button>
            </div>

            <Field label={tAdd.recipeTitle} required>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  borderColor: 'var(--border-subtle)',
                }}
                className="w-full rounded-[18px] border px-4 py-3.5 text-[15px] font-semibold shadow-[0_2px_10px_rgba(0,0,0,0.03)] outline-none transition-all duration-200 focus:border-[var(--accent-primary)]"
              />
            </Field>

            <Field label={tAdd.description}>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  borderColor: 'var(--border-subtle)',
                }}
                className="w-full resize-none rounded-[18px] border px-4 py-3.5 text-[15px] font-medium shadow-[0_2px_10px_rgba(0,0,0,0.03)] outline-none transition-all duration-200 focus:border-[var(--accent-primary)]"
              />
            </Field>

            <Field label={tAdd.category} required>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <motion.button
                      key={cat.id}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setCategory(cat.id)}
                      style={{
                        backgroundColor: active ? cat.color : 'var(--bg-surface)',
                        color: active ? '#FFFFFF' : 'var(--text-primary)',
                        borderColor: active ? cat.color : 'var(--border-subtle)',
                      }}
                      className="flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-extrabold shadow-2xs transition-all duration-200"
                    >
                      <span>{cat.emoji}</span>
                      <span>{cat.name[language]}</span>
                    </motion.button>
                  );
                })}
              </div>
            </Field>

            <div className="mb-5 grid grid-cols-2 gap-3">
              <Field label={tAdd.duration} required>
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="w-full rounded-[18px] border px-4 py-3.5 text-[15px] font-semibold shadow-[0_2px_10px_rgba(0,0,0,0.03)] outline-none transition-all duration-200 focus:border-[var(--accent-primary)]"
                />
              </Field>

              <Field label={tAdd.servings} required>
                <input
                  type="number"
                  value={servings}
                  onChange={(e) => setServings(e.target.value)}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="w-full rounded-[18px] border px-4 py-3.5 text-[15px] font-semibold shadow-[0_2px_10px_rgba(0,0,0,0.03)] outline-none transition-all duration-200 focus:border-[var(--accent-primary)]"
                />
              </Field>
            </div>

            <Field
              label={
                tAdd.visibility || (language === 'en' ? 'Visibility' : 'Visibilidad')
              }
            >
              <div
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
                className="flex items-center justify-between rounded-[22px] border px-4 py-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
              >
                <div className="flex items-center gap-3">
                  <div
                    style={
                      isPublic
                        ? {
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-text)',
                          }
                        : {
                            backgroundColor: 'var(--bg-pill)',
                            color: 'var(--text-secondary)',
                          }
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-full text-lg transition-colors duration-300"
                  >
                    {isPublic ? '🌍' : '🔒'}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-extrabold">
                      {isPublic
                        ? tAdd.public || (language === 'en' ? 'Public' : 'Público')
                        : tAdd.private || (language === 'en' ? 'Private' : 'Privado')}
                    </span>
                    <span
                      style={{ color: 'var(--text-muted)' }}
                      className="text-[11px] font-medium"
                    >
                      {language === 'en'
                        ? isPublic
                          ? 'Anyone can discover this recipe'
                          : 'Kept private in your profile'
                        : isPublic
                        ? 'Cualquiera puede ver esta receta'
                        : 'Guardada en privado en tu perfil'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isPublic}
                  onClick={() => setIsPublic((prev) => !prev)}
                  style={
                    isPublic
                      ? {
                          background: 'var(--accent-gradient)',
                          boxShadow: '0 6px 16px var(--accent-ring)',
                        }
                      : { backgroundColor: 'var(--bg-pill)' }
                  }
                  className="relative flex h-[32px] w-[54px] shrink-0 cursor-pointer items-center rounded-full border-none p-[3px] transition-colors duration-300"
                >
                  <motion.span
                    layout
                    transition={{ type: 'spring', stiffness: 540, damping: 34 }}
                    className={`h-[26px] w-[26px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.2)] ${
                      isPublic ? 'ml-auto' : 'mr-auto'
                    }`}
                  />
                </button>
              </div>
            </Field>

            <Field label={tAdd.ingredients} required>
              <div className="flex flex-col gap-2.5">
                {ingredients.map((ing, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-text)',
                      }}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
                    >
                      {i + 1}
                    </span>
                    <input
                      type="text"
                      value={ing}
                      onChange={(e) =>
                        setIngredients((prev) =>
                          prev.map((v, idx) => (idx === i ? e.target.value : v))
                        )
                      }
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        borderColor: 'var(--border-subtle)',
                      }}
                      className="flex-1 rounded-[16px] border px-3.5 py-2.5 text-sm font-medium shadow-2xs outline-none transition-all focus:border-[var(--accent-primary)]"
                    />
                    {ingredients.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeIngredient(i)}
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-[#FF3B30]/10 text-sm font-bold text-[#FF3B30] transition-colors hover:bg-[#FF3B30]/20"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addIngredient}
                  style={{
                    borderColor: 'var(--accent-primary)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--accent-text)',
                  }}
                  className="mt-1 cursor-pointer rounded-[16px] border border-dashed py-2.5 text-xs font-extrabold transition-opacity hover:opacity-85"
                >
                  + {tAdd.addIngredient}
                </button>
              </div>
            </Field>

            <Field label={tAdd.steps} required>
              <div className="flex flex-col gap-2.5">
                {steps.map((step, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span
                      style={{
                        background: 'var(--accent-gradient)',
                        color: 'var(--accent-on-primary)',
                      }}
                      className="mt-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
                    >
                      {i + 1}
                    </span>
                    <textarea
                      value={step}
                      onChange={(e) =>
                        setSteps((prev) =>
                          prev.map((v, idx) => (idx === i ? e.target.value : v))
                        )
                      }
                      rows={2}
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        borderColor: 'var(--border-subtle)',
                      }}
                      className="flex-1 resize-none rounded-[16px] border px-3.5 py-2.5 text-sm font-medium shadow-2xs outline-none transition-all focus:border-[var(--accent-primary)]"
                    />
                    {steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeStep(i)}
                        className="mt-2 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-[#FF3B30]/10 text-sm font-bold text-[#FF3B30] transition-colors hover:bg-[#FF3B30]/20"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addStep}
                  style={{
                    borderColor: 'var(--accent-primary)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--accent-text)',
                  }}
                  className="mt-1 cursor-pointer rounded-[16px] border border-dashed py-2.5 text-xs font-extrabold transition-opacity hover:opacity-85"
                >
                  + {tAdd.addStep}
                </button>
              </div>
            </Field>
          </div>
        ) : (
          <div className="relative z-10 pb-24">
            <div className="sticky top-0 z-0 h-[312px] w-full overflow-hidden bg-zinc-900">
              <motion.img
                src={recipe.image}
                alt={recipe.title}
                draggable={false}
                initial={{ scale: 1.08, filter: 'blur(8px)' }}
                animate={{ scale: 1, filter: 'blur(0px)' }}
                transition={{ duration: 0.55, ease: iosEase }}
                style={{
                  scale: heroImageScale,
                  filter: heroFilter,
                  willChange: 'transform, filter',
                }}
                className="h-full w-full object-cover"
              />
              <motion.div
                style={{ opacity: heroOverlayOpacity }}
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-black/15 to-black/85"
              />

              <div className="pointer-events-none absolute left-1/2 top-2.5 h-1 w-9 -translate-x-1/2 rounded-full bg-white/60 sm:hidden" />

              <div className="absolute inset-x-4 top-4 z-20 flex items-center justify-between">
                {currentCategory && categoryBadgeStyle ? (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.94, filter: 'blur(6px)' }}
                    animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                    transition={{ delay: 0.1, duration: 0.42, ease: iosEase }}
                    style={{
                      opacity: categoryBadgeOpacity,
                      y: categoryBadgeY,
                      backgroundColor: categoryBadgeStyle.backgroundColor,
                      color: categoryBadgeStyle.color,
                      borderColor: categoryBadgeStyle.borderColor,
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold shadow-xs backdrop-blur-md transition-colors duration-200"
                  >
                    <span>{currentCategory.emoji}</span>
                    <span>{currentCategory.name[language]}</span>
                  </motion.div>
                ) : (
                  <span />
                )}

                <motion.button
                  type="button"
                  aria-label="Cerrar"
                  initial={{ opacity: 0, scale: 0.85, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  transition={{ delay: 0.12, duration: 0.4, ease: iosEase }}
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={handleCloseModal}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-black/55 text-white shadow-md backdrop-blur-xl transition-colors hover:bg-black/70"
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

              <motion.div
                style={{
                  opacity: heroInfoOpacity,
                  y: heroInfoY,
                  willChange: 'transform, opacity',
                }}
                className="pointer-events-none absolute inset-x-5 bottom-11"
              >
                <motion.h2
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.12, duration: 0.38, ease: iosEase }}
                  style={{ willChange: 'transform, opacity' }}
                  className="m-0 text-[25px] font-black leading-[1.12] tracking-[-0.5px] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]"
                >
                  {recipe.title}
                </motion.h2>

                {formattedUsername && (
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.18, duration: 0.34, ease: iosEase }}
                    style={{ willChange: 'transform, opacity' }}
                    onClick={handleAuthorClick}
                    className="pointer-events-auto mt-2.5 inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/18 py-1 pl-1 pr-3 text-white backdrop-blur-xl transition-colors duration-200 hover:bg-white/28"
                  >
                    {(recipe.author?.avatar || recipeAny.profiles?.avatar) && (
                      <img
                        src={recipe.author?.avatar || recipeAny.profiles?.avatar}
                        alt={formattedUsername}
                        className="h-6 w-6 rounded-full object-cover"
                      />
                    )}
                    <span className="text-xs font-bold tracking-[-0.1px]">
                      {formattedUsername}
                    </span>
                  </motion.button>
                )}
              </motion.div>
            </div>

            <div
              style={{ backgroundColor: 'var(--bg-subtle)' }}
              className="relative z-10 -mt-7 rounded-t-[30px] px-5 pt-5 shadow-[0_-12px_32px_rgba(0,0,0,0.12)]"
            >
              <motion.div
                initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ delay: 0.18, duration: 0.45, ease: iosEase }}
                className="mb-4 flex flex-col gap-2.5 overflow-visible"
              >
                <div
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.06)',
                  }}
                  className="flex h-[52px] w-full items-center justify-between gap-1.5 overflow-visible rounded-[24px] border p-1.5 backdrop-blur-xl"
                >
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.94 }}
                    transition={iosSpring}
                    onClick={handleLike}
                    style={
                      liked
                        ? undefined
                        : {
                            backgroundColor: 'var(--bg-pill)',
                            color: 'var(--text-primary)',
                          }
                    }
                    className={`flex h-full flex-1 cursor-pointer items-center justify-center gap-1 rounded-[18px] border-none px-2 text-xs font-black transition-colors duration-200 ${
                      liked
                        ? 'bg-[#FF2D55]/16 text-[#FF2D55] shadow-[0_4px_14px_rgba(255,45,85,0.2)]'
                        : 'hover:opacity-90'
                    }`}
                  >
                    <motion.svg
                      key={liked ? 'liked' : 'unliked'}
                      initial={{ scale: 0.78 }}
                      animate={{ scale: 1 }}
                      transition={iosSpring}
                      className="h-[18px] w-[18px] shrink-0"
                      viewBox="0 0 24 24"
                      fill={liked ? '#FF2D55' : 'none'}
                      stroke={liked ? '#FF2D55' : 'currentColor'}
                      strokeWidth="2.4"
                    >
                      <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                    </motion.svg>
                    <span className="leading-none tabular-nums">{likes}</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    aria-label={language === 'en' ? 'Repost' : 'Repostear'}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.92 }}
                    transition={iosSpring}
                    onPointerDown={handleRepostPointerDown}
                    onPointerUp={handleRepostPointerUp}
                    onPointerLeave={handleRepostPointerLeave}
                    onPointerCancel={handleRepostPointerLeave}
                    style={
                      reposted
                        ? repostActiveStyle
                        : {
                            backgroundColor: 'var(--bg-pill)',
                            color: 'var(--text-primary)',
                          }
                    }
                    className="flex h-full w-10 shrink-0 cursor-pointer items-center justify-center rounded-[18px] border-none transition-all duration-200 hover:opacity-95"
                  >
                    <motion.span
                      key={reposted ? 'reposted' : 'idle-repost'}
                      initial={{ scale: 0.75, rotate: reposted ? -18 : 0 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={iosSpring}
                      className="flex items-center justify-center"
                    >
                      <Repeat2 size={18} strokeWidth={2.45} />
                    </motion.span>
                  </motion.button>

                  <motion.button
                    type="button"
                    aria-label="Save"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.94 }}
                    transition={iosSpring}
                    onPointerDown={handleSavePointerDown}
                    onPointerUp={handleSavePointerUp}
                    onPointerLeave={handleSavePointerLeave}
                    onPointerCancel={handleSavePointerLeave}
                    style={
                      saved
                        ? savedActiveStyle
                        : {
                            backgroundColor: 'var(--bg-pill)',
                            color: 'var(--text-primary)',
                          }
                    }
                    className="flex h-full flex-1 cursor-pointer items-center justify-center gap-1 rounded-[18px] border-none px-2.5 text-xs font-black transition-all duration-200 hover:opacity-95"
                  >
                    <motion.svg
                      key={saved ? 'saved' : 'unsaved'}
                      initial={{ scale: 0.76, rotate: saved ? -8 : 0 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={iosSpring}
                      className="h-[17px] w-[17px] shrink-0"
                      viewBox="0 0 24 24"
                      fill={saved ? 'currentColor' : 'none'}
                      stroke="currentColor"
                      strokeWidth="2.4"
                    >
                      <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
                    </motion.svg>
                    <span className="truncate leading-none">
                      {saved
                        ? language === 'en'
                          ? 'Saved'
                          : 'Guardado'
                        : language === 'en'
                        ? 'Save'
                        : 'Guardar'}
                    </span>
                  </motion.button>

                  <motion.button
                    type="button"
                    aria-label={shareLabel}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.93 }}
                    transition={iosSpring}
                    onClick={handleShare}
                    style={
                      shareCopied
                        ? {
                            backgroundColor: 'rgba(52, 199, 89, 0.18)',
                            color: mode === 'dark' ? '#34C759' : '#15803D',
                          }
                        : {
                            backgroundColor: 'var(--bg-pill)',
                            color: 'var(--text-primary)',
                          }
                    }
                    className="flex h-full w-10 shrink-0 cursor-pointer items-center justify-center rounded-[18px] border-none transition-all duration-200 hover:opacity-90"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {shareCopied ? (
                        <motion.span
                          key="share-tick"
                          initial={{ scale: 0.4, rotate: -25, opacity: 0 }}
                          animate={{ scale: 1, rotate: 0, opacity: 1 }}
                          exit={{ scale: 0.5, rotate: 20, opacity: 0 }}
                          transition={iosSpring}
                          className="flex items-center justify-center"
                        >
                          <Check size={18} strokeWidth={2.8} />
                        </motion.span>
                      ) : (
                        <motion.span
                          key="share-icon"
                          initial={{ scale: 0.6, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.6, opacity: 0 }}
                          transition={{ duration: 0.16, ease: iosEase }}
                          className="flex items-center justify-center"
                        >
                          <svg
                            className="h-[18px] w-[18px] shrink-0"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                            <polyline points="16 6 12 2 8 6" />
                            <line x1="12" y1="2" x2="12" y2="15" />
                          </svg>
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 overflow-visible">
                  <motion.button
                    type="button"
                    aria-label={
                      isAllIngredientsInBasket
                        ? language === 'en'
                          ? 'Ingredients added to shopping basket'
                          : 'Ingredientes agregados al canasto'
                        : language === 'en'
                        ? 'Add ingredients to shopping basket'
                        : 'Agregar ingredientes al canasto'
                    }
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    transition={iosSpring}
                    onClick={handleAddToBasket}
                    style={
                      isAllIngredientsInBasket
                        ? {
                            borderColor: 'var(--accent-primary)',
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-text)',
                          }
                        : {
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }
                    }
                    className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-[20px] border px-3.5 text-[13px] font-black tracking-[-0.15px] shadow-[0_4px_14px_rgba(0,0,0,0.04)] transition-all duration-200 hover:opacity-95"
                  >
                    {isAllIngredientsInBasket ? (
                      <svg
                        className="h-[18px] w-[18px] shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    ) : (
                      <svg
                        className="h-[18px] w-[18px] shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="9" cy="21" r="1" />
                        <circle cx="20" cy="21" r="1" />
                        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                      </svg>
                    )}
                    <span className="truncate leading-none">
                      {isAllIngredientsInBasket
                        ? language === 'en'
                          ? 'Added'
                          : 'Agregado'
                        : language === 'en'
                        ? 'Basket'
                        : 'Canasto'}
                    </span>
                  </motion.button>

                  <motion.button
                    type="button"
                    aria-label={cookLabel}
                    whileHover={{ scale: 1.025 }}
                    whileTap={{ scale: 0.96 }}
                    transition={iosSpring}
                    onClick={handleStartCooking}
                    style={{
                      background: 'var(--accent-gradient)',
                      color: 'var(--accent-on-primary)',
                      boxShadow: '0 10px 24px var(--accent-ring)',
                    }}
                    className="relative z-10 flex h-12 w-full cursor-pointer items-center justify-center gap-2 overflow-visible rounded-[20px] border-none px-4 text-[13px] font-black tracking-[-0.15px] transition-all duration-200 hover:brightness-105"
                  >
                    <svg
                      className="h-[17px] w-[17px] shrink-0"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    >
                      <polygon points="6 4 20 12 6 20 6 4" />
                    </svg>
                    <span className="truncate leading-none">{cookLabel}</span>
                  </motion.button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="flex items-center gap-2.5 rounded-[20px] border px-3.5 py-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FF9500]/14 text-sm">
                      ⏱
                    </div>
                    <div className="min-w-0">
                      <span
                        style={{ color: 'var(--text-muted)' }}
                        className="block text-[10px] font-bold uppercase tracking-[0.04em]"
                      >
                        {language === 'en' ? 'Time' : 'Tiempo'}
                      </span>
                      <span className="block truncate text-[13px] font-extrabold">
                        {recipe.duration ?? 0} {minutesLabel}
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="flex items-center gap-2.5 rounded-[20px] border px-3.5 py-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#34C759]/14 text-sm">
                      🍽
                    </div>
                    <div className="min-w-0">
                      <span
                        style={{ color: 'var(--text-muted)' }}
                        className="block text-[10px] font-bold uppercase tracking-[0.04em]"
                      >
                        {language === 'en' ? 'Yield' : 'Rinde'}
                      </span>
                      <span className="block truncate text-[13px] font-extrabold">
                        {recipe.servings ?? 0} {servingsLabel}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>

              {recipe.description && (
                <motion.div
                  initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ delay: 0.24, duration: 0.44, ease: iosEase }}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="mb-5 rounded-[22px] border px-4 py-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
                >
                  <p
                    style={{ color: 'var(--text-secondary)' }}
                    className="m-0 text-sm leading-[1.58]"
                  >
                    {recipe.description}
                  </p>
                </motion.div>
              )}

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.28, duration: 0.4, ease: iosEase }}
                style={{ backgroundColor: 'var(--bg-pill)' }}
                className="relative mb-4 grid grid-cols-2 rounded-full p-1"
              >
                {(['ingredients', 'steps'] as const).map((tab) => {
                  const isSelected = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      style={{
                        color: isSelected
                          ? 'var(--text-primary)'
                          : 'var(--text-secondary)',
                      }}
                      className="relative z-10 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-[13px] font-extrabold transition-colors duration-200"
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="recipeDetailSegment"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          style={{ backgroundColor: 'var(--bg-surface)' }}
                          className="absolute inset-0 -z-10 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.08)]"
                        />
                      )}
                      {tab === 'ingredients' ? t.ingredientsTab : t.stepsTab}
                    </button>
                  );
                })}
              </motion.div>

              <AnimatePresence mode="wait">
                {activeTab === 'ingredients' ? (
                  <motion.div
                    key="ingredients"
                    initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
                    transition={{ duration: 0.25, ease: iosEase }}
                    className="mb-6 flex flex-col gap-2"
                  >
                    {recipe.ingredients?.map((ingredient, i) => (
                      <div
                        key={i}
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                        }}
                        className="flex items-center gap-3 rounded-[18px] border px-3.5 py-3 shadow-[0_1px_6px_rgba(0,0,0,0.025)]"
                      >
                        <span
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-text)',
                          }}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black"
                        >
                          {i + 1}
                        </span>
                        <span className="text-sm font-semibold">
                          {ingredient}
                        </span>
                      </div>
                    ))}
                  </motion.div>
                ) : (
                  <motion.div
                    key="steps"
                    initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
                    transition={{ duration: 0.25, ease: iosEase }}
                    className="mb-6 flex flex-col gap-2.5"
                  >
                    {recipe.steps?.map((step, i) => (
                      <div
                        key={i}
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                        }}
                        className="flex items-start gap-3 rounded-[20px] border p-4 shadow-[0_1px_6px_rgba(0,0,0,0.025)]"
                      >
                        <span
                          style={{
                            background: 'var(--accent-gradient)',
                            color: 'var(--accent-on-primary)',
                          }}
                          className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black shadow-2xs"
                        >
                          {i + 1}
                        </span>
                        <p className="m-0 text-sm font-medium leading-[1.6]">
                          {step}
                        </p>
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {isOwner && (
                <div className="mb-4 flex items-center gap-2">
                  <div
                    style={
                      isPublic
                        ? {
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }
                        : {
                            backgroundColor:
                              mode === 'dark'
                                ? 'rgba(255, 149, 0, 0.14)'
                                : 'rgba(255, 149, 0, 0.12)',
                            borderColor:
                              mode === 'dark'
                                ? 'rgba(255, 149, 0, 0.35)'
                                : 'rgba(255, 149, 0, 0.28)',
                            color: mode === 'dark' ? '#FFB340' : '#C96A00',
                          }
                    }
                    className="flex h-10 shrink-0 select-none items-center gap-1.5 rounded-[16px] border px-3 text-xs font-extrabold shadow-[0_2px_8px_rgba(0,0,0,0.03)]"
                  >
                    {isPublic ? (
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <line x1="2" y1="12" x2="22" y2="12" />
                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                      </svg>
                    ) : (
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    )}
                    <span>{visibilityLabel}</span>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setIsEditing(true)}
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-text)',
                    }}
                    className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[16px] border-none text-xs font-extrabold transition-opacity hover:opacity-85"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                    </svg>
                    <span>{t.editRecipe}</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    aria-label={t.deleteRecipe}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setShowDeleteModal(true)}
                    className="flex h-10 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[16px] border-none bg-[#FF3B30]/10 text-[#FF3B30] transition-colors hover:bg-[#FF3B30]/18"
                  >
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </motion.button>
                </div>
              )}
            </div>
          </div>
        )}

        <AnimatePresence>
          {showCollectionSheet && (
            <motion.div
              ref={quoteBackdropRef}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: iosEase }}
              onClick={() => setShowCollectionSheet(false)}
              className="fixed inset-0 z-[9999] flex touch-none items-end justify-center overscroll-none bg-black/55 p-2.5 backdrop-blur-md sm:items-center sm:p-4"
            >
              <motion.div
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, y: 42, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 32, scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  borderColor: 'var(--border-subtle)',
                }}
                className="w-full max-w-[404px] overflow-hidden rounded-[32px] border p-4 shadow-[0_28px_72px_rgba(0,0,0,0.42)] backdrop-blur-2xl"
              >
                <div className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-current opacity-20 sm:hidden" />

                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      style={{
                        background: 'var(--accent-gradient)',
                        color: 'var(--accent-on-primary)',
                        boxShadow: '0 6px 16px var(--accent-ring)',
                      }}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl"
                    >
                      <FolderHeart size={17} strokeWidth={2.5} />
                    </div>
                    <div className="min-w-0">
                      <p className="m-0 text-[15px] font-black tracking-[-0.25px]">
                        {language === 'en' ? 'Save to folder' : 'Guardar en carpeta'}
                      </p>
                      <p
                        style={{ color: 'var(--text-muted)' }}
                        className="m-0 truncate text-[11px] font-semibold"
                      >
                        {recipe.title}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setShowCreateForm((prev) => !prev)}
                      style={
                        showCreateForm
                          ? {
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-text)',
                            }
                          : {
                              backgroundColor: 'var(--bg-pill)',
                              color: 'var(--text-primary)',
                            }
                      }
                      className="flex h-8 cursor-pointer items-center gap-1 rounded-full border-none px-3 text-[11px] font-extrabold transition-colors"
                    >
                      <Plus size={13} strokeWidth={2.8} />
                      <span>{language === 'en' ? 'New' : 'Nueva'}</span>
                    </motion.button>

                    <button
                      type="button"
                      aria-label={language === 'en' ? 'Close' : 'Cerrar'}
                      onClick={() => setShowCollectionSheet(false)}
                      style={{
                        backgroundColor: 'var(--bg-pill)',
                        color: 'var(--text-secondary)',
                      }}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-none transition-opacity hover:opacity-80"
                    >
                      <X size={15} strokeWidth={2.5} />
                    </button>
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {showCreateForm && (
                    <motion.div
                      key="create-collection-panel"
                      initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                      animate={{ opacity: 1, height: 'auto', marginBottom: 12 }}
                      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                      transition={{ duration: 0.22, ease: iosEase }}
                      className="overflow-hidden"
                    >
                      <div
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border-subtle)',
                        }}
                        className="rounded-[22px] border p-3"
                      >
                        <div className="mb-2.5 flex items-center justify-between gap-1">
                          {COLLECTION_EMOJIS.map((em) => {
                            const active = newCollectionEmoji === em;
                            return (
                              <button
                                key={em}
                                type="button"
                                onClick={() => setNewCollectionEmoji(em)}
                                style={{
                                  backgroundColor: active
                                    ? 'var(--accent-soft)'
                                    : 'var(--bg-surface)',
                                  borderColor: active
                                    ? 'var(--accent-primary)'
                                    : 'transparent',
                                }}
                                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border text-sm transition-all"
                              >
                                {em}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-2">
                          <div
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-subtle)',
                            }}
                            className="flex flex-1 items-center gap-2 rounded-2xl border px-3 py-2 focus-within:border-[var(--accent-primary)]"
                          >
                            <span className="text-base leading-none">
                              {newCollectionEmoji}
                            </span>
                            <input
                              type="text"
                              value={newCollectionName}
                              onChange={(e) => setNewCollectionName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleCreateQuickCollection();
                                }
                              }}
                              placeholder={
                                language === 'en'
                                  ? 'Folder name (e.g. Desserts)...'
                                  : 'Nombre (ej. Postres, Rápidas)...'
                              }
                              style={{ color: 'var(--text-primary)' }}
                              className="w-full border-none bg-transparent text-xs font-bold outline-none placeholder:text-[var(--text-muted)]"
                            />
                          </div>

                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.93 }}
                            disabled={!newCollectionName.trim() || isCreatingCollection}
                            onClick={handleCreateQuickCollection}
                            style={
                              newCollectionName.trim()
                                ? {
                                    background: 'var(--accent-gradient)',
                                    color: 'var(--accent-on-primary)',
                                    boxShadow: '0 4px 12px var(--accent-ring)',
                                  }
                                : {
                                    backgroundColor: 'var(--bg-pill)',
                                    color: 'var(--text-muted)',
                                  }
                            }
                            className="flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-2xl border-none px-3 text-xs font-black disabled:cursor-default disabled:opacity-50"
                          >
                            <FolderPlus size={14} strokeWidth={2.5} />
                            <span>{language === 'en' ? 'Create' : 'Crear'}</span>
                          </motion.button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="max-h-56 space-y-2 overflow-y-auto pr-0.5">
                  {collections.length === 0 ? (
                    <div
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border-subtle)',
                      }}
                      className="rounded-[22px] border border-dashed px-4 py-7 text-center"
                    >
                      <p className="m-0 text-xs font-extrabold">
                        {language === 'en'
                          ? 'No folders yet'
                          : 'Todavía no tenés carpetas'}
                      </p>
                      <p
                        style={{ color: 'var(--text-muted)' }}
                        className="m-0 mt-1 text-[11px] font-medium"
                      >
                        {language === 'en'
                          ? 'Tap "New" above to create your first folder'
                          : 'Tocá "Nueva" arriba para crear tu primera carpeta'}
                      </p>
                    </div>
                  ) : (
                    collections.map((col) => {
                      const isChecked = selectedCollectionIds.includes(col.id);
                      return (
                        <motion.button
                          key={col.id}
                          type="button"
                          whileTap={{ scale: 0.985 }}
                          onClick={() =>
                            setSelectedCollectionIds((prev) =>
                              prev.includes(col.id)
                                ? prev.filter((id) => id !== col.id)
                                : [...prev, col.id]
                            )
                          }
                          style={{
                            backgroundColor: isChecked
                              ? 'var(--accent-soft)'
                              : 'var(--bg-subtle)',
                            borderColor: isChecked
                              ? 'var(--accent-primary)'
                              : 'var(--border-subtle)',
                          }}
                          className="flex w-full cursor-pointer items-center justify-between rounded-[22px] border px-3.5 py-3 text-left transition-all"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--border-subtle)',
                              }}
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border text-lg shadow-2xs"
                            >
                              {col.emoji}
                            </span>
                            <div className="min-w-0">
                              <p className="m-0 truncate text-[13px] font-black">
                                {col.name}
                              </p>
                              <p
                                style={{ color: 'var(--text-muted)' }}
                                className="m-0 text-[11px] font-bold"
                              >
                                {col.recipeIds.length}{' '}
                                {language === 'en'
                                  ? col.recipeIds.length === 1
                                    ? 'recipe'
                                    : 'recipes'
                                  : col.recipeIds.length === 1
                                  ? 'receta'
                                  : 'recetas'}
                              </p>
                            </div>
                          </div>

                          <span
                            style={
                              isChecked
                                ? {
                                    background: 'var(--accent-gradient)',
                                    color: 'var(--accent-on-primary)',
                                    boxShadow: '0 4px 12px var(--accent-ring)',
                                  }
                                : {
                                    backgroundColor: 'var(--bg-pill)',
                                    color: 'transparent',
                                  }
                            }
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all"
                          >
                            <Check size={14} strokeWidth={3} />
                          </span>
                        </motion.button>
                      );
                    })
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2.5">
                  <span
                    style={{ color: 'var(--text-muted)' }}
                    className="pl-1 text-[11px] font-bold"
                  >
                    {selectedCollectionIds.length}{' '}
                    {language === 'en' ? 'selected' : 'seleccionadas'}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCollectionSheet(false)}
                      style={{
                        backgroundColor: 'var(--bg-pill)',
                        color: 'var(--text-primary)',
                      }}
                      className="h-10 cursor-pointer rounded-full border-none px-4 text-xs font-extrabold"
                    >
                      {t.cancel}
                    </button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={handleSaveCollectionSelection}
                      style={{
                        background: 'var(--accent-gradient)',
                        color: 'var(--accent-on-primary)',
                        boxShadow: '0 6px 16px var(--accent-ring)',
                      }}
                      className="h-10 cursor-pointer rounded-full border-none px-5 text-xs font-extrabold"
                    >
                      {language === 'en' ? 'Save' : 'Guardar'}
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showQuoteModal && (
            <motion.div
              ref={quoteBackdropRef}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: iosEase }}
              onClick={() => setShowQuoteModal(false)}
              className="fixed inset-0 z-[9999] flex touch-none items-center justify-center overscroll-none bg-black/60 p-4 backdrop-blur-md"
            >
              <motion.form
                onSubmit={handleSubmitQuoteRepost}
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, y: 18, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 14, scale: 0.95 }}
                transition={iosSpring}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  borderColor: 'var(--border-subtle)',
                }}
                className="w-full max-w-[388px] overflow-hidden rounded-[30px] border p-4 shadow-[0_24px_64px_rgba(0,0,0,0.36)] backdrop-blur-2xl"
              >
                <div className="mb-3 flex items-center justify-between px-0.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#34C759]/16 text-[#34C759]">
                      <Repeat2 size={15} strokeWidth={2.5} />
                    </span>
                    <span className="text-[14px] font-black tracking-[-0.2px]">
                      {language === 'en' ? 'Quote recipe' : 'Citar receta'}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={language === 'en' ? 'Close' : 'Cerrar'}
                    onClick={() => setShowQuoteModal(false)}
                    style={{
                      backgroundColor: 'var(--bg-pill)',
                      color: 'var(--text-secondary)',
                    }}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-none transition-opacity hover:opacity-80"
                  >
                    <X size={15} strokeWidth={2.5} />
                  </button>
                </div>

                <div
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="mb-3.5 overflow-hidden rounded-[22px] border shadow-[0_6px_18px_rgba(0,0,0,0.06)]"
                >
                  <div className="relative h-32 w-full overflow-hidden bg-zinc-900">
                    {recipe.image ? (
                      <img
                        src={recipe.image}
                        alt={recipe.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div
                        style={{ background: 'var(--accent-gradient)' }}
                        className="flex h-full w-full items-center justify-center text-3xl"
                      >
                        🍽
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

                    <div className="absolute inset-x-3 top-2.5 flex items-center justify-between gap-2">
                      {currentCategory && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/50 px-2.5 py-1 text-[10px] font-extrabold text-white backdrop-blur-md">
                          <span>{currentCategory.emoji}</span>
                          <span>{currentCategory.name[language]}</span>
                        </span>
                      )}

                      {recipe.duration ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/50 px-2.5 py-1 text-[10px] font-extrabold text-white backdrop-blur-md">
                          <span>⏱</span>
                          <span>
                            {recipe.duration} {minutesLabel}
                          </span>
                        </span>
                      ) : null}
                    </div>

                    <div className="absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="m-0 truncate text-[14px] font-black leading-tight text-white drop-shadow-xs">
                          {recipe.title}
                        </p>
                        {formattedUsername && (
                          <p className="m-0 mt-0.5 truncate text-[11px] font-bold text-white/85">
                            {formattedUsername}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: isAtLimit ? '#FF3B30' : 'var(--border-subtle)',
                  }}
                  className="flex items-end gap-2 rounded-[22px] border p-2 pl-3.5 transition-colors focus-within:border-[var(--accent-primary)]"
                >
                  <textarea
                    value={quoteText}
                    onChange={(e) =>
                      setQuoteText(e.target.value.slice(0, QUOTE_MAX_CHARS))
                    }
                    rows={2}
                    maxLength={QUOTE_MAX_CHARS}
                    autoFocus
                    placeholder={
                      language === 'en'
                        ? 'Add your thought...'
                        : 'Escribí tu comentario...'
                    }
                    style={{ color: 'var(--text-primary)' }}
                    className="max-h-24 min-h-[42px] flex-1 resize-none border-none bg-transparent py-1 text-[13px] font-medium leading-[1.45] outline-none placeholder:text-[var(--text-muted)]"
                  />

                  <div className="flex shrink-0 items-center gap-1.5 pb-0.5">
                    <div className="relative flex h-6 w-6 items-center justify-center">
                      <svg
                        width="22"
                        height="22"
                        viewBox="0 0 22 22"
                        className="-rotate-90"
                      >
                        <circle
                          cx="11"
                          cy="11"
                          r={ringRadius}
                          fill="none"
                          stroke="var(--bg-pill)"
                          strokeWidth="2.2"
                        />
                        <circle
                          cx="11"
                          cy="11"
                          r={ringRadius}
                          fill="none"
                          stroke={ringStrokeColor}
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringDashOffset}
                          className="transition-all duration-150"
                        />
                      </svg>
                      {isNearLimit && (
                        <span
                          style={{ color: isAtLimit ? '#FF3B30' : '#FF9500' }}
                          className="absolute text-[8px] font-black tabular-nums"
                        >
                          {quoteRemaining}
                        </span>
                      )}
                    </div>

                    <motion.button
                      type="submit"
                      disabled={!canSendQuote}
                      aria-label={language === 'en' ? 'Send quote' : 'Enviar cita'}
                      whileTap={canSendQuote ? { scale: 0.9 } : undefined}
                      style={
                        canSendQuote
                          ? {
                              background: 'var(--accent-gradient)',
                              color: 'var(--accent-on-primary)',
                              boxShadow: '0 4px 12px var(--accent-ring)',
                            }
                          : {
                              backgroundColor: 'var(--bg-pill)',
                              color: 'var(--text-muted)',
                            }
                      }
                      className={`flex h-8 w-8 items-center justify-center rounded-full border-none transition-all duration-150 ${
                        canSendQuote ? 'cursor-pointer' : 'cursor-default opacity-60'
                      }`}
                    >
                      <ArrowUp size={16} strokeWidth={2.75} />
                    </motion.button>
                  </div>
                </div>
              </motion.form>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showDeleteModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: iosEase }}
              onClick={() => setShowDeleteModal(false)}
              className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 p-5 backdrop-blur-md"
            >
              <motion.div
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
                className="w-full max-w-[320px] rounded-[28px] p-6 text-center shadow-[0_20px_50px_rgba(0,0,0,0.2)] backdrop-blur-2xl"
              >
                <h3 className="m-0 mb-2 text-[17px] font-extrabold">
                  {t.deleteRecipeTitle}
                </h3>
                <p
                  style={{ color: 'var(--text-secondary)' }}
                  className="m-0 mb-6 text-xs leading-[1.5]"
                >
                  {t.deleteRecipeDescription}
                </p>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowDeleteModal(false)}
                    style={{
                      backgroundColor: 'var(--bg-pill)',
                      color: 'var(--text-primary)',
                    }}
                    className="h-11 flex-1 cursor-pointer rounded-full border-none text-xs font-extrabold transition-opacity hover:opacity-85"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDeleteRecipe}
                    className="h-11 flex-1 cursor-pointer rounded-full border-none bg-[#FF3B30] text-xs font-extrabold text-white shadow-[0_6px_16px_rgba(255,59,48,0.3)] transition-colors hover:bg-[#E53227]"
                  >
                    {t.confirmDelete}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showCookingMode && (
            <CookingModeModal
              recipe={recipe}
              onClose={() => setShowCookingMode(false)}
            />
          )}
        </AnimatePresence>
      </motion.div>

      {viewingUserId && (
        <UserProfile
          userId={viewingUserId}
          onClose={() => {
            setViewingUserId(null);
            setRecipeUrl(recipe.id);
          }}
        />
      )}
    </motion.div>
  );
}

function Field({
  label,
  children,
  required,
}: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <div className="mb-5">
      <label
        style={{ color: 'var(--text-muted)' }}
        className="mb-2 block px-1 text-[11px] font-extrabold uppercase tracking-[0.06em]"
      >
        {label}
        {required && (
          <span style={{ color: 'var(--accent-text)' }} className="ml-0.5">
            *
          </span>
        )}
      </label>
      {children}
    </div>
  );
}