import React from 'react';
import styles from './FormInboxPage.module.css';

export interface FormInboxStatsStripProps {
  total: number;
  pending: number;
  valid: number;
  invalid: number;
}

/** Banda compacta de conteos de estado (`total`, `NEW`, `VALID`, `INVALID`) de `FormInboxPage`. */
export const FormInboxStatsStrip: React.FC<FormInboxStatsStripProps> = ({
  total,
  pending,
  valid,
  invalid,
}) => (
  <section className={styles.statsGrid} aria-label="Resumen numérico de entradas">
    <div className={styles.statCard} data-testid="stat-total">
      <span className={styles.statLabel}>Total</span>
      <span className={styles.statValue}>{total}</span>
    </div>
    <div className={`${styles.statCard} ${styles.statNew}`} data-testid="stat-new">
      <span className={styles.statLabel}>Pendientes (NEW)</span>
      <span className={styles.statValue}>{pending}</span>
    </div>
    <div className={`${styles.statCard} ${styles.statValid}`} data-testid="stat-valid">
      <span className={styles.statLabel}>Válidas (VALID)</span>
      <span className={styles.statValue}>{valid}</span>
    </div>
    <div className={`${styles.statCard} ${styles.statInvalid}`} data-testid="stat-invalid">
      <span className={styles.statLabel}>Inválidas (INVALID)</span>
      <span className={styles.statValue}>{invalid}</span>
    </div>
  </section>
);
