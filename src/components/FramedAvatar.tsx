// Es el componente visual reutilizable que dibuja el avatar con su marco
import type { ReactNode } from "react";
import {
  getFrameDefinition,
  getAvatarFrameWrapperStyle,
  AvatarFrameOverlay,
} from "../data/profileFrames";

type FramedAvatarProps = {
  frameId?: string | null;
  src?: string | null;
  alt: string;
  /** Tamaño del avatar interior en píxeles (ej.: 88 en perfil, 64 en modal de otro usuario) */
  size?: number;
  /** Permite pasar el ícono o placeholder cuando no hay imagen */
  fallback?: ReactNode;
  /** Contenido adicional dentro del círculo del avatar (ej.: botón borrar/editar al editar) */
  children?: ReactNode;
  /** Clases extra para el wrapper exterior */
  className?: string;
  /** Clases extra para la imagen o el placeholder interior */
  innerClassName?: string;
};

export default function FramedAvatar({
  frameId,
  src,
  alt,
  size = 88,
  fallback,
  children,
  className = "",
  innerClassName = "",
}: FramedAvatarProps) {
  const frame = getFrameDefinition(frameId);
  const wrapperStyle = getAvatarFrameWrapperStyle(frame);

  // Escala suave para que la corona o las hojas acompañen distintos tamaños de avatar
  const ornamentScale = size / 88;

  return (
    <div
      style={wrapperStyle}
      className={`relative inline-flex items-center justify-center rounded-full transition-all duration-200 ${className}`}
    >
      {frame && frame.shape !== "circle" && (
        <div
          aria-hidden="true"
          style={{
            transform: ornamentScale !== 1 ? `scale(${ornamentScale})` : undefined,
          }}
          className="pointer-events-none absolute inset-0 z-[4] flex items-center justify-center"
        >
          <AvatarFrameOverlay frame={frame} />
        </div>
      )}

      <div
        style={{ width: size, height: size }}
        className="relative flex items-center justify-center overflow-hidden rounded-full"
      >
        {src ? (
          <img
            src={src}
            alt={alt}
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              width: size,
              height: size,
              borderColor: "var(--bg-surface)",
            }}
            className={`pointer-events-none select-none rounded-full border-4 object-cover shadow-[0_8px_22px_rgba(0,0,0,0.14)] ${innerClassName}`}
          />
        ) : fallback ? (
          <div
            style={{
              width: size,
              height: size,
              backgroundColor: "var(--bg-pill)",
              borderColor: "var(--bg-surface)",
            }}
            className={`flex items-center justify-center rounded-full border-4 shadow-[0_8px_22px_rgba(0,0,0,0.1)] ${innerClassName}`}
          >
            {fallback}
          </div>
        ) : (
          <div
            style={{
              width: size,
              height: size,
              backgroundColor: "var(--bg-pill)",
              borderColor: "var(--bg-surface)",
            }}
            className={`flex items-center justify-center rounded-full border-4 shadow-[0_8px_22px_rgba(0,0,0,0.1)] ${innerClassName}`}
          >
            <svg
              width={Math.round(size * 0.38)}
              height={Math.round(size * 0.38)}
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--text-muted)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </div>
        )}

        {children}
      </div>
    </div>
  );
}