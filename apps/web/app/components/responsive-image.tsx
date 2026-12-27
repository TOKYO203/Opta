import type { ImgHTMLAttributes } from "react";

type ResponsiveImageProps = {
  src: string;
  alt: string;
  width: number;
  height: number;
  avifSrcSet?: string;
  webpSrcSet?: string;
  srcSet?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
  objectFit?: "cover" | "contain";
} & Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  | "src"
  | "alt"
  | "width"
  | "height"
  | "srcSet"
  | "sizes"
  | "loading"
  | "decoding"
  | "fetchPriority"
>;

export function ResponsiveImage({
  src,
  alt,
  width,
  height,
  avifSrcSet,
  webpSrcSet,
  srcSet,
  sizes = "(max-width: 760px) 100vw, 50vw",
  priority = false,
  className,
  objectFit = "cover",
  ...imageProps
}: ResponsiveImageProps) {
  return (
    <picture>
      {avifSrcSet ? (
        <source type="image/avif" srcSet={avifSrcSet} sizes={sizes} />
      ) : null}
      {webpSrcSet ? (
        <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />
      ) : null}
      <img
        {...imageProps}
        className={className}
        src={src}
        srcSet={srcSet}
        sizes={sizes}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority ? "high" : "auto"}
        style={{ objectFit, ...imageProps.style }}
      />
    </picture>
  );
}
