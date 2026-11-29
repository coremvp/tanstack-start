"use client";

import { useTranslations } from 'use-intl';

import { Link, useHydrated } from '@tanstack/react-router';
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  MoreHorizontal,
  Pencil,
} from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import type { Project } from "@/hooks/projects/use-projects";
import { useProjectErrorMessage } from "./messages";

export type ProjectOperation =
  | { action: "rename"; name: string }
  | { action: "archive" }
  | { action: "restore" };
export type ProjectChange = (
  projectId: string,
  operation: ProjectOperation,
) => Promise<void>;

export function ProjectActionMenu({
  project,
  href,
  preview,
  change,
}: {
  project: Project;
  href: string;
  preview?: boolean;
  change?: ProjectChange;
}) {
  const t = useTranslations("ProjectAction");
  const hydrated = useHydrated();
  const errorMessage = useProjectErrorMessage();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const renameRequested = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const perform = async (operation: ProjectOperation) => {
    if (
      preview ||
      !change ||
      pending.current ||
      (operation.action === "rename" && project.archivedAt)
    )
      return;
    pending.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await change(project.id, operation);
      setRenameOpen(false);
      toast.success(
        operation.action === "rename"
          ? t("renamed")
          : operation.action === "archive"
            ? t("archived")
            : t("restored"),
      );
    } catch (reason) {
      const message = errorMessage(reason, t("updateFailed"));
      if (operation.action === "rename") setError(reason);
      else toast.error(message);
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  };
  if (!preview && !change) return null;
  return (
    <div className="absolute top-2 right-2">
      <Popover
        open={renameOpen}
        onOpenChange={(open) => {
          if (!submitting) setRenameOpen(open);
        }}
      >
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <PopoverAnchor asChild>
            <DropdownMenuTrigger asChild>
              <Button
                ref={trigger}
                variant="ghost"
                size="icon-sm"
                aria-label={t("actionsFor", { name: project.name })}
                disabled={submitting || !hydrated}
                className="text-muted-foreground hover:text-foreground"
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
          </PopoverAnchor>
          <DropdownMenuContent
            align="end"
            className="w-44"
            onCloseAutoFocus={(event) => {
              if (renameRequested.current) {
                event.preventDefault();
                renameRequested.current = false;
                setRenameOpen(true);
              }
            }}
          >
            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <Link to="." href={`${href}/${project.id}`}>
                  <ArrowUpRight />
                  {t("open")}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={preview || Boolean(project.archivedAt)}
                onSelect={() => {
                  setError(null);
                  renameRequested.current = true;
                }}
              >
                <Pencil />
                {t("rename")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                disabled={preview}
                onSelect={() =>
                  void perform({
                    action: project.archivedAt ? "restore" : "archive",
                  })
                }
              >
                {project.archivedAt ? <ArchiveRestore /> : <Archive />}
                {project.archivedAt ? t("restore") : t("archive")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            {preview ? (
              <>
                <DropdownMenuSeparator />
                <p className="px-2 py-1.5 text-xs leading-4 text-muted-foreground">
                  {t("preview")}
                </p>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
        <PopoverContent
          align="end"
          className="w-80 max-w-[calc(100vw-2rem)]"
          aria-labelledby={`${id}-title`}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
        >
          <PopoverHeader>
            <PopoverTitle id={`${id}-title`}>{t("renameTitle")}</PopoverTitle>
            <PopoverDescription>
              {t("renameDescription", { name: project.name })}
            </PopoverDescription>
          </PopoverHeader>
          <form
            className="mt-4 flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void perform({
                action: "rename",
                name: String(
                  new FormData(event.currentTarget).get("name") ?? "",
                ),
              });
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor={`${id}-name`}>{t("name")}</FieldLabel>
                <Input
                  id={`${id}-name`}
                  onInvalid={(event) =>
                    event.currentTarget.setCustomValidity(t("nameRequired"))
                  }
                  onInput={(event) => event.currentTarget.setCustomValidity("")}
                  name="name"
                  defaultValue={project.name}
                  key={project.name}
                  maxLength={80}
                  required
                  disabled={submitting}
                />
              </Field>
            </FieldGroup>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {errorMessage(error, t("updateFailed"))}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={() => setRenameOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? t("saving") : t("save")}
              </Button>
            </div>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  );
}
