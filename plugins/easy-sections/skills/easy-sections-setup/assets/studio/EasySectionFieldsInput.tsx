// Easy Sections: the Content input of a generated-section item in the page builder (the `values` field).
// It lists the fields of the picked section (its stored `schema`), in the section's order, repeated items as blocks
// ("Card 1", "Card 2"). Each field starts with what was generated (read from the section's `html`):
//   - a text is edited in place;
//   - a rich text, an image and a link show the generated value and a button; the button stores the generated value
//     on the page item, and the field's own Sanity input (editor, upload, reference search) takes over.
// A changed field is one object in `values`, by name. "Reset" removes it: the page shows the generated value again.
// A field the editor emptied is not shown on the page (an emptied link stays, without a target); an emptied
// required field is a validation error.
// A stored value whose field the section no longer has is not shown here and is ignored by the site.
//
// Also here: the inputs of a value's image and link (`ImageValueInput`, `LinkValueInput`), which keep the stored
// object in step with what the editor chose.
import { Box, Button, Card, Flex, Stack, Text, TextArea } from "@sanity/ui";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  PatchEvent,
  insert,
  set,
  setIfMissing,
  unset,
  useClient,
  useFormValue,
  type ArrayOfObjectsInputProps,
  type FormPatch,
  type ObjectInputProps,
  type Reference,
} from "sanity";

import {
  API_VERSION,
  VALUE_TYPE,
  generatedOf,
  isEmpty,
  isOtherImage,
  linkFieldsLeft,
  newKey,
  rowsOf,
  startValue,
  type Generated,
  type Row,
  type StoredValue,
} from "./easy-section-fields";
import { FormCallbacksProvider, FormInput, useFormCallbacks } from "./easy-section-form-internals";

type SectionDoc = { schema?: string | null; html?: string | null };

/** The patches of one change, in whatever shape the input sent them. */
const patchesOf = (change: FormPatch | FormPatch[] | PatchEvent): FormPatch[] => (change instanceof PatchEvent ? change.patches : Array.isArray(change) ? change : [change]);

/**
 * The image of a value. The alt text describes one image: when the editor picks, uploads or removes the image, the
 * alt text of the image before it is removed with it, and the editor writes a new one.
 */
export function ImageValueInput(props: ObjectInputProps) {
  const { onChange } = props;
  const current = (props.value as StoredValue["image"])?.asset?._ref;
  const change = useCallback(
    (event: FormPatch | FormPatch[] | PatchEvent) => {
      const patches = patchesOf(event);
      onChange(isOtherImage(patches, current) ? [...patches, unset(["alt"])] : patches);
    },
    [onChange, current],
  );
  return props.renderDefault({ ...props, onChange: change });
}

/**
 * The link of a value. When the editor chooses the other kind of target, the fields of the kind they left are
 * removed (`LINK_KIND_FIELDS` in `easy-section-fields.ts`), so the stored link never holds a page and an old address
 * at once. The link's own fields (the kind radio among them) send their changes through the form callbacks, not
 * through this input's `onChange`, so the cleanup sits in a callbacks provider around them; `onChange` gets the same
 * cleanup for a link type whose input patches the object itself.
 */
export function LinkValueInput(props: ObjectInputProps) {
  const callbacks = useFormCallbacks();
  const fromFields = callbacks.onChange;
  const fromInput = props.onChange;
  const fieldChange = useCallback(
    (event: PatchEvent) => {
      const left = linkFieldsLeft(event.patches);
      fromFields(left.length ? event.append(left.map((name) => unset([name]))) : event);
    },
    [fromFields],
  );
  const inputChange = useCallback(
    (event: FormPatch | FormPatch[] | PatchEvent) => {
      const patches = patchesOf(event);
      fromInput([...patches, ...linkFieldsLeft(patches).map((name) => unset([name]))]);
    },
    [fromInput],
  );
  return (
    <FormCallbacksProvider {...callbacks} onChange={fieldChange}>
      {props.renderDefault({ ...props, onChange: inputChange })}
    </FormCallbacksProvider>
  );
}

