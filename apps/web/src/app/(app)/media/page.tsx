import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ProductManager } from "@/components/media/product-manager";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("products");
  return { title: t("title") };
}

export default function MediaPage() {
  return <ProductManager />;
}
