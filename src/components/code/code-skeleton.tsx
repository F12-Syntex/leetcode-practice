export function CodeSkeleton() {
  return (
    <div role="status" aria-label="Loading the problem" className="grid h-full grid-cols-[minmax(310px,31%)_minmax(0,1fr)] max-md:grid-cols-1">
      <div className="grid animate-pulse content-start gap-3 border-r border-line px-[18px] py-5">
        <span className="h-control rounded-control bg-track" />
        {[92, 100, 84, 96, 60].map((w) => (
          <span key={w} className="h-3 rounded-full bg-track" style={{ width: `${w}%` }} />
        ))}
      </div>
      <div className="grid animate-pulse content-start gap-3 px-14 py-16 max-md:hidden">
        {[46, 34, 40, 28, 12].map((w) => (
          <span key={w} className="h-3 rounded-full bg-track" style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
}
