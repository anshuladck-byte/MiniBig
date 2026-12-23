import React from 'react';
import { cn } from '../../lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'navy' | 'ghost' | 'outline' | 'subtle';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
  children: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  children,
  className,
  disabled,
  ...props
}) => {
  const baseStyles = 'campus-button disabled:pointer-events-none';

  const variantStyles: Record<ButtonVariant, string> = {
    primary: 'bg-campus-green text-white hover:bg-campus-green-hover active:bg-campus-green-dark',
    secondary: 'border border-campus-divider bg-white text-campus-navy hover:border-campus-green hover:bg-campus-green-subtle',
    navy: 'bg-campus-navy text-white hover:bg-campus-navy-hover',
    ghost: 'text-campus-navy hover:bg-campus-green-subtle',
    outline: 'border border-campus-green text-campus-green-dark hover:bg-campus-green-subtle',
    subtle: 'bg-campus-green-subtle text-campus-green-dark hover:bg-campus-sage',
  };

  const sizeStyles: Record<ButtonSize, string> = {
    sm: 'gap-1.5 px-3',
    md: 'gap-2',
    lg: 'min-h-12 gap-2.5',
  };

  return (
    <button
      className={cn(baseStyles, variantStyles[variant], sizeStyles[size], className)}
      disabled={disabled}
      {...props}
    >
      {icon && <span className="inline-flex shrink-0">{icon}</span>}
      <span className="min-w-0">{children}</span>
      {iconRight && <span className="inline-flex shrink-0">{iconRight}</span>}
    </button>
  );
};
