"use client";
/** Loading and error states that say what happened and what to do. */
import { RefreshCw } from "lucide-react";

import type { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

import { Button } from "./ui/button";

export function Loading({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="space-y-3 p-4" aria-busy="true" aria-label={label ?? t("common.loading")}>
      <div className="h-28 animate-pulse rounded-3xl bg-line/70" />
      <div className="h-16 animate-pulse rounded-3xl bg-line/60" />
      <div className="h-40 animate-pulse rounded-3xl bg-line/50" />
    </div>
  );
}

export function ErrorView({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  const { t } = useI18n();
  const offline = error.code === "OFFLINE";
  return (
    <div className="m-4 rounded-3xl bg-warn-wash p-5 text-warn" role="alert">
      <p className="font-semibold">{offline ? t("errors.offlineTitle") : t("errors.title")}</p>
      <p className="mt-1 text-sm">{offline ? t("errors.offlineBody") : error.message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          <RefreshCw size={14} /> {t("common.retry")}
        </Button>
      )}
    </div>
  );
}
