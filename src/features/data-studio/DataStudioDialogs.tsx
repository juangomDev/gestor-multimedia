import React from 'react';
import { TableMetadataDialog } from './TableMetadataDialog';
import { HotSwapAssetDialog } from '../images/HotSwapAssetDialog';
import { RenameAssetDialog } from '../images/RenameAssetDialog';
import { DeleteFormEntryDialog } from '../forms/DeleteFormEntryDialog';
import type { MetadataCard } from '../../types/api';

export interface DataStudioDialogsProps {
  resolvedTableId: string | null;
  shortCode: string;
  tableName: string;
  allColumns: string[];
  metadataCard?: MetadataCard | null;
  metadataOpen: boolean;
  onMetadataOpenChange: (open: boolean) => void;
  hotSwapOpen: boolean;
  onHotSwapOpenChange: (open: boolean) => void;
  renameOpen: boolean;
  onRenameOpenChange: (open: boolean) => void;
  targetEntry: {
    entryId: string;
    status: string | null;
    summaryLabel: string | null;
  } | null;
  isMasterDetailTable: boolean;
  onClearTargetEntry: () => void;
}

export const DataStudioDialogs: React.FC<DataStudioDialogsProps> = ({
  resolvedTableId,
  shortCode,
  tableName,
  allColumns,
  metadataCard,
  metadataOpen,
  onMetadataOpenChange,
  hotSwapOpen,
  onHotSwapOpenChange,
  renameOpen,
  onRenameOpenChange,
  targetEntry,
  isMasterDetailTable,
  onClearTargetEntry,
}) => (
  <>
    {resolvedTableId && metadataOpen ? (
      <TableMetadataDialog
        open={metadataOpen}
        onOpenChange={onMetadataOpenChange}
        tableId={resolvedTableId}
        tableName={tableName}
        columns={allColumns}
        initialMetadata={metadataCard}
      />
    ) : null}
    {resolvedTableId && hotSwapOpen ? (
      <HotSwapAssetDialog
        open={hotSwapOpen}
        onOpenChange={onHotSwapOpenChange}
        kind="table"
        assetId={resolvedTableId}
        shortCode={shortCode}
        currentName={tableName}
      />
    ) : null}
    {resolvedTableId && renameOpen ? (
      <RenameAssetDialog
        open={renameOpen}
        onOpenChange={onRenameOpenChange}
        kind="table"
        assetId={resolvedTableId}
        shortCode={shortCode}
        currentName={tableName}
      />
    ) : null}
    {targetEntry ? (
      <DeleteFormEntryDialog
        open={Boolean(targetEntry)}
        onOpenChange={(next) => {
          if (!next) onClearTargetEntry();
        }}
        entryId={targetEntry.entryId}
        status={targetEntry.status}
        summaryLabel={targetEntry.summaryLabel}
        isMasterDetailTable={isMasterDetailTable}
      />
    ) : null}
  </>
);
