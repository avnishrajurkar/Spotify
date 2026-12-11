import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, type HTMLMotionProps } from 'motion/react';
import { CheckCircle2, X } from 'lucide-react';

export const CLOUD_SPRING = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 24,
  mass: 0.8,
};

export const EqualizerWave: React.FC<{ active?: boolean; className?: string }> = ({
  active = true,
  className = '',
}) => {
  const bars = [
    { delay: 0, h: ['30%', '95%', '45%', '80%', '30%'] },
    { delay: 0.14, h: ['75%', '35%', '100%', '40%', '75%'] },
    { delay: 0.28, h: ['45%', '85%', '30%', '95%', '45%'] },
  ];

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-end gap-[2px] h-3.5 w-3.5 ${className}`}
    >
      {bars.map((bar, i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-full bg-[#2C92D5]"
          animate={active ? { height: bar.h } : { height: '35%' }}
          transition={
            active
              ? {
                  repeat: Infinity,
                  duration: 1.05,
                  delay: bar.delay,
                  ease: 'easeInOut',
                }
              : { duration: 0.2 }
          }
        />
      ))}
    </span>
  );
};

interface CloudButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: 'primary' | 'soft' | 'ghost' | 'shield';
  shape?: 'cloud' | 'orb';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

export const CloudButton: React.FC<CloudButtonProps> = ({
  variant = 'soft',
  shape = 'cloud',
  size = 'md',
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}) => {
  const variantStyles = {
    primary:
      'bg-gradient-to-b from-[#3EA2E3] to-[#237EC0] text-white border border-white/80 shadow-[0_8px_20px_-6px_rgba(35,126,192,0.5),inset_0_1px_2px_rgba(255,255,255,0.55)] hover:from-[#4BAEEB] hover:to-[#2988CC]',
    soft:
      'bg-white/85 text-[#0F2942] border border-white shadow-[0_6px_18px_-6px_rgba(58,142,198,0.28),inset_0_1px_4px_rgba(255,255,255,1)] hover:bg-white',
    ghost:
      'bg-white/45 text-[#1B4063] border border-white/75 hover:bg-white/80',
    shield:
      'bg-gradient-to-b from-[#F5FBFF] to-[#DCF2FF] text-[#114A76] border border-white shadow-[0_6px_18px_-6px_rgba(56,152,212,0.3)] hover:from-white hover:to-[#E8F7FF]',
  }[variant];

  const sizeStyles =
    shape === 'orb'
      ? {
          sm: 'w-9 h-9 p-0',
          md: 'w-10 h-10 p-0',
          lg: 'w-12 h-12 p-0',
        }[size]
      : {
          sm: 'px-3.5 py-2 text-xs min-h-[36px]',
          md: 'px-4.5 py-2.5 text-sm min-h-[40px]',
          lg: 'px-6 py-3 text-sm sm:text-base min-h-[44px]',
        }[size];

  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileHover={disabled ? undefined : { scale: 1.03, y: -1.5 }}
      whileTap={disabled ? undefined : { scale: 0.95 }}
      transition={CLOUD_SPRING}
      className={`inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap shrink-0 cursor-pointer select-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17669B] disabled:opacity-45 disabled:cursor-not-allowed rounded-full ${variantStyles} ${sizeStyles} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
};

interface CloudInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: React.ReactNode;
  rightElement?: React.ReactNode;
  onClear?: () => void;
  containerClassName?: string;
  inputRef?: React.Ref<HTMLInputElement>;
}

