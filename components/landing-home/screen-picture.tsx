import { getImageProps } from "next/image";

type Shot = { src: string; alt: string };

/**
 * One app screen: the tablet capture, or on a phone the phone's own capture
 * (a tablet screen shrunk to 350px can't be read). Only the one shown loads.
 */
export function ScreenPicture({ tablet, phone, sizes, className, priority = false }: { tablet: Shot; phone: Shot; sizes: string; className?: string; priority?: boolean }) {
  const { props: wide } = getImageProps({ src: tablet.src, alt: tablet.alt, width: 2048, height: 1536, sizes, priority });
  const { props: narrow } = getImageProps({ src: phone.src, alt: "", width: 1170, height: 2532, sizes: "300px" });
  const { alt, ...img } = wide;
  return (
    <picture className={className}>
      <source media="(max-width: 639px)" srcSet={narrow.srcSet} sizes="300px" width={1170} height={2532} />
      <img {...img} alt={alt} />
    </picture>
  );
}
