import { z } from "zod";

// The fonts a Brand kit can use. The agent picks from this list, the seller picks from it, and the
// editor and the PNG renderer draw with it. Pure data, so the browser can load it too.
//
// A Brand kit stores the id. Never rename or remove one: saved kits would become unreadable.

export const fontStyles = ["serif", "sans", "rounded", "slab", "handwritten", "display"] as const;
export type FontStyle = (typeof fontStyles)[number];

export type FontUse = "heading" | "body";

type FontEntry = {
  /** The name of its `@fontsource` package. */
  id: string;
  /** The display name, and the `font-family` to draw with. */
  name: string;
  style: FontStyle;
  /** The weights we load. Asking for another one gives a fake bold. */
  weights: readonly (400 | 700)[];
  suits: readonly FontUse[];
  /** What to look for in an image. Written for the agent, so in English and never shown. */
  description: string;
};

const both = ["heading", "body"] as const;
const heading = ["heading"] as const;
const regularAndBold = [400, 700] as const;
/** The font has one weight, usually a heavy one, although it is called 400. */
const single = [400] as const;

export const fonts = [
  {
    id: "fraunces",
    name: "Fraunces",
    style: "serif",
    weights: regularAndBold,
    suits: heading,
    description:
      "Soft, warm old-style serif with high contrast, rounded terminals and slightly quirky curves. Cosy and handmade.",
  },
  {
    id: "lora",
    name: "Lora",
    style: "serif",
    weights: regularAndBold,
    suits: both,
    description:
      "Balanced book serif with moderate contrast and brushed, gently curved serifs. Calm and literary.",
  },
  {
    id: "merriweather",
    name: "Merriweather",
    style: "serif",
    weights: regularAndBold,
    suits: both,
    description:
      "Sturdy serif with large lowercase letters, low contrast and thick, slightly slanted serifs. Trustworthy, like a newspaper.",
  },
  {
    id: "libre-baskerville",
    name: "Libre Baskerville",
    style: "serif",
    weights: regularAndBold,
    suits: both,
    description:
      "Classic, wide Baskerville with sharp serifs and upright round letters. Formal and traditional.",
  },
  {
    id: "dm-serif-display",
    name: "DM Serif Display",
    style: "serif",
    weights: single,
    suits: heading,
    description:
      "Elegant headline serif with very thin hairlines against thick stems and sharp serifs. Fashion and beauty; the closest match for Playfair Display, Didot and Bodoni.",
  },
  {
    id: "plus-jakarta-sans",
    name: "Plus Jakarta Sans",
    style: "sans",
    weights: regularAndBold,
    suits: both,
    description:
      "Modern geometric sans with open, slightly wide letters and crisp cuts. Fresh and friendly, common in Indonesian startups.",
  },
  {
    id: "inter",
    name: "Inter",
    style: "sans",
    weights: regularAndBold,
    suits: both,
    description:
      "Neutral sans with tall lowercase letters and flat endings. The closest match for Helvetica, Arial and San Francisco.",
  },
  {
    id: "poppins",
    name: "Poppins",
    style: "sans",
    weights: regularAndBold,
    suits: both,
    description:
      "Geometric sans built on near-perfect circles, with even line thickness. Cheerful; the closest match for Futura-like fonts in Canva designs.",
  },
  {
    id: "montserrat",
    name: "Montserrat",
    style: "sans",
    weights: regularAndBold,
    suits: both,
    description:
      "Wide geometric sans with broad capitals and tall lowercase letters. Confident and urban; the closest match for Gotham.",
  },
  {
    id: "open-sans",
    name: "Open Sans",
    style: "sans",
    weights: regularAndBold,
    suits: both,
    description:
      "Upright humanist sans with open shapes and slight stroke variation. Plain and very readable; also the match for Roboto and Segoe.",
  },
  {
    id: "dm-sans",
    name: "DM Sans",
    style: "sans",
    weights: regularAndBold,
    suits: both,
    description:
      "Compact geometric sans with low contrast and simple round letters. Clean and minimal.",
  },
  {
    id: "work-sans",
    name: "Work Sans",
    style: "sans",
    weights: regularAndBold,
    suits: both,
    description:
      "Slightly wide early-grotesque sans with a few quirky details. Practical and down to earth.",
  },
  {
    id: "space-grotesk",
    name: "Space Grotesk",
    style: "sans",
    weights: regularAndBold,
    suits: both,
    description:
      "Technical sans with squarish curves and unusual details in letters such as G, R and y. Futuristic, for tech and streetwear.",
  },
  {
    id: "oswald",
    name: "Oswald",
    style: "sans",
    weights: regularAndBold,
    suits: heading,
    description:
      "Narrow, tall sans with upper and lower case and tight spacing. Poster-like, for sales and sports.",
  },
  {
    id: "nunito",
    name: "Nunito",
    style: "rounded",
    weights: regularAndBold,
    suits: both,
    description:
      "Sans with softly rounded stroke ends and balanced proportions. Gentle, for food, children and care.",
  },
  {
    id: "quicksand",
    name: "Quicksand",
    style: "rounded",
    weights: regularAndBold,
    suits: both,
    description:
      "Light geometric sans with round ends and circular letters. Airy and sweet, for beauty and cakes.",
  },
  {
    id: "fredoka",
    name: "Fredoka",
    style: "rounded",
    weights: regularAndBold,
    suits: heading,
    description:
      "Chunky, bubbly rounded letters with small openings. Playful, for snacks and toys.",
  },
  {
    id: "baloo-2",
    name: "Baloo 2",
    style: "rounded",
    weights: regularAndBold,
    suits: both,
    description:
      "Plump rounded letters with short ascenders and brush-like joins. Cheerful and informal, for street food and family brands.",
  },
  {
    id: "roboto-slab",
    name: "Roboto Slab",
    style: "slab",
    weights: regularAndBold,
    suits: both,
    description:
      "Mechanical slab serif with straight, block-shaped serifs and even strokes. Solid and modern.",
  },
  {
    id: "bitter",
    name: "Bitter",
    style: "slab",
    weights: regularAndBold,
    suits: both,
    description:
      "Warm slab serif with large lowercase letters and softened block serifs. Crafted, for coffee and books.",
  },
  {
    id: "alfa-slab-one",
    name: "Alfa Slab One",
    style: "slab",
    weights: single,
    suits: heading,
    description:
      "Extremely heavy, wide slab serif with tiny openings. Loud and vintage, like a wood-type poster.",
  },
  {
    id: "caveat",
    name: "Caveat",
    style: "handwritten",
    weights: regularAndBold,
    suits: heading,
    description:
      "Quick handwriting with a pen, narrow and slightly slanted, letters mostly not joined. Personal, like a note.",
  },
  {
    id: "patrick-hand",
    name: "Patrick Hand",
    style: "handwritten",
    weights: single,
    suits: heading,
    description:
      "Neat upright handwritten print with a marker, even thickness and separate letters. Friendly, like a menu board.",
  },
  {
    id: "dancing-script",
    name: "Dancing Script",
    style: "handwritten",
    weights: regularAndBold,
    suits: heading,
    description:
      "Joined, bouncing script with thin strokes and looped capitals. Feminine and festive, for weddings and beauty.",
  },
  {
    id: "pacifico",
    name: "Pacifico",
    style: "handwritten",
    weights: single,
    suits: heading,
    description:
      "Thick, joined brush script with round, even strokes. Relaxed surf style, for drinks and beach brands.",
  },
  {
    id: "lobster",
    name: "Lobster",
    style: "display",
    weights: single,
    suits: heading,
    description:
      "Bold slanted script with joined letters and strong thick-thin contrast. Retro sign painting, common on food packaging.",
  },
  {
    id: "abril-fatface",
    name: "Abril Fatface",
    style: "display",
    weights: single,
    suits: heading,
    description:
      "Very heavy headline serif with extreme contrast between fat stems and hairlines. Glamorous, like a magazine cover.",
  },
  {
    id: "anton",
    name: "Anton",
    style: "display",
    weights: single,
    suits: heading,
    description:
      "Very heavy, narrow sans with tight spacing and upper and lower case. Shouting headlines; the closest match for Impact.",
  },
  {
    id: "bebas-neue",
    name: "Bebas Neue",
    style: "display",
    weights: single,
    suits: heading,
    description:
      "Tall, narrow sans with capitals only and even strokes; lower case is shown as capitals. Posters and prices.",
  },
  {
    id: "bungee",
    name: "Bungee",
    style: "display",
    weights: single,
    suits: heading,
    description:
      "Wide, blocky capitals only, with angled cuts, made for street signs. Loud and urban; lower case is shown as capitals.",
  },
] as const satisfies readonly FontEntry[];

export type FontId = (typeof fonts)[number]["id"];
export type Font = FontEntry & { id: FontId };

export const fontIdSchema = z.enum(fonts.map((font) => font.id));

export function getFont(id: FontId): Font {
  return fonts.find((font) => font.id === id)!;
}
