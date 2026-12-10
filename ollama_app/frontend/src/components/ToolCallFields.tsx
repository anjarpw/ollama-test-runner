import { Fragment, useId } from "react";
import type { ToolDef } from "../lib/items";
import { newArg, newCall, withParams, type ArgField, type CallField } from "../lib/toolCalls";

interface Props {
  calls: CallField[];
  /** The tools a call can name, with their parameters. */
  tools: Map<string, ToolDef>;
  onChange: (calls: CallField[]) => void;
}

/** A list of tool calls: a method name and a field for each argument. */
export default function ToolCallFields({ calls, tools, onChange }: Props) {
  const id = useId();

  const update = (call: CallField) => onChange(calls.map((other) => (other.id === call.id ? call : other)));
  const updateArg = (call: CallField, arg: ArgField) =>
    update({ ...call, args: call.args.map((other) => (other.id === arg.id ? arg : other)) });

  return (
    <div className="calls">
      <h3>Tool calls</h3>
      {calls.map((call, index) => {
        const name = `call ${index + 1}`;
        return (
          <fieldset key={call.id}>
            <legend>Call {index + 1}</legend>
            <div className="call-head">
              <input
                aria-label={`Method of ${name}`}
                placeholder="method name"
                list={`${id}tools`}
                title={tools.get(call.name)?.description}
                value={call.name}
                onChange={(e) => update(withParams({ ...call, name: e.target.value }, tools))}
              />
              <button
                type="button"
                aria-label={`Remove ${name}`}
                title="Remove"
                onClick={() => onChange(calls.filter((other) => other.id !== call.id))}
              >
                ×
              </button>
            </div>
            <div className="args">
              {call.args.map((arg) => {
                const { param } = arg;
                const field = `${id}arg${arg.id}`;
                return (
                  <Fragment key={arg.id}>
                    {arg.custom ? (
                      <input
                        aria-label={`Argument name in ${name}`}
                        placeholder="argument name"
                        value={arg.name}
                        onChange={(e) => updateArg(call, { ...arg, name: e.target.value })}
                      />
                    ) : (
                      <label
                        htmlFor={field}
                        className={param ? "param" : undefined}
                        title={
                          param &&
                          `${param.name} (${param.type}, ${param.required ? "required" : "optional"})\n${param.description}`
                        }
                      >
                        {arg.name}
                      </label>
                    )}
                    <textarea
                      id={field}
                      className="json"
                      aria-label={`${arg.name || "argument"} of ${name}`}
                      rows={Math.min(arg.text.split("\n").length, 8)}
                      value={arg.text}
                      onChange={(e) => updateArg(call, { ...arg, text: e.target.value })}
                    />
                  </Fragment>
                );
              })}
            </div>
            <button type="button" onClick={() => update({ ...call, args: [...call.args, newArg()] })}>
              Add argument
            </button>
          </fieldset>
        );
      })}
      {calls.length > 0 && <div className="hint">Empty arguments are left out.</div>}
      <button type="button" onClick={() => onChange([...calls, newCall()])}>
        Add tool call
      </button>
      <datalist id={`${id}tools`}>
        {[...tools.keys()].map((tool) => (
          <option key={tool} value={tool} />
        ))}
      </datalist>
    </div>
  );
}
