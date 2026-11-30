"use client";

import Link from "next/link";
import ActionMenu, { type ActionMenuItem } from "./ActionMenu";

type Props = {
  label: string;
  items: ActionMenuItem[];
  iconOnly?: boolean;
};

const singleClass = "flex h-10 w-10 items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40";

// Satu aksi tampil langsung; lebih dari satu aksi masuk menu titik tiga.
export default function RowActions({ label, items, iconOnly = true }: Props) {
  const visible = items.filter((item) => !item.hidden);
  if (visible.length === 0) return null;
  if (visible.length > 1) return <ActionMenu label={label} items={items} iconOnly={iconOnly} showItemLabels />;

  const item = visible[0];
  const content = <>{item.icon}{!iconOnly && <span>{item.label}</span>}</>;
  if (item.href && !item.disabled) {
    return <Link href={item.href} aria-label={item.label} className={singleClass}>{content}</Link>;
  }
  return (
    <button type="button" aria-label={item.label} disabled={item.disabled} onClick={item.onClick} className={singleClass}>
      {content}
    </button>
  );
}
