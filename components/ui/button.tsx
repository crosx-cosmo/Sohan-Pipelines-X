import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-semibold ring-offset-background transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none active:scale-[0.98] active:duration-100',
  {
    variants: {
      variant: {
        default:
          'bg-gradient-to-r from-[#003E9E] via-[#0E56C8] to-[#1C64EC] hover:from-[#063482] hover:via-[#003E9E] hover:to-[#0E56C8] dark:from-[#1B75FA] dark:via-[#2A85FF] dark:to-[#0EA5E9] dark:hover:from-[#3085FF] dark:hover:via-[#4296FF] dark:hover:to-[#22D3EE] text-white dark:text-white font-semibold shadow-[0_4px_14px_-2px_rgba(0,62,158,0.34),inset_0_1px_0_0_rgba(255,255,255,0.26)] dark:shadow-[0_6px_22px_-2px_rgba(14,165,233,0.48),inset_0_1px_0_0_rgba(255,255,255,0.42)] border border-transparent dark:border-sky-200/55 btn-sheen',
        destructive:
          'bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-crisp-xs dark:border dark:border-red-300/40',
        outline:
          'border border-border/90 dark:border-sky-300/45 bg-background/95 dark:bg-[#122645] hover:bg-muted/75 dark:hover:bg-[#18335C] dark:hover:border-sky-200/75 text-foreground dark:text-white shadow-crisp-xs',
        secondary:
          'bg-secondary dark:bg-[#182E52] text-secondary-foreground dark:text-white hover:bg-secondary/80 dark:hover:bg-[#203B68] border border-transparent dark:border-sky-300/35',
        ghost:
          'hover:bg-muted/60 dark:hover:bg-sky-400/22 hover:text-foreground dark:text-white',
        link: 'text-primary dark:text-sky-300 underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 rounded-md px-3',
        lg: 'h-11 rounded-md px-8',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
