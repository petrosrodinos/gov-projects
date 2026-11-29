import { useEffect, useRef, type FC } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "tiptap-markdown";
import { Bold, Heading2, Heading3, Italic, List, ListOrdered, Quote, Redo2, Undo2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  /** Markdown source — the editor reads and emits Markdown so stored data and exports stay unchanged. */
  value: string;
  onChange?: (markdown: string) => void;
  /** Accessible name for the editable area. */
  label: string;
  placeholder?: string;
  /** No toolbar, not editable. */
  readOnly?: boolean;
  /** Editable but temporarily locked (e.g. while AI regenerates). */
  disabled?: boolean;
  className?: string;
}

const getMarkdown = (editor: Editor): string => (editor.storage as unknown as { markdown: { getMarkdown: () => string } }).markdown.getMarkdown();

const ToolbarButton: FC<{ icon: LucideIcon; label: string; active?: boolean; disabled?: boolean; onClick: () => void }> = ({ icon: Icon, label, active, disabled, onClick }) => (
  // onMouseDown preventDefault keeps the editor selection while clicking toolbar buttons.
  <Button type="button" variant={active ? "secondary" : "ghost"} size="icon" className="size-8" aria-label={label} title={label} aria-pressed={active} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
    <Icon />
  </Button>
);

/** WYSIWYG editor (TipTap) that stores Markdown. */
export const RichTextEditor: FC<RichTextEditorProps> = ({ value, onChange, label, placeholder, readOnly, disabled, className }) => {
  const lastEmitted = useRef(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, codeBlock: false, code: false, horizontalRule: false }),
      Placeholder.configure({ placeholder: placeholder ?? "Write this section…" }),
      Markdown.configure({ html: false, tightLists: true, bulletListMarker: "-", linkify: false, breaks: false, transformPastedText: true, transformCopiedText: true }),
    ],
    content: value,
    editable: !readOnly && !disabled,
    editorProps: { attributes: { "aria-label": label, "aria-multiline": "true", role: "textbox", class: "outline-none" } },
    onUpdate: ({ editor: e }) => {
      const md = getMarkdown(e);
      lastEmitted.current = md;
      onChangeRef.current?.(md);
    },
  });

  // External changes (AI regenerate, version switch) replace the document; our own edits are skipped.
  useEffect(() => {
    if (!editor || value === lastEmitted.current) return;
    lastEmitted.current = value;
    editor.commands.setContent(value, { emitUpdate: false });
  }, [value, editor]);

  useEffect(() => {
    editor?.setEditable(!readOnly && !disabled);
  }, [editor, readOnly, disabled]);

  const locked = !!readOnly || !!disabled;

  return (
    <div className={cn("rounded-md border border-input bg-card focus-within:ring-2 focus-within:ring-ring/40", readOnly && "border-border/60 bg-transparent", className)}>
      {!readOnly && editor && (
        <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b border-border px-1.5 py-1">
          <ToolbarButton icon={Bold} label="Bold" active={editor.isActive("bold")} disabled={locked} onClick={() => editor.chain().focus().toggleBold().run()} />
          <ToolbarButton icon={Italic} label="Italic" active={editor.isActive("italic")} disabled={locked} onClick={() => editor.chain().focus().toggleItalic().run()} />
          <span className="mx-1 h-4 w-px bg-border" aria-hidden />
          <ToolbarButton icon={Heading2} label="Heading" active={editor.isActive("heading", { level: 2 })} disabled={locked} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
          <ToolbarButton icon={Heading3} label="Subheading" active={editor.isActive("heading", { level: 3 })} disabled={locked} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} />
          <span className="mx-1 h-4 w-px bg-border" aria-hidden />
          <ToolbarButton icon={List} label="Bulleted list" active={editor.isActive("bulletList")} disabled={locked} onClick={() => editor.chain().focus().toggleBulletList().run()} />
          <ToolbarButton icon={ListOrdered} label="Numbered list" active={editor.isActive("orderedList")} disabled={locked} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
          <ToolbarButton icon={Quote} label="Quote" active={editor.isActive("blockquote")} disabled={locked} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
          <span className="mx-1 h-4 w-px bg-border" aria-hidden />
          <ToolbarButton icon={Undo2} label="Undo" disabled={locked || !editor.can().undo()} onClick={() => editor.chain().focus().undo().run()} />
          <ToolbarButton icon={Redo2} label="Redo" disabled={locked || !editor.can().redo()} onClick={() => editor.chain().focus().redo().run()} />
        </div>
      )}
      <EditorContent
        editor={editor}
        className={cn(
          "max-h-[70vh] overflow-y-auto px-3 py-2 text-sm leading-relaxed",
          disabled && "opacity-60",
          "[&_.ProseMirror]:min-h-32 [&_.ProseMirror>*+*]:mt-2",
          "[&_h2]:text-[15px] [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-semibold",
          "[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li>p]:m-0 [&_li]:mt-1",
          "[&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground",
          "[&_p.is-editor-empty:first-child::before]:pointer-events-none [&_p.is-editor-empty:first-child::before]:float-left [&_p.is-editor-empty:first-child::before]:h-0 [&_p.is-editor-empty:first-child::before]:text-muted-foreground [&_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]",
        )}
      />
    </div>
  );
};
