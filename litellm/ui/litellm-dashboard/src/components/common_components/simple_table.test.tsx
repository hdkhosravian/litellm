import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SimpleTable, type SimpleTableColumn } from "./simple_table";

interface Row {
  name: string;
  spend: number;
}

const columns: SimpleTableColumn<Row>[] = [
  { header: "Name", accessor: "name" },
  { header: "Spend", accessor: "spend", numeric: true },
];

describe("SimpleTable numeric columns", () => {
  it("aligns only numeric headers and cells to the reading end", () => {
    render(<SimpleTable data={[{ name: "Alice", spend: 42 }]} columns={columns} />);

    expect(screen.getByRole("columnheader", { name: "Spend" })).toHaveClass("text-end", "tabular-nums");
    expect(screen.getByRole("cell", { name: "42" })).toHaveClass("text-end", "tabular-nums");
    expect(screen.getByRole("columnheader", { name: "Name" })).not.toHaveClass("text-end");
    expect(screen.getByRole("cell", { name: "Alice" })).not.toHaveClass("text-end");
  });
});
