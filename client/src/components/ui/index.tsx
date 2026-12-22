import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  shape?: 'control' | 'pill';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      shape = 'control',
      size = 'md',
      loading = false,
      disabled,
      className = '',
      children,
      ...props
    },
    ref
  ) => {
    const base =
      'group inline-flex items-center justify-center gap-2 font-medium transition-[background-color,color,border-color,transform,box-shadow,opacity] duration-150 ease-out active:scale-[0.97] active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap select-none';

    const variants = {
      primary:
        'bg-[#0071E3] text-white hover:bg-[#0A84FF] hover:-translate-y-[1px] hover:shadow-[0_10px_28px_-8px_rgba(0,113,227,0.65)]',
      secondary:
        'bg-white/[0.04] text-ink border border-hairline hover:bg-white/[0.1] hover:border-white/25 hover:-translate-y-[1px]',
      ghost:
        'bg-transparent text-ink-secondary hover:text-ink hover:bg-white/[0.07]',
    };

    const shapes = {
      control: 'rounded-[8px]',
      pill: 'rounded-full',
    };

    const sizes = {
      sm: 'min-h-[36px] px-3.5 text-[13px]',
      md: 'min-h-[44px] px-5 text-[14px]',
      lg: 'min-h-[48px] px-6 text-[15px]',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={`${base} ${variants[variant]} ${shapes[shape]} ${sizes[size]} ${className}`}
        {...props}
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ hasError = false, className = '', ...props }, ref) => (
    <input
      ref={ref}
      className={`w-full min-h-[44px] rounded-[8px] bg-surface-dark text-ink placeholder:text-ink-secondary px-3.5 text-[16px] md:text-[14px] border transition-colors duration-150 focus:outline-none ${
        hasError
          ? 'border-[#FF453A] focus:border-[#FF453A]'
          : 'border-hairline focus:border-[#2997FF]'
      } ${className}`}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Panel: React.FC<{
  children: React.ReactNode;
  className?: string;
  glass?: boolean;
}> = ({ children, className = '', glass = false }) => (
  <div
    className={`rounded-[12px] border border-hairline ${
      glass ? 'cv-glass' : 'bg-surface-dark'
    } ${className}`}
  >
    {children}
  </div>
);

export const StatusBadge: React.FC<{
  tone: 'selected' | 'impacted' | 'success' | 'error' | 'neutral';
  icon?: React.ReactNode;
  children: React.ReactNode;
}> = ({ tone, icon, children }) => {
  const styles = {
    selected: 'bg-[#2997FF]/15 text-[#2997FF] border-[#2997FF]/30',
    impacted: 'bg-[#FF9F0A]/15 text-[#FF9F0A] border-[#FF9F0A]/30',
    success: 'bg-[#30D158]/15 text-[#30D158] border-[#30D158]/30',
    error: 'bg-[#FF453A]/15 text-[#FF453A] border-[#FF453A]/30',
    neutral: 'bg-white/[0.06] text-ink-secondary border-hairline',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[12px] font-medium whitespace-nowrap ${styles[tone]}`}
    >
      {icon}
      {children}
    </span>
  );
};

export const StateMessage: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'neutral' | 'error';
}> = ({ title, description, actionLabel, onAction, tone = 'neutral' }) => (
  <div
    role={tone === 'error' ? 'alert' : 'status'}
    className={`rounded-[12px] border p-6 text-center flex flex-col items-center gap-3 ${
      tone === 'error'
        ? 'border-[#FF453A]/40 bg-[#FF453A]/[0.06]'
        : 'border-hairline bg-surface-dark'
    }`}
  >
    <p className="text-[15px] font-semibold text-ink">{title}</p>
    <p className="text-[14px] text-ink-secondary max-w-[46ch]">{description}</p>
    {actionLabel && onAction && (
      <Button variant="secondary" size="sm" onClick={onAction}>
        {actionLabel}
      </Button>
    )}
  </div>
);
