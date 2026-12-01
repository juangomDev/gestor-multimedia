import React from 'react';
import { FormEmbedDialog } from './FormEmbedDialog';
import { EditFormDialog } from './EditFormDialog';
import { DeleteFormDialog } from './DeleteFormDialog';
import { ResolveEntryDialog } from './ResolveEntryDialog';
import { DeleteFormEntryDialog } from './DeleteFormEntryDialog';
import { formatPayloadValue } from './formHelpers';
import type { FormDefinition, FormEntry } from '../../types/forms';

export interface FormInboxDialogsProps {
  form?: FormDefinition;
  resolvedFormId?: string;
  totalEntries: number;
  embedOpen: boolean;
  onEmbedOpenChange: (open: boolean) => void;
  editOpen: boolean;
  onEditOpenChange: (open: boolean) => void;
  deleteOpen: boolean;
  onDeleteOpenChange: (open: boolean) => void;
  onFormDeleted: () => void;
  activeEntry: FormEntry | null;
  onClearActiveEntry: () => void;
  canResolve: boolean;
  onConflictRefresh: () => void;
  entryToDelete: FormEntry | null;
  onClearEntryToDelete: () => void;
  onEntryDeleted: (deletedId: string) => void;
}

export const FormInboxDialogs: React.FC<FormInboxDialogsProps> = ({
  form,
  resolvedFormId,
  totalEntries,
  embedOpen,
  onEmbedOpenChange,
  editOpen,
  onEditOpenChange,
  deleteOpen,
  onDeleteOpenChange,
  onFormDeleted,
  activeEntry,
  onClearActiveEntry,
  canResolve,
  onConflictRefresh,
  entryToDelete,
  onClearEntryToDelete,
  onEntryDeleted,
}) => (
  <>
    {form && embedOpen ? (
      <FormEmbedDialog open={embedOpen} onOpenChange={onEmbedOpenChange} form={form} />
    ) : null}
    {form && editOpen ? (
      <EditFormDialog open={editOpen} onOpenChange={onEditOpenChange} form={form} />
    ) : null}
    {form && deleteOpen ? (
      <DeleteFormDialog
        open={deleteOpen}
        onOpenChange={onDeleteOpenChange}
        form={{ ...form, entriesCount: totalEntries, entryCount: totalEntries }}
        onDeleted={onFormDeleted}
      />
    ) : null}
    {form && activeEntry ? (
      <ResolveEntryDialog
        open={Boolean(activeEntry)}
        onOpenChange={(next) => {
          if (!next) onClearActiveEntry();
        }}
        form={form}
        entry={activeEntry}
        canResolve={canResolve}
        onConflictRefresh={onConflictRefresh}
      />
    ) : null}
    {entryToDelete ? (
      <DeleteFormEntryDialog
        open={Boolean(entryToDelete)}
        onOpenChange={(next) => {
          if (!next) onClearEntryToDelete();
        }}
        entryId={entryToDelete.id}
        formId={resolvedFormId}
        status={entryToDelete.status}
        summaryLabel={
          Object.values(entryToDelete.entryPayload)
            .slice(0, 2)
            .map(formatPayloadValue)
            .join(' · ') || null
        }
        onDeleted={(res) => onEntryDeleted(res.id)}
      />
    ) : null}
  </>
);
