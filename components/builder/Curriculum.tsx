import { useCallback, useState, memo, type ReactNode } from "react";
import {
  DndContext,
  useDraggable,
  useDroppable,
  pointerWithin,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ChevronDown,
  ChevronRight,
  GripVertical,
  Plus,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  FileText,
  Film,
  BookOpen,
  ClipboardList,
  Paperclip,
  Link2,
  FileQuestion,
  GraduationCap,
  CloudUpload,
  PanelRight,
  Layers,
  CheckCircle2,
} from "lucide-react";
import {
  kinds,
  makeLesson,
  makeModule,
  copyLesson,
  copyModule,
  safeLink,
  type CourseModule,
  type Lesson,
} from "@/lib/builder";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Card } from "../ui/card";
import {
  Field,
  Numeric,
  Toggle,
  Rich,
  Modal,
  Release,
  selectClass,
} from "./Fields";
import { QuizEditor } from "./QuizEditor";
import { Asset, Media } from "./Media";
import { resource } from "@/lib/uploads";
const icons = [
  Film,
  FileText,
  BookOpen,
  FileQuestion,
  ClipboardList,
  Paperclip,
  Link2,
  GraduationCap,
];
function Row({
  id,
  title,
  children,
  selected,
  disabled = false,
}: {
  id: string;
  title: string;
  children: ReactNode;
  selected: boolean;
  disabled?: boolean;
}) {
  const {
      setNodeRef: dragRef,
      attributes,
      listeners,
      transform,
      isDragging,
    } = useDraggable({ id, disabled }),
    { setNodeRef: dropRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={dropRef}
      className={isOver ? "rounded-lg ring-2 ring-primary" : ""}
    >
      <div
        ref={dragRef}
        style={{ transform: CSS.Translate.toString(transform) }}
        className={
          "flex relative items-center gap-1 rounded-lg p-2 min-h-11 text-sm " +
          (isDragging
            ? "z-10 bg-raised"
            : selected
              ? "bg-blue-500/15 text-primary"
              : "hover:bg-raised")
        }
      >
        {!disabled && (
          <button
            {...attributes}
            {...listeners}
            aria-label={"Drag " + title}
            className="touch-none cursor-grab text-secondary"
          >
            <GripVertical size={16} />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
const Item = memo(function Item({
  l,
  selected,
  choose,
}: {
  l: Lesson;
  selected: boolean;
  choose: (id: string) => void;
}) {
  const Icon = icons[kinds.indexOf(l.kind)];
  return (
    <Row id={l.id} title={l.title} selected={selected}>
      <button
        onClick={() => choose(l.id)}
        className="flex gap-2 items-center text-left min-w-0 flex-1"
      >
        <Icon size={15} className="shrink-0" />
        <span className="truncate flex-1">{l.title || l.kind}</span>
        {l.file && (
          <CheckCircle2
            aria-label="Uploaded"
            size={13}
            className="text-teal-400"
          />
        )}
        <span className="text-xs text-secondary">{l.minutes}m</span>
      </button>
    </Row>
  );
});
export function Curriculum({
  modules,
  set,
  locked,
}: {
  modules: CourseModule[];
  set: (v: CourseModule[]) => void;
  locked: boolean;
}) {
  const [id, pick] = useState(modules[0]?.lessons[0]?.id ?? modules[0]?.id),
    [closed, fold] = useState<string[]>([]),
    [query, search] = useState(""),
    [tab, show] = useState(0),
    [properties, toggle] = useState(true),
    [dialog, open] = useState("");
  const m =
    modules.find((x) => x.id === id || x.lessons.some((l) => l.id === id)) ??
    modules[0];
  const l = m?.lessons.find((x) => x.id === id);
  const index = l ? m.lessons.indexOf(l) : modules.indexOf(m);
  const patch = (v: Partial<CourseModule>) =>
    set(modules.map((x) => (x === m ? { ...m, ...v } : x)));
  const edit = (v: Partial<Lesson>) =>
    patch({ lessons: m.lessons.map((x) => (x === l ? { ...x, ...v } : x)) });
  const choose = useCallback((id: string) => {
    pick(id);
    show(1);
  }, []);
  function move(source: string, target: string) {
    if (source === target) return;
    const a = modules.find(
        (x) => x.id === source || x.lessons.some((l) => l.id === source),
      ),
      b = modules.find(
        (x) => x.id === target || x.lessons.some((l) => l.id === target),
      );
    if (!a || !b) return;
    const lesson = a.lessons.find((x) => x.id === source);
    if (!lesson) {
      if (!locked)
        set(arrayMove(modules, modules.indexOf(a), modules.indexOf(b)));
    } else {
      const to = b.lessons.findIndex((x) => x.id === target);
      set(
        modules.map((x) => {
          if (x === a && x === b)
            return {
              ...x,
              lessons: arrayMove(
                x.lessons,
                x.lessons.indexOf(lesson),
                to < 0 ? x.lessons.length - 1 : to,
              ),
            };
          if (x === a)
            return { ...x, lessons: x.lessons.filter((y) => y !== lesson) };
          if (x === b) {
            const list = x.lessons.slice();
            list.splice(to < 0 ? list.length : to, 0, lesson);
            return { ...x, lessons: list };
          }
          return x;
        }),
      );
      fold(closed.filter((x) => x !== b.id));
    }
    pick(source);
  }
  function addLesson(next: Lesson) {
    patch({ lessons: [...m.lessons, next] });
    choose(next.id);
    fold(closed.filter((x) => x !== m.id));
    open("");
    search("");
  }
  function addModule(next: CourseModule) {
    set([...modules, next]);
    choose(next.id);
    search("");
  }
  const sequence = l ? m.lessons : modules;
  const actions = m && (
    <div className="flex gap-4 items-center text-secondary">
      {[ArrowUp, ArrowDown, Copy, Trash2].map((Icon, i) => (
        <button
          key={i}
          className="hover:text-primary disabled:opacity-30"
          title={["Move up", "Move down", "Duplicate", "Delete"][i]}
          aria-label={["Move up", "Move down", "Duplicate", "Delete"][i]}
          disabled={
            (!l && locked) ||
            (i === 0 && !index) ||
            (i === 1 && index === sequence.length - 1)
          }
          onClick={() => {
            if (i < 2) move((l ?? m).id, sequence[index + (i ? 1 : -1)].id);
            else if (i === 2) {
              if (l)
                addLesson({
                  ...copyLesson(l),
                  title: ("Copy of " + l.title).slice(0, 150),
                });
              else
                addModule({
                  ...copyModule(m),
                  title: ("Copy of " + m.title).slice(0, 100),
                });
            } else if (
              confirm(
                l
                  ? "Delete this lesson?"
                  : "Delete this module and its lessons?",
              )
            ) {
              if (l) {
                patch({ lessons: m.lessons.filter((x) => x !== l) });
                pick(m.id);
              } else {
                set(modules.filter((x) => x !== m));
                show(0);
              }
            }
          }}
        >
          <Icon size={16} />
        </button>
      ))}
    </div>
  );
  const pane = (i: number) => (tab === i ? "" : "hidden lg:flex");
  return (
    <>
      <div className="flex lg:hidden gap-2 mb-4">
        {["Structure", "Editor", "Properties"].map((s, i) => (
          <Button
            key={s}
            variant={tab === i ? "default" : "outline"}
            className="px-2 flex-1"
            onClick={() => show(i)}
          >
            {s}
          </Button>
        ))}
      </div>
      <div
        className={
          "grid items-start gap-4 " +
          (properties
            ? "lg:grid-cols-[25%_minmax(0,1fr)_23%]"
            : "lg:grid-cols-[27%_minmax(0,1fr)]")
        }
      >
        <Card className={"p-4 min-w-0 gap-3 " + pane(0)}>
          <div className="flex justify-between items-center">
            <h3 className="text-base">Course structure</h3>
            <button
              className="text-xs text-primary"
              onClick={() =>
                fold(closed.length ? [] : modules.map((x) => x.id))
              }
            >
              {closed.length ? "Expand all" : "Collapse all"}
            </button>
          </div>
          <Input
            type="search"
            placeholder="Search lessons"
            aria-label="Search lessons"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <DndContext
            id="curriculum"
            collisionDetection={pointerWithin}
            onDragEnd={({ active, over }) => {
              if (over) move(String(active.id), String(over.id));
            }}
          >
            <div className="max-h-[55vh] overflow-auto space-y-2">
              {modules.map((x, i) => {
                const hidden = closed.includes(x.id) && !query;
                const list = x.lessons.filter((y) =>
                  (y.title + y.kind)
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                );
                if (query && !list.length) return null;
                return (
                  <div key={x.id}>
                    <Row
                      id={x.id}
                      title={x.title}
                      disabled={locked}
                      selected={x === m && !l}
                    >
                      <button
                        aria-label={"Toggle module " + (i + 1)}
                        aria-expanded={!hidden}
                        onClick={() =>
                          fold(
                            hidden
                              ? closed.filter((y) => y !== x.id)
                              : [...closed, x.id],
                          )
                        }
                      >
                        {hidden ? (
                          <ChevronRight size={16} />
                        ) : (
                          <ChevronDown size={16} />
                        )}
                      </button>
                      <button
                        className="font-semibold truncate text-left flex-1"
                        onClick={() => choose(x.id)}
                      >
                        {x.title || "Module " + (i + 1)}
                      </button>
                      <button
                        aria-label={"Add content to module " + (i + 1)}
                        onClick={() => {
                          pick(x.id);
                          open("add");
                        }}
                      >
                        <Plus size={16} />
                      </button>
                    </Row>
                    {!hidden && (
                      <div className="border-l ml-3 pl-1">
                        {list.map((y) => (
                          <Item
                            key={y.id}
                            l={y}
                            selected={l === y}
                            choose={choose}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </DndContext>
          <Button
            variant="outline"
            disabled={locked}
            onClick={() => addModule(makeModule())}
          >
            <Plus size={16} />
            Add module
          </Button>
          <Button disabled={!m} onClick={() => open("add")}>
            <Plus size={16} />
            Add content
          </Button>
          <Button
            variant="ghost"
            className="text-primary px-1"
            onClick={() => open("import")}
          >
            <CloudUpload size={17} />
            Media library & import
          </Button>
        </Card>
        <Card className={"p-5 min-w-0 gap-5 " + pane(1)}>
          <div className="flex justify-between items-center gap-3 flex-wrap">
            <span className="text-primary text-sm font-medium">
              {l?.kind ?? "Module editor"}
            </span>
            {actions}
          </div>
          {!m ? (
            <div className="text-center py-16 space-y-4">
              <Layers className="mx-auto text-primary" size={36} />
              <h3>Start your curriculum</h3>
              <p className="text-secondary text-sm">
                Add a module or import a folder of course material.
              </p>
              <Button onClick={() => open("import")}>Import files</Button>
            </div>
          ) : !l ? (
            <>
              <Field
                label="Module title"
                max={100}
                value={m.title}
                placeholder="e.g. Introduction"
                set={(title) => patch({ title })}
              />
              <Field
                id="outcome"
                label="Module outcome"
                max={240}
                value={m.outcome}
                set={(outcome) => patch({ outcome })}
              />
              <Button variant="outline" onClick={() => open("add")}>
                Add lesson
              </Button>
            </>
          ) : (
            <div key={l.id} className="grid min-w-0 gap-5">
              <div className="flex items-center gap-3 justify-between">
                <h3 className="break-words min-w-0">
                  {l.title || "Untitled lesson"}
                </h3>
                <button
                  aria-label="Toggle properties"
                  className="hidden lg:block"
                  onClick={() => toggle(!properties)}
                >
                  <PanelRight size={18} />
                </button>
              </div>
              {[
                "Video Lesson",
                "PDF Document",
                "Downloadable Resource",
              ].includes(l.kind) && (
                <>
                  {l.file && dialog === "" && <Asset asset={l.file} />}
                  <Button
                    variant="outline"
                    className="h-20 border-dashed whitespace-normal"
                    onClick={() => open("main")}
                  >
                    <CloudUpload size={20} />
                    {l.file ? "Replace file" : "Upload or select media"}
                  </Button>
                </>
              )}
              {l.kind === "External Link" && (
                <>
                  <Field
                    label="HTTPS URL"
                    max={2048}
                    value={l.url}
                    set={(url) => edit({ url })}
                  />
                  {l.url && !safeLink(l.url) && (
                    <span className="text-destructive">
                      Enter a valid HTTPS link without credentials.
                    </span>
                  )}
                </>
              )}
              {l.assignment && (
                <Field
                  label="Assignment instructions"
                  max={5000}
                  area
                  value={l.assignment.instructions}
                  set={(instructions) => edit({ assignment: { instructions } })}
                />
              )}
              <Rich
                label={
                  l.kind === "Rich Text Article"
                    ? "Article"
                    : "Lesson description"
                }
                value={l.body}
                set={(body) => edit({ body })}
              />
              {l.quiz && (
                <QuizEditor quiz={l.quiz} set={(quiz) => edit({ quiz })} />
              )}
              {l.resources.map((r) => (
                <div className="flex gap-2 justify-between min-w-0" key={r.id}>
                  <span className="truncate">{r.name}</span>
                  <button
                    aria-label={"Detach " + r.name}
                    onClick={() =>
                      edit({ resources: l.resources.filter((x) => x !== r) })
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              <Button variant="outline" onClick={() => open("attach")}>
                <Paperclip size={16} />
                Attach resource
              </Button>
            </div>
          )}
        </Card>
        <Card
          className={
            "p-5 min-w-0 gap-5 " + pane(2) + (properties ? "" : " lg:hidden")
          }
        >
          <h3 className="text-base">Properties</h3>
          {l ? (
            <>
              <Field
                label="Lesson title"
                value={l.title}
                set={(title) => edit({ title })}
                max={150}
              />
              <Numeric
                label="Duration (minutes)"
                value={l.minutes}
                set={(minutes) => edit({ minutes })}
                max={1440}
              />
              <label className="grid gap-2 text-sm">
                Move to module
                <select
                  value={m.id}
                  className={selectClass}
                  onChange={(e) => move(l.id, e.target.value)}
                >
                  {modules.map((x, i) => (
                    <option key={x.id} value={x.id}>
                      {x.title || "Module " + (i + 1)}
                    </option>
                  ))}
                </select>
              </label>
              <Toggle
                label="Visible to students"
                value={l.visible}
                set={(visible) => edit({ visible })}
              />
              <Toggle
                label="Free preview"
                value={l.preview}
                set={(preview) => edit({ preview })}
              />
              <Toggle
                label="Required for completion"
                value={l.required}
                set={(required) => edit({ required })}
              />
              <Release value={l.release} set={(release) => edit({ release })} />
            </>
          ) : (
            <p className="text-secondary text-sm">
              Select a lesson to set its title, access and release date.
            </p>
          )}
        </Card>
      </div>
      {dialog === "add" && (
        <Modal title="Add content" close={() => open("")}>
          <div className="grid sm:grid-cols-2 gap-3">
            {kinds.map((kind, i) => {
              const Icon = icons[i];
              return (
                <Button
                  key={kind}
                  variant="outline"
                  className="justify-start h-16"
                  onClick={() => addLesson(makeLesson(kind))}
                >
                  <Icon className="text-primary" size={19} />
                  {kind}
                </Button>
              );
            })}
          </div>
        </Modal>
      )}
      {dialog === "import" && (
        <Media
          close={() => open("")}
          insert={(ms) => {
            if (
              locked ||
              modules.length + ms.length > 150 ||
              [...modules, ...ms].flatMap((x) => x.lessons).length > 500
            )
              return alert(
                "Module order locked or import exceeds course limits.",
              );
            set([...modules, ...ms]);
            choose(ms[0].lessons[0].id);
            open("");
          }}
        />
      )}
      {l && (dialog === "main" || dialog === "attach") && (
        <Media
          close={() => open("")}
          accept={
            dialog === "attach"
              ? ""
              : l.kind === "Video Lesson"
                ? "video/"
                : l.kind === "PDF Document"
                  ? "application/pdf"
                  : ""
          }
          select={(a) => {
            if (dialog === "main")
              edit({
                file: resource(a),
                minutes: a.seconds ? Math.ceil(a.seconds / 60) : l.minutes,
              });
            else if (!l.resources.some((x) => x.id === a.id))
              edit({ resources: [...l.resources, resource(a)] });
            open("");
          }}
        />
      )}
    </>
  );
}
