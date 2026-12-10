import { OPTION_FIELDS } from "../lib/payload";

interface Props {
  /** The text of each filled field, by option name. */
  values: Record<string, string>;
  onChange: (values: Record<string, string>) => void;
}

/** One field per model option. An empty field leaves that option to the model. */
export default function OptionFields({ values, onChange }: Props) {
  // options without a field of their own, from a pasted payload
  const others = Object.keys(values)
    .filter((name) => !OPTION_FIELDS.some((field) => field.name === name))
    .map((name) => ({ name, step: undefined, help: "From the pasted payload, as JSON." }));

  return (
    <fieldset className="options">
      <legend>Options (empty uses the model's default)</legend>
      {[...OPTION_FIELDS, ...others].map(({ name, step, help }) => (
        <label key={name} title={help}>
          {name}
          <input
            type={step ? "number" : "text"}
            step={step}
            className="json"
            spellCheck={false}
            value={values[name] ?? ""}
            onChange={(e) => onChange({ ...values, [name]: e.target.value })}
          />
        </label>
      ))}
    </fieldset>
  );
}
