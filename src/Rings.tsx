// The rings of a tree. They grow from the middle, like a trunk does
const steps = [34, 24, 46, 16, 38, 34, 24, 46, 38, 16, 34, 46, 24, 38, 34, 16, 46, 38, 34];
const points = 60;

function ring(radius: number, i: number) {
  const at = (k: number) => {
    const angle = (k / points) * 2 * Math.PI;
    const bend =
      1 +
      0.035 * Math.sin(2 * angle + 1.5) +
      0.022 * Math.sin(3 * angle + 0.6 + i * 0.05) +
      0.012 * Math.sin(5 * angle + 2.5 + i * 0.12) +
      0.005 * Math.sin(9 * angle + 1 + i * 0.4);
    return [radius * bend * Math.cos(angle), radius * bend * Math.sin(angle)];
  };
  const middle = (k: number) => {
    const [a, b] = [at(k), at(k + 1)];
    return `${Math.round((a[0] + b[0]) / 2)} ${Math.round((a[1] + b[1]) / 2)}`;
  };
  const curves = Array.from({ length: points }, (_, k) => {
    const [x, y] = at(k + 1);
    return `Q${Math.round(x)} ${Math.round(y)} ${middle(k + 1)}`;
  });
  return `M${middle(0)}${curves.join('')}`;
}

const paths = [0, ...steps].map((_, i) => ring(262 + steps.slice(0, i).reduce((sum, step) => sum + step, 0), i));

export const Rings = () => (
  <svg viewBox="-1000 -1000 2000 2000" className="rings" aria-hidden="true">
    {paths.map((d, i) => (
      <path key={i} d={d} pathLength={1} style={{ animationDelay: `${i * 55}ms` }} />
    ))}
  </svg>
);
