type Shot = { src: string; alt: string };

/**
 * One app screen: the tablet capture, or on a phone the phone's own capture
 * (a tablet screen shrunk to 350px can't be read). Only the one shown loads.
 * Plain <picture>, not next/image: the files are already the right size, and
 * next/image gives no srcSet to swap when pictures are served as they are.
 */
export function ScreenPicture({ tablet, phone, className }: { tablet: Shot; phone: Shot; className?: string }) {
  return (
    <picture className={className}>
      <source media="(max-width: 639px)" srcSet={phone.src} width={1170} height={2532} />
      <img src={tablet.src} alt={tablet.alt} width={2048} height={1536} loading="lazy" decoding="async" />
    </picture>
  );
}