export const CloudInput: React.FC<CloudInputProps> = ({
  icon,
  rightElement,
  onClear,
  value,
  containerClassName = '',
  className = '',
  inputRef,
  ...rest
}) => {
  const hasValue = typeof value === 'string' && value.length > 0;

  return (
    <div
      className={`relative flex items-center bg-white/88 border border-white rounded-full shadow-[0_6px_20px_-6px_rgba(58,142,198,0.22),inset_0_1px_4px_rgba(255,255,255,1)] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#64BAE8] transition-all ${containerClassName}`}
    >
      {icon && (
        <span className="pl-4 pr-1 text-[#4E6F8E] flex items-center shrink-0">
          {icon}
        </span>
      )}
      <input
        ref={inputRef}
        value={value}
        className={`w-full bg-transparent px-4 py-2.5 text-sm text-[#0F2942] placeholder:text-[#6686A4] focus:outline-none ${
          icon ? 'pl-2' : ''
        } ${rightElement || (onClear && hasValue) ? 'pr-2' : ''} ${className}`}
        {...rest}
      />
      {onClear && hasValue && (
        <motion.button
          type="button"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.7 }}
          whileTap={{ scale: 0.85 }}
          aria-label="Clear text"
          onClick={onClear}
          className="mr-2 w-6 h-6 rounded-full bg-[#E6F5FF] hover:bg-[#CCE9FA] text-[#365B7D] flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </motion.button>
      )}
      {rightElement && <div className="pr-2 shrink-0">{rightElement}</div>}
    </div>
  );
};

interface CloudCardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  interactive?: boolean;
  shape?: 'card' | 'cloud';
  staggerDelay?: number;
  children: React.ReactNode;
}

export const CloudCard: React.FC<CloudCardProps> = ({
  interactive = false,
  shape = 'card',
  staggerDelay = 0,
  className = '',
  children,
  ...rest
}) => {
  const shapeClass =
    shape === 'cloud'
      ? 'cloud-surface cloud-silhouette'
      : 'cloud-surface cloud-blob-card';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...CLOUD_SPRING, delay: Math.min(staggerDelay, 0.25) }}
      whileHover={interactive ? { y: -3, scale: 1.012 } : undefined}
      whileTap={interactive ? { scale: 0.985 } : undefined}
      className={`relative ${shapeClass} p-5 sm:p-6 transition-colors ${
        interactive ? 'cursor-pointer hover:bg-white/90' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

interface CloudModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  bobbing?: boolean;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const CloudModal: React.FC<CloudModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  bobbing = false,
  maxWidthClass = 'max-w-2xl',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const modalContent = (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 sm:p-6 bg-[#5BB4E6]/38 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={
              bobbing
                ? {
                    opacity: 1,
                    scale: 1,
                    y: [0, -6, 0],
                  }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={
              bobbing
                ? {
                    opacity: { duration: 0.2 },
                    scale: CLOUD_SPRING,
                    y: {
                      repeat: Infinity,
                      repeatType: 'mirror',
                      duration: 4.2,
                      ease: 'easeInOut',
                    },
                  }
                : CLOUD_SPRING
            }
            className={`relative w-full ${maxWidthClass} max-h-[86vh] overflow-y-auto cloud-surface-solid cloud-blob-card p-6 sm:p-8 text-[#0F2942]`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#0F2942] leading-tight">
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-sm text-[#4E6F8E] mt-1">{subtitle}</p>
                )}
              </div>
              <CloudButton
                shape="orb"
                size="sm"
                variant="soft"
                aria-label={`Close ${title}`}
                onClick={onClose}
              >
                <X className="w-4 h-4" />
              </CloudButton>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modalContent, document.body);
};

export const CloudToast: React.FC<{ message: string | null }> = ({ message }) => {
  const toastEl = (
    <AnimatePresence>
      {message && (
        <motion.div
          key={message}
          initial={{ opacity: 0, y: -18, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -14, scale: 0.94 }}
          transition={CLOUD_SPRING}
          className="fixed top-4 right-4 z-[130] cloud-surface-solid rounded-full px-4 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#0F2942] pointer-events-none"
        >
          <CheckCircle2 className="w-4 h-4 text-[#2C92D5] shrink-0" />
          <span>{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(toastEl, document.body);
};
