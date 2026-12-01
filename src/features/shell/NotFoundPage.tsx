import React from 'react';
import { Link } from 'react-router';
import { FolderSearch } from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState';
import styles from './NotFoundPage.module.css';

/**
 * Pantalla explícita 404 para rutas desconocidas bajo `/boveda/*`.
 * Conserva el contexto de error y ofrece retorno seguro al explorador principal.
 */
export const NotFoundPage: React.FC = () => (
  <div className={styles.wrap} data-testid="not-found-page">
    <EmptyState
      icon={<FolderSearch size={28} />}
      title="Página no encontrada"
      description="La ruta solicitada no existe dentro de Bóveda o fue movida."
      action={
        <Link to="/" className={styles.backLink}>
          Volver al explorador
        </Link>
      }
    />
  </div>
);
