import { Skeleton } from "../../../shared/components/Skeleton";
import { Fragment, useState, type ReactNode } from "react";

import { ChevronDown } from "lucide-react";
import "./admin-ui.css";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  detailOnly?: boolean;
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
  /** Optional custom empty-state icon. */
  emptyIcon?: ReactNode;
}

const SKELETON_ROWS = 5;

function DataTable<T>({
  columns: fields,
  rows,
  getRowKey,
  isLoading = false,
  isRefreshing = false,
  emptyTitle = "No results",
  emptyMessage = "Try changing your search or filters.",
  caption,
  emptyIcon,
}: DataTableProps<T>) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const columns = fields.filter((field) => !field.detailOnly);
  const details = fields.filter((field) => field.detailOnly);
  const showEmpty = !isLoading && rows.length === 0;

  return (
    <div
      className={[
        "admin-table-wrap",
        "ws-table-card",
        isRefreshing ? "is-refreshing" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-busy={isLoading || isRefreshing}
    >
      <table className="admin-table">
        <caption className="admin-visually-hidden">{caption}</caption>

        <thead>
          <tr>
            {details.length > 0 && <th scope="col" className="ws-disclosure">More</th>}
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
            Array.from({ length: SKELETON_ROWS }, (_, rowIndex) => (
              <tr
                key={`skeleton-${rowIndex}`}
                className="ws-skeleton-row"
                aria-hidden={rowIndex > 0 ? "true" : undefined}
              >
                 {details.length > 0 && <td />}
                {columns.map((column, columnIndex) => (
                  <td
                    key={column.key}
                    className={column.className}
                    style={{ minWidth: column.minWidth }}
                  >
                    {column.key === "name" ? (
                      <span className="ws-identity"><Skeleton width={40} height={40} radius={999} /><span className="ws-identity__copy"><Skeleton width={120} height={14} /><Skeleton width={85} height={11} /></span></span>
                    ) : column.key === "actions" ? (
                      <Skeleton width={82} height={34} radius={12} />
                    ) : ["status", "state", "role", "source"].includes(column.key) ? (
                      <Skeleton width={76} height={24} radius={999} />
                    ) : (
                      <Skeleton width={column.nowrap ? 80 : `${52 + ((rowIndex + columnIndex) % 3) * 12}%`} height={14} radius={6} />
                    )}
                  </td>
                ))}
              </tr>
            ))
          ) : showEmpty ? (
            <tr>
              <td colSpan={columns.length + (details.length > 0 ? 1 : 0)}>
                <div className="admin-table__state">
                  {emptyIcon && (
                    <span className="admin-table__state-icon" aria-hidden="true">
                      {emptyIcon}
                    </span>
                  )}
                  <h3>{emptyTitle}</h3>
                  <p>{emptyMessage}</p>
                </div>
              </td>
            </tr>
          ) : (
            rows.map((row, index) => {
              const key = getRowKey(row);
              const id = caption + ":" + key;
              const open = expanded === id;
              return (
                <Fragment key={key}>
                  <tr className="ws-summary" data-open={open}>
                     {details.length > 0 && <td className="ws-disclosure">
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-label={`${open ? "Hide" : "Show"} details for row ${index + 1} in ${caption}`}
                        title={open ? "Hide details" : "Show details"}
                        onClick={() => setExpanded(open ? null : id)}
                      >
                        <ChevronDown size={16} aria-hidden="true" />
                      </button>
                     </td>}
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        data-label={column.header}
                        className={[column.className, column.nowrap && "admin-table__cell--nowrap"]
                          .filter(Boolean).join(" ")}
                      >
                        {column.render(row)}
                      </td>
                    ))}
                  </tr>
                  {open && (
                    <tr className="ws-expanded">
                      <td colSpan={columns.length + 1}>
                        <dl>
                          {details.map((field) => (
                            <div key={field.key}>
                              <dt>{field.header}</dt>
                              <dd>{field.render(row)}</dd>
                            </div>
                          ))}
                        </dl>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;
