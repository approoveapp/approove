"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, Loader2, Palette, PenLine, ScanEye, Send, UserRoundX, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { UserAvatar } from "@/components/v2/avatars";
import { useTr } from "@/components/v2/use-tr";
import { PRODUCTION_STAGES } from "@/lib/production-stages";
import { cn } from "@/lib/utils";
import type { TeamMemberOption } from "@/components/post-production-fields";
import s from "@/components/workspace/workspace.module.css";

interface TeamMember extends TeamMemberOption {
  user: TeamMemberOption["user"] & { image?: string | null };
}

interface PostHandoffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  postId: string;
  initialStage: string;
  initialAssigneeId: string | null;
  members: TeamMember[];
  /** Quantas publicações cada pessoa já tem em mãos, por id. */
  load?: Record<string, number>;
  onSuccess: () => void;
}

const STAGE_META: Record<string, { pt: string; en: string; Icon: LucideIcon }> = {
  draft_copy: { pt: "Copy", en: "Copy", Icon: PenLine },
  waiting_design: { pt: "Design", en: "Design", Icon: Palette },
  internal_review: { pt: "Revisão", en: "Review", Icon: ScanEye },
  ready_for_client: { pt: "Cliente", en: "Client", Icon: Send },
};

/** Passar adiante: escolhe a etapa, com quem fica e deixa um recado. */
export function PostHandoffDialog({
  open,
  onOpenChange,
  postId,
  initialStage,
  initialAssigneeId,
  members,
  load,
  onSuccess,
}: PostHandoffDialogProps) {
  const { tr } = useTr();
  const [stage, setStage] = useState(initialStage);
  const [assigneeId, setAssigneeId] = useState(initialAssigneeId ?? "");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStage(initialStage);
    setAssigneeId(initialAssigneeId ?? "");
    setNote("");
    setError(null);
  }, [open, initialStage, initialAssigneeId]);

  const stageIndex = PRODUCTION_STAGES.findIndex((item) => item.value === stage);
  const assignee = members.find((member) => member.user.id === assigneeId);
  const firstName = (assignee?.user.name || assignee?.user.email || "").split(/[\s@]/)[0];
  const toClient = stage === "ready_for_client";

  const handleSubmit = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/posts/${postId}/handoff`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productionStage: stage,
          assigneeId: assigneeId || null,
          handoffNote: note.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : tr("Não foi possível passar adiante.", "Could not hand off."));
        return;
      }
      onSuccess();
      onOpenChange(false);
    } catch {
      setError(tr("Erro de conexão. Tente de novo.", "Connection error. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-4 sm:max-w-[432px]" data-component="handoff-dialog">
        <DialogTitle className="text-[16px] font-extrabold tracking-[-0.02em]">{tr("Passar adiante", "Hand off")}</DialogTitle>

        <div className={cn(s.steps, "mt-3")} role="radiogroup" aria-label={tr("Etapa", "Stage")}>
          {PRODUCTION_STAGES.map((item, index) => {
            const meta = STAGE_META[item.value];
            const done = index < stageIndex;
            const on = item.value === stage;
            const Icon = done ? Check : meta.Icon;
            return (
              <button
                key={item.value}
                type="button"
                role="radio"
                aria-checked={on}
                className={cn(s.step, done && s.done, on && s.on, on && item.value === "ready_for_client" && s.amber)}
                onClick={() => setStage(item.value)}
                data-stage={item.value}
              >
                <span className={s.stepIc}>
                  <Icon size={14} strokeWidth={done ? 2.4 : 2} />
                </span>
                {tr(meta.pt, meta.en)}
              </button>
            );
          })}
        </div>

        <div className="a-menu-label mt-1.5 pl-0.5">{tr("Com quem fica", "Who takes it")}</div>
        <div className={s.whoList} role="radiogroup" aria-label={tr("Responsável", "Assignee")}>
          {members.map((member) => {
            const on = member.user.id === assigneeId;
            const inHand = load?.[member.user.id];
            return (
              <button
                key={member.user.id}
                type="button"
                role="radio"
                aria-checked={on}
                className={cn(s.who, on && s.on)}
                onClick={() => setAssigneeId(member.user.id)}
                data-member={member.user.id}
              >
                <UserAvatar name={member.user.name || member.user.email} image={member.user.image} seed={member.user.id} size={26} />
                <span className="a-t1 a-trunc text-[13.5px]">{member.user.name || member.user.email}</span>
                {load && (
                  <small>
                    {inHand
                      ? tr(`${inHand} em mãos`, `${inHand} in hand`)
                      : tr("livre", "free")}
                  </small>
                )}
                {on && <Check size={15} className={load ? "" : "ml-auto"} />}
              </button>
            );
          })}
          <button
            type="button"
            role="radio"
            aria-checked={!assigneeId}
            className={cn(s.who, !assigneeId && s.on)}
            onClick={() => setAssigneeId("")}
          >
            <span className="a-av" style={{ ["--s" as string]: "26px", background: "var(--sand)", color: "var(--muted-ink)" }}>
              <UserRoundX size={13} />
            </span>
            <span className="a-t1 a-trunc text-[13.5px] text-[var(--ink-2)]">{tr("Sem responsável", "Unassigned")}</span>
            {!assigneeId && <Check size={15} className="ml-auto" />}
          </button>
        </div>

        <textarea
          className="a-input area mt-2 min-h-[64px] text-[13.5px]"
          placeholder={tr("Recado para quem recebe", "Note for whoever takes it")}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={2000}
          id="handoff-note"
        />

        {error && <p className="a-error mt-2">{error}</p>}

        <div className="mt-3 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={saving}>
            {tr("Cancelar", "Cancel")}
          </Button>
          <Button size="sm" variant={toClient ? "blue" : "default"} onClick={handleSubmit} disabled={saving} data-action="confirm-handoff">
            {saving && <Loader2 className="a-spin" />}
            {toClient
              ? tr("Enviar para o cliente", "Send to the client")
              : firstName
                ? tr(`Passar para ${firstName}`, `Hand off to ${firstName}`)
                : tr("Passar adiante", "Hand off")}
            {!saving && !toClient && <ArrowRight />}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
