// Concentric dot-matrix orbit for the PICKED landing hero (pure SVG, zero JS overhead).
const RINGS: ReadonlyArray<{ r: number; n: number; lit: readonly [number, number] }> = [
	{ r: 74, n: 28, lit: [0.05, 0.32] },
	{ r: 124, n: 44, lit: [0.55, 0.85] },
	{ r: 174, n: 60, lit: [0.16, 0.44] },
	{ r: 224, n: 76, lit: [0.64, 0.94] },
];

export function DotOrbit({ className }: { className?: string }) {
	return (
		<svg viewBox="-240 -240 480 480" className={className} aria-hidden>
			{RINGS.map((ring, ri) => {
				const [litStart, litEnd] = ring.lit;
				return (
					<g
						key={ring.r}
						className="origin-center animate-orbit [transform-box:fill-box]"
						style={{
							animationDuration: `${80 + ri * 28}s`,
							animationDirection: ri % 2 ? "reverse" : "normal",
						}}
					>
						{Array.from({ length: ring.n }, (_, i) => {
							const t = i / ring.n;
							const a = t * Math.PI * 2;
							const lit = t >= litStart && t <= litEnd;
							const alpha = lit
								? (0.35 + 0.65 * Math.sin(((t - litStart) / (litEnd - litStart)) * Math.PI)).toFixed(2)
								: "0.55";
							return (
								<circle
									key={i}
									cx={(Math.cos(a) * ring.r).toFixed(2)}
									cy={(Math.sin(a) * ring.r).toFixed(2)}
									r={lit ? 3.2 : 2.3}
									fill={lit ? "#10b981" : "#94a3b8"}
									opacity={alpha}
								/>
							);
						})}
					</g>
				);
			})}
		</svg>
	);
}
