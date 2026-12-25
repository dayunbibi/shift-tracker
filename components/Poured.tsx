import { money } from "@/lib/calc";

// Where the digits sit inside a line box of 1.3em in League Gothic
const TOP = 0.217;
const HEIGHT = 0.565;

type Props = {
  total: number;
  tips?: number;
  hero?: boolean; // the one big number on a screen
  className?: string;
};

// An amount filled with two colours: tips on top, wages below, in their real proportion.
export default function Poured({ total, tips = 0, hero, className = "" }: Props) {
  const text = money(total);
  const [dollars, cents] = text.split(".");
  const share = total > 0 ? Math.min(1, Math.max(0, tips / total)) : 0;
  const stop = share === 0 ? 0 : (TOP + HEIGHT * share) * 100;
  const fill = {
    backgroundImage: `linear-gradient(var(--color-tip) ${stop}%, var(--color-cream) ${stop}%)`,
    lineHeight: 1.3,
  };
  const paint = "inline-block bg-clip-text font-number font-normal text-transparent tabular-nums";

  if (!hero) return <span className={`${paint} ${className}`} style={fill}>{text}</span>;

  // rough width of the number in em, so long amounts shrink to fit on one line
  const width = [...dollars].reduce((n, c) => n + (c === "," ? 0.2 : 0.4), 0) + 0.42;
  return (
    <p className="@container">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="-mb-[0.2em] -mt-[0.13em] flex items-baseline whitespace-nowrap" style={{ fontSize: `min(9.5rem, ${100 / width}cqw)` }}>
        <span className={paint} style={fill}>{dollars}</span>
        <span className="font-number text-[0.42em] font-normal tabular-nums">.{cents}</span>
      </span>
    </p>
  );
}
