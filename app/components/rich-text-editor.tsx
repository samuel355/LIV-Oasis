"use client";

import { useEffect, useRef } from "react";

type RichTextEditorProps = {
  name: string;
  label: string;
  initialValue?: string | null;
  required?: boolean;
};

export default function RichTextEditor({
  name,
  label,
  initialValue = "",
  required = false,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (
      editorRef.current &&
      editorRef.current.innerHTML !== (initialValue || "")
    ) {
      editorRef.current.innerHTML = initialValue || "";
    }
  }, [initialValue]);

  function sync() {
    if (inputRef.current)
      inputRef.current.value = editorRef.current?.innerHTML || "";
  }

  function format(command: string, value?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    sync();
  }

  return (
    <div className="rich-text-field">
      <span className="rich-text-label">{label}</span>
      <input
        ref={inputRef}
        type="hidden"
        name={name}
        defaultValue={initialValue || ""}
        required={required}
      />
      <div
        className="rich-text-toolbar"
        role="toolbar"
        aria-label={`${label} formatting`}
      >
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("bold")}
          aria-label="Bold"
        >
          <strong>B</strong>
        </button>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("italic")}
          aria-label="Italic"
        >
          <em>I</em>
        </button>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("underline")}
          aria-label="Underline"
        >
          <u>U</u>
        </button>
        <span className="rich-text-toolbar-divider" aria-hidden="true" />
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("insertUnorderedList")}
          aria-label="Bulleted list"
        >
          •≡
        </button>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("insertOrderedList")}
          aria-label="Numbered list"
        >
          1≡
        </button>
        <span className="rich-text-toolbar-divider" aria-hidden="true" />
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("justifyLeft")}
          aria-label="Align left"
        >
          ≡
        </button>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("justifyCenter")}
          aria-label="Align center"
        >
          ≣
        </button>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("justifyRight")}
          aria-label="Align right"
        >
          ≡
        </button>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("indent")}
          aria-label="Indent"
        >
          →
        </button>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("outdent")}
          aria-label="Outdent"
        >
          ←
        </button>
        <span className="rich-text-toolbar-divider" aria-hidden="true" />
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("strikeThrough")}
          aria-label="Strikethrough"
        >
          <s>S</s>
        </button>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("insertHorizontalRule")}
          aria-label="Insert divider"
        >
          ―
        </button>
        <select
          aria-label="Text style"
          defaultValue="p"
          onChange={(event) => format("formatBlock", event.target.value)}
        >
          <option value="p">Body</option>
          <option value="h3">Heading</option>
          <option value="h4">Subheading</option>
          <option value="blockquote">Quote</option>
        </select>
        <span className="rich-text-toolbar-divider" aria-hidden="true" />
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("undo")}
          aria-label="Undo"
        >
          ↶
        </button>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("redo")}
          aria-label="Redo"
        >
          ↷
        </button>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => format("removeFormat")}
          aria-label="Clear formatting"
        >
          Tx
        </button>
      </div>
      <div
        ref={editorRef}
        className="rich-text-editor"
        contentEditable
        role="textbox"
        aria-multiline="true"
        data-placeholder="Write observations..."
        onInput={sync}
      />
    </div>
  );
}
