import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

export interface VisualDiff {
  /** Share of differing pixels over the union of both images, 0–100. */
  diffPercent: number;
  /** Pixelmatch heatmap: differences in red over a faded copy of the screenshot. */
  heatmap: PNG;
  sizeMatches: boolean;
}

/** Copies `image` onto a width × height canvas; the area it does not cover is opaque magenta. */
function padTo(image: PNG, width: number, height: number): PNG {
  if (image.width === width && image.height === height) return image;
  const canvas = new PNG({ width, height });
  for (let i = 0; i < canvas.data.length; i += 4) {
    canvas.data[i] = 255;
    canvas.data[i + 1] = 0;
    canvas.data[i + 2] = 255;
    canvas.data[i + 3] = 255;
  }
  PNG.bitblt(image, canvas, 0, 0, image.width, image.height, 0, 0);
  return canvas;
}

/**
 * Compares a screenshot with its reference. Images of different sizes are compared over
 * the larger of each dimension, so missing or extra height counts as difference.
 */
export function visualDiff(actual: PNG, reference: PNG): VisualDiff {
  const width = Math.max(actual.width, reference.width);
  const height = Math.max(actual.height, reference.height);
  const heatmap = new PNG({ width, height });
  const differing = pixelmatch(
    padTo(actual, width, height).data,
    padTo(reference, width, height).data,
    heatmap.data,
    width,
    height,
    { threshold: 0.1 },
  );
  return {
    diffPercent: (differing / (width * height)) * 100,
    heatmap,
    sizeMatches: actual.width === reference.width && actual.height === reference.height,
  };
}
