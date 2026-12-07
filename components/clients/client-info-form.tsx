"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Globe, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClientAvatar } from "@/components/v2/avatars";
import { useTr } from "@/components/v2/use-tr";
import { DeleteClientDialog } from "@/components/clients/delete-client-dialog";
import { cn } from "@/lib/utils";
import styles from "@/components/clients/clients.module.css";

const FIELDS = ["name", "cnpj", "address", "website", "instagram", "facebook", "linkedin"] as const;
type Field = (typeof FIELDS)[number];
type InfoForm = Record<Field, string>;

export interface ClientInfo {
  id: string;
  slug: string;
  name: string;
  cnpj: string | null;
  address: string | null;
  website: string | null;
  instagram: string | null;
  facebook: string | null;
  linkedin: string | null;
}

const toForm = (client: ClientInfo): InfoForm => ({
  name: client.name || "",
  cnpj: client.cnpj || "",
  address: client.address || "",
  website: client.website || "",
  instagram: client.instagram || "",
  facebook: client.facebook || "",
  linkedin: client.linkedin || "",
});

/** Aba Dados: identidade, dados fiscais, redes e exclusão do cliente. */
export function ClientInfoForm({ client, canManage, onSaved }: { client: ClientInfo; canManage: boolean; onSaved: () => void | Promise<void> }) {
  const { tr } = useTr();
  const router = useRouter();
  const [form, setForm] = useState<InfoForm>(() => toForm(client));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [host, setHost] = useState("approove.app");
  useEffect(() => setHost(window.location.host), []);

  const initial = toForm(client);
  const dirty = FIELDS.some((field) => form[field] !== initial[field]);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canManage || !dirty) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/clients/${client.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(typeof data.error === "string" ? data.error : tr("Não foi possível salvar", "Unable to save"));
      }
      await onSaved();
      router.refresh();
      setSaved(true);
      setTimeout(() => setSaved(false), 2400);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : tr("Não foi possível salvar", "Unable to save"));
    } finally {
      setSaving(false);
    }
  };

  const input = (field: Field, label: string, options: { placeholder?: string; icon?: boolean } = {}) => (
    <label className="a-field a-grow">
      <span className="a-label">{label}</span>
      {options.icon ? (
        <span className={cn("a-input", !canManage && "!bg-[var(--surface-2)]")}>
          <Globe size={15} className="shrink-0 text-[var(--muted-ink)]" />
          <input
            type="text"
            readOnly={!canManage}
            value={form[field]}
            onChange={(event) => setForm((previous) => ({ ...previous, [field]: event.target.value }))}
            placeholder={options.placeholder}
          />
        </span>
      ) : (
        <input
          className="a-input"
          type="text"
          readOnly={!canManage}
          value={form[field]}
          onChange={(event) => setForm((previous) => ({ ...previous, [field]: event.target.value }))}
          placeholder={options.placeholder}
          required={field === "name"}
          maxLength={field === "name" ? 120 : undefined}
        />
      )}
    </label>
  );

  return (
    <form onSubmit={handleSave} className="a-col gap-5">
      <div>
        <div className={styles.fgrid}>
          <h2 className="a-h2">{tr("Identidade", "Identity")}</h2>
          <div className={styles.fcol}>
            <div className="a-row gap-4">
              <ClientAvatar name={form.name || client.name} seed={client.slug} size={64} />
              <div className="min-w-0">
                <div className="a-t1 a-trunc">{form.name || client.name}</div>
                <div className="a-t2">
                  <span className="a-trunc">
                    {host}/c/{client.slug}
                  </span>
                </div>
              </div>
            </div>
            {input("name", tr("Nome", "Name"))}
          </div>
        </div>
        <div className={styles.fgrid}>
          <h2 className="a-h2">{tr("Dados fiscais", "Tax details")}</h2>
          <div className={styles.fcol}>
            {input("cnpj", tr("CNPJ", "Tax ID"), { placeholder: tr("00.000.000/0000-00", "") })}
            {input("address", tr("Endereço", "Address"))}
          </div>
        </div>
        <div className={styles.fgrid}>
          <h2 className="a-h2">{tr("Site e redes", "Website and social")}</h2>
          <div className={styles.fcol}>
            {input("website", tr("Site", "Website"), { placeholder: "https://", icon: true })}
            <div className={styles.two}>
              {input("instagram", "Instagram", { placeholder: "https://instagram.com/" })}
              {input("facebook", "Facebook", { placeholder: "https://facebook.com/" })}
            </div>
            {input("linkedin", "LinkedIn", { placeholder: "https://linkedin.com/company/" })}
          </div>
        </div>
        {canManage && (
          <div className={styles.fgrid}>
            <h2 className="a-h2">{tr("Excluir", "Delete")}</h2>
            <div className={styles.disc}>
              <Trash2 size={17} />
              <div className="a-grow">
                <div className="a-t1 a-trunc !text-[13.5px]">{tr(`Excluir ${client.name}`, `Delete ${client.name}`)}</div>
                <div className="a-t2 !mt-px">
                  <span className="a-trunc">{tr("Libera uma vaga do plano. Não dá para desfazer.", "Frees a plan slot. Can't be undone.")}</span>
                </div>
              </div>
              <Button type="button" variant="destructive" size="sm" onClick={() => setDeleting(true)}>
                {tr("Excluir", "Delete")}
              </Button>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="a-banner" role="alert" style={{ maxWidth: 840 }}>
          <b>{error}</b>
        </div>
      )}

      {canManage ? (
        <div className={styles.saveBar}>
          {saved && (
            <span className="a-row gap-1.5 whitespace-nowrap text-[13px] font-semibold text-[var(--green-ink)]" role="status">
              <Check size={15} strokeWidth={2.6} />
              {tr("Salvo", "Saved")}
            </span>
          )}
          <Button type="button" variant="ghost" disabled={!dirty || saving} onClick={() => setForm(initial)}>
            {tr("Descartar", "Discard")}
          </Button>
          <Button type="submit" disabled={!dirty || saving || !form.name.trim()}>
            {saving && <Loader2 className="animate-spin" />}
            {tr("Salvar alterações", "Save changes")}
          </Button>
        </div>
      ) : (
        <p className="a-help">{tr("Só quem administra o workspace edita os dados do cliente.", "Only workspace admins can edit client details.")}</p>
      )}

      <DeleteClientDialog
        client={deleting ? client : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => {
          router.push("/dashboard/clients");
          router.refresh();
        }}
      />
    </form>
  );
}
