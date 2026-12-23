import { notFound } from "next/navigation";

import { DesignGallery } from "./gallery";

export const metadata = { title: "Design system" };

/** Every token and component on one page, for development only. */
export default function DesignPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <DesignGallery />;
}
