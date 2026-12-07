"use client";

import { Check, ChevronDown, History, Upload } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AttachmentVersion } from "./post-slide";
import { useTr } from "@/components/v2/use-tr";
import { dayMonth } from "@/lib/format-dates";

interface VersionSelectorProps {
  versions: AttachmentVersion[];
  currentIndex: number;
  onSelect: (index: number) => void;
  onAddVersion?: () => void;
}

export function VersionSelector({ versions, currentIndex, onSelect, onAddVersion }: VersionSelectorProps) {
  const { tr, locale } = useTr();

  if (versions.length === 0) return null;
  if (versions.length === 1 && !onAddVersion) return null;

  const currentVersion = versions[currentIndex];
  const latest = versions.length - 1;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="a-filter" data-action="version-menu">
          <History size={14} />
          {tr("Versão", "Version")} {currentVersion?.version ?? currentIndex + 1}
          <ChevronDown size={13} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>{tr("Versões da arte", "Creative versions")}</DropdownMenuLabel>
        {versions
          .map((version, index) => ({ version, index }))
          .reverse()
          .map(({ version, index }) => (
            <DropdownMenuItem key={version.id} onClick={() => onSelect(index)} className="cursor-pointer">
              <span className="whitespace-nowrap">
                {tr("Versão", "Version")} {version.version}
              </span>
              <span className="whitespace-nowrap text-[12px] text-[var(--muted-ink)]">
                {index === latest ? tr("atual", "current") : dayMonth(version.createdAt, locale)}
              </span>
              {index === currentIndex && <Check className="ml-auto h-4 w-4" />}
            </DropdownMenuItem>
          ))}
        {onAddVersion && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onAddVersion} className="cursor-pointer" data-action="add-version">
              <Upload className="h-4 w-4" />
              {tr("Nova versão", "New version")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
