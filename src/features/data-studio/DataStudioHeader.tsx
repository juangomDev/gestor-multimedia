import React from 'react';
import { Link } from 'react-router';
import { ArrowLeft, Download, FileSpreadsheet, Pencil, RefreshCw, Search, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { buttonClasses } from '../../components/ui/buttonClasses';
import { Badge } from '../../components/ui/Badge';
import { ShortCodeChip } from '../../components/ui/ShortCodeChip';
import type { MetadataCard } from '../../types/api';
import styles from './DataStudioPage.module.css';

export interface DataStudioHeaderProps {
  backPath: string;
  backLabel: string;
  tableName: string;
  shortCode: string;
  canonicalUrl: string;
  downloadUrl: string;
  searchQuery: string;
  onSearchChange: (next: string) => void;
  canEdit: boolean;
  resolvedTableId: string | null;
  onOpenMetadata: () => void;
  onOpenHotSwap: () => void;
  onOpenRename: () => void;
  metadataCard?: MetadataCard | null;
}

export const DataStudioHeader: React.FC<DataStudioHeaderProps> = ({
  backPath,
  backLabel,
  tableName,
  shortCode,
  canonicalUrl,
  downloadUrl,
  searchQuery,
  onSearchChange,
  canEdit,
  resolvedTableId,
  onOpenMetadata,
  onOpenHotSwap,
  onOpenRename,
  metadataCard,
}) => {
  const hasMetaCard = Boolean(
    metadataCard &&
      (metadataCard.title || metadataCard.description || metadataCard.unit || metadataCard.tags?.length)
  );

  return (
    <>
      <header className={styles.header}>
        <div className={styles.leftCluster}>
          <Link
            to={backPath}
            className={buttonClasses({ variant: 'ghost', size: 'sm', hasLeadingIcon: true })}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{backLabel}</span>
          </Link>
          <h1 className={styles.title}>{tableName}</h1>
          {shortCode ? (
            <ShortCodeChip prefix="t" shortCode={shortCode} copyValue={canonicalUrl} />
          ) : null}
        </div>

        <div className={styles.rightCluster}>
          <div className={styles.searchWrap}>
            <Search size={14} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="search"
              className={styles.searchInput}
              placeholder="Filtrar filas visibles..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Filtrar filas del dataset"
            />
            {searchQuery ? (
              <button
                type="button"
                className={styles.clearBtn}
                onClick={() => onSearchChange('')}
                aria-label="Limpiar filtro"
              >
                <X size={13} />
              </button>
            ) : null}
          </div>

          <a
            href={downloadUrl}
            target="_blank"
            rel="noreferrer"
            className={buttonClasses({ variant: 'secondary', size: 'sm', hasLeadingIcon: true })}
          >
            <Download size={14} aria-hidden="true" />
            <span>Descargar original</span>
          </a>

          {canEdit && resolvedTableId ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                icon={<FileSpreadsheet size={14} />}
                onClick={onOpenMetadata}
                data-testid="open-table-metadata-btn"
              >
                Ficha técnica
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<RefreshCw size={14} />}
                onClick={onOpenHotSwap}
                data-testid="open-table-hotswap-btn"
              >
                Hot-Swap
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={<Pencil size={14} />}
                onClick={onOpenRename}
                aria-label="Renombrar tabla"
              />
            </>
          ) : null}
        </div>
      </header>

      {hasMetaCard && metadataCard ? (
        <section className={styles.metaCardStrip} aria-label="Resumen de Ficha Técnica">
          <div className={styles.metaCardCopy}>
            {metadataCard.title ? (
              <span className={styles.metaCardTitle}>{metadataCard.title}</span>
            ) : null}
            {metadataCard.description ? (
              <p className={styles.metaCardDesc}>{metadataCard.description}</p>
            ) : null}
          </div>
          <div className={styles.metaBadges}>
            {metadataCard.unit ? <Badge mono>Unidad: {metadataCard.unit}</Badge> : null}
            {metadataCard.hasSummaryRows ? <Badge tone="warn">Con subtotales</Badge> : null}
            {metadataCard.tags?.map((tag) => (
              <Badge key={tag} tone="accent">
                {tag}
              </Badge>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
};