const EDIT: Record<Row["kind"], string> = { text: "Edit", richtext: "Edit text", image: "Replace image", link: "Change link" };

function RowHeader({ row, emptied, onReset }: { row: Row; emptied: boolean; onReset?: () => void }) {
  return (
    <Flex align="center" gap={2}>
      <Text size={1} weight="medium">
        {row.label}
      </Text>
      {row.required ? (
        <Text size={0} muted={!emptied} style={emptied ? { color: "var(--card-badge-critical-fg-color, #c00)" } : undefined}>
          required
        </Text>
      ) : null}
      <Box flex={1} />
      {onReset ? <Button mode="bleed" fontSize={0} padding={2} text="Reset to generated" onClick={onReset} data-easy-sections-reset={row.name} /> : null}
    </Flex>
  );
}

/** A plain text: edited in place. The local copy keeps typing smooth until the form has the new value. */
function TextRow({ value, readOnly, onChange, name }: { value: string; readOnly?: boolean; onChange: (text: string) => void; name: string }) {
  const [typed, setTyped] = useState<string | null>(null);
  const shown = typed ?? value;
  return (
    <TextArea
      fontSize={1}
      rows={Math.min(6, Math.max(1, Math.ceil(shown.length / 70)))}
      value={shown}
      readOnly={readOnly}
      onChange={(e) => {
        setTyped(e.currentTarget.value);
        onChange(e.currentTarget.value);
      }}
      onBlur={() => setTyped(null)}
      data-easy-sections-value={name}
    />
  );
}

/** A rich text, an image or a link the page has no value for: what was generated, and the button that starts a value. */
function GeneratedRow({ row, generated, readOnly, onEdit }: { row: Row; generated?: Generated; readOnly?: boolean; onEdit: () => void }) {
  const text = row.kind === "link" ? generated?.href || "no target" : row.kind === "image" ? generated?.alt || "image" : generated?.text || "empty";
  return (
    <Card padding={2} radius={2} border tone="transparent" data-easy-sections-value={row.name}>
      <Flex align="center" gap={3}>
        {row.kind === "image" && generated?.src ? (
          <span style={{ height: 40, width: 64, flex: "none", borderRadius: 2, background: `center / cover no-repeat url(${JSON.stringify(generated.src)})` }} />
        ) : null}
        <Box flex={1} style={{ minWidth: 0 }}>
          <Text size={1} muted textOverflow="ellipsis">
            {text}
          </Text>
        </Box>
        <Button mode="ghost" fontSize={1} padding={2} text={EDIT[row.kind]} disabled={readOnly} onClick={onEdit} data-easy-sections-edit={row.name} />
      </Flex>
    </Card>
  );
}

