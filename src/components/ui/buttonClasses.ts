import styles from './Button.module.css';

export type UiButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type UiButtonSize = 'sm' | 'md' | 'icon';

/**
 * Genera las clases CSS editoriales de `Button` para aplicarlas directamente sobre `<Link>` o `<a>`
 * evitando el anidamiento HTML5 inválido `<Link><Button>` / `<a><Button>`.
 */
export function buttonClasses(
  opts: {
    variant?: UiButtonVariant;
    size?: UiButtonSize;
    hasLeadingIcon?: boolean;
    fullWidth?: boolean;
    className?: string;
  } = {}
): string {
  const variant = opts.variant ?? 'secondary';
  const size = opts.size ?? 'md';
  return [
    styles.button,
    styles[variant],
    styles[size],
    opts.hasLeadingIcon && size !== 'icon' ? styles.hasIconLeft : '',
    opts.fullWidth ? styles.fullWidth : '',
    opts.className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
}
