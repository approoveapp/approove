"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleAlert, Loader2, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClientAvatar } from "@/components/v2/avatars";
import s from "@/components/account/account.module.css";

interface PendingInvite {
  id: string;
  organizationName: string;
  role: string;
}

export function InviteActions({
  invites,
  labels,
}: {
  invites: PendingInvite[];
  labels: { accept: string; decline: string; admin: string; member: string; error: string };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const answer = async (id: string, action: "accept" | "decline") => {
    setBusy(`${id}:${action}`);
    setError("");
    try {
      const res = await fetch(`/api/team/invitations/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || labels.error);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError(labels.error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      {error && (
        <div role="alert" className="a-banner items-center">
          <CircleAlert size={16} className="shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {invites.map((invite) => (
        <div key={invite.id} className={s.invite}>
          <ClientAvatar name={invite.organizationName} seed={invite.id} size={36} />
          <div className="a-grow min-w-0">
            <p className="a-t1 a-trunc">{invite.organizationName}</p>
            <p className="a-t2">
              {invite.role === "admin" ? <ShieldCheck size={13} aria-hidden="true" /> : <UserRound size={13} aria-hidden="true" />}
              {invite.role === "admin" ? labels.admin : labels.member}
            </p>
          </div>
          <div className={s.inviteActions}>
            <Button variant="ghost" disabled={busy !== null} onClick={() => answer(invite.id, "decline")}>
              {busy === `${invite.id}:decline` && <Loader2 className="animate-spin" />}
              {labels.decline}
            </Button>
            <Button disabled={busy !== null} onClick={() => answer(invite.id, "accept")}>
              {busy === `${invite.id}:accept` ? <Loader2 className="animate-spin" /> : <Check />}
              {labels.accept}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
