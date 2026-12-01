export function getCategoryBadgeStyle(
  cat: { color: string; bgColor: string },
  mode: 'light' | 'dark'
) {
  if (mode === 'dark') {
    return {
      backgroundColor: `${cat.color}26`, // ~15% opacidad
      borderColor: `${cat.color}55`, // ~33% opacidad
      color: cat.color,
    };
  }

  return {
    backgroundColor: cat.bgColor,
    borderColor: `${cat.color}33`,
    color: cat.color,
  };
}