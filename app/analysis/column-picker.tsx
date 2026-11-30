"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { ColumnProfile } from "../csv/preview";

export function ColumnPicker({ columns, selected, onSelect }: {
  columns: ColumnProfile[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const id = useId();
  const activeOption = useRef<HTMLLIElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const matches = columns.map(({ name }, index) => ({ name, index }))
    .filter(({ name }) => name.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    if (open) activeOption.current?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function expand() {
    setQuery("");
    setActive(selected);
    setOpen(true);
  }

  function choose(index: number) {
    onSelect(index);
    setOpen(false);
  }

  return (
    <div className="column-picker" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <label htmlFor={id}>Choose a column</label>
      <div className="column-picker-input">
        <input id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-options`}
          aria-autocomplete="list" aria-activedescendant={open && matches[active] ? `${id}-option-${active}` : undefined}
          autoComplete="off" placeholder="Search columns"
          value={open ? query : columns[selected].name}
          onFocus={expand}
          onClick={() => { if (!open) expand(); }}
          onChange={(event) => {
            setOpen(true);
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            const { key } = event;
            if (key === "Escape" && open) {
              event.preventDefault();
              setOpen(false);
            } else if (key === "ArrowDown" || key === "ArrowUp") {
              event.preventDefault();
              if (!open) expand();
              else if (matches.length) setActive(Math.max(0, Math.min(matches.length - 1, active + (key === "ArrowDown" ? 1 : -1))));
            } else if (key === "Enter") {
              event.preventDefault();
              if (!open) expand();
              else if (matches[active]) choose(matches[active].index);
            }
          }} />
        <ChevronDown size={17} aria-hidden="true" />
      </div>
      <div className="column-picker-popup" hidden={!open}>
        <ul id={`${id}-options`} role="listbox" aria-label="Columns">
          {open && matches.map(({ name, index }, position) => (
            <li key={index} id={`${id}-option-${position}`} role="option" aria-selected={index === selected}
              ref={position === active ? activeOption : null} data-active={position === active}
              onMouseDown={(event) => event.preventDefault()} onClick={() => choose(index)}>
              <span className="column-picker-index">{index + 1}</span>
              <span>{name}</span>
              {index === selected && <Check size={16} aria-hidden="true" />}
            </li>
          ))}
        </ul>
        {open && !matches.length && <p role="status">No columns match.</p>}
      </div>
    </div>
  );
}
