import { initials } from "@/lib/profile";

/** The signed-in person's round picture, or their initials until they add one. `photo` is its version. */
export default function Avatar({ name, photo, className }: { name: string; photo: string | null; className: string }) {
  const shape = `shrink-0 rounded-full ${className}`;
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element -- private and already small, so the image optimizer can't help
    return <img src={`/api/profile/photo?v=${photo}`} alt="" className={`${shape} object-cover`} />;
  }
  return (
    <span aria-hidden="true" className={`${shape} flex items-center justify-center bg-sage font-bold text-forest`}>
      {initials(name)}
    </span>
  );
}
