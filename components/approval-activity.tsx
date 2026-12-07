"use client";

import { Check, History, MapPin, RotateCcw, Send, type LucideIcon } from "lucide-react";
import { INVALIDATION_REASON_COPY, type InvalidationReason } from "@/lib/approval-types";
import { useTr } from "@/components/v2/use-tr";
import { shortDateTime } from "@/lib/format-dates";
import { cn } from "@/lib/utils";
import s from "@/components/workspace/workspace.module.css";

export interface ActivityEvent {
  id: string;
  type: string;
  actorType: string;
  actorNameSnapshot: string;
  createdAt: string;
  invalidationReason?: string | null;
  creatives?: Array<{ versionNumber: number | null }>;
}

interface ApprovalActivityProps {
  events: ActivityEvent[];
  legacyApproval?: boolean;
}

function versionFromEvent(event: ActivityEvent): number | null {
  const numbers = (event.creatives ?? [])
    .map((item) => item.versionNumber)
    .filter((value): value is number => typeof value === "number");
  return numbers.length === 0 ? null : Math.max(...numbers);
}

/** Histórico da aprovação: quem enviou, quem pediu ajuste, quem aprovou e qual versão. */
export function ApprovalActivity({ events, legacyApproval }: ApprovalActivityProps) {
  const { tr, locale } = useTr();

  const lines = events
    .map((event) => {
      const name = event.actorNameSnapshot;
      const version = versionFromEvent(event);
      let text: string;
      let Icon: LucideIcon = History;
      let tone = "";

      if (event.type === "approved") {
        Icon = Check;
        tone = s.green;
        text = version
          ? tr(`${name} aprovou a versão ${version}`, `${name} approved version ${version}`)
          : tr(`${name} aprovou`, `${name} approved`);
      } else if (event.type === "changes_requested") {
        Icon = MapPin;
        tone = s.coral;
        text = tr(`${name} pediu ajustes`, `${name} requested changes`);
      } else if (event.type === "submitted_for_review") {
        Icon = Send;
        tone = s.amber;
        text = tr(`${name} enviou para o cliente`, `${name} sent it to the client`);
      } else if (event.type === "approval_invalidated") {
        Icon = RotateCcw;
        const reason = event.invalidationReason as InvalidationReason | null;
        const copy = reason ? INVALIDATION_REASON_COPY[reason] : null;
        text = copy ? tr(copy.pt, copy.en) : tr("A aprovação anterior deixou de valer.", "The previous approval no longer applies.");
      } else {
        text = event.type;
      }
      return { id: event.id, text, Icon, tone, when: shortDateTime(event.createdAt, locale) };
    })
    .reverse();

  if (lines.length === 0 && !legacyApproval) {
    return (
      <div className={s.thread} data-component="approval-activity">
        <div className={s.emptyC}>
          <History size={22} />
          <span>{tr("Nada no histórico ainda", "No history yet")}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={s.thread} data-component="approval-activity">
      {lines.map((line) => (
        <div key={line.id} className={s.tl}>
          <span className={cn(s.tlIc, line.tone)}>
            <line.Icon size={14} strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <p className={s.tlText}>{line.text}</p>
            <p className={s.tlWhen}>{line.when}</p>
          </div>
        </div>
      ))}
      {legacyApproval && (
        <div className={s.tl}>
          <span className={cn(s.tlIc, s.green)}>
            <Check size={14} strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <p className={s.tlText}>{tr("Aprovada antes do histórico detalhado", "Approved before detailed history existed")}</p>
          </div>
        </div>
      )}
    </div>
  );
}
