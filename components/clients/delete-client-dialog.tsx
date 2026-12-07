"use client";

import { useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTr } from "@/components/v2/use-tr";

interface DeletableClient {
  id: string;
  name: string;
  slug: string;
}

/** Exclusão permanente: pede a palavra de confirmação antes de liberar o botão. */
export function DeleteClientDialog<T extends DeletableClient>({
  client,
  onClose,
  onDeleted,
}: {
  client: T | null;
  onClose: () => void;
  onDeleted: (client: T) => void;
}) {
  const { tr } = useTr();
  const word = tr("DELETAR", "DELETE");
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (client) {
      setConfirmation("");
      setError(null);
    }
  }, [client]);

  const canConfirm = confirmation === word;

  const handleDelete = async () => {
    if (!client || !canConfirm) return;
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/clients/${client.slug}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof data.error === "string" ? data.error : tr("Erro ao excluir cliente. Tente novamente.", "Unable to delete client. Please try again."));
        return;
      }
      onDeleted(client);
      onClose();
    } catch {
      setError(tr("Erro de conexão. Verifique sua rede e tente novamente.", "Connection error. Check your network and try again."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={client !== null} onOpenChange={(open) => !open && !deleting && onClose()}>
      <DialogContent className="w-[440px]">
        <DialogHeader>
          <DialogTitle>{tr(`Excluir ${client?.name ?? ""}`, `Delete ${client?.name ?? ""}`)}</DialogTitle>
          <DialogDescription>
            {tr(
              "Publicações, artes e revisores vão junto e não voltam. Digite",
              "Posts, creatives and reviewers go with it and can't be restored. Type"
            )}{" "}
            <b className="text-[var(--ink)]">{word}</b> {tr("para confirmar.", "to confirm.")}
          </DialogDescription>
        </DialogHeader>
        <div className="a-field">
          <input
            className="a-input"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            placeholder={word}
            aria-label={tr("Confirmação", "Confirmation")}
            autoComplete="off"
            disabled={deleting}
            onKeyDown={(event) => {
              if (event.key === "Enter" && canConfirm && !deleting) handleDelete();
            }}
          />
          {error && <p className="a-error">{error}</p>}
        </div>
        <DialogFooter className="gap-2 sm:space-x-0">
          <Button variant="ghost" onClick={onClose} disabled={deleting}>
            {tr("Cancelar", "Cancel")}
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={!canConfirm || deleting}>
            {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
            {tr("Excluir cliente", "Delete client")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
