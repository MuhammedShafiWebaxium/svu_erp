export default function UniversityLogo({ className = '', full = false }: { className?: string; full?: boolean }) {
  return <img src="/image/svu-logo.png" alt={full ? 'Swami Vivekanand University' : ''}
    className={`rounded-lg bg-white ${full ? 'h-auto w-full p-2' : 'aspect-square shrink-0 object-cover object-left'} ${className}`} />
}
