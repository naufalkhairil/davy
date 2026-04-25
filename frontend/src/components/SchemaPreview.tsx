import type { SchemaColumn } from "../lib/types";

export default function SchemaPreview({ columns }: { columns: SchemaColumn[] }) {
  return (
    <table className="w-full nb-table text-xs">
      <thead>
        <tr>
          <th>Column</th>
          <th>Type</th>
          <th>Nullable</th>
        </tr>
      </thead>
      <tbody>
        {columns.map(c => (
          <tr key={c.column_name}>
            <td className="font-mono font-bold">{c.column_name}</td>
            <td>{c.data_type}</td>
            <td>{c.is_nullable}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
