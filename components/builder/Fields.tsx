import { useRef, useState, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import { Bold, Italic, List, Heading2, X, Eye } from "lucide-react";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
export const selectClass =
  "h-11 rounded-[10px] border border-input px-3 bg-canvas w-full min-w-0 text-sm";
export function Field({
  label,
  value,
  set,
  area = false,
  max = 120,
  id,
  placeholder,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  area?: boolean;
  max?: number;
  id?: string;
  placeholder?: string;
}) {
  const props = {
    id,
    placeholder,
    value,
    maxLength: max,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(e.target.value),
  };
  return (
    <Label className="grid gap-2 min-w-0">
      {label}
      {area ? (
        <Textarea className="min-h-24" {...props} />
      ) : (
        <Input className={selectClass} {...props} />
      )}
    </Label>
  );
}
export function Numeric({
  label,
  value,
  set,
  min = 1,
  max = 100,
  disabled,
  id,
}: {
  label: string;
  value: number;
  set: (n: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <Label className="grid gap-2">
      {label}
      <Input
        id={id}
        className={selectClass}
        type="number"
        disabled={disabled}
        min={min}
        max={max}
        value={Number.isNaN(value) ? "" : value}
        aria-invalid={!Number.isInteger(value) || value < min || value > max}
        onChange={(e) => set(e.target.valueAsNumber)}
      />
    </Label>
  );
}
export function Select<T extends string>({
  label,
  options,
  value,
  set,
  id,
}: {
  label: string;
  options: readonly T[];
  value: T;
  set: (v: T) => void;
  id?: string;
}) {
  return (
    <Label className="grid gap-2 min-w-0">
      {label}
      <select
        id={id}
        className={selectClass}
        value={value}
        onChange={(e) => set(e.target.value as T)}
      >
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </Label>
  );
}
export function Toggle({
  label,
  value,
  set,
}: {
  label: string;
  value: boolean;
  set: (v: boolean) => void;
}) {
  return (
    <label className="flex gap-3 justify-between items-center text-sm cursor-pointer">
      {label}
      <input
        className="size-4 accent-action shrink-0"
        type="checkbox"
        checked={value}
        onChange={(e) => set(e.target.checked)}
      />
    </label>
  );
}
export function Release({
  value,
  set,
}: {
  value: string;
  set: (v: string) => void;
}) {
  const date = value ? new Date(value) : null;
  return (
    <Label className="grid gap-2 min-w-0">
      Release date (local time)
      <Input
        className={selectClass}
        type="datetime-local"
        value={
          date
            ? new Date(+date - date.getTimezoneOffset() * 60000)
                .toISOString()
                .slice(0, 16)
            : ""
        }
        onChange={(e) =>
          set(e.target.value ? new Date(e.target.value).toISOString() : "")
        }
      />
      <span className="text-secondary text-xs">
        Leave blank for immediate access.
      </span>
    </Label>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/75 z-40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed z-50 w-[min(94%,860px)] left-1/2 top-1/2 -translate-1/2 rounded-xl border p-5 md:p-7 bg-panel max-h-[90dvh] overflow-auto grid gap-5"
        >
          <div className="flex justify-between items-center">
            <Dialog.Title className="font-semibold text-xl">
              {title}
            </Dialog.Title>
            <Dialog.Close aria-label="Close">
              <X size={20} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Formatted({ text }: { text: string }) {
  return (
    <div className="space-y-1 whitespace-pre-wrap break-words text-secondary leading-relaxed">
      {text.split("\n").map((line, i) => {
        const heading = line.startsWith("## "),
          bullet = line.startsWith("- ");
        return (
          <p
            key={i}
            className={
              heading ? "text-lg font-bold text-white" : bullet ? "pl-3" : ""
            }
          >
            {(heading ? line.slice(3) : bullet ? "• " + line.slice(2) : line)
              .split(/(\*\*[^*]+\*\*|_[^_]+_)/g)
              .map((s, j) =>
                j % 2 ? (
                  s.startsWith("_") ? (
                    <em key={j}>{s.slice(1, -1)}</em>
                  ) : (
                    <strong key={j}>{s.slice(2, -2)}</strong>
                  )
                ) : (
                  s
                ),
              )}
          </p>
        );
      })}
    </div>
  );
}
export function Rich({
  label,
  value,
  set,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null),
    [preview, view] = useState(false);
  function format(mark: string, end = "") {
    const el = ref.current!,
      a = el.selectionStart,
      b = el.selectionEnd;
    const start = !end ? value.lastIndexOf("\n", a - 1) + 1 : a;
    const part = value.slice(start, b) || "Text";
    set(value.slice(0, start) + mark + part + end + value.slice(b));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(
        start + mark.length,
        start + mark.length + part.length,
      );
    });
  }
  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium">{label}</span>
      <div className="rounded-[10px] border border-input bg-canvas overflow-hidden">
        <div className="flex items-center border-b bg-band px-1">
          {[Bold, Italic, Heading2, List].map((Icon, i) => (
            <Button
              key={i}
              variant="ghost"
              disabled={preview}
              className="px-3 h-10"
              aria-label={["Bold", "Italic", "Heading", "List"][i]}
              onClick={() =>
                format(["**", "_", "## ", "- "][i], ["**", "_"][i])
              }
            >
              <Icon size={16} />
            </Button>
          ))}
          <Button
            variant="ghost"
            className="ml-auto h-10 px-2 text-primary"
            onClick={() => view(!preview)}
          >
            <Eye size={15} />
            {preview ? "Write" : "Preview"}
          </Button>
        </div>
        {preview ? (
          <div className="p-4 min-h-40">
            <Formatted text={value} />
          </div>
        ) : (
          <Textarea
            ref={ref}
            className="rounded-none border-0 min-h-40 focus-visible:ring-inset"
            aria-label={label}
            value={value}
            maxLength={20000}
            placeholder="Start writing…"
            onChange={(e) => set(e.target.value)}
          />
        )}
      </div>
    </div>
  );
}
