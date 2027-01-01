interface QuintalMarkProps {
  size?: number;
  variant?: "light" | "dark";
  className?: string;
}

/**
 * Quintal (قنطار) Concentric Orbital Weight-Sphere Q Mark.
 * Spec: DESIGN.md §2.1 — Deep Obsidian core + layered Powder Sky & Azure orbital rings + 45° calibration stem.
 */
export function QuintalMark({
  size = 38,
  variant = "light",
  className = "",
}: QuintalMarkProps) {
  const core = variant === "light" ? "#0B0F14" : "#EAF4FF";
  const halo = variant === "light" ? "#CDDCE8" : "#233040";
  const powder = variant === "light" ? "#B8D9F8" : "#1E3A5F";
  const azure = "#2584F5";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Quintal Orbital Q Mark"
    >
      {/* Outer Cool Mist Slate Halo */}
      <circle cx="32" cy="32" r="28" stroke={halo} strokeWidth="3.2" />

      {/* Mid Powder Sky Orbital Track */}
      <circle cx="32" cy="32" r="22" stroke={powder} strokeWidth="2.2" />

      {/* Active Electric Azure Orbital Arc */}
      <path
        d="M 15.5 19.5 A 20.5 20.5 0 0 1 51.5 36.5"
        stroke={azure}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M 12.5 34.5 A 20.5 20.5 0 0 0 28 52"
        stroke={azure}
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Inner Deep Obsidian Split Ring */}
      <path
        d="M 21 25 A 13 13 0 1 1 39 42.5"
        stroke={core}
        strokeWidth="4.2"
        strokeLinecap="round"
      />

      {/* Calibrated Obsidian Nucleus */}
      <circle cx="32" cy="32" r="6.8" fill={core} />

      {/* Orbital Satellite Nodes */}
      <circle cx="15.5" cy="19.5" r="3" fill={azure} />
      <circle cx="43.5" cy="20.5" r="2.5" fill={azure} />
      <circle cx="17.5" cy="45.5" r="2.4" fill={azure} />

      {/* 45-degree Calibration Tail forming Q */}
      <line
        x1="38.5"
        y1="38.5"
        x2="54"
        y2="54"
        stroke={azure}
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <circle cx="54.5" cy="54.5" r="3.2" fill={azure} />
    </svg>
  );
}

interface QuintalLockupProps {
  isAr: boolean;
  compact?: boolean;
}

export function QuintalLockup({ isAr, compact = false }: QuintalLockupProps) {
  return (
    <div className="flex items-center gap-3">
      <QuintalMark size={compact ? 34 : 40} />
      <div className="leading-none">
        <div className="flex items-center gap-2">
          <span className="text-[15px] font-bold tracking-[0.06em] text-q-obsidian">
            QUINTAL
          </span>
          <span className="h-3.5 w-px bg-q-slate" aria-hidden="true" />
          <span className="font-arabic text-[16px] font-bold text-q-obsidian">
            قنطار
          </span>
        </div>
        {!compact && (
          <p className="mt-1 text-[10px] font-medium tracking-[0.04em] text-q-inkSecondary">
            {isAr
              ? "منصة أبحاث الأسواق المالية والاقتصاد الكلي"
              : "AI FINANCIAL MARKETS & ECONOMICS WORKBENCH"}
          </p>
        )}
      </div>
    </div>
  );
}
