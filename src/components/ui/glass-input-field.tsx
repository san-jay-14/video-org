"use client"

import { GlassInput } from "@/components/liquid-glass/glass-input"

type Props = {
  fieldSize: "sm" | "md"
  className?: string
  type?: string
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
} & Omit<React.ComponentProps<"input">, "size" | "value" | "defaultValue" | "onChange" | "className" | "type">

export default function GlassInputField({ fieldSize, className, ...props }: Props) {
  return <GlassInput size={fieldSize} clearable={false} className={className ?? "w-full!"} {...props} />
}
