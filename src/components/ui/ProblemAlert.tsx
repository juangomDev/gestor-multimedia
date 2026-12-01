import React from 'react';
import { AlertCircle } from 'lucide-react';
import type { InvalidParam } from '../../services/http/apiError';
import styles from './ProblemAlert.module.css';

export interface ProblemAlertProps {
  /** Mensaje principal (RFC 7807 `detail` o mensaje de error). */
  message: string;
  /** Lista opcional de errores por campo devueltos por Zod/Fastify (`invalidParams`). */
  invalidParams?: InvalidParam[];
  className?: string;
}

/**
 * Alerta editorial accesible que renderiza errores RFC 7807 incluyendo
 * el desglose campo por campo (`invalidParams`) cuando el backend los envía.
 */
export const ProblemAlert: React.FC<ProblemAlertProps> = ({
  message,
  invalidParams,
  className,
}) => (
  <div role="alert" className={`${styles.alert} ${className ?? ''}`}>
    <span className={styles.icon} aria-hidden="true">
      <AlertCircle size={15} />
    </span>
    <div className={styles.body}>
      <p className={styles.message}>{message}</p>
      {invalidParams && invalidParams.length > 0 ? (
        <ul className={styles.paramsList}>
          {invalidParams.map((p, idx) => (
            <li key={`${p.name ?? 'field'}-${idx}`}>
              {p.name ? <strong className={styles.paramName}>{p.name}: </strong> : null}
              <span>{p.reason}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  </div>
);
