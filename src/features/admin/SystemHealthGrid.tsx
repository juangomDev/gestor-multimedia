import React from 'react';
import { Activity } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { formatUptime } from '../../utils/formatters';
import type { HealthResponse } from '../../types/api';
import styles from './AdminShared.module.css';

export interface SystemHealthGridProps {
  health: HealthResponse | undefined;
  isInitialHealth: boolean;
}

/** Grilla de métricas de diagnóstico de `GET /health` v2 (`database`, `driver`, `uptimeSeconds`). */
export const SystemHealthGrid: React.FC<SystemHealthGridProps> = ({
  health,
  isInitialHealth,
}) => (
  <div className={styles.cardGrid}>
    <div className={`${styles.metricCard} ${styles.spineAccent}`}>
      <span className={styles.metricLabel}>Estado global</span>
      <span className={styles.metricValue}>
        <Badge tone={isInitialHealth ? 'neutral' : health?.status === 'ok' ? 'ok' : 'danger'} mono>
          {isInitialHealth ? '...' : (health?.status || 'degraded').toUpperCase()}
        </Badge>
      </span>
      <span className={styles.metricSub}>
        <Activity size={11} aria-hidden="true" /> Latencia: {health?.latencyMs ?? 0} ms
      </span>
    </div>

    <div className={styles.metricCard}>
      <span className={styles.metricLabel}>Base de datos</span>
      <span className={styles.metricValue}>
        <Badge
          tone={
            isInitialHealth
              ? 'neutral'
              : health?.database?.status === 'connected' || health?.db === 'up'
              ? 'ok'
              : 'danger'
          }
          mono
        >
          {isInitialHealth
            ? '...'
            : (
                health?.database?.status ??
                (health?.db === 'up' ? 'connected' : 'disconnected')
              ).toUpperCase()}
        </Badge>
      </span>
      <span className={styles.metricSub}>
        {health?.database?.latencyMs !== undefined
          ? `Latencia BD: ${health.database.latencyMs} ms`
          : 'Motor relacional y Prisma'}
      </span>
    </div>

    <div className={styles.metricCard}>
      <span className={styles.metricLabel}>Driver activo</span>
      <span className={styles.metricValue}>
        <Badge tone={isInitialHealth ? 'neutral' : 'accent'} mono>
          {isInitialHealth ? '...' : (health?.database?.driver ?? 'prisma').toUpperCase()}
        </Badge>
      </span>
      <span className={styles.metricSub}>
        {health?.database?.driver === 'memory'
          ? 'Modo efímero local sin PostgreSQL'
          : 'Persistencia PostgreSQL (Prisma)'}
      </span>
    </div>

    <div className={styles.metricCard}>
      <span className={styles.metricLabel}>Tiempo activo</span>
      <span className={styles.metricValue}>
        {(health?.uptimeSeconds ?? health?.uptime) !== undefined
          ? formatUptime(health?.uptimeSeconds ?? health?.uptime ?? 0)
          : '—'}
      </span>
      <span className={styles.metricSub}>Proceso monolith-backend v2</span>
    </div>
  </div>
);
