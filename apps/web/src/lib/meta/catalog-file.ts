// A product file for a Meta catalog (Commerce Manager > Add items > Upload a file): CSV or TSV with Meta's field names
// (id, title, description, availability, condition, price, link, image_link, brand, and the optional ones below).
// https://www.facebook.com/business/help/120325381656392. Prices in JOD are converted at the peg because simulated
// accounts report in US dollars. Pictures can come with the file: image_link then holds the picture's file name.
import { JOD_PER_USD, parsePrice, rows, splitLine } from "../../components/google/create/lib/feed.ts";

const AVAILABILITY = ["in stock", "available for order", "preorder", "out of stock", "discontinued"] as const;
const CONDITION = ["new", "refurbished", "used"] as const;
const REQUIRED = ["id", "title", "description", "availability", "condition", "price", "link", "image_link", "brand"] as const;

export interface CatalogFileItem {
  retailerId: string;
  title: string;
  description: string;
  availability: string;
  condition: string;
  price: number;
  salePrice: number | null;
  link: string;
  imageSrc: string;
  brand: string;
  productType: string | null;
}
export interface CatalogFile {
  items: CatalogFileItem[];
  errors: Array<{ row: number; message: string }>;
  dinars: boolean;
}

/** Excel on Arabic Windows saves CSV as Windows-1256, not UTF-8. */
export function decodeText(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1256").decode(bytes);
  }
}

const EASTERN = /[٠-٩٫]/g;
const digits = (s: string) => s.replace(EASTERN, (c) => (c === "٫" ? "." : String(c.charCodeAt(0) - 0x660)));

/** `pictures`: uploaded files by lower-case name -> image address. */
export function parseCatalogFile(text: string, pictures: Record<string, string> = {}): CatalogFile {
  const all = rows(text.replace(/^\uFEFF/, ""));
  const head = all[0] ?? "";
  const delimiter = (["\t", ";", ","] as const).reduce((a, b) => (head.split(b).length > head.split(a).length ? b : a), ",");
  const headers = splitLine(head, delimiter).map((h) => h.toLowerCase().replace(/\s+/g, "_"));
  const out: CatalogFile = { items: [], errors: [], dinars: false };
  const absent = REQUIRED.filter((k) => !headers.includes(k));
  if (absent.length) return { ...out, errors: [{ row: 1, message: `Missing columns: ${absent.join(", ")}` }] };
  const seen = new Set<string>();
  for (let r = 1; r < all.length; r++) {
    const cells = splitLine(all[r]!, delimiter);
    const get = (k: string) => (cells[headers.indexOf(k)] ?? "").trim();
    const fail = (message: string) => out.errors.push({ row: r + 1, message });
    const missing = REQUIRED.filter((k) => !get(k));
    if (missing.length) {
      fail(`Missing: ${missing.join(", ")}`);
      continue;
    }
    if (seen.has(get("id"))) {
      fail(`The id ${get("id")} appears more than once`);
      continue;
    }
    const price = parsePrice(digits(get("price")));
    const sale = get("sale_price") ? parsePrice(digits(get("sale_price"))) : null;
    const availability = get("availability").toLowerCase().replace(/_/g, " ");
    const condition = get("condition").toLowerCase();
    const image = get("image_link");
    const src = /^https?:\/\//i.test(image) ? image : pictures[image.toLowerCase()];
    if (!price) fail(`Price "${get("price")}" can't be read. Write it like 25.000 JOD or 29.99 USD`);
    else if (get("sale_price") && (!sale || sale >= price)) fail("The sale price must be lower than the price");
    else if (!(AVAILABILITY as readonly string[]).includes(availability)) fail(`Availability "${get("availability")}" isn't one of: ${AVAILABILITY.join(", ")}`);
    else if (!(CONDITION as readonly string[]).includes(condition)) fail(`Condition "${get("condition")}" isn't one of: ${CONDITION.join(", ")}`);
    else if (!/^https?:\/\//i.test(get("link"))) fail("The link must start with https://");
    else if (!src) fail(`No picture for "${image}". Add a web address, or select the picture together with the file`);
    else {
      seen.add(get("id"));
      out.dinars ||= /JOD/i.test(get("price"));
      out.items.push({ retailerId: get("id"), title: get("title").slice(0, 200), description: get("description").slice(0, 9999), availability, condition, price, salePrice: sale, link: get("link"), imageSrc: src, brand: get("brand").slice(0, 100), productType: get("product_type") || null });
    }
  }
  return out;
}

export { JOD_PER_USD };
export const CATALOG_FILE_TEMPLATE = [
  "id,title,description,availability,condition,price,link,image_link,brand,product_type",
  '1001,"اسم المنتج","وصف قصير ودقيق للمنتج",in stock,new,25.000 JOD,https://www.example.com/p/1001,1001.jpg,"اسم العلامة",سماعات',
  '1002,"اسم منتج ثانٍ","وصف قصير ودقيق للمنتج",in stock,new,18.500 JOD,https://www.example.com/p/1002,1002.jpg,"اسم العلامة",سماعات',
].join("\r\n");
