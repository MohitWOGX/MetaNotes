// Click-origin spread adapted from Codemure's Ink Bleed concept.
// https://github.com/codemure-official/ink-bleed-theme-changer
let active: ViewTransition | undefined;

export function revealTheme(
  apply: () => void,
  point: { x: number; y: number },
  reduced: boolean,
) {
  if (
    reduced ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !document.startViewTransition
  ) {
    apply();
    return;
  }

  active?.skipTransition();
  const root = document.documentElement;
  root.dataset.themeReveal = "";
  const transition = document.startViewTransition(apply);
  active = transition;
  const { x, y } = point;
  const reach = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  );
  function contour(radius: number, texture: number) {
    return (
      "polygon(" +
      Array.from({ length: 96 }, (_, i) => {
        const angle = (i * Math.PI) / 48;
        const edge =
          radius *
          (1 +
            texture *
              (0.06 * Math.sin(7 * angle) +
                0.026 * Math.cos(13 * angle) +
                0.013 * Math.sin(23 * angle)));
        return `${x + edge * Math.cos(angle)}px ${y + edge * Math.sin(angle)}px`;
      }).join(",") +
      ")"
    );
  }
  void transition.ready
    .then(() => {
      root.animate(
        [
          { clipPath: contour(0, 1) },
          { clipPath: contour(reach * 0.42, 1), offset: 0.38 },
          { clipPath: contour(reach * 0.81, 0.7), offset: 0.74 },
          { clipPath: contour(reach * 1.08, 0) },
        ],
        {
          duration: 720,
          easing: "cubic-bezier(.22,.68,.24,1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    .catch(() => {});
  const cleanup = () => {
    if (active !== transition) return;
    active = undefined;
    delete root.dataset.themeReveal;
  };
  void transition.finished.then(cleanup, cleanup);
}
