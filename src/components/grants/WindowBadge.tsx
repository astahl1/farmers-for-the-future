/** When a grant closes or whether it is open. `soon` stands out; `muted` is for grants nobody can apply to yet. */
export default function WindowBadge({ text, soon, muted = false }: { text: string; soon: boolean; muted?: boolean }) {
  const color = soon ? "bg-amber-400 text-amber-950" : muted ? "border border-stone-300 text-stone-600" : "bg-green-100 text-green-900";
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold ${color}`}>{text}</span>;
}
