// Real-only / include-test switch shared by the operator pages (Pulse, Requests). 44px targets for a 390px screen.
const seg = "h-11 rounded-full px-4 text-sm font-semibold transition duration-300 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

export function TestScopeToggle({ includeTest, onChange }: { includeTest: boolean; onChange: (next: boolean) => void }) {
  return (
    <div className="inline-flex gap-1 rounded-full border border-line bg-card p-1" role="group" aria-label="Which data to show" data-testid="scope-toggle">
      {([false, true] as const).map((v) => (
        <button key={String(v)} type="button" aria-pressed={includeTest === v} onClick={() => onChange(v)} className={`${seg} ${includeTest === v ? "bg-ink text-card" : ""}`} data-testid={v ? "scope-all" : "scope-real"}>
          {v ? "Include test/demo" : "Real only"}
        </button>
      ))}
    </div>
  );
}
