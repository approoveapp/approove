"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CalendarPlus, Plus, Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTr } from "@/components/v2/use-tr";
import { cn } from "@/lib/utils";
import styles from "@/components/clients/clients.module.css";

const ACCEPT = ".pdf,.docx,.xlsx,.csv,.tsv,.txt,.md,image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime";

/** Cliente sem publicações: a tela vazia já é o começo da importação com IA. */
export function EmptyPlan({ aiImport, newPostHref, onFiles }: { aiImport: boolean; newPostHref: string; onFiles: (files: File[]) => void }) {
  const { tr } = useTr();
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  if (!aiImport) {
    return (
      <section className="a-card a-empty">
        <span className="a-empty-ic">
          <CalendarPlus size={22} />
        </span>
        <b>{tr("Nenhuma publicação ainda", "No posts yet")}</b>
        <Button asChild className="mt-2">
          <Link href={newPostHref}>
            <Plus strokeWidth={2.2} />
            {tr("Nova publicação", "New post")}
          </Link>
        </Button>
      </section>
    );
  }

  const take = (list: FileList | null) => onFiles(list ? Array.from(list).filter((file) => file.size > 0) : []);

  return (
    <section
      className={cn(styles.drop, over && styles.over)}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        take(event.dataTransfer.files);
      }}
    >
      <span className={styles.dropIc} aria-hidden="true">
        <Sparkles size={26} />
      </span>
      <h2>{tr("Solte aqui o planejamento do mês", "Drop this month's plan here")}</h2>
      <div className={styles.formats} aria-label={tr("Formatos aceitos", "Accepted formats")}>
        {["PDF", tr("Planilha", "Spreadsheet"), "Word", tr("Imagens", "Images")].map((format) => (
          <span key={format} className="a-chip a-c-line plain">
            {format}
          </span>
        ))}
      </div>
      <div className="a-row mt-2 flex-wrap justify-center gap-2">
        <Button variant="aiSolid" size="lg" onClick={() => inputRef.current?.click()}>
          <Upload />
          {tr("Escolher arquivo", "Choose file")}
        </Button>
        <Button asChild variant="ghost" size="lg">
          <Link href={newPostHref}>
            <Plus />
            {tr("Criar à mão", "Create by hand")}
          </Link>
        </Button>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        onChange={(event) => {
          take(event.target.files);
          event.target.value = "";
        }}
      />
    </section>
  );
}
