"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@visora/ui/components/empty";
import { Skeleton } from "@visora/ui/components/skeleton";
import { FolderIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { LoadError } from "@/components/load-error";
import { orpc } from "@/utils/orpc";

import { CampaignStatus } from "./campaign-status";

const POLL_MS = 5000;

/** The way back to a **Campaign**, until the campaign table of the design exists. */
export function CampaignRows() {
  const t = useTranslations("home");
  const { data, isPending, refetch, isFetching } = useQuery(
    orpc.campaign.list.queryOptions({
      refetchInterval: ({ state }) =>
        state.data?.campaigns.some((campaign) => campaign.state === "planning") ? POLL_MS : false,
    }),
  );

  if (isPending) return <Skeleton className="h-8 w-full" />;
  if (!data) return <LoadError onRetry={() => void refetch()} retrying={isFetching} />;
  if (data.campaigns.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FolderIcon />
          </EmptyMedia>
          <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
          <EmptyDescription>{t("emptyText")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <ul className="divide-y overflow-hidden rounded-lg border bg-card">
      {data.campaigns.map(({ id, name, goal, state, error }) => (
        <li key={id}>
          <Link
            href={`/campaigns/${id}`}
            className="flex h-8 items-center gap-3 px-3.5 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <span className="min-w-0 flex-1 truncate font-medium">{name ?? goal}</span>
            <CampaignStatus state={state} error={error} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
