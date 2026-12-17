import Image from "next/image";
import {
  Check,
  Circle,
  CheckCircle2,
  ImageIcon,
  BookOpen,
  Clock,
} from "lucide-react";
import {
  covers,
  levels,
  checklist,
  duration,
  visible,
  net,
  type Draft,
} from "@/lib/builder";
import { categories } from "@/lib/courses";
import { Card } from "../ui/card";
import { Field, Numeric, Release, Rich, Select, Toggle } from "./Fields";
type Props = { d: Draft; change: (patch: Partial<Draft>) => void };
export function Basics({ d, change }: Props) {
  return (
    <div className="grid lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)] gap-6 items-start">
      <Card className="p-5 sm:p-7 gap-5 min-w-0">
        <h3>Course details</h3>
        <Field
          label="Course title"
          id="title"
          placeholder="Give your course a clear title"
          value={d.title}
          set={(title) => change({ title })}
        />
        <Field
          label="Short description"
          id="description"
          placeholder="What will students learn?"
          area
          max={600}
          value={d.description}
          set={(description) => change({ description })}
        />
        <Rich
          label="Detailed description"
          value={d.details}
          set={(details) => change({ details })}
        />
        <div className="grid sm:grid-cols-2 gap-5">
          <Select
            label="Category"
            options={categories}
            id="category"
            value={d.category}
            set={(category) => change({ category })}
          />
          <Field
            label="Subcategory"
            max={100}
            placeholder="e.g. Web development"
            value={d.subcategory}
            set={(subcategory) => change({ subcategory })}
          />
          <Select
            label="Difficulty level"
            options={levels}
            value={d.level}
            set={(level) => change({ level })}
          />
          <Field
            label="Language"
            value={d.language}
            max={60}
            set={(language) => change({ language })}
          />
        </div>
      </Card>
      <div className="grid gap-5 min-w-0">
        <Card className="p-5 gap-4">
          <h3 className="text-lg flex items-center gap-2">
            <ImageIcon size={18} className="text-primary" />
            Course thumbnail
          </h3>
          <Image
            priority
            width={640}
            height={360}
            className="rounded-lg aspect-video object-cover w-full"
            alt="Selected cover"
            src={"/" + d.photo + ".jpg"}
          />
          <div className="grid grid-cols-4 gap-2">
            {covers.map((photo, i) => (
              <button
                key={i}
                aria-pressed={d.photo === photo}
                aria-label={"Cover " + (i + 1)}
                className="rounded-md aria-pressed:ring-2 ring-offset-2 ring-offset-panel ring-primary"
                onClick={() => change({ photo })}
              >
                <Image
                  width={120}
                  height={68}
                  src={"/" + photo + ".jpg"}
                  alt=""
                  className="rounded-md object-cover aspect-video w-full"
                />
              </button>
            ))}
          </div>
        </Card>
        <Card className="p-5 gap-4">
          <Field
            label="Learning outcomes"
            area
            max={2000}
            placeholder="One outcome per line"
            value={d.outcomes}
            set={(outcomes) => change({ outcomes })}
          />
          <Field
            id="requirements"
            label="Prerequisites (optional)"
            area
            max={1000}
            placeholder="Prior knowledge or tools"
            value={d.requirements}
            set={(requirements) => change({ requirements })}
          />
        </Card>
      </div>
    </div>
  );
}
export function Options({
  d,
  change,
  step,
  locked,
}: Props & { step: number; locked: boolean }) {
  return (
    <Card className="p-6 gap-6 max-w-3xl">
      {step === 2 ? (
        <>
          <fieldset disabled={locked} className="grid gap-5">
            <div className="grid grid-cols-2 gap-4">
              {["Free", "Paid"].map((s, i) => (
                <button
                  key={s}
                  className="border rounded-xl p-5 flex items-center justify-between aria-pressed:bg-blue-500/10 aria-pressed:border-primary"
                  aria-pressed={Number(d.price !== 0) === i}
                  onClick={() => change({ price: i ? 1000 : 0, discount: 0 })}
                >
                  {s}
                  {Number(d.price !== 0) === i && (
                    <Check className="text-primary" />
                  )}
                </button>
              ))}
            </div>
            {d.price !== 0 && (
              <>
                <Numeric
                  id="price"
                  label="Price (LKR)"
                  max={1000000}
                  value={d.price}
                  set={(price) =>
                    change({ price, discount: price ? d.discount : 0 })
                  }
                />
                <Numeric
                  label="Discount (%)"
                  min={0}
                  max={99}
                  value={d.discount}
                  set={(discount) => change({ discount })}
                />
              </>
            )}
          </fieldset>
          <p className="text-lg font-semibold">
            {checklist(d)[2].ready
              ? "Student price · " +
                (d.price ? "LKR " + net(d).toLocaleString() : "Free")
              : "Enter a valid price and discount."}
          </p>
        </>
      ) : (
        <>
          <Toggle
            label="Eligible for a certificate"
            value={d.certificate}
            set={(certificate) => change({ certificate })}
          />
          <Numeric
            label="Minimum completion for certificate (%)"
            disabled={!d.certificate}
            value={d.minimum}
            set={(minimum) => change({ minimum })}
          />
          <Numeric
            label="Minimum assessment pass mark (%)"
            value={d.pass}
            set={(pass) => change({ pass })}
          />
          <Toggle
            label="Sequential lesson access"
            value={d.sequential}
            set={(sequential) => change({ sequential })}
          />
          <Toggle
            label="Enable lessons marked as free previews"
            value={d.previews}
            set={(previews) => change({ previews })}
          />
          <Release value={d.release} set={(release) => change({ release })} />
        </>
      )}
    </Card>
  );
}
export function Review({ d }: { d: Draft }) {
  return (
    <div className="grid md:grid-cols-[1fr_1.5fr] gap-5 items-start">
      <Card className="p-5 gap-3 break-words">
        <Image
          width={640}
          height={360}
          className="rounded-lg aspect-video object-cover w-full"
          alt=""
          src={"/" + d.photo + ".jpg"}
        />
        <h3>{d.title || "Untitled course"}</h3>
        <p className="text-secondary text-sm">
          {d.category} · {d.language} · {d.level}
        </p>
        <p className="flex flex-wrap gap-2 text-secondary text-sm items-center">
          <BookOpen size={15} />
          {d.modules.length} modules · {visible(d).length} lessons{" "}
          <Clock size={15} />
          {duration(d)}
        </p>
        <b>{d.price ? "LKR " + net(d) : "Free"}</b>
      </Card>
      <Card className="p-6 gap-4">
        <h3>Submission checklist</h3>
        {checklist(d).map(({ label, ready }, i) => (
          <div key={i} className="flex gap-3 text-sm items-center">
            {ready ? (
              <CheckCircle2
                aria-label="Ready"
                className="shrink-0 text-teal-400"
                size={18}
              />
            ) : (
              <Circle
                aria-label="Missing"
                className="text-amber-300 shrink-0"
                size={18}
              />
            )}
            {label}
          </div>
        ))}
      </Card>
    </div>
  );
}