/** The fields of one repeated item ("Card 2"); the header folds it. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <Card radius={2} border data-easy-sections-group={title}>
      <Flex align="center" gap={2} padding={3} style={{ cursor: "pointer" }} role="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Text size={1} muted>
          {open ? "▾" : "▸"}
        </Text>
        <Text size={1} weight="semibold">
          {title}
        </Text>
      </Flex>
      {open ? (
        <Stack gap={4} paddingX={3} paddingBottom={3}>
          {children}
        </Stack>
      ) : null}
    </Card>
  );
}

export function EasySectionFieldsInput(props: ArrayOfObjectsInputProps) {
  const client = useClient({ apiVersion: API_VERSION });
  const ref = (useFormValue([...props.path.slice(0, -1), "section"]) as Reference | undefined)?._ref;

  // The picked section; kept with the reference it was read for, so a newly picked one is "loading" until it arrives.
  const [read, setRead] = useState<{ ref?: string; doc?: SectionDoc | null }>({});
  useEffect(() => {
    if (!ref) return;
    let live = true;
    void client.fetch<SectionDoc | null>(`*[_id == $id][0]{schema, html}`, { id: ref }).then((doc) => live && setRead({ ref, doc }));
    return () => {
      live = false;
    };
  }, [client, ref]);
  const section = read.ref === ref ? read.doc : undefined;
  const rows = useMemo(() => rowsOf(section?.schema), [section?.schema]);
  const generated = useMemo(() => (section?.html ? generatedOf(section.html) : {}), [section?.html]);

  // The stored values by field name; the first of a name counts, as on the site.
  const stored = new Map<string, StoredValue>();
  for (const v of (props.value ?? []) as StoredValue[]) if (v?.name && !stored.has(v.name)) stored.set(v.name, v);
  // A value just added is not in `props.value` until the next render: remember its key, so a second change sets it.
  const added = useRef(new Map<string, string>());
  useEffect(() => {
    for (const v of (props.value ?? []) as StoredValue[]) if (v?.name) added.current.delete(v.name);
  }, [props.value]);
  const keyOf = (name: string) => stored.get(name)?._key ?? added.current.get(name);

  const add = (row: Row, content: Partial<StoredValue>) => {
    const _key = newKey();
    added.current.set(row.name, _key);
    props.onChange([setIfMissing([]), insert([{ _key, _type: VALUE_TYPE, name: row.name, kind: row.kind, ...content }], "after", [-1])]);
  };
  const setText = (row: Row, text: string) => {
    const key = keyOf(row.name);
    if (!key) return add(row, text ? { text } : {});
    props.onChange(text ? set(text, [{ _key: key }, "text"]) : unset([{ _key: key }, "text"]));
  };
  const reset = (row: Row) => {
    const key = keyOf(row.name);
    added.current.delete(row.name);
    if (key) props.onChange(unset([{ _key: key }]));
  };

  if (!ref) return <Note>Pick or generate a section: its texts, images and links show here as fields.</Note>;
  if (section === undefined) return <Note>{"Reading the section's fields…"}</Note>;
  if (!rows.length) return <Note>This section has no named fields.</Note>;

  const field = (row: Row) => {
    const value = stored.get(row.name);
    const emptied = Boolean(value && isEmpty(value));
    return (
      <Stack key={row.name} gap={2} data-easy-sections-field={row.name}>
        <RowHeader row={row} emptied={emptied} onReset={value && !props.readOnly ? () => reset(row) : undefined} />
        {row.kind === "text" ? (
          <TextRow name={row.name} value={value ? (value.text ?? "") : (generated[row.name]?.text ?? "")} readOnly={props.readOnly} onChange={(text) => setText(row, text)} />
        ) : value ? (
          <FormInput {...props} relativePath={[{ _key: value._key }, row.kind]} />
        ) : (
          <GeneratedRow row={row} generated={generated[row.name]} readOnly={props.readOnly} onEdit={() => add(row, startValue(row, generated[row.name], client.config()))} />
        )}
        {emptied ? (
          <Text size={1} muted={!row.required} style={row.required ? { color: "var(--card-badge-critical-fg-color, #c00)" } : undefined}>
            {row.required
              ? "Required: give it a value, or reset it to the generated one."
              : row.kind === "link"
                ? "Empty: the page shows it without a link target."
                : "Empty: the page shows nothing here."}
          </Text>
        ) : null}
      </Stack>
    );
  };

  // Top-level fields as they come; the fields of one repeated item together in a block.
  const blocks: Array<{ group?: string; rows: Row[] }> = [];
  for (const row of rows) {
    const last = blocks.at(-1);
    if (last && row.group && last.group === row.group) last.rows.push(row);
    else blocks.push({ group: row.group, rows: [row] });
  }
  return (
    <Stack gap={4}>
      {blocks.map((b) =>
        b.group ? (
          <Group key={b.group} title={b.group}>
            {b.rows.map(field)}
          </Group>
        ) : (
          field(b.rows[0]!)
        ),
      )}
    </Stack>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <Text size={1} muted>
      {children}
    </Text>
  );
}
