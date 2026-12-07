"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Film, FolderOpen, Image as ImageIcon, Loader2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SlideMediaThumb } from "@/components/slide-media-preview";
import { ClientAvatar } from "@/components/v2/avatars";
import { useTr } from "@/components/v2/use-tr";
import type { Post } from "@/components/post-slide";
import { MEDIA_UPLOAD_ACCEPT } from "@/lib/media-utils";
import { clientHref } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { PostFields, draftScheduledAt, type PostDraft } from "./post-fields";
import type { CalendarData } from "./use-calendar-data";
import { uploadAll, type UploadedMedia } from "./upload";
import s from "./workspace.module.css";

const pad = (value: number) => String(value).padStart(2, "0");

function initialDraft(date: string | null): PostDraft {
  const valid = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  const now = new Date();
  return {
    title: "",
    date: valid ?? `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: "10:00",
    channel: "Instagram",
    copyText: "",
  };
}

/** Nova publicação em tela cheia: a arte de um lado, os dados do outro. */
export function NewPost({
  data,
  clientSlug,
  date,
  onCreated,
}: {
  data: CalendarData;
  clientSlug: string;
  date: string | null;
  onCreated: (post: Post) => void;
}) {
  const { tr, locale } = useTr();
  const [draft, setDraft] = useState<PostDraft>(() => initialDraft(date));
  const [assigneeId, setAssigneeId] = useState("");
  const [staged, setStaged] = useState<UploadedMedia[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const back = clientHref(clientSlug);

  const addFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadAll(list, locale);
      setStaged((prev) => [...prev, ...uploaded]);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : tr("Não foi possível enviar.", "Could not upload."));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const create = async () => {
    const scheduledAt = draftScheduledAt(draft);
    if (!scheduledAt) {
      setError(tr("Confira o dia e a hora.", "Check the day and time."));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const post = await data.createPost({
        scheduledAt,
        channel: draft.channel,
        title: draft.title,
        copyText: draft.copyText,
        assigneeId: assigneeId || null,
      });
      if (staged.length > 0) {
        await data.addAttachment(post.id, {
          type: staged.length > 1 ? "carousel" : "post_feed",
          label: null,
          url: staged[0].url,
          slides: staged.length > 1 ? staged : undefined,
        });
      }
      onCreated(post);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : tr("Não foi possível criar a publicação.", "Could not create the post."));
      setSaving(false);
    }
  };

  return (
    <div className={s.pw} data-component="new-post">
      <header className={s.pbar}>
        <Link href={back} className="a-icon-btn" aria-label={tr("Fechar", "Close")}>
          <X size={18} />
        </Link>
        <div className={s.where}>
          <ClientAvatar name={data.clientName} seed={clientSlug} size={22} />
          <Link href={back} className={cn("a-trunc", s.desktopOnly)}>{data.clientName}</Link>
          <ChevronRight size={13} className={s.desktopOnly} />
          <b>{tr("Nova publicação", "New post")}</b>
        </div>
        <span className="a-grow" />
        <div className={cn(s.barActions, s.desktopOnly)}>
          <Button variant="ghost" asChild>
            <Link href={back}>{tr("Cancelar", "Cancel")}</Link>
          </Button>
          <Button onClick={create} disabled={saving || uploading} data-action="create-post">
            {saving && <Loader2 className="a-spin" />}
            {tr("Criar publicação", "Create post")}
          </Button>
        </div>
      </header>

      <div className={s.pbody}>
        <div
          className={cn("a-dotgrid", s.canvas)}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            void addFiles(event.dataTransfer.files);
          }}
        >
          <input
            ref={fileInput}
            type="file"
            multiple
            accept={MEDIA_UPLOAD_ACCEPT}
            className="hidden"
            onChange={(event) => {
              if (event.target.files) void addFiles(event.target.files);
            }}
            data-input="art-files"
          />
          <div className={cn(s.cstage, s.auto)}>
            <div className={cn(s.drop, dragOver && s.over)} data-section="drop-zone">
              {staged.length > 0 ? (
                <div className={s.staged}>
                  {staged.map((item, index) => (
                    <span key={item.url + index} className={s.stagedItem}>
                      <SlideMediaThumb url={item.url} mediaType={item.mediaType} />
                      <button
                        type="button"
                        className={s.stagedRemove}
                        onClick={() => setStaged((prev) => prev.filter((_, i) => i !== index))}
                        aria-label={tr("Remover", "Remove")}
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <>
                  <div className={s.fan} aria-hidden="true">
                    <span className={s.fanA}><ImageIcon size={22} strokeWidth={1.6} /></span>
                    <span className={s.fanB}><Upload size={22} /></span>
                    <span className={s.fanC}><Film size={22} strokeWidth={1.6} /></span>
                  </div>
                  <h3>{tr("Solte a arte aqui", "Drop the art here")}</h3>
                  <p>{tr("Uma imagem, várias para um carrossel, ou um vídeo.", "One image, several for a carousel, or a video.")}</p>
                </>
              )}
              <Button variant="outline" className="mt-1" onClick={() => fileInput.current?.click()} disabled={uploading} data-action="choose-files">
                {uploading ? <Loader2 className="a-spin" /> : <FolderOpen />}
                {uploading
                  ? tr("Enviando…", "Uploading…")
                  : staged.length > 0
                    ? tr("Adicionar arquivos", "Add files")
                    : tr("Escolher arquivos", "Choose files")}
              </Button>
            </div>
          </div>
        </div>

        <aside className={s.side}>
          <div className={s.sscroll}>
            <div className={s.form}>
              <PostFields draft={draft} onChange={setDraft} autoFocusTitle captionOptional />
              {data.teamMembers.length > 0 && (
                <label className="a-field">
                  <span className="a-label">
                    {tr("Começa com", "Starts with")}
                    <span className="opt">{tr("opcional", "optional")}</span>
                  </span>
                  <select
                    className={cn("a-input", s.select)}
                    value={assigneeId}
                    onChange={(event) => setAssigneeId(event.target.value)}
                    data-input="post-assignee"
                  >
                    <option value="">{tr("Sem responsável", "Unassigned")}</option>
                    {data.teamMembers.map((member) => (
                      <option key={member.user.id} value={member.user.id}>
                        {member.user.name || member.user.email}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {error && <p className="a-error">{error}</p>}
            </div>
          </div>
        </aside>
      </div>

      <div className={cn(s.mobileBar, s.single)}>
        <Button size="lg" onClick={create} disabled={saving || uploading} data-action="create-post-mobile">
          {saving && <Loader2 className="a-spin" />}
          {tr("Criar publicação", "Create post")}
        </Button>
      </div>
    </div>
  );
}
