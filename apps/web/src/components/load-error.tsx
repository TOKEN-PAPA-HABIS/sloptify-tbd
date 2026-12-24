import { Button } from "@visora/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@visora/ui/components/empty";
import { useTranslations } from "next-intl";

/** In place of data that could not be loaded. */
export function LoadError({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  const t = useTranslations("loadError");

  return (
    <Empty role="alert">
      <EmptyHeader>
        <EmptyTitle>{t("title")}</EmptyTitle>
        <EmptyDescription>{t("text")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" loading={retrying} onClick={onRetry}>
          {t("retry")}
        </Button>
      </EmptyContent>
    </Empty>
  );
}
