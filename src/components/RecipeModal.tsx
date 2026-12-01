import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Recipe } from '../data/mockData';
import { CATEGORIES } from '../data/mockData';
import { useLanguage } from '../context/LanguageContext';
import { translations } from '../utils/translations';
import { useLikes } from '../context/LikesContext';
import { useSaves } from '../context/SavesContext';
import { useRecipes } from '../context/RecipesContext';
import { useShoppingList } from '../context/ShoppingListContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import UserProfile from './UserProfile';

const iosEase = [0.22, 1, 0.36, 1] as const;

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
  const { deleteRecipe } = useRecipes();
  const { items, addRecipeToShoppingList } = useShoppingList();

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [toast, setToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(false);

  // Estado para ver el perfil de otro usuario desde el modal
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);

  // Estado para controlar si estamos editando
  const [isEditing, setIsEditing] = useState(false);

  // Estados del formulario de edición (inicializados con los datos actuales de la receta)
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

  const { language } = useLanguage();
  const t = translations[language].recipeModal;
  const tAdd = translations[language].addRecipe;

  const [activeTab, setActiveTab] = useState<'ingredients' | 'steps'>('ingredients');

  const { isLiked, getLikes, toggleLike } = useLikes();
  const { isSaved, toggleSaved } = useSaves();

  const liked = isLiked(recipe.id);
  const saved = isSaved(recipe.id);
  const likes = getLikes(recipe.id);

  // Verificar si TODOS los ingredientes de la receta están actualmente en el carrito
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
  const authorId = recipe.author_id || recipe.author?.id || recipeAny.profiles?.id;

  const rawUsername =
    recipe.author?.username ||
    recipeAny.profiles?.username ||
    recipe.author?.name ||
    recipeAny.profiles?.name ||
    '';
  const formattedUsername = rawUsername ? `@${rawUsername.replace(/^@/, '')}` : '';

  const servingsLabel =
    (t as any).servingsShort ||
    (t as any).servings ||
    (language === 'en' ? 'servings' : 'porciones');

  const minutesLabel =
    (t as any).minutesShort || (language === 'en' ? 'min' : 'min');

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPosition = body.style.position;
    const prevBodyWidth = body.style.width;
    const prevBodyTop = body.style.top;
    const scrollY = window.scrollY;

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.width = '100%';
    body.style.top = `-${scrollY}px`;

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.position = prevBodyPosition;
      body.style.width = prevBodyWidth;
      body.style.top = prevBodyTop;
      window.scrollTo(0, scrollY);
    };
  }, []);

  const handleAuthorClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!authorId) return;

    if (user && authorId === user.id) {
      if (onNavigateToProfile) {
        onNavigateToProfile();
      } else {
        window.dispatchEvent(new CustomEvent('navigate-to-profile'));
      }
      onClose();
    } else {
      setViewingUserId(authorId);
    }
  };

  const handleLike = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    await toggleLike(recipe.id);
  };

  const handleSave = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    await toggleSaved(recipe.id);
  };

  const handleAddToBasket = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    addRecipeToShoppingList(recipe);
    setToastMessage(
      language === 'en'
        ? 'Ingredients added to shopping list'
        : 'Ingredientes agregados al canasto'
    );
    setToast(true);
    window.setTimeout(() => setToast(false), 1500);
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
        onClose();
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
        onClose();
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

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: iosEase }}
      onClick={onClose}
      className="fixed inset-0 z-[100] flex touch-none select-none items-end justify-center overscroll-none bg-black/45 backdrop-blur-md sm:items-center sm:p-4"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ y: '100%', scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: '100%', scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.9 }}
        className="relative max-h-[92vh] w-full max-w-[460px] touch-pan-y overflow-y-auto overscroll-contain rounded-t-[32px] bg-[#F7F7FA] shadow-[0_24px_64px_rgba(0,0,0,0.24)] sm:max-h-[88vh] sm:rounded-[34px] [-webkit-overflow-scrolling:touch]"
      >
        {/* Toast iOS 26 */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.95 }}
              transition={{ duration: 0.25, ease: iosEase }}
              className="fixed left-1/2 top-7 z-[99999] -translate-x-1/2 rounded-full border border-black/[0.06] bg-white/90 px-5 py-3 text-xs font-extrabold text-[#1C1C1E] shadow-[0_12px_30px_rgba(0,0,0,0.14)] backdrop-blur-2xl"
            >
              ✨ {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ================= MODO EDICIÓN IOS 26 ================= */}
        {isEditing ? (
          <div className="min-h-full bg-[#F2F2F7] px-5 pb-28">
            <div className="sticky top-0 z-30 -mx-5 mb-5 flex items-center justify-between border-b border-black/[0.05] bg-[#F2F2F7]/80 px-5 pb-3.5 pt-4 backdrop-blur-2xl backdrop-saturate-150">
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => setIsEditing(false)}
                className="cursor-pointer rounded-full border-none bg-white/90 px-4 py-2 text-xs font-bold text-[#1C1C1E] shadow-xs transition-colors hover:bg-white"
              >
                {t.cancel}
              </motion.button>

              <span className="text-[15px] font-extrabold tracking-[-0.3px] text-[#1C1C1E]">
                {tAdd.editTitle}
              </span>

              <motion.button
                type="button"
                whileTap={canSave && !loading ? { scale: 0.94 } : undefined}
                disabled={loading || !canSave}
                onClick={handleUpdateRecipe}
                className={`flex items-center gap-1 rounded-full border-none px-4 py-2 text-xs font-extrabold transition-all duration-200 ${
                  canSave
                    ? 'cursor-pointer bg-gradient-to-r from-[#FF6B35] to-[#FF9A5C] text-white shadow-[0_6px_16px_rgba(255,107,53,0.38)] hover:brightness-105'
                    : 'cursor-default bg-[#E5E5EA] text-[#AEAEB2]'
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
                className={`relative flex h-[184px] w-full cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-[24px] transition-all ${
                  photo
                    ? 'border-none bg-zinc-900 shadow-[0_8px_24px_rgba(0,0,0,0.08)]'
                    : 'border-2 border-dashed border-[#D1D1D6] bg-white/80 hover:border-[#FF6B35]/60'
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
                  <span className="text-sm font-bold text-[#FF6B35]">{tAdd.addPhoto}</span>
                )}
              </motion.button>
            </div>

            <Field label={tAdd.recipeTitle} required>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-[18px] border border-black/[0.04] bg-white px-4 py-3.5 text-[15px] font-semibold text-[#1C1C1E] shadow-[0_2px_10px_rgba(0,0,0,0.03)] outline-none transition-all duration-200 focus:border-[#FF6B35] focus:shadow-[0_0_0_4px_rgba(255,107,53,0.14)]"
              />
            </Field>

            <Field label={tAdd.description}>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full resize-none rounded-[18px] border border-black/[0.04] bg-white px-4 py-3.5 text-[15px] font-medium text-[#1C1C1E] shadow-[0_2px_10px_rgba(0,0,0,0.03)] outline-none transition-all duration-200 focus:border-[#FF6B35] focus:shadow-[0_0_0_4px_rgba(255,107,53,0.14)]"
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
                        backgroundColor: active ? cat.color : '#FFFFFF',
                        color: active ? '#FFFFFF' : '#1C1C1E',
                        borderColor: active ? cat.color : 'rgba(0,0,0,0.05)',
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
                  className="w-full rounded-[18px] border border-black/[0.04] bg-white px-4 py-3.5 text-[15px] font-semibold text-[#1C1C1E] shadow-[0_2px_10px_rgba(0,0,0,0.03)] outline-none transition-all duration-200 focus:border-[#FF6B35] focus:shadow-[0_0_0_4px_rgba(255,107,53,0.14)]"
                />
              </Field>

              <Field label={tAdd.servings} required>
                <input
                  type="number"
                  value={servings}
                  onChange={(e) => setServings(e.target.value)}
                  className="w-full rounded-[18px] border border-black/[0.04] bg-white px-4 py-3.5 text-[15px] font-semibold text-[#1C1C1E] shadow-[0_2px_10px_rgba(0,0,0,0.03)] outline-none transition-all duration-200 focus:border-[#FF6B35] focus:shadow-[0_0_0_4px_rgba(255,107,53,0.14)]"
                />
              </Field>
            </div>

            <Field
              label={
                tAdd.visibility || (language === 'en' ? 'Visibility' : 'Visibilidad')
              }
            >
              <div className="flex items-center justify-between rounded-[22px] border border-black/[0.04] bg-white px-4 py-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full text-lg transition-colors duration-300 ${
                      isPublic
                        ? 'bg-[#FF6B35]/12 text-[#FF6B35]'
                        : 'bg-[#F2F2F7] text-[#636366]'
                    }`}
                  >
                    {isPublic ? '🌍' : '🔒'}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-extrabold text-[#1C1C1E]">
                      {isPublic
                        ? tAdd.public || (language === 'en' ? 'Public' : 'Público')
                        : tAdd.private || (language === 'en' ? 'Private' : 'Privado')}
                    </span>
                    <span className="text-[11px] font-medium text-[#8E8E93]">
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
                  className={`relative flex h-[32px] w-[54px] shrink-0 cursor-pointer items-center rounded-full border-none p-[3px] transition-colors duration-300 ${
                    isPublic
                      ? 'bg-gradient-to-r from-[#FF6B35] to-[#FF9A5C] shadow-[0_6px_16px_rgba(255,107,53,0.42)]'
                      : 'bg-[#E5E5EA]'
                  }`}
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
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FF6B35]/12 text-xs font-extrabold text-[#FF6B35]">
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
                      className="flex-1 rounded-[16px] border border-black/[0.04] bg-white px-3.5 py-2.5 text-sm font-medium text-[#1C1C1E] shadow-2xs outline-none transition-all focus:border-[#FF6B35] focus:shadow-[0_0_0_3px_rgba(255,107,53,0.12)]"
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
                  className="mt-1 cursor-pointer rounded-[16px] border border-dashed border-[#FF6B35]/45 bg-white/60 py-2.5 text-xs font-extrabold text-[#FF6B35] transition-colors hover:bg-[#FF6B35]/8"
                >
                  + {tAdd.addIngredient}
                </button>
              </div>
            </Field>

            <Field label={tAdd.steps} required>
              <div className="flex flex-col gap-2.5">
                {steps.map((step, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="mt-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B35] to-[#FF9A5C] text-xs font-extrabold text-white">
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
                      className="flex-1 resize-none rounded-[16px] border border-black/[0.04] bg-white px-3.5 py-2.5 text-sm font-medium text-[#1C1C1E] shadow-2xs outline-none transition-all focus:border-[#FF6B35] focus:shadow-[0_0_0_3px_rgba(255,107,53,0.12)]"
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
                  className="mt-1 cursor-pointer rounded-[16px] border border-dashed border-[#FF6B35]/45 bg-white/60 py-2.5 text-xs font-extrabold text-[#FF6B35] transition-colors hover:bg-[#FF6B35]/8"
                >
                  + {tAdd.addStep}
                </button>
              </div>
            </Field>
          </div>
        ) : (
          /* ================= VISTA DETALLE IOS 26 PREMIUM ================= */
          <div className="pb-24">
            <div className="relative h-[304px] w-full overflow-hidden bg-zinc-900">
              <img
                src={recipe.image}
                alt={recipe.title}
                draggable={false}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/75" />

              <div className="pointer-events-none absolute left-1/2 top-2.5 h-1 w-9 -translate-x-1/2 rounded-full bg-white/60 sm:hidden" />

              <div className="absolute inset-x-4 top-4 flex items-center justify-between">
                {currentCategory ? (
                  <div
                    style={{
                      backgroundColor: currentCategory.bgColor,
                      color: currentCategory.color,
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold shadow-xs backdrop-blur-md"
                  >
                    <span>{currentCategory.emoji}</span>
                    <span>{currentCategory.name[language]}</span>
                  </div>
                ) : (
                  <span />
                )}

                <motion.button
                  type="button"
                  aria-label="Cerrar"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={onClose}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-xl transition-colors hover:bg-black/55"
                >
                  <svg
                    width="16"
                    height="16"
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

              <div className="absolute inset-x-5 bottom-11">
                <h2 className="m-0 text-[24px] font-black leading-[1.15] tracking-[-0.5px] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
                  {recipe.title}
                </h2>

                {formattedUsername && (
                  <button
                    type="button"
                    onClick={handleAuthorClick}
                    className="mt-2.5 inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/18 py-1 pl-1 pr-3 text-white backdrop-blur-xl transition-all hover:bg-white/28"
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
                  </button>
                )}
              </div>
            </div>

            <div className="relative -mt-7 rounded-t-[28px] bg-[#F7F7FA] px-5 pt-5">
              {/* Bloque rediseñado: Acciones diferenciadas (Like, Guardar, Canasto) + Métricas de cocina */}
              <div className="mb-4 flex flex-col gap-2.5">
                {/* Fila 1: Like y Guardar a la izquierda + Botón Canasto protagonista a la derecha */}
                <div className="flex items-center justify-between gap-2.5 rounded-[24px] border border-black/[0.04] bg-white p-2.5 shadow-[0_6px_20px_rgba(0,0,0,0.045)]">
                  <div className="flex items-center gap-2">
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={handleLike}
                      className={`flex h-10 cursor-pointer items-center gap-1.5 rounded-[16px] border-none px-3.5 text-xs font-extrabold transition-all duration-200 ${
                        liked
                          ? 'bg-[#FF2D55]/14 text-[#FF2D55] shadow-[0_3px_10px_rgba(255,45,85,0.14)]'
                          : 'bg-[#F2F2F7] text-[#3A3A3C] hover:bg-[#E5E5EA]'
                      }`}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill={liked ? '#FF2D55' : 'none'}
                        stroke={liked ? '#FF2D55' : 'currentColor'}
                        strokeWidth="2.3"
                      >
                        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                      </svg>
                      <span>{likes}</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      aria-label="Save"
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={handleSave}
                      className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-[16px] border-none transition-all duration-200 ${
                        saved
                          ? 'bg-[#FF2D55]/12 text-[#FF2D55]'
                          : 'bg-[#F2F2F7] text-[#3A3A3C] hover:bg-[#E5E5EA]'
                      }`}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill={saved ? 'currentColor' : 'none'}
                        stroke="currentColor"
                        strokeWidth="2.3"
                      >
                        <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
                      </svg>
                    </motion.button>
                  </div>

                  {/* Botón Canasto con estilo propio diferenciado */}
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
                    whileTap={{ scale: 0.95 }}
                    onClick={handleAddToBasket}
                    className={`flex h-10 cursor-pointer items-center gap-2 rounded-[17px] px-4 text-xs font-black tracking-[-0.1px] transition-all duration-200 ${
                      isAllIngredientsInBasket
                        ? 'border border-[#FF6B35]/30 bg-[#FF6B35]/14 text-[#E6511B] shadow-2xs'
                        : 'border-none bg-gradient-to-r from-[#FF6B35] to-[#FF9452] text-white shadow-[0_6px_18px_rgba(255,107,53,0.36)] hover:brightness-105'
                    }`}
                  >
                    {isAllIngredientsInBasket ? (
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    ) : (
                      <svg
                        width="15"
                        height="15"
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
                    <span>
                      {isAllIngredientsInBasket
                        ? language === 'en'
                          ? 'Added'
                          : 'Agregado'
                        : language === 'en'
                        ? 'Basket'
                        : 'Canasto'}
                    </span>
                  </motion.button>
                </div>

                {/* Fila 2: Tarjetas de métricas (Tiempo y Porciones) diferenciadas de los botones */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="flex items-center gap-2.5 rounded-[20px] border border-black/[0.04] bg-white/90 px-3.5 py-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FF9500]/14 text-sm">
                      ⏱
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-[0.04em] text-[#8E8E93]">
                        {language === 'en' ? 'Time' : 'Tiempo'}
                      </span>
                      <span className="block truncate text-[13px] font-extrabold text-[#1C1C1E]">
                        {recipe.duration ?? 0} {minutesLabel}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 rounded-[20px] border border-black/[0.04] bg-white/90 px-3.5 py-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#34C759]/14 text-sm">
                      🍽
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-[0.04em] text-[#8E8E93]">
                        {language === 'en' ? 'Yield' : 'Rinde'}
                      </span>
                      <span className="block truncate text-[13px] font-extrabold text-[#1C1C1E]">
                        {recipe.servings ?? 0} {servingsLabel}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {recipe.description && (
                <div className="mb-5 rounded-[20px] border border-black/[0.04] bg-white px-4 py-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
                  <p className="m-0 text-sm leading-[1.58] text-[#3A3A3C]">
                    {recipe.description}
                  </p>
                </div>
              )}

              <div className="relative mb-4 grid grid-cols-2 rounded-full bg-[#E5E5EA]/85 p-1">
                {(['ingredients', 'steps'] as const).map((tab) => {
                  const isSelected = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={`relative z-10 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-[13px] font-extrabold transition-colors duration-200 ${
                        isSelected ? 'text-[#1C1C1E]' : 'text-[#636366]'
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="recipeDetailSegment"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="absolute inset-0 -z-10 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.08)]"
                        />
                      )}
                      {tab === 'ingredients' ? t.ingredientsTab : t.stepsTab}
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                {activeTab === 'ingredients' ? (
                  <motion.div
                    key="ingredients"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: iosEase }}
                    className="mb-6 flex flex-col gap-2"
                  >
                    {recipe.ingredients?.map((ingredient, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 rounded-[18px] border border-black/[0.04] bg-white px-3.5 py-3 shadow-[0_1px_6px_rgba(0,0,0,0.025)]"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FF6B35]/12 text-[11px] font-black text-[#FF6B35]">
                          {i + 1}
                        </span>
                        <span className="text-sm font-semibold text-[#1C1C1E]">
                          {ingredient}
                        </span>
                      </div>
                    ))}
                  </motion.div>
                ) : (
                  <motion.div
                    key="steps"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: iosEase }}
                    className="mb-6 flex flex-col gap-2.5"
                  >
                    {recipe.steps?.map((step, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-3 rounded-[20px] border border-black/[0.04] bg-white p-4 shadow-[0_1px_6px_rgba(0,0,0,0.025)]"
                      >
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B35] to-[#FF9A5C] text-[11px] font-black text-white shadow-2xs">
                          {i + 1}
                        </span>
                        <p className="m-0 text-sm font-medium leading-[1.6] text-[#1C1C1E]">
                          {step}
                        </p>
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {isOwner && (
                <div className="mb-4 flex items-center gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setIsEditing(true)}
                    className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[16px] border-none bg-[#FF6B35]/12 text-xs font-extrabold text-[#FF6B35] transition-colors hover:bg-[#FF6B35]/20"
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
                    className="flex h-10 w-11 cursor-pointer items-center justify-center rounded-[16px] border-none bg-[#FF3B30]/10 text-[#FF3B30] transition-colors hover:bg-[#FF3B30]/18"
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
                className="w-full max-w-[320px] rounded-[28px] bg-white/95 p-6 text-center shadow-[0_20px_50px_rgba(0,0,0,0.2)] backdrop-blur-2xl"
              >
                <h3 className="m-0 mb-2 text-[17px] font-extrabold text-[#1C1C1E]">
                  {t.deleteRecipeTitle}
                </h3>
                <p className="m-0 mb-6 text-xs leading-[1.5] text-[#636366]">
                  {t.deleteRecipeDescription}
                </p>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowDeleteModal(false)}
                    className="h-11 flex-1 cursor-pointer rounded-full border-none bg-[#F2F2F7] text-xs font-extrabold text-[#1C1C1E] transition-colors hover:bg-[#E5E5EA]"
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
      </motion.div>

      {viewingUserId && (
        <UserProfile userId={viewingUserId} onClose={() => setViewingUserId(null)} />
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
      <label className="mb-2 block px-1 text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#8E8E93]">
        {label}
        {required && <span className="ml-0.5 text-[#FF6B35]">*</span>}
      </label>
      {children}
    </div>
  );
}