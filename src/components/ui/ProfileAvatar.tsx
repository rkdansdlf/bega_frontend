import { useState, type CSSProperties, type ReactNode } from 'react';

const RING_CLASS_MAP = {
  default: 'p-px bg-black/5 dark:bg-white/10',
  cheer: 'p-0.5 bg-slate-200/90 dark:bg-slate-700/80',
  cheerFeed: 'ring-1 ring-inset ring-slate-200/90 dark:ring-slate-700/80',
} as const;

type RingVariant = keyof typeof RING_CLASS_MAP;
type ProfileAvatarDimension = 24 | 26 | 30 | 32 | 40 | 48 | 56 | 64 | 80 | 96;

interface ProfileAvatarImageProps {
  src: string;
  srcSet?: string;
  sizes?: string;
  alt: string;
  width?: number;
  height?: number;
  style: CSSProperties;
  className: string;
  fallbackElement: ReactNode;
}

function ProfileAvatarImage({
  src,
  srcSet,
  sizes,
  alt,
  width,
  height,
  style,
  className,
  fallbackElement,
}: ProfileAvatarImageProps) {
  const [imageError, setImageError] = useState(false);

  if (imageError) {
    return fallbackElement;
  }

  return (
    <img
      src={src}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt}
      width={width}
      height={height}
      style={style}
      decoding="async"
      loading="lazy"
      data-testid="profile-avatar-image"
      className={className}
      onError={() => setImageError(true)}
    />
  );
}

interface ProfileAvatarProps {
  src?: string | null | undefined;
  alt: string;
  fallbackName?: string;
  size?: 'sm' | 'md' | 'lg';
  width?: ProfileAvatarDimension;
  height?: ProfileAvatarDimension;
  srcSet?: string;
  sizes?: string;
  className?: string;
  showRing?: boolean;
  ringClassName?: string;
  ringVariant?: RingVariant;
}

export function ProfileAvatar({
  src,
  alt,
  fallbackName,
  size = 'md',
  width,
  height,
  srcSet,
  sizes,
  className = '',
  showRing = false,
  ringClassName,
  ringVariant = 'default',
}: ProfileAvatarProps) {
  const sizeClasses = {
    sm: 'h-10 w-10',
    md: 'h-12 w-12',
    lg: 'h-14 w-14',
  };

  const iconSizes = {
    sm: 'h-5 w-5',
    md: 'h-6 w-6',
    lg: 'h-7 w-7',
  };

  const initials = (() => {
    const source = (fallbackName || alt || '').trim();
    if (!source) return '?';
    return source[0]?.toUpperCase() || '?';
  })();

  const fallbackClassByName = (() => {
    const source = (fallbackName || alt || '').trim();
    const index = source ? source.charCodeAt(0) : 0;
    const palette = [
      'from-blue-500 to-indigo-600',
      'from-emerald-500 to-green-600',
      'from-fuchsia-500 to-pink-600',
      'from-orange-500 to-amber-600',
      'from-cyan-500 to-blue-600',
      'from-violet-500 to-purple-600',
    ];
    const color = palette[Math.abs(index) % palette.length];
    return `bg-gradient-to-br ${color}`;
  })();

  const requestedWidth = width ?? height;
  const requestedHeight = height ?? width;
  const resolvedSize = requestedWidth != null && requestedHeight != null
    ? Math.min(requestedWidth, requestedHeight)
    : undefined;
  const resolvedWidth = resolvedSize;
  const resolvedHeight = resolvedSize;
  const hasFixedSize = resolvedSize != null;
  const resolvedSizes = sizes ?? (resolvedSize ? `${resolvedSize}px` : undefined);
  const sizeStyle = hasFixedSize
    ? {
      width: `${resolvedWidth}px`,
      height: `${resolvedHeight}px`,
    }
    : undefined;
  const imageStyle = hasFixedSize || showRing
    ? {
      width: '100%',
      height: '100%',
      objectFit: 'cover' as const,
      objectPosition: 'center' as const,
      display: 'block',
      imageRendering: 'auto' as const,
    }
    : {
      objectFit: 'cover' as const,
      objectPosition: 'center' as const,
      display: 'block',
      imageRendering: 'auto' as const,
    };
  const imageElementStyle = hasFixedSize && !showRing
    ? {
      ...imageStyle,
      ...sizeStyle,
      flexShrink: 0,
    }
    : imageStyle;
  const fallbackElementStyle = hasFixedSize && !showRing
    ? {
      ...sizeStyle,
      flexShrink: 0,
    }
    : undefined;
  const imageWidthAttr = hasFixedSize ? resolvedWidth : undefined;
  const imageHeightAttr = hasFixedSize ? resolvedHeight : undefined;
  const containerClass = hasFixedSize ? '' : sizeClasses[size];
  const iconSizeClass = hasFixedSize
    ? (Math.max(resolvedWidth!, resolvedHeight!) >= 48
      ? iconSizes.lg
      : Math.max(resolvedWidth!, resolvedHeight!) >= 40
        ? iconSizes.md
        : iconSizes.sm)
    : iconSizes[size];
  const ringClass = ringClassName || RING_CLASS_MAP[ringVariant];
  const innerSizeClass = hasFixedSize || showRing ? 'w-full h-full' : containerClass;
  const imageClassName = `${innerSizeClass} avatar-edge-smooth object-cover object-center block rounded-full ${className}`.trim();
  const fallbackClassName = `${innerSizeClass} rounded-full ${fallbackClassByName} text-white font-semibold flex items-center justify-center ${className}`.trim();
  const ringWrapperClassName = `${ringClass} rounded-full inline-flex items-center justify-center ${!hasFixedSize ? containerClass : ''}`.trim();
  const fallbackElement = (
    <div
      data-testid="profile-avatar-fallback"
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      style={fallbackElementStyle}
      className={fallbackClassName}
    >
      <span className={`${iconSizeClass} flex items-center justify-center`}>
        {initials}
      </span>
    </div>
  );

  const imageElement = src
    ? (
      <ProfileAvatarImage
        key={src}
        src={src}
        srcSet={srcSet}
        sizes={resolvedSizes}
        alt={alt}
        width={hasFixedSize ? imageWidthAttr : undefined}
        height={hasFixedSize ? imageHeightAttr : undefined}
        style={imageElementStyle}
        className={imageClassName}
        fallbackElement={fallbackElement}
      />
    )
    : null;

  const contentElement = imageElement || fallbackElement;

  if (!showRing) {
    return contentElement;
  }

  return (
    <span
      data-testid="profile-avatar-frame"
      className={ringWrapperClassName}
      style={sizeStyle}
    >
      <span className="inline-flex h-full w-full items-center justify-center overflow-hidden rounded-full">
        {contentElement}
      </span>
    </span>
  );
}
