import type { ReactNode } from "react";

import "./admin-ui.css";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  className?: string;
  /** Optional CSS width for the column, for example "26%" or "180px". */
  width?: string;
  /** Optional minimum width in pixels so short columns stay readable. */
  minWidth?: number;
  /** Keep cell content on one line (dates, badges, actions, numbers). */
  nowrap?: boolean;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  isLoading?: boolean;
  isRefreshing?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  caption: string;
  minWidth?: number;
}

function DataTable<T>({
  columns,
  rows,
  getRowKey,
  isLoading = false,
  isRefreshing = false,
  emptyTitle = "No results",
  emptyMessage = "Try changing your search or filters.",
  caption,
  minWidth = 720,
}: DataTableProps<T>) {
  const showEmpty = !isLoading && rows.length === 0;

  return (
    <div
      className={`admin-table-wrap ${isRefreshing ? "is-refreshing" : ""}`}
      aria-busy={isLoading || isRefreshing}
    >
      <table
        className="admin-table"
        style={{ minWidth: `${minWidth}px` }}
      >
        <caption className="admin-visually-hidden">{caption}</caption>

        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={column.className}
                style={{
                  width: column.width,
                  minWidth: column.minWidth,
                }}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {isLoading ? (
            <tr>
              <td colSpan={columns.length}>
                <div className="admin-table__state" role="status">
                  <span className="admin-spinner" aria-hidden="true" />
                  <p>Loading…</p>
                </div>
              </td>
            </tr>
          ) : showEmpty ? (
            <tr>
              <td colSpan={columns.length}>
                <div className="admin-table__state">
                  <h3>{emptyTitle}</h3>
                  <p>{emptyMessage}</p>
                </div>
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={getRowKey(row)}>
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={[
                      column.className,
                      column.nowrap ? "admin-table__cell--nowrap" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    style={{ minWidth: column.minWidth }}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;
