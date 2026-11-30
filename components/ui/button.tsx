import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

/**
 * Design.md §9 — the only button variants and sizes that exist.
 * primary = default · secondary = outline · danger = destructive ·
 * danger-ghost = "danger-ghost" · link = link.
 *
 * Focus styling is intentionally absent: the global `:focus-visible` rule in
 * globals.css draws the 2 px --focus ring on every focusable element.
 */
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-sm border border-transparent text-label font-medium whitespace-nowrap transition-colors duration-150 select-none disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-progress aria-busy:opacity-70 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-brand-700 text-primary-foreground hover:bg-brand-800",
        outline:
          "border-ink-300 bg-surface text-ink-700 hover:bg-surface-alt hover:text-ink-900",
        ghost: "text-ink-700 hover:bg-surface-alt hover:text-ink-900",
        destructive: "bg-danger-600 text-primary-foreground hover:bg-danger-600/90",
        "danger-ghost":
          "border-danger-300 bg-transparent text-danger-600 hover:bg-danger-50",
        link: "text-brand-700 underline-offset-4 hover:underline",
      },
      size: {
        /* §9: sm 32 px (table actions) · md 38 px (default) · lg 44 px (forms) */
        sm: "h-8 px-3",
        default: "h-[38px] px-4",
        lg: "h-11 px-5 text-body",
        icon: "size-[38px]",
        "icon-sm": "size-8",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
